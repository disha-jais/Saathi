import SwiftUI

extension Color {
    static let saathiBg = Color(red: 0xF3 / 255, green: 0xF7 / 255, blue: 0xF5 / 255)
    static let saathiInk = Color(red: 0x12 / 255, green: 0x80 / 255, blue: 0x4F / 255)
}

/// The app: a splash while Saathi loads, Saathi full screen, and a "can't reach the server" screen.
struct ContentView: View {
    #if targetEnvironment(simulator)
    @AppStorage("server") private var server = "http://localhost:8000"
    #else
    @AppStorage("server") private var server = ""
    #endif
    @State private var state: LoadState = .loading
    @State private var attempt = 0
    @State private var typed = ""

    var body: some View {
        ZStack {
            Color.saathiBg.ignoresSafeArea()
            if let url = URL(string: server), url.host != nil, state != .failed {
                WebView(url: url, state: $state)
                    .id("\(server)#\(attempt)")
                    .ignoresSafeArea(.container)   // the page paints behind the clock and the home bar, so no strips of another colour
            }
            if server.isEmpty || state == .failed {
                connect
            } else if state == .loading {
                splash
            }
        }
    }

    private var logo: some View {
        Image(systemName: "waveform")
            .font(.system(size: 44, weight: .semibold))
            .foregroundStyle(Color.saathiInk)
            .frame(width: 112, height: 112)
            .background(Color(red: 0xE2 / 255, green: 0xF5 / 255, blue: 0xEB / 255), in: Circle())
    }

    private var splash: some View {
        VStack(spacing: 18) {
            logo
            Text("Saathi").font(.largeTitle.bold()).foregroundStyle(Color.saathiInk)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(Color.saathiBg)
    }

    /// First run on a phone, or the server could not be reached: where is Saathi's server?
    private var connect: some View {
        VStack(spacing: 18) {
            logo
            Text("Connect to Saathi").font(.title.bold()).foregroundStyle(Color.saathiInk)
            Text(state == .failed ? "Couldn't reach the server. Check that it is running and both devices are on the same network."
                                  : "Type the address of the computer running Saathi.")
                .multilineTextAlignment(.center)
                .foregroundStyle(.secondary)
            if state == .failed, !lastLoadError.isEmpty {
                Text(lastLoadError).font(.footnote).foregroundStyle(.red).multilineTextAlignment(.center)
            }
            TextField("my-mac.local:8000", text: $typed)
                .textInputAutocapitalization(.never)
                .autocorrectionDisabled()
                .keyboardType(.URL)
                .padding(14)
                .background(.white, in: RoundedRectangle(cornerRadius: 14))
            Button(action: connectNow) {
                Text("Connect").font(.headline).frame(maxWidth: .infinity).padding(.vertical, 6)
            }
            .buttonStyle(.borderedProminent)
            .tint(Color.saathiInk)
        }
        .padding(28)
        .onAppear { typed = server }
    }

    private func connectNow() {
        var address = typed.trimmingCharacters(in: .whitespacesAndNewlines)
        if address.isEmpty { return }
        if !address.contains("://") { address = "http://" + address }
        server = address
        state = .loading
        attempt += 1
    }
}
