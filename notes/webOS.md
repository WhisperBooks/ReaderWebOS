# webOS TV - what a reader there has to know (2026-12-12)

Written with ReaderWebOS's zip 01; zip 02 added what the owner's TV
said (section 9, and "SEEN" in the sections it answers). Nothing here
is from memory: each point is from LG's own developer pages
(webostv.developer.lge.com, read 2026-12-12 - "Sources" at the end),
from a third party (said so), seen in this repository's own checks
(said so), or SEEN on the owner's TV by the probe's log. What only a TV
can say and none has said yet is marked TO PROBE. Epubunum's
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
  probe is ES5 and says what the TV's engine takes. THE TABLE'S YEAR IS
  NOT A TV'S ENGINE FOR LIFE: SEEN - a 2023 model answers Chromium 108,
  the table's 2024 row, and `sdkVersion` 9.2.2 (9). Go by the engine
  line of the TV's own log.
- Packaged apps (file scheme) have NO COOKIES (LG's Web API and Web
  Engine page). localStorage: SEEN to keep values within a run; kept
  between starts, and across an install over the old one: TO PROBE (the
  log's "this is launch N").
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
  media keys). SEEN: OK is 13 (key "Enter"). The rest of the owner's
  remote: TO PROBE.
- THE POINTER: the Magic Remote moves a cursor like a mouse (mouse
  events, a wheel); the event `cursorStateChange` (detail.visibility)
  says when it shows and hides. Every screen must work by the 5-way
  keys AND by the pointer. SEEN: showing and hiding ALSO arrive as
  keydown 1536 and 1537 (LG's page gives those for webOS TV 1.x only) -
  never to be taken for keys; a click arrives as a mouse click, button
  0; the wheel as `wheel` (deltaY 53 a notch).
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
  webOSTV.js library wraps); the probe calls the bridge itself
  (`new WebOSServiceBridge()`, else `PalmServiceBridge`;
  `onservicecallback`; `call(uri, JSON)`), so no library file is
  shipped. SEEN: both calls below answered so, within 0.2 s of the
  start.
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
  SEEN: the field does not trouble a TV that knows nothing of it.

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
  bookmanagerd 72's answers carry no such header and its answer to an
  `OPTIONS` call is 401; Chrome 158 from a file page refuses to read
  its /info, and with the checks switched off the whole probe runs).
  SEEN (9): THE OWNER'S TV HOLDS A PACKAGED APP TO NONE OF IT - plain
  GET and POST read, calls with the link's own headers read (from
  servers that would have refused the preflight), an answer's own
  headers read. Its page's origin is "file://<app id>-webos". OTHER
  webOS VERSIONS, AND AN APP INSTALLED FROM THE STORE RATHER THAN BY
  DEVELOPER MODE: TO PROBE - LG's FAQ still says CORS is followed.
  (LG's staff on its forum, to the same question: a packaged app "does
  not have a CORS origin ... to execute HTTP requests, please use a
  hosted web app" - a page served from one fixed web address. Not a way
  here: BookManager's address is each home's own.)
- A MEDIA ELEMENT'S OWN REQUEST is not such a call: `<audio src=...>`
  plays another origin's sound without CORS (seen in Chrome here).
  SEEN on the TV: /slice by plain http plays, seeks, and plays at
  1.25, 1.5 and 0.75 (9).
- ONE MEDIA ELEMENT AT A TIME (LG's FAQ, as Epubunum's
  notes/OtherPlatforms.md 3 has it - not read again for this note: two
  at once are not supported). The reader has one.
- Plain http to an address on the home network from a file page: no
  "mixed content" rule applies (the page is not https). SEEN: it works.

## 6. Tools and Developer Mode

- `npm install -g @webos-tools/cli` (LG's webOS CLI Installation page;
  the older "webOS TV CLI" is deprecated since 2024-03): ares-package,
  ares-install, ares-launch, ares-inspect, ares-setup-device,
  ares-novacom, ares-device. NODE 20 OR LATER: LG's page names Node
  14.15.1 - 16.20.2, but version 3.2.6's own package.json says
  `"node": ">=20.0.0"` (read in the package). Seen: 3.2.6 packaged this
  app here (Node 22, Linux); the owner's Windows, Node 22.24: set up
  the TV, fetched its key, installed, started and inspected the app.
  Windows PowerShell blocks npm's and the tools' scripts until its
  execution policy allows them (README).
