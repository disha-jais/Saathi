# Saathi iPhone app: plan for the finale demo

Goal: Saathi installed on the iPhone as its own app (Xcode debug build), shown on the big screen over HDMI.
Not for the App Store.

How it works: a native Swift app shows Saathi's screens full screen. The Saathi server keeps running on the
Mac; the iPhone reaches it over the same network.

## Steps (one at a time, tested before the next)

- [x] 0. Install Xcode (App Store), open it once and add the iOS platform. Sign in with your Apple ID.
- [x] 1. App shell: icon, splash, full screen, connect screen, dialogs, phone links. (builds with Xcode 27.2)
- [x] 2. Installed on the iPhone 13 mini (iOS 26.7.1).
- [x] 3. Voice: Apple speech recognition works on the phone.
      Missing in the app: the elder's voice recording for the family (the web page has no mic over http).
- [ ] 4. Polish: safe areas, keyboard, haptics on ring and keys, no browser-style behaviour.
- [ ] 5. Rehearse on stage setup: HDMI adapter, iPhone hotspot, a full voice call.

## For the demo day

- Network: venue Wi-Fi often blocks devices from seeing each other. Turn on the iPhone's Personal Hotspot and
  join it from the Mac; the app then reaches the Mac, and the Mac has internet for Saathi's voice.
- Screen: use a wired HDMI adapter for the iPhone (USB-C or Lightning). Do not use macOS "iPhone Mirroring":
  the iPhone's microphone does not work through it, and Saathi needs the mic.
- A free Apple ID signs the app for 7 days: install it again the day before.

## If the app can't connect

- Mac firewall: allow incoming connections for `/opt/anaconda3/bin/python3.13` (set it back to Block after the finale).
- Start the server: `/opt/anaconda3/bin/python3 -m uvicorn --app-dir ~/Downloads/saathi-practice main:app --host 0.0.0.0 --port 8000`
- Address in the app: `Dishas-Laptop.local:8000`
