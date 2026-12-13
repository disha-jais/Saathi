import AVFoundation
import UIKit
import Speech
import WebKit

/// The iPhone's ears for Saathi. The web view has no speech recognition of its own, so the page gets one with the
/// same shape as Chrome's (see `script`), backed by Apple's recognizer. The call code stays the same.
final class Speech: NSObject, WKScriptMessageHandler {
    weak var web: WKWebView?
    private var engine: AVAudioEngine?   // a new one each turn, made after the session can record
    private var request: SFSpeechAudioBufferRecognitionRequest?
    private var task: SFSpeechRecognitionTask?
    private var current: Int?   // the page's recognizer that is listening now
    private let tape = Tape()   // the elder's own voice, kept only while the page asks for it

    static let script = """
    (() => {
      const all = {}; let n = 0;
      let micClosing = Promise.resolve();   // Saathi must not start speaking while the mic is still closing
      const wait = ms => new Promise(done => setTimeout(done, ms));
      const post = m => window.webkit.messageHandlers.speech.postMessage(m);
      class NativeRecognition {
        start() { this.id = ++n; all[this.id] = this; post({ cmd: 'start', id: this.id, lang: this.lang || 'hi-IN' }); }
        stop() { this.close('stop'); }
        abort() { this.close('abort'); }
        close(cmd) {
          if (all[this.id]) micClosing = Promise.race([new Promise(done => this.closed = done), wait(1500)]).then(() => wait(250));
          post({ cmd, id: this.id });
        }
      }
      window.__saathiSpeech = (id, type, text, final) => {
        const r = all[id]; if (!r) return;
        if (type === 'result') r.onresult?.({ results: [Object.assign([{ transcript: text }], { isFinal: final })] });
        else if (type === 'error') r.onerror?.({ error: text });
        else { delete all[id]; r.closed?.(); r.onend?.(); }
      };
      window.SpeechRecognition = window.webkitSpeechRecognition = NativeRecognition;
      // A file the page made (the doctor's report) goes to the iPhone's share sheet.
      window.SaathiShare = (name, data) => post({ cmd: 'share', name, data });
      // The elder's recording for the family. The web page has no microphone over plain http, so the app keeps it.
      window.SaathiRecorder = {
        start() { post({ cmd: 'recStart' }); },
        stop(keep) {
          return new Promise(done => {
            const give = up => { clearTimeout(timer); window.__saathiRecording = null; done(up); };
            const timer = setTimeout(() => give(null), 4000);
            window.__saathiRecording = b64 => give(b64 ? new Blob([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], { type: 'audio/wav' }) : null);
            post({ cmd: 'recStop', keep });
          });
        },
      };
      // The iPhone interrupts a clip that starts while it changes from recording to playing; the page would then fall
      // back to the phone's own voice. So: wait for the mic to close, and try again if the clip is still cut off.
      // `log` shows in Xcode's console which voice is speaking.
      const log = text => post({ cmd: 'log', text });
      const play = HTMLMediaElement.prototype.play, pause = HTMLMediaElement.prototype.pause;
      HTMLMediaElement.prototype.pause = function () { this.pauses = (this.pauses || 0) + 1; return pause.call(this); };
      HTMLMediaElement.prototype.play = async function () {
        const src = this.src, pauses = this.pauses, clip = src.split('/').pop().slice(0, 8);
        const wanted = () => this.src === src && this.pauses === pauses;   // the page hasn't stopped or replaced it
        await micClosing;
        for (let attempt = 1; ; attempt++) {
          if (!wanted()) throw new DOMException('stopped', 'AbortError');
          try { log('clip ' + clip + ' play ' + attempt); return await play.call(this); }
          catch (e) {
            log('clip ' + clip + ' REFUSED ' + e.name);
            if (e.name !== 'AbortError' || attempt >= 4 || !wanted()) throw e;
            await wait(300);
          }
        }
      };
      const say = window.speechSynthesis?.speak.bind(window.speechSynthesis);
      if (say) window.speechSynthesis.speak = u => { log('PHONE VOICE: ' + u.text.slice(0, 40)); say(u); };
    })();
    """

