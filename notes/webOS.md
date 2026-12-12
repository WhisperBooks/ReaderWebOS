# webOS TV - what a reader there has to know (2026-12-12)

Written with ReaderWebOS's zip 01. Nothing here is from memory: each
point is from LG's own developer pages (webostv.developer.lge.com, read
2026-12-12 - "Sources" at the end), from a third party (said so), or
seen in this repository's own checks (said so). What only the TV can
say is marked TO PROBE - zip 01's probe asks it. Epubunum's
notes/OtherPlatforms.md (sections 3, 5 - 7) is the plan this follows;
keep the two in step.

## 1. What an app is

- A WEB APP: HTML, CSS, JavaScript and `appinfo.json`, packaged as an
  .ipk (`ares-package`). Packaged apps run from the TV's own files (the
  file scheme); a "hosted" app is a package that only points at a web
  address. This reader is packaged: it must work with no web server.
- THE ENGINE is Chromium, fixed for a TV's life (LG's table): webOS TV
  26 (2026) Chromium 132; 25 (2025) 120; 24 (2024) 108; 23 (2023) 94;
  22 (2022) 87; 6.x (2021) 79; 5.x (2020) 68; 4.x (2018 - 2019) 53; 3.x
  (2016 - 2017) 38; 2.x and 1.x WebKit. The TV's version: Settings >
  General > TV Information, or `sdkVersion` of getSystemInfo (4). The
  oldest TV supported decides the JavaScript the bundle may hold - the
  probe is ES5 and says what the TV's engine takes.
- Packaged apps (file scheme) have NO COOKIES (LG's Web API and Web
  Engine page). localStorage: TO PROBE (kept between starts? across an
  install over the old one?).
