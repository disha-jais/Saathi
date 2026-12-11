import SwiftUI

@main
struct SaathiApp: App {
    init() { Speech.useSpeakerOutput() }

    var body: some Scene {
        WindowGroup {
            ContentView()
                .preferredColorScheme(.light)   // Saathi has one, light, look
        }
    }
}