    /// Saathi's voice plays like music or a video: loud, even with the silent switch on, and over HDMI.
    static func useSpeakerOutput() {
        let session = AVAudioSession.sharedInstance()
        try? session.setCategory(.playback, mode: .spokenAudio)
        try? session.setActive(true)
    }

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        if let body = message.body as? [String: Any], body["cmd"] as? String == "log" {
            return NSLog("Saathi voice: %@", body["text"] as? String ?? "")
        }
        if let body = message.body as? [String: Any], body["cmd"] as? String == "share" {
            return share(body["name"] as? String ?? "report.xlsx", body["data"] as? String ?? "")
        }
        if let body = message.body as? [String: Any], body["cmd"] as? String == "recStart" {
            return tape.start()
        }
        if let body = message.body as? [String: Any], body["cmd"] as? String == "recStop" {
            let wav = tape.stop(keep: body["keep"] as? Bool == true)
            web?.evaluateJavaScript("window.__saathiRecording?.('\(wav?.base64EncodedString() ?? "")')")
            return
        }
        guard let body = message.body as? [String: Any],
              let command = body["cmd"] as? String, let id = body["id"] as? Int else { return }
        if command == "start" {
            stop()
            current = id
            askPermission { [weak self] allowed in
                guard let self, self.current == id else { return }
                if allowed { self.listen(id, language: body["lang"] as? String ?? "hi-IN") }
                else { self.fail(id, "not-allowed") }
            }
        } else if current == id {
            finish(id)
        }
    }

    private func share(_ name: String, _ base64: String) {
        guard let data = Data(base64Encoded: base64), !data.isEmpty else { return }
        let file = FileManager.default.temporaryDirectory.appendingPathComponent((name as NSString).lastPathComponent)
        guard (try? data.write(to: file, options: [.atomic, .completeFileProtection])) != nil,
              var top = web?.window?.rootViewController else { return }
        while let next = top.presentedViewController { top = next }
        let sheet = UIActivityViewController(activityItems: [file], applicationActivities: nil)
        sheet.popoverPresentationController?.sourceView = web   // needed on an iPad
        sheet.completionWithItemsHandler = { _, _, _, _ in try? FileManager.default.removeItem(at: file) }
        top.present(sheet, animated: true)
    }

    private func askPermission(_ done: @escaping (Bool) -> Void) {
        SFSpeechRecognizer.requestAuthorization { status in
            AVAudioApplication.requestRecordPermission { mic in
                DispatchQueue.main.async { done(status == .authorized && mic) }
            }
        }
    }

    private func listen(_ id: Int, language: String) {
        guard let recognizer = SFSpeechRecognizer(locale: Locale(identifier: language)), recognizer.isAvailable else {
            return fail(id, "network")
        }
        do {
            let session = AVAudioSession.sharedInstance()
            try session.setCategory(.playAndRecord, mode: .default, options: [.defaultToSpeaker, .allowBluetoothA2DP])
            try session.setActive(true)

            let request = SFSpeechAudioBufferRecognitionRequest()
            request.shouldReportPartialResults = true
            self.request = request

            // an engine that looked for the mic while the session was playback-only would keep an empty input
            let engine = AVAudioEngine()
            let input = engine.inputNode
            let format = input.outputFormat(forBus: 0)
            guard format.sampleRate > 0, format.channelCount > 0 else { return fail(id, "audio-capture", "no microphone input") }
            let tape = self.tape
            input.installTap(onBus: 0, bufferSize: 1024, format: format) { buffer, _ in
                request.append(buffer)
                tape.add(buffer)
            }
            self.engine = engine
            engine.prepare()
            try engine.start()

            task = recognizer.recognitionTask(with: request) { [weak self] result, error in
                DispatchQueue.main.async {
                    guard let self, self.current == id else { return }
                    if let result {
                        self.send(id, "result", result.bestTranscription.formattedString, result.isFinal)
                    }
                    if let error { NSLog("Saathi speech: recognizer: %@", "\(error)") }
                    // quiet or finished: the page starts a new recognizer if it is still the elder's turn
                    if error != nil || result?.isFinal == true { self.finish(id) }
                }
            }
        } catch {
            fail(id, "audio-capture", "\(error)")
        }
    }

    private func stop() {
        current = nil
        if let engine {
            engine.inputNode.removeTap(onBus: 0)
            engine.stop()
        }
        engine = nil
        request?.endAudio()
        task?.cancel()
        request = nil
        task = nil
    }

    private func finish(_ id: Int) {
        stop()
        Self.useSpeakerOutput()
        send(id, "end")
    }

    private func fail(_ id: Int, _ reason: String, _ detail: String = "") {
        NSLog("Saathi speech: failed: %@ %@", reason, detail)   // shows in Xcode's console
        send(id, "error", reason)
        finish(id)
    }

    private func send(_ id: Int, _ type: String, _ text: String = "", _ final: Bool = false) {
        guard let data = try? JSONSerialization.data(withJSONObject: [id, type, text, final]),
              let args = String(data: data, encoding: .utf8) else { return }
        web?.evaluateJavaScript("window.__saathiSpeech?.(...\(args))")
    }
}

