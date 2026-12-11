import AVFoundation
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
            input.installTap(onBus: 0, bufferSize: 1024, format: format) { buffer, _ in request.append(buffer) }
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
