# Store prep (free, no accounts yet)

Prep for Google Play internal testing and Apple TestFlight. Plan: SharePoint Reference/20261211_app-store-test-builds-plan_R1.md.
Nothing here costs money or needs a store account. Gary approves any spending.

| Folder | What |
| --- | --- |
| scrap-rocket/ | Store art and listing draft: 512 icon, 1024x500 feature graphic, Play screenshots (1075x2150), iPhone 6.7" screenshots (1290x2796), listing.md |
| ios/ | iPhone app shell (Capacitor). `bash build-www.sh scrap-rocket` copies the game in so it plays offline. Built on GitHub's free Mac runners by the "iPhone test build" workflow (start by hand). |

Also in this change: /privacy/ page (both stores need one) and store-safe "maskable" icons in each game's manifest.

## Still to do when the accounts exist
- Android (after the $25 Play account): make the package with PWABuilder (pwabuilder.com, free) from https://games.hartwigbrands.com/scrap-rocket/, keep the signing key private (never in this public repo), add its fingerprint to /.well-known/assetlinks.json, upload to Play internal testing.
- iPhone (after the $99 Apple account): add signing secrets to GitHub, extend the workflow to upload to TestFlight, add the app icon and a couple of native touches (haptics on launch and merges, Game Center best flight) so Apple's review doesn't see it as "just a website".
