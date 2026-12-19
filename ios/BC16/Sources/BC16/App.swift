// BC-16 for iPhone: the whole beat maker, stand-alone. The bundled BC-16 page runs in a
// full-screen web view, landscape, screen kept on, sound even with the silent switch on.
#if canImport(UIKit)
import AVFoundation
import SwiftUI

@main struct BC16App: App {
    init() {
        // .playback: BC-16 is an instrument, so it plays with the ring/silent switch on.
        try? AVAudioSession.sharedInstance().setCategory(.playback, mode: .default)
        try? AVAudioSession.sharedInstance().setActive(true)
    }

    var body: some Scene {
        WindowGroup {
            ZStack {
                Color(red: 0.035, green: 0.035, blue: 0.04).ignoresSafeArea()
                // In landscape the notch is on the left or right: keep the pads clear of it,
                // and use the full height.
                MachineView().ignoresSafeArea(.container, edges: [.top, .bottom])
            }
            .statusBarHidden()
            .persistentSystemOverlays(.hidden)
            .onAppear { UIApplication.shared.isIdleTimerDisabled = true }
        }
    }
}
#endif