- MODULE SCRIPTS (`<script type="module">`) of a packaged app are
  refused (a third party, LG's developer forum: the app's origin is
  "file://<app id>-webos" on a webOS 6 emulator, its script files are
  file:///..., and the engine calls that cross-origin). Classic scripts
  load. So: plain scripts, or ONE bundled file.
- RESOLUTION: appinfo.json's `resolution` is "1920x1080" (default) or
  "1280x720"; UHD is not offered to web apps.

## 2. appinfo.json (LG's reference page)

- Needed: `id` (lower case letters, digits, '-' and '.'; reverse DNS;
  never beginning com.palm, com.webos, com.lge, com.palmdts; cannot be
  changed once published), `title`, `type` ("web"), `main`, `icon` (80
  x 80 PNG), `version` (three numbers, no leading zeros: 0.0.N fits).
- Used here too: `largeIcon` (130 x 130), `iconColor`, `vendor`,
  `appDescription` (60 characters at most), `resolution`,
  `disableBackHistoryAPI` (3), `requiredACG` (4).
- For later: `splashBackground` (1920 x 1080 PNG while loading);
  `screenSaverProperties.preferredType` 2 (the screen saver's wait made
  30 minutes, the picture dimmed gradually) - a reader shows a still
  page while it reads aloud: TO PROBE when the screen saver comes
  without it; `accessibility.supportsAudioGuidance`; `handlesRelaunch`.
- The store's own icon is 400 x 400, uploaded apart.

## 3. The remote

- Keys arrive as `keydown` (LG's Magic Remote page): Left 37, Up 38,
  Right 39, Down 40, OK 13, Back 461; the colour keys 403 - 406 (on
  some remotes only); a conventional remote has Play 415, Pause 19,
  Fast-forward 417, Rewind 412, Stop 413 - THE MAGIC REMOTE HAS NO
  MEDIA KEYS (LG: "which do not exist on Magic Remote"). So Play /
  Pause must also be on the screen or on OK. `event.key` is not to be
  relied on (a third party, LG's forum: "Unidentified" for 461 and the
  media keys). Which keys the owner's remote sends: TO PROBE.
- THE POINTER: the Magic Remote moves a cursor like a mouse (mouse
  events, a wheel); the event `cursorStateChange` (detail.visibility)
  says when it shows and hides. Every screen must work by the 5-way
  keys AND by the pointer.
- BACK (LG's Back Button page): by default the platform walks the
  page's history; with `"disableBackHistoryAPI": true` the app gets key
  461 and decides. LG's rule for the app's first page: webOS TV 6.0 and
  later show an exit pop-up, 5.0 and earlier go to Home -
  `webOS.platformBack()` (webOSTV.js) does whichever the TV wants; an
  app with a pop-up of its own ends with `window.close()`. THE
  READERS' RULE ("Back never leaves the app; the menu's Exit does")
  AND LG'S DIFFER - the owner's to decide before the store (LG's
  checklist to read then). A third party (LG's forum): 461 did not
  arrive on some 2022 models - TO PROBE.

## 4. The TV's own services (Luna)

- Called through a bridge object every web app has (what LG's
  webOSTV.js library wraps); the probe calls the bridge itself, so no
  library file is shipped - TO PROBE that it answers so.
- `luna://com.webos.service.tv.systemproperty` getSystemInfo, keys
  modelName, firmwareVersion, sdkVersion (the webOS TV version), UHD.
- `luna://com.palm.connectionmanager` getStatus: wired and wifi, each
  with its state and ipAddress - THE TV'S OWN ADDRESS, which a web page
  cannot otherwise know: "Look on this network" needs it.
- ACG (LG's Access Control Group page): appinfo.json's `requiredACG`
  names the groups of the services an app calls - not supported on
  webOS TV 25 and earlier, supported on 26, REQUIRED from 27 (an empty
  list for an app that calls none). Here: `network.query`
  (connectionmanager getStatus), `systemconfig.query` (getSystemInfo).

## 5. The network

- NO UDP AND NO BONJOUR in a web page: BookManager is found by asking
  addresses for `GET /info` - "Look on this network" (Link-protocol
  4.5) from the TV's own address (4), or an address typed.
- A WEB APP CANNOT LISTEN: pairing is the reader asking the server
  (Link-protocol 6a, the Vega reader's way) - the 6-digit code shown by
  BookManager (bookmanagerd: its admin program or its panel), typed on
  the TV. Later the link site's code (6b).
- CORS: "webOS TV follows the CORS standard" and only the SERVER
  controls access (LG's FAQ). A page may read another origin's answer
  only when the answer carries `Access-Control-Allow-Origin`; a call
  with headers of its own (link 2's X-Link-Id, -Session, -Nonce,
  -Proof; X-Link-Client; Range on older engines) is first asked about
  with an `OPTIONS` call (the preflight), which the server must answer
  too; an answer's own headers (X-Link-Size, X-Link-Offset,
  Content-Range) are hidden unless `Access-Control-Expose-Headers`
  names them. NEITHER BOOK SERVER ANSWERS ANY OF IT TODAY (seen here:
  bookmanagerd 72's answers carry no such header; Chrome 158 from a
  file page refuses to read its /info, and with the checks switched off
  the whole probe runs). Whether an LG TV's packaged app is held to it
  as a browser is, and which `Origin` it sends ("file://", "null",
  "file://<app id>-webos"): TO PROBE - the first thing zip 01 says.
  (LG's staff on its forum, to the same question: a packaged app "does
  not have a CORS origin ... to execute HTTP requests, please use a
  hosted web app" - a page served from one fixed web address. Not a way
  here: BookManager's address is each home's own.)
- A MEDIA ELEMENT'S OWN REQUEST is not such a call: `<audio src=...>`
  plays another origin's sound without CORS (seen in Chrome here). On
  the TV the platform's player fetches it: TO PROBE (does /slice play,
  seek, at which speeds).
- ONE MEDIA ELEMENT AT A TIME (LG's FAQ, as Epubunum's
  notes/OtherPlatforms.md 3 has it - not read again for this note: two
  at once are not supported). The reader has one.
- Plain http to an address on the home network from a file page: no
  "mixed content" rule applies (the page is not https). TO PROBE all
  the same.

## 6. Tools and Developer Mode

- `npm install -g @webos-tools/cli` (LG's webOS CLI Installation page;
  the older "webOS TV CLI" is deprecated since 2024-03): ares-package,
  ares-install, ares-launch, ares-inspect, ares-setup-device,
  ares-novacom, ares-device. Seen here: version 3.2.6 packaged this app
  (Node 22).
- Developer Mode: README.md has the steps (LG's "App Testing with
  Developer Mode App"). Port 9922, user `prisoner`, a key fetched with
  the passphrase the app shows. The session is for a limited time
  (EXTEND while some is left); it goes off - and the apps installed
  with it go - when it has run out and the TV restarts, or after ten
  restarts off the network.
- `ares-inspect --app ID --open`: Chrome's inspector on the running
  app - its console has the engine's own words for a refused call.

## 7. What the servers owe a web reader

Epubunum's notes/OtherPlatforms.md, section 6, has it: BookManager
(both of them) answers CORS and `OPTIONS`; the Public library's bucket
gets a CORS policy; the web's /slice already allows it. WHAT TO ALLOW
(every origin, or only a packaged app's) is the owner's to decide,
with the `Origin` the TV really sends in hand - the probe's log.
The link site (code-only linking, 6b) is called by https from the
page too: its api owes the same.

## 8. Sources

LG webOS TV developer site (webostv.developer.lge.com), read
2026-12-12: Web API and Web Engine; appinfo.json (References); CLI
Installation, CLI Introduction, CLI Developer Guide; App Testing with
Developer Mode App; Magic Remote; Back Button; System UI Visibility
and webOS Events (cursorStateChange); Connection Manager; TV Device
Information; Access Control Group (ACG); the FAQ (CORS). Third parties
(NOT LG - to be confirmed by the probe): LG's developer forum (module
scripts under the file origin; `event.key` "Unidentified"; Back 461 on
some 2022 models; packaged apps and CORS).
