# BC-16 on iPhone

The whole BC-16, as an app on your iPhone. It works on its own: no laptop, no internet
needed to make beats. It is the same BC-16 as the tablet app (the same
`dist/DJ_Beat_Creator.html`), in an iPhone shell (`ios/BC16`).

## What the iPhone app does

- **Full screen, landscape**, with the screen kept on while it is open. It stays clear of the
  notch.
- **Sound even with the silent switch on**, because BC-16 is an instrument.
- **Your songs, kits and settings stay** on the phone between launches. Deleting the app
  deletes them, so export your songs first.
- **Exports** (WAV, .bc16 songs, kits) are saved in the app's own folder in the Files app
  (On My iPhone > BC-16), and the share sheet opens so you can AirDrop, message or save them
  elsewhere.
- **Loading files**: BC-16's file buttons open the iPhone's file picker.
- **Microphone**: iOS asks the first time BC-16 records. Only BC-16's own page can use it.
- **Links** to web pages (GitHub, a store) open in Safari, never inside the app.
- Online parts (AI, catalogs, licence checks) work when the phone has internet, as on the
  tablet.

## Put it on your iPhone (on the laptop)

You do not need Xcode on the laptop. GitHub's Apple build machine builds the app (unsigned)
each time the code changes, and xtool on the laptop signs it with your own Apple ID and puts it
on the iPhone.

1. **The iPhone cable helper (once):** `sudo apt-get install usbmuxd`
2. **Sign in to xtool (once):** type `xtool auth login`. Choose **1: Password** for a free
   Apple ID. It asks for your Apple ID (the email you sign in to Apple with), your password
   and the code your iPhone shows, and sends them only to Apple. Never type your password on
   the command line. `xtool auth status` then says you are logged in.
3. **Plug the iPhone in**, unlock it and press **Trust**. Turn on Developer Mode
   (Settings > Privacy & Security) if the iPhone asks.
4. **Get the newest build and install it**:
   ```
   gh run download --repo BSAJabo258/dj-beat-creator- --name BC16-ipa --dir ~/apks/iphone
   xtool install --usb ~/apks/iphone/BC16-unsigned.ipa
   ```
   The first time: Settings > General > VPN & Device Management > your Apple ID > Trust.

With a free Apple ID the app runs for 7 days. Then plug the phone in and run step 4 again.
Your songs stay.

## For whoever changes the code

- `ios/BC16/Sources/BC16Core/AppFiles.swift`: the rules (the page's own address
  `bc16://app/index.html`, which links stay, which open in Safari, who may record, safe export
  names). Tested with `swift test` (runs on Linux too).
- `ios/BC16/Sources/BC16`: the SwiftUI and WebKit shell.
- `.github/workflows/ios.yml` runs the tests on a Mac and compiles the app for the iPhone
  simulator.