- Developer Mode: README.md has the steps (LG's "App Testing with
  Developer Mode App"). Port 9922, user `prisoner`, a key fetched with
  the passphrase the app shows. The session is for a limited time
  (EXTEND while some is left); it goes off - and the apps installed
  with it go - when it has run out and the TV restarts, or after ten
  restarts off the network. THE KEY SERVER hands the key out on port
  9991 (a third party: the webOS homebrew project's notes). SEEN: with
  Key Server off, 9991 is closed while 9922 answers, and
  `ares-novacom --getkey` says only "Failed to get ssh private key".
- `ares-inspect --app ID --open`: Chrome's inspector on the running
  app - its console has the engine's own words for a refused call.
  SEEN: the page shows the TV's screen beside the inspector; keys
  typed into it reach the app as keydown (the PC's Alt as 18).

## 7. What the servers owe a web reader

FOR THE OWNER'S TV: NOTHING (9) - bookmanagerd as it is serves this
reader. Epubunum's notes/OtherPlatforms.md, section 6, has what a TV
that DID hold the page to CORS would need: BookManager (both of them)
answering CORS and `OPTIONS`, a CORS policy on the Public library's
bucket, the same of the link site's api (code-only linking, 6b). Not
to be built until a TV asks for it - an LG of another year, or a
Samsung (Tizen: OtherPlatforms 4 expects CORS there). If it comes:
what to allow is the owner's to decide; the origin to allow for LG is
"file://<app id>-webos".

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

## 9. SEEN on the owner's TV (2026-12-12, the probe 0.0.1)

An LG 43QNED756RA (a 2023 set: board M23, firmware 23.25.55), by cable
and Wi-Fi at once; the servers three bookmanagerd (builds 46, 50, 66 -
none answers CORS) and, while it ran, Creator. From the probe's log:

- THE ENGINE: "Mozilla/5.0 (Web0S; Linux/SmartTV) AppleWebKit/537.36
  (KHTML, like Gecko) Chrome/108.0.5359.211 Safari/537.36
  WebAppManager". `sdkVersion` 9.2.2. It takes let / arrow functions,
  async / await, `?.` and `??`, class fields; has Promise, fetch,
  crypto.subtle, TextDecoder, MediaSource, WebAssembly; CSS flex, grid
  and variables.
- THE PAGE: file:///media/developer/apps/usr/palm/applications/<app
  id>/index.html; `location.origin` "file://<app id>-webos";
  document.domain "". Window 1920 x 1080 at devicePixelRatio 2 (the
  panel is 3840 x 2160).
- window.PalmSystem AND window.webOSSystem, PalmServiceBridge AND
  WebOSServiceBridge are all there. The system object's `identifier`
  is the app id, `country` a JSON text ("country": "GBR"), `locale`
  "en-GB", `deviceInfo` a JSON text (modelName, panelType,
  platformVersion "23.25.55" and its three parts, screenWidth /
  Height), `launchParams` a JSON text.
- AT THE START: `visibilitychange` (shown) and `webkitvisibilitychange`
  at 0.25 s; the event `webOSLaunch` with its detail at 0.3 s.
- LUNA: getSystemInfo and connectionmanager's getStatus answered (the
  model; wired AND wifi "connected", each with its ipAddress).
- THE LOOK (254 addresses, 32 at a time, 1.5 s each): 11.2 s. A server
  with two addresses is found at both. Creator answers /info on the
  same port with "app":"EpubBuilder" (the probe 0.0.1 listed it - 0.0.2
  does not).
- NO CROSS-ORIGIN RULE BIT: /info read (GET, nothing of ours), /pair
  and /pair/confirm read (POST), /books and /book with X-Link-Id,
  -Session, -Nonce, -Proof and X-Link-Client read, X-Link-Size and
  X-Link-Offset read from the answer.
- THE LINK: paired by the code (shown on the server's panel, typed on
  the probe's pad by the pointer), the pairing proved in 37 ms, /books
  in 37 ms, a 512 KiB block in 256 ms (the server a Pi Zero 2 W), a 758
  MB book's directory (142 files) in one read, 91 ms.
- THE SOUND, one <audio>, its src the signed /slice address (http, a
  752 MB .m4b stored in the book, 13.8 hours): loadstart after 0.3 s,
  "stalled" at 3 s, loadedmetadata and the first sound after 5.4 s -
  the duration right, seekable its whole length. Why 5.4 s is NOT
  KNOWN: where that file's index lies was not asked (0.0.2 asks).
  timeupdate every 200 ms. Speeds: 1 -> 1.00, 1.25 -> 1.26, 1.5 ->
  1.51, 0.75 -> 0.75 of real time (whether the voice keeps its pitch:
  not said). A seek to the middle: "seeked" after 0.44 s, sound again
  after 1.2 s; back to 10 s: 0.05 s and 0.8 s. "waiting" once after
  each seek and once at a change of speed. Paused, the clock stands.
- THE REMOTE so far: OK 13; the pointer (3). Arrows, Back, the others:
  not pressed yet.
- NO SCREEN SAVER in seven minutes without a key (the owner).

