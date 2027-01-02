#!/usr/bin/env bash
# Build Odin.app (Apple Silicon) and package it as a drag-to-install DMG.
# Usage: ./macos/build-dmg.sh [version]   →  dist/Odin-<version>-AppleSilicon.dmg
set -euo pipefail
VERSION="${1:-1.0.0}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
OUT="$ROOT/dist"
APP="$OUT/Odin.app"
rm -rf "$OUT" && mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources/web"

swiftc -O -target arm64-apple-macos12.0 -framework Cocoa -framework WebKit \
  "$ROOT/macos/main.swift" -o "$APP/Contents/MacOS/Odin"

# Bundled offline copy of the web app (used only when there is no internet).
for f in index.html styles.css app.js world-map.js data.js config.js manifest.json snapshot.json fmi-db.json mahsa-ir.json icon.svg icon-192.png icon-512.png apple-touch-icon.png; do
  cp "$ROOT/$f" "$APP/Contents/Resources/web/"
done
cp -R "$ROOT/assets" "$APP/Contents/Resources/web/"

# App icon from icon-512.png
ICONSET="$OUT/Odin.iconset"; mkdir -p "$ICONSET"
for s in 16 32 128 256 512; do
  sips -z $s $s "$ROOT/icon-512.png" --out "$ICONSET/icon_${s}x${s}.png" >/dev/null
  d=$((s*2)); [ $d -le 512 ] && sips -z $d $d "$ROOT/icon-512.png" --out "$ICONSET/icon_${s}x${s}@2x.png" >/dev/null
done
cp "$ROOT/icon-512.png" "$ICONSET/icon_256x256@2x.png"
cp "$ROOT/icon-512.png" "$ICONSET/icon_512x512.png"
iconutil -c icns "$ICONSET" -o "$APP/Contents/Resources/Odin.icns"
rm -rf "$ICONSET"

cat > "$APP/Contents/Info.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>CFBundleName</key><string>Odin</string>
  <key>CFBundleDisplayName</key><string>Odin</string>
  <key>CFBundleIdentifier</key><string>io.github.alexjmoore83-spec.odin</string>
  <key>CFBundleVersion</key><string>${VERSION}</string>
  <key>CFBundleShortVersionString</key><string>${VERSION}</string>
  <key>CFBundleExecutable</key><string>Odin</string>
  <key>CFBundleIconFile</key><string>Odin</string>
  <key>CFBundlePackageType</key><string>APPL</string>
  <key>LSMinimumSystemVersion</key><string>12.0</string>
  <key>LSApplicationCategoryType</key><string>public.app-category.news</string>
  <key>NSHighResolutionCapable</key><true/>
  <key>NSLocationWhenInUseUsageDescription</key><string>Odin uses your location only to show local weather, air quality and alerts. It is never uploaded anywhere except the free weather service.</string>
  <key>NSHumanReadableCopyright</key><string>Alex @ 2026™ · Odin — Global Watch</string>
  <key>NSAppTransportSecurity</key><dict><key>NSAllowsArbitraryLoadsInWebContent</key><true/></dict>
</dict></plist>
PLIST

# Ad-hoc signature (free; no Apple Developer account).
codesign --force --deep --sign - "$APP"

STAGE="$OUT/dmg"; mkdir -p "$STAGE"
cp -R "$APP" "$STAGE/"
ln -s /Applications "$STAGE/Applications"
cat > "$STAGE/READ ME FIRST.txt" <<TXT
Odin — Global Watch (Apple Silicon)

1. Drag Odin into the Applications folder.
2. First launch only: right-click Odin in Applications → Open → Open.
   (macOS asks because Odin is a free app that isn't notarized by Apple.)
   On newer macOS: System Settings → Privacy & Security → "Open Anyway".
   Or in Terminal:  xattr -dr com.apple.quarantine /Applications/Odin.app
3. Done. Odin loads live data automatically and works offline with a built-in copy.

Free, no account, no tracking. https://github.com/alexjmoore83-spec/odin
Alex @ 2026™
TXT
DMG="$OUT/Odin-${VERSION}-AppleSilicon.dmg"
hdiutil create -volname "Odin" -srcfolder "$STAGE" -ov -format UDZO "$DMG" >/dev/null
rm -rf "$STAGE"
echo "Built $DMG ($(du -h "$DMG" | cut -f1))"