/// Collects microphone buffers as 16 kHz mono 16-bit sound and hands them over as one WAV file.
/// Buffers arrive on the audio thread, so everything goes through a lock.
private final class Tape {
    private let lock = NSLock()
    private var sound = Data()
    private var on = false
    private var converter: AVAudioConverter?
    private let out = AVAudioFormat(commonFormat: .pcmFormatInt16, sampleRate: 16000, channels: 1, interleaved: true)!
    private let limit = 5 * 1024 * 1024   // the server takes up to 6 MB, about two and a half minutes of talking

    func start() {
        lock.lock(); defer { lock.unlock() }
        sound = Data()
        on = true
    }

    func stop(keep: Bool) -> Data? {
        lock.lock(); defer { lock.unlock() }
        let taken = sound
        sound = Data()
        on = false
        return keep && !taken.isEmpty ? Self.wav(taken) : nil
    }

    func add(_ buffer: AVAudioPCMBuffer) {
        lock.lock(); defer { lock.unlock() }
        guard on, sound.count < limit else { return }
        if converter?.inputFormat != buffer.format { converter = AVAudioConverter(from: buffer.format, to: out) }
        let room = AVAudioFrameCount(Double(buffer.frameLength) * out.sampleRate / buffer.format.sampleRate) + 32
        guard let converter, let small = AVAudioPCMBuffer(pcmFormat: out, frameCapacity: room) else { return }
        var given = false
        var error: NSError?
        converter.convert(to: small, error: &error) { _, status in
            status.pointee = given ? .noDataNow : .haveData
            if given { return nil }
            given = true
            return buffer
        }
        guard error == nil, let samples = small.int16ChannelData else { return }
        sound.append(Data(bytes: samples[0], count: Int(small.frameLength) * 2))
    }

    private static func wav(_ pcm: Data) -> Data {
        var file = Data()
        func text(_ s: String) { file.append(contentsOf: Array(s.utf8)) }
        func number<T: FixedWidthInteger>(_ n: T) { withUnsafeBytes(of: n.littleEndian) { file.append(contentsOf: $0) } }
        text("RIFF"); number(UInt32(36 + pcm.count)); text("WAVEfmt ")
        number(UInt32(16)); number(UInt16(1)); number(UInt16(1))           // plain PCM, one channel
        number(UInt32(16000)); number(UInt32(32000)); number(UInt16(2)); number(UInt16(16))
        text("data"); number(UInt32(pcm.count))
        file.append(pcm)
        return file
    }
}
