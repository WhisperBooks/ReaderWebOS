# webOS TV - what a reader there has to know (2026-12-12)

Written with ReaderWebOS's zip 01; zips 02 - 06 added what the owner's
TV said (sections 9 - 9d, and "SEEN" in the sections it answers); zip
07 what its book reading asks of a TV, and what the TV said (9e); zip
08 what its covers ask, and what the TV said (9f); zip 09 what its
page asks, and what the TV said (9g); zip 11 what its sound asks, and what the TV said (9h); zip 12 a
headset's button (9i); a night's reading and the screen saver (9j); zip
14's tries at it (9k). Nothing here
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
  Engine page). localStorage: SEEN to keep what is put there between
  starts AND across an install over the old one (the reader's id and a
  pairing were still there in 0.0.2, "launch 3").
- MODULE SCRIPTS (`<script type="module">`) of a packaged app are
  refused (a third party, LG's developer forum: the app's origin is
  "file://<app id>-webos" on a webOS 6 emulator, its script files are
  file:///..., and the engine calls that cross-origin). Classic scripts
  load. So: plain scripts, or ONE bundled file.
- THE READER'S SCRIPT (zip 04; the owner 22:08: "that base sounds
  good") is ONE classic script bundled by esbuild from TypeScript, its
  target "chrome68": webOS TV 5.x, 2020, and later (Epubunum's
  OtherPlatforms 5 had guessed that floor). esbuild writes the
  LANGUAGE down for that engine (a?.b, ??, class fields ...), NOT what
  the engine lacks: so nothing of `src/` calls Array.flat, Promise
  .allSettled, globalThis, matchAll / replaceAll, .at(),
  structuredClone, Object.fromEntries; and the CSS has no `gap` on a
  flex box, no `inset`, no `aspect-ratio`, no clamp() / min() / max(),
  no :focus-visible. tools/check.js looks for each. ONLY CHROMIUM 108
  HAS RUN IT: an older TV is TO PROBE.
- A ZIP'S DEFLATE IS INFLATED BY THE READER'S OWN CODE (src/Inflate.ts,
  ReaderVega's): the engine's own DecompressionStream is Chromium 80
  and later, and its "deflate-raw" - what a ZIP entry is - only 103
  and later (third parties: Chrome's developer blog on the Compression
  Streams API; caniuse's table from MDN's data - read 2026-12-13). The
  owner's TV (108) has it; the floor (68) has not, so it is not used
  and tools/check.js looks for its name.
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
  media keys). SEEN (the owner's remote, with pointer and wheel): Up
  38, Down 40, Left 37, Right 39 (`key` "ArrowUp" ...), OK 13 ("Enter"),
  Back 461 (`key` "GoBack", `code` ""); and 33 (`key` "PageUp", `code`
  "") - the owner, 22:25: "PgUp was me trying to adjust volume with
  wrong key": a key beside the volume's; which, he has not said, and
  its pair (34?) has not been seen. The reader's list takes 33 and 34
  as a screenful up and down. No media or colour key has reached the
  page; a held key's repeat has not been seen yet.
- THE POINTER: the Magic Remote moves a cursor like a mouse (mouse
  events, a wheel); the event `cursorStateChange` (detail.visibility)
  says when it shows and hides. Every screen must work by the 5-way
  keys AND by the pointer. SEEN: showing and hiding ALSO arrive as
  keydown 1536 and 1537 (LG's page gives those for webOS TV 1.x only) -
  never to be taken for keys; a click arrives as mousedown, mouseup and
  click, button 0; the wheel as `wheel` (deltaY 53 a notch). A click
  0.35 s after the pointer showed came at 960, 540 - the screen's
  middle: where the pointer first stands.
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
  SEEN on the TV: /slice by plain http plays and seeks (9).
- SPEED: `playbackRate` IS TAKEN AND THE CLOCK RUNS AT IT - BUT THE
  SOUND IS SILENT at any speed but 1 on the owner's TV (9b). LG's
  developer forum says the same of every packaged app: the TV's own
  ("native") player takes playbackRate, "but the sound is not supported
  in this case" - not a way to set a playing speed; "That's the TV app
  spec"; a poster adds that the same page in the TV's browser does
  change speed with sound (threads 564, of 2022 - 2023, and 3150, of
  2023; the answers are one account's, speaking as LG - "we" - but not
  marked as staff on the page). A READER ON LG CANNOT SET ITS READING
  SPEED BY playbackRate. What else might - TO PROBE, none tried:
  `preservesPitch = false`; a `<video>` element; Media Source
  Extensions (the probe: "MediaSource yes"); the sound decoded by the
  page and played through Web Audio (the page then stretches it
  itself).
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
some 2022 models; packaged apps and CORS; playbackRate without sound -
forum.webostv.developer.lge.com/t/mediaelement-playbackrate-not-working/564
and /t/lg-webos-tv-playback-speed-problem/3150, read 2026-12-12 after
the owner's TV had said it). For zip 07, read 2026-12-13 (NOT LG, and
of Chromium, not of a TV): developer.chrome.com/blog/compression-
streams-api ("supported from Chromium 80"); caniuse.com's
DecompressionStream "deflate-raw" row (103).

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
  1.51, 0.75 -> 0.75 of real time BY THE CLOCK - AND SILENT (9b: the
  owner's "keeps cutting out" of this run was that, not the seeks). A seek to the middle: "seeked" after 0.44 s, sound again
  after 1.2 s; back to 10 s: 0.05 s and 0.8 s. "waiting" once after
  each seek and once at a change of speed. Paused, the clock stands.
- THE REMOTE so far: OK 13; the pointer (3). Arrows, Back, the others:
  not pressed yet.
- NO SCREEN SAVER in seven minutes without a key (the owner).

### 9a. The probe 0.0.2 (19:24), installed over 0.0.1

- WHAT IS KEPT STAYS: "launch 3", the same reader id, the server's row
  "PAIRED" - proved at once, no code. (`document.domain` now read
  "<app id>-webos"; at the first launch "".)
- HIDDEN AND SHOWN: `visibilitychange` (hidden) when the app was left,
  22 s later `visibilitychange` (shown) and the event `webOSRelaunch`
  with its detail. A timer due while hidden ran only when the page was
  shown again: THE PAGE STANDS STILL WHILE HIDDEN.
- THE CLOCK BETWEEN timeupdates: currentTime read every 20 ms for 3 s
  changed 15 times, its largest step 201 ms. THE ELEMENT'S TIME MOVES
  IN 0.2 s STEPS and no finer: a reader that lights words must reckon
  the time between two steps itself (the last step's time + the time
  gone since x the speed), and take each new step as the correction.
- THE SOUND'S INDEX: the .m4b of the book played (494 MB) has its index
  (moov) at its END; first sound after 3.6 s ("stalled" at 3 s again;
  5.4 s for the 752 MB one of 0.0.1 - where its index is was not
  asked). No sound with its index first has been played from
  BookManager yet: that the index is what is waited for is likely, not
  shown.
- Speeds again: 1.25 gave 1.2 over a window with one "waiting" in it;
  1.5 -> 1.51, 0.75 -> 0.75. A seek to the middle: 0.24 s to "seeked",
  1.0 s to the sound; back: 0.08 s, 0.9 s. The owner's ear, of the
  whole test: "The sound briefly started then stopped for a while and
  continued normally" - read then as the test's seeks; IT WAS THE
  TEST'S 20 s OF SPEEDS, SILENT (9b).
- A BOOK STILL BEING COPIED ONTO THE SERVER IS LISTED, with its size so
  far, and is "not a ZIP (no end record)" - taken to be that: the owner
  was copying books to that server, and the one refused was the
  smallest of nine at 414 MB. (0.0.2 stopped there instead of going on
  to the next book - 0.0.3 goes on.) A reader must pass such a book
  over quietly; whether a server should list it at all is
  fpcBookManager's question.
- THE PUBLIC LIBRARY: its list read by https (0.46 s), a Range read
  206 with Content-Range read, the book's directory in one read (0.17
  s), its sound's index at the START. ITS SOUND: the player's error 4
  ("Format error") after 0.3 s - because the address the probe used,
  the Worker's workers.dev one, IS OFF: it answers 404 "error code:
  1042" (asked from the workspace the same evening). Cloudflare's own
  pages: that code is what a workers.dev address with no Worker behind
  it gives, and a `routes` line in wrangler.toml switches the
  workers.dev address off at the next deploy unless `workers_dev =
  true` says otherwise - Epubunum's zip 545 added that line. At the
  route, https://public.libunum.com/slice, the same call answers 206,
  audio/mp4, the right Content-Range, bytes beginning "ftyp" (asked
  from the workspace; Chrome there played it, first sound after 1.6
  s). 0.0.3 uses the route: on the TV, TO PROBE.
- The log reached the PC by "Send the log to a computer" (a Node
  listener there): plain http POST from the page, answer read.

### 9b. The probe 0.0.3 (22:15): the Public sound; SPEED IS SILENT

- THE PUBLIC LIBRARY'S SOUND PLAYS by the route
  (https://public.libunum.com/slice): loadstart after 0.18 s, the first
  sound after 1.1 s (a 26 MB sound of 56 minutes, its index at its
  start), seekable its whole length; seeks to the middle and back: the
  sound again after 1.2 s and 1.0 s. The clock in 0.2 s steps there
  too.
- SPEED IS SILENT. The owner, 22:25: "Speed didn't work"; 22:26: "Speed
  stoppped playback". The log of those presses: "speed 1.25 now
  (playbackRate reads 1.25)", then 1.5, then 0.75, the clock going on
  at each (12.8 s of sound in 9.3 s at 1.5) - no pause, no error, no
  "stalled" - until he chose Stop. So the player ran at the speed and
  gave no sound. The same in the test of every run: its 20 s at 1.25,
  1.5 and 0.75 are what he heard as "keeps cutting out" (0.0.1) and
  "stopped for a while" (0.0.2), the sound back when the test returns
  to 1. Whether it comes back at once when a speed returns to 1 from
  the row: not tried. LG's forum agrees (5). The pitch question is
  gone with it.
- A CHANGE OF SPEED COSTS A MOMENT besides: from the row's lines the
  clock moved 3.38 s in 3.39 s at "1.25" and 12.79 s in 9.32 s at
  "1.5" - each about 0.7 s short of the speed asked, where the test's
  windows (begun 1.5 s after a change) measure the speeds exact. From
  BookManager a "waiting" follows each change. Reckoned from two
  lines, not measured.
- THE FIRST SOUND FROM BOOKMANAGER GROWS WITH THE SOUND (the Pi Zero 2
  W, the index at the END each time, "stalled" 3 s after loadstart each
  time): 4.3 s for a 453 MB sound of 8.3 hours, 11.2 s for an 856 MB
  one of 15.7 hours (0.0.2: 3.6 s for 494 MB; 0.0.1: 5.4 s for 752 MB
  of 13.8 hours). Longer sound, larger index, longer wait - the index
  itself was not measured, and no sound with its index first has been
  played from BookManager yet. The Public one, index first: 1.1 s.
  ELEVEN SECONDS OF NOTHING is what a reader's first Play of a long
  book is today: the reader must say it is getting the sound, and the
  index first (Creator's to write) is worth asking for.
- A /book block of 512 KiB from the Zero: 0.35 s twice (1.4 MB/s; 0.26
  s in 0.0.1). Whether books were still being copied onto it then is
  not known.
- KEY 33 ("PageUp") twice - a wrong key for the volume (3). Up 38,
  Right 39, Back 461 again; the pointer shown and hidden as before.
- THE BOOKS NOT WHOLE of 9a were failed transfers: the owner, 19:58 -
  20:02: "actually, Filezilla Pro says they failed", "I used sftp"
  (fpcBookManager's notes/books-not-whole.md has it all). This run
  opened two whole books; the server listed nine.
- USING THE PROBE - the owner, 22:21: "God, that was horrible to use".
  What he named (22:25): the speed that stopped the sound, and "Your
  log instructions make it stay waiting for log before we try
  launching it" - the listener held the window the launch was to be
  typed in. The log adds 24 presses of Down in four minutes, and the
  40 s test taking the sound over at every book chosen. Zip 04: the
  reader is the app, the probe a row of its menu; ONE command builds,
  installs, starts and then shows the log, which the reader sends by
  itself.

### 9c. The reader 0.0.4 (22:38), its first log (reader.txt)

- THE BUNDLE RUNS on the TV (Chromium 108): no script error in 7
  minutes. TypeScript by esbuild, one classic script - as built.
- THE LOG CAME BY ITSELF: "the computer ... has it" 0.06 s after the
  start - the address typed into the probe was taken over, and `npm run
  tv` on Windows listens and runs LG's tools in one window. (Sent once
  more from the menu at 59 s: that begins the file anew with the whole
  log, so nothing is lost.)
- THE PROBE'S PAIRING STAYED: "1 kept, 1 of them paired"; the look
  found where that server is after 6.6 s, it PROVED 0.11 s later and
  listed its 9 books 0.06 s after that - no code. The line "pairing(s)
  taken from the probe" is not in this log: the reader's own key was
  there already, so this was not 0.0.4's first load on the TV (why:
  not known - a start before it, or the TV loading the page twice).
- THE LOOK: 253 addresses in 11 s; two more BookManagers found, each
  answering at two addresses (said once each); Creator, running, not
  listed.
- THE REMOTE: Up 38, Right 39, OK 13, Left 37, Down 40 came; books
  were chosen (their box opened) - by OK or by the pointer, the log
  does not say which (a click is not logged).
- A CODE WAS ASKED OF A SECOND SERVER TWICE (252 s, 290 s) and none
  was sent: the server gave one each time (no "shows no code"), the
  pad opened, no six digits were sent. The owner, 22:49: "Couldn't
  connect to [that server]" (its name left out here). By the log
  the TV reached it (it answered /pair both times). 22:52: "Waiting for code but didn't show on
  fpcBVookManager Admin" - so the TV's side was right (the pad
  waiting), and the code did not show where bookmanagerd shows it (its
  admin program's Devices tab, or its panel). That server is build 50;
  fpcBookManager's CLAUDE.md, delivery 65: the admin program of 65 and
  later REFUSES a server before 65 (the code crosses sealed since
  then). That server's own log (22:57) has the one line "pairing: LG
  TV (webOS) at ... asks for a code - it is shown in the admin
  program" at 22:43:02: IT MADE THE CODE. The admin program listed the
  server (22:54: "Yes it was shown") and showed no code. An admin
  program of 65 or later answers such a server with "... is
  bookmanagerd 0.0.50: this program (65 or later on both ends) ...
  Update the server" (admin/uAdminClient.pas) and asks it nothing -
  likely that, not confirmed: which build his admin program is, and
  whether it said so, he has not said. Not this
  repository's to mend. THE READER'S LOG IS TOO THIN THERE all the
  same: it
  does not say the pad opened, was cancelled, or what was typed short;
  and a failure inside a promise is not logged at all (no
  "unhandledrejection" listener) - both to mend.
- THE NEXT START (22:59; the owner 23:04: "Well, that's more like
  it..."): "3 kept, 1 of them paired", NO look - the paired server
  proved where it was kept 0.29 s after the start, its books 0.06 s
  later. Then a second server PAIRED FROM THE TV: asked for a code,
  the six digits typed 20 s later, "PAIRED", proved 0.02 s after,
  28 books - two libraries in one list. (What changed on that server
  between 22:43 and 23:00 - updated? - he has not said.) A third
  (build 46 at the look) asked for a code at 109 s: the pad waiting,
  "Isn't paired with Mac tho" - where the second one was at 22:43.
  Back 461 closed a box.
- THE THIRD START (23:13): "3 kept, 2 of them paired", both proved
  within 0.3 s and listed within 0.4 s; the third server (updated to
  build 74 meanwhile, its code shown once the admin program was
  connected to it by its address - its "Find" had not heard it) paired
  from the TV in 18 s: 30 books, 67 in the one list. The owner, 23:15:
  "Got them all". IN ALL THREE STARTS the first presses were Up,
  Right, OK - the Menu - and, twice, Back and Left to "Private
  library" after: whether he meant the Menu or missed where the
  choice stood, the log cannot say.
- HIDDEN 44 s AND SHOWN AGAIN: the reader went on (a book chosen 10 s
  later); no line from the servers after it, so the pairing was proved
  again without a change of state.
- NOT IN A LOG: how the screens look on the TV, the size of the
  letters, how the list moves - the owner's eye.
- THE MENU WAS IN THE WRONG PLACE (the owner, 23:17, of those presses:
  "I'm used to opening the menu to change library - see ui-design.md"):
  0.0.4 had "Private library" as a button of its own beside Menu.
  Zip 05: the readers' own way - the menu's Select library, Private
  chosen again for the link panel (README, "The reader").
- TO PROBE with 0.0.5: OK HELD (a book's menu) waits for the key's
  "up" within 0.6 s - whether LG's remote sends "up" as a keyboard
  does, and whether a held key repeats ("key: N held - it repeats" in
  the log), no log has said yet.

### 9d. The reader 0.0.5 (23:31) - the owner, 23:33: "All seems OK"

- THREE PAIRED SERVERS PROVED within 0.34 s of the start, their 67
  books listed by 0.39 s.
- OK's "UP" COMES from LG's remote: OK on a book at 12.30 s, its box
  0.22 s later - the press acted when the key came up, as written. OK
  HELD was not tried (no "menu: of ..."), and no key was held long
  enough to repeat (no "held - it repeats"): both still TO PROBE.
- THE MENU by the pointer (no Up came before "menu: the library's"),
  Select library, Back, Down, Settings, About, Exit - each a line, no
  error. Private was not chosen again (the link panel not opened).
- EXIT: "menu: Exit" is the log's last line - it reached the computer
  with the word that the reader ends. That `npm run tv` ended and the
  app closed: by his "All seems OK", not by a line.
- A HELD KEY REPEATS (23:34, the owner: "Some holding to repeat
  action"): Down held - its first repeat 0.50 s after the press; Up
  the same (0.50 s). How fast it repeats after that was not logged.
  The list moved with it (his word, no line). OK HELD on a book: the
  owner, 23:36: "just tried holding OK - works" (no log of it sent).

### 9e. The reader 0.0.7 (00:05, 2026-12-13): the books read - SEEN

Zip 07 has the reader read each listed book's package by signed /book
calls (the ZIP's directory from the book's last 64 KiB, container.xml,
the OPF - three calls a book, a fourth for one with encryption.xml)
and keep what it says in localStorage ("readerBooks"). The owner's log
(reader.txt, 00:05:42) and his screenshot (00:10):
- 67 BOOKS READ IN 7.2 s from the start, no error: ZeroHat (the Pi
  Zero 2 W) 9 books in 2.4 s, 126 - 379 ms a book; the Mac mini 30 in
  2.9 s, 72 - 162 ms; the Pi 5 28 in 1.9 s, 50 - 80 ms. The three
  boxes "Getting books from ..." held the screen from 0.46 s to 7.68 s.
- THE REMOTE AFTER IT: OK held on the first book at 15.66 s, its menu
  0.6 s later. OK REPEATS WHEN HELD ("key: 13 held - it repeats", 0.49
  s after the press) - the hold still acts, by its clock.
- WHAT IS KEPT STAYS: the owner, 00:09, of the next start: "straight
  back in" - some 20 KB in localStorage kept across a start.
- 60 ROWS FOR 67 FILES: seven books the Mac and the Pi 5 both have were
  one row ("Isaac Asimov" with "Asimov, Isaac", "Alfred Bester" with
  "Bester, Alfred", a title with its series in brackets). Five were
  two: four whose Pi 5 copy says its author is "Unknown" - the owner,
  00:11: "The bad one will have been done with an earlier builder" (the
  FILE's fault: the reader is left as the other readers are) - and
  "Foundation's Edge", a curly apostrophe in one file and a straight
  one in the other (zip 08: a typographic quote is the plain one in
  the keys).
- HOW IT LOOKS (his screenshot; "Good enough"): the list with authors
  at the right, the TV's own sans-serif.
- A SCREEN GRAB: LG's tools 3.2.6 have no capture for a TV
  (`ares-device --help`: system info and the resource monitor only).
  `ares-inspect --device tv --app com.epubunum.reader --open` opens a
  page on the computer (SEEN: localhost:<port>/ares_cli/ares.html) with
  the reader's page at the left - the app's address there is
  file:///media/developer/apps/usr/palm/applications/com.epubunum.
  reader/index.html - and the inspector at the right; the computer's
  own snip of that page is the grab (his of 00:10 is one).

### 9f. The reader 0.0.8 (00:33, 2026-12-13): the covers - SEEN

Zip 08 reads each book's cover by signed /book calls, has the engine
decode it, draws it small on a canvas (444 x 666 at most), keeps that
as a JPEG in IndexedDB, and shows it from a blob: address. USED:
IndexedDB, canvas.toBlob, URL.createObjectURL of a Blob as an <img>'s
source, FileReader, CSS object-fit and box-shadow - each in Chromium long before 68 AS REMEMBERED, NOT READ ANEW: the log
is the judge. SEEN on the owner's TV (Chromium 108; his log of 00:33 - a start after
the first; "Well, they're obviously cached"):
- A PACKAGED APP HAS IndexedDB AND KEEPS IT ACROSS STARTS: "covers: 56
  from the kept ones, 2 read and made small".
- THE ENGINE DECODES A blob: PICTURE and gives the canvas back: no
  cover failed.
- A COVER READ AND MADE SMALL: 1750 ms each for those two (which
  server and how large: not in the log). The first start's log was not
  sent; the owner of it: "First read was a little slow but acceptable".
- THE KEPT ONES ARE NOT AT ONCE: all were in at 8.1 s after the start;
  less the two read (3.5 s) some 4 s for 56 - one IndexedDB read, one
  blob and one drawing of the grid at a time. The owner, 00:36: "We can
  worry about it later" (CLAUDE.md, "Later").
- NOT SAID: how the grid looks and moves (he opened a book's box by OK
  at 37 s; no complaint).

### 9g. The reader 0.0.9 (01:11, 2026-12-13): the page - SEEN

Zip 09 opens a book: its directory and package again (2 - 3 calls),
its contents, then the chapter at its kept place - the XHTML and the
SMIL read, inflated and made into blocks and clips by the reader's own
code, the blocks drawn as one element a word. The owner's log (three
of his own books opened, Creator's - from the Pi 5 and the Mac) and
his word, 01:16: "Text is legible but size will help" (zip 10: the
page's menu's Reading > Text size).
- A BOOK'S PACKAGE AND CONTENTS: 87 - 199 ms and 37 - 72 ms (69 - 83
  entries, 27 - 39 chapters).
- A CHAPTER, read + made, then drawn - it grows with its words:
  782 clips: 214 ms, drawn 93 ms; 3366: 754 + 401; 4249: 710 + 475;
  5240: 994 + 605; 6840: 1709 + 758; 12 985 clips (an XHTML of 436 KB,
  a SMIL of 2 MB, 545 paragraphs): 2196 + 1518 - 3.7 s from the key to
  the page. The calls themselves are 11 - 135 ms; the time is the TV's
  engine: the blocks (to 757 ms), the clips (to 661 ms), the text
  decoded (to 307 ms), the drawing. The thread was given back all
  through (37 times in the largest).
- A HELD ARROW REPEATS ON A PAGE ("key: 40 held"), and carried the
  reading over three chapters' ends. Back is key 461, `key` "GoBack".
- The page's menu and Settings from it; Back to the library ("closed
  ... at 0%", "at 3%"); every chapter's clips "found in the text".
- THE KEPT COVERS: 54 in at 4.7 s with nothing to read (9f's "some 4
  s", now measured).
- NOT SAID: whether the text's move is smooth.
- THE TEXT SIZE (0.0.10; no log sent): the owner, 01:30: "The default
  size was fine but my eyes are bad so wanted it larger" - 32 px stays
  the default; the row is his way to more.

### 9h. The reader 0.0.11 (03:15, 2026-12-13): the sound and the lit word - SEEN AND HEARD

Zip 11 plays a book: the ONE <audio> element given the signed /slice
address of the audio where it lies in the book, sought to the clip,
the word of each clip lit by the element's time RECKONED between its
0.2 s steps (src/Sound.ts). The owner's log (ten minutes of "Children
of the Fleet" from the Pi 5) and his words, 03:26 - 03:39:
- IT PLAYS, AND THE WORD IS WITH THE VOICE: "The sync seems good -
  possibly not as good as others (but it is a new book I'm less used
  to)". No number to change yet; a longer listen is his.
- THE FIRST SOUND: 1638 ms and 1119 ms after the address was given
  (the index 1623 / 1101 ms) - a 157 MB .m4b of 41 868 s, from the Pi
  5, at a kept place (the seek made when the index is here).
- IT PLAYED UNBROKEN FOR NINE MINUTES (the chapter's 27 s to 566 s),
  no "waiting", no "stalled", no ERROR.
- A CHAPTER BY 33 / 34 (now both seen: `key` "PageUp" / "PageDown" -
  which buttons: not said): the sound again 2.5 - 3.2 s after the key
  (the chapter read 0.9 - 1.4 s, drawn 0.4 - 0.85 s, the seek 0.5 -
  0.75 s).
- THE ONE SESSION HELD: seeks at 594 - 602 s after the only proofs; no
  "another session".
- HIS REMOTE HAS NO PLAY / PAUSE (he, of it); A BLUETOOTH HEADSET'S
  PLAY / PAUSE BUTTON DID NOTHING ("The BT headset has pause play but
  nothing happens") - and no "key: N - first seen" came with it: the
  TV gave the page no key for it. Zip 12 tries the engine's media
  session (9i).
- THE SCREEN SAVER: "comes on if you're just sitting in the menu or
  other do-nothing activity" (he); over a playing page: not said yet.
- A BOOK BEING COPIED ONTO THE Pi ZERO was tried at every list for ten
  minutes (one read of its tail each - two of them 11 s from the busy
  server; its other books' details 0.5 - 1.8 s each then, against 0.13
  - 0.38 s in 9e). Zip 12: such a book waits until it has stopped
  changing.
- THE PAGE'S MENU: Text size is under Reading (he looked for it, then
  "Found it") - the first row is now Play / Pause.

### 9i. The reader 0.0.12 (03:50, 2026-12-13): a headset's button - IT WORKS (which way: not known)

A Bluetooth headset's Play / Pause reached the page as no key (9h).
The other way an engine hands such a button to a page is its MEDIA
SESSION (navigator.mediaSession's action handlers - in Chromium since
73 as remembered, NOT READ ANEW; nothing of LG's says a TV app gets a
headset's button by it). 0.0.12 asks it for play, pause and stop, and
takes keys 415 / 19 / 413 / 179 should they come. TO PROBE, the log:
- "page: the engine's media session is asked for play, pause, stop" or
  "this engine has no media session" at the start;
- at the headset's button: "page: pause asked for by the media session
  ("pause")", or "... by key N", or NOTHING - then the TV keeps the
  button to itself and only the menu's row pauses.
- SEEN: the owner, 03:50: "Yeah, headset play/pause work - this will
  be handy for 'bedtime mode'". A BLUETOOTH HEADSET'S PLAY / PAUSE
  REACHES A PACKAGED APP on this TV since 0.0.12 asked for it. No log
  of that run was sent: WHETHER IT CAME BY THE MEDIA SESSION OR AS A
  KEY IS NOT KNOWN - the next log with a press says ("page: pause
  asked for by ..."). In 0.0.11 the same button gave the page no
  keydown, so the media session is the likelier.

### 9j. A night's reading (0.0.12, 03:49 - 11:45) and the screen saver (0.0.13, 16:13) - SEEN, 2026-12-13

The owner's two logs and his words (12:46 - 16:53).
- A HEADSET'S BUTTONS COME AS KEYS, not by the media session (which is
  there and was asked: no line of it ever came): Pause is keyCode 19
  (`key` ""), Play is 415 (`key` "Unidentified") - LG's numbers for a
  conventional remote's keys (section 3). A third, 424 (`key`
  "Unidentified"), 12 minutes in: "possibly = volume up" (he) - the
  reader leaves it alone.
- 7 h 55 min UNBROKEN from the Pi 5 (a 157 MB .m4b): fourteen chapter
  ends, each "the next read while the sound plays on" and "read on
  without a seek" 3.2 - 3.7 s later (the page behind by that much, then
  with the voice again); one "stalled" with no gap; no ERROR; ONE
  SESSION for the whole night. He was asleep for most of it: the last
  key at 12 minutes, the place eight hours on - what Bedtime is for.
- "SCREEN DID SLEEP AT SOME POINT - THEN TV POWERED OFF" (he, of that
  night). Timed, 0.0.13, 16:15:30: THE SCREEN SAVER CAME 30 MINUTES TO
  THE SECOND after the last key, over a page being read aloud, "but
  there is no way to control it" (no setting on this TV). The sound
  goes on under it (the log runs on; a key brings the page back). What
  powered the TV off, hours later, is not known (a setting of its own;
  the log simply ends).
- LG ON IT (read 2026-12-13): webostv.developer.lge.com/develop/guides/
  screensaver - the screensaver starts when there is no user action
  for a certain time; "one exception is that while video is being
  played in full screen, the screensaver does not appear". LG's staff
  on forum.webostv.developer.lge.com (the threads "Keep screen on,
  prevent screensaver/blackout", "Deactivate screen saber on Smart
  TVs", "How to programmatically stop ... screen server"): no API for
  an app to stop it; the user's own on/off was only on non-OLED TVs of
  webOS 5.0 or lower; since 6.0 no option. A third party (not LG, of a
  2024 OLED): Settings > General > System > Additional Settings >
  Screen Saver Settings, a standby time - NOT on the owner's TV by his
  word.
- FROM THE Pi ZERO (0.0.13, "Harry Potter and the Goblet of Fire", an
  .m4b of 1140.6 MB, 75 302 s): the index 8083 ms, THE FIRST SOUND 8134
  ms after the address was given ("stalled at 0.00 s" on the way), then
  half an hour unbroken; a chapter's end as from the Pi 5. Once the
  reader sought by itself, half a second back (1275 s: "from clip
  2982") - a clip that begins before the one before it ends: the book's
  timing, heard as a half-second said twice at most.
- THE BOOKS' DETAILS while the Pi Zero was being filled (0.0.12): each
  new book 0.4 - 8 s; a book still being copied was tried about every
  half minute though it should wait (zip 14: the wait doubles); once
  the Zero answered /book with HTTP 401 "not paired" and was right
  again a minute later - the reader kept the pairing (fpcBookManager's
  to look at).
- THE MAC'S ADDRESS CHANGED (192.168.1.70 -> .164) between two starts
  and it was found and proved at the new one with no word from him.

### 9k. The reader 0.0.14: Bedtime, and two tries at the screen saver - NOTHING SEEN ON THE TV YET

TO PROBE:
- BEDTIME by the remote and the headset: the log's "bedtime:" lines
  (each press: a new bookmark, or the current one moved); that OK HELD
  0.7 s is told from a short OK on this remote (OK repeats when held -
  9e - and the hold is by the clock from its first coming down); that
  the headset's 19 / 415 mark and do not pause; Recall in the morning.
- THE SCREEN SAVER TEST (Settings > Screen saver test; each try is 30
  minutes with no key, a book playing). COLOUR - the owner's idea: a
  frame round the whole screen, its colour moving a degree of hue a
  second. LG's forum has a web app's changing page NOT keeping it away
  (a third party's report there), so this is the long shot. VIDEO: the
  book's sound played by a <video> element the size of the screen,
  under the page - still one media element; the .m4b has no picture.
  WHETHER THE TV'S PLAYER PLAYS AN AUDIO FILE IN A <video> AT ALL is
  itself not known: "sound: the player is a <video> element", then the
  first sound - or an ERROR.

### 9l. The reader 0.0.15 (17:11 - 18:26, 2026-12-13): Colour and Video - NEITHER KEPT THE SCREEN SAVER AWAY

The owner, 18:29: "Neither attempt at stopping screensaver worked".
- COLOUR (a book from the Pi Zero, 17:12:18 - 17:43:06): the frame
  shown while playing; the screen saver came as before (the last key
  the page saw 17:12:16; closed 50 s after the 30 minutes).
- VIDEO (17:43:37 - 18:26:31, "Order of the Phoenix" from the Pi Zero,
  792.1 MB): THE TV'S PLAYER PLAYS AN .m4b THROUGH A <video> ELEMENT -
  "stalled at 0.00 s", the index after 6028 ms, the first sound after
  6049 ms, then unbroken; a chapter's end at 18:24:44 ("the next read
  while the sound plays on", "read on without a seek"). The screen
  saver came all the same - "maybe 5 mins before I exited" (he: about
  18:21). THE SOUND WENT ON UNDER IT: the chapter's end three minutes
  later is the sound's own time reaching it, and no "the player paused"
  came at all (Sound.ts says every pause).
- THE VOLUME'S KEYS, of the TV's remote and of the Bluetooth one (he
  pressed both, up and down, at the start of the book): NOT ONE CAME TO
  THE PAGE (no key line, no media session line) - the TV keeps them.
  Whether they count as a key for the screen saver's 30 minutes: not
  seen. The last key the page saw was 17:43:37, so the saver was due
  about 18:13:37 - his "about 18:21" is his reckoning, not timed
  (zip 16 says in the log when the 30 minutes are up).

### 9m. The reader 0.0.16: the silent video - NOTHING SEEN ON THE TV YET

TO PROBE (Settings > Screen saver test > Silent video; a book opened
after; 30 minutes with no key): A REAL VIDEO - app/media/awake.mp4,
1920 x 1080 H.264 (Main, 4.0, 25 fps, 10 s, no sound track, 22 KB) in
the page's colour #1e1e1e - muted and looping as the page's bottom-
most thing, while the book's sound plays by its <audio>. A SECOND
MEDIA ELEMENT (section 5: LG has two at once unsupported). The log:
"awake: the silent video plays", "loops", "paused", an ERROR or "would
not play"; and "awake: N minutes without a key or the pointer ... the
screen saver is due". THE QUESTIONS: does the screen saver stay away
past that line; does the book's sound go on when the video starts (a
"sound: the player paused" right after "awake: the silent video
plays", or silence heard, is the TV's one-player rule); is the page
the same to the eye.

### 9n. The reader 0.0.16 (18:46 - 19:20, 2026-12-13): THE SILENT VIDEO NEVER PLAYED - the test did not happen

The owner, 19:18: "Screen saver just cut in with video test"; 19:44,
with the log: "Sorry - something else broke".
- THE VIDEO WAS MADE, ASKED TO PLAY (40.58 s, as the book's sound was
  given its address and before its index came - 6 s from the Pi Zero),
  "waiting", then PAUSED 90 ms after the <audio>'s address - not by
  the reader as far as the code goes (the book wished to play
  throughout) - and play() said "AbortError: The play() request was
  interrupted because the media paused". 0.0.16 took that for a refusal
  and never asked again: no frame of it played. THE TV SEEMS TO PAUSE
  ONE MEDIA ELEMENT WHEN ANOTHER IS GIVEN AN ADDRESS (section 5's one
  at a time) - not proved: 0.0.16 did not say whose pause it was.
  Zip 17 says it ("NOT BY THE READER"), starts the video only once
  the book's sound plays, and asks again.
- THE BOOK'S SOUND WAS NOT TOUCHED: 30 minutes unbroken. "the screen
  saver is due" at 1840 s (19:17:03) - he saw it at 19:18: THE LINE IS
  RIGHT, the 30 minutes are from the last key the page saw.
- 1950 s (19:18:53), 110 s after the saver: "sound: paused by the
  system", "page: hidden" - 6.7 s - "page: shown again", "played by
  the system" 2.7 s later. Something of the TV's own took the screen
  (what - his to say: "something else broke"?). THE SYSTEM PLAYED IT
  AGAIN BY ITSELF on coming back (ui-design-2 3c has a book left for
  another app stay paused; the page's own pause on hiding did not come
  in - the system had paused it first).
- The book ("HP 3", one of three bad copies - every curly quote and
  dash already U+FFFD in its source, 13 712 of them; to be replaced)
  has its chapter 2's clips at 43 305 s, the .m4b's end.

### 9o. The reader 0.0.17: the silent video again - NOTHING SEEN ON THE TV YET

TO PROBE as 9m: "awake: the silent video plays" AFTER "sound: the
first sound"; a pause not the reader's said "NOT BY THE READER" (and
played again shortly, five times a book at most); does the screen
saver stay away past "the screen saver is due"; does the book's sound
go on ("sound: paused by the system" right after the video plays is
the TV choosing one).

### 9p. The reader 0.0.17 (21:27, 2026-12-13): A SECOND MEDIA ELEMENT STOPS THE BOOK - the screen saver stays

- The silent video waited for the book's sound (the first sound
  9997 ms from the Pi Zero, a 1119 MB .m4b) and started 1.1 s later -
  and 6 ms after it "sound: paused by the system at 29.45 s". The
  reader followed (paused), the video was paused with it: everything
  stood still (the owner: "???").
- With 9n (0.0.16: the <audio> given its address paused the playing
  video) THE TV PLAYS ONE MEDIA ELEMENT AT A TIME AND THE NEWEST TAKES
  IT, seen both ways round - LG's FAQ (section 5) as it says.
- THE SCREEN SAVER, SETTLED: Colour (a moving frame), Video (the
  book's sound through a full-screen <video>) and a silent video (it
  cannot play beside the book) all failed; LG gives no call (9j). The
  sound goes on under the saver, unpaused (9l). Zip 18 takes the test
  out.
- "page: hidden" 7.6 - 21.5 s after the start, before any key: the TV
  showed something of its own over the app for 14 s (as 9n's 6.7 s);
  what - not known.

### 9q. LG on full-screen video and the screen saver's count (read 2026-12-13) - and zip 19

- LG's FAQ, "How can I set my app to play video in full screen?": the
  video's area "occupies 100% of the viewport" at position 0,0; its
  example: `<video autoplay controls style="position: fixed; top: 0;
  left: 0; width: 1920px; height: 1080px;">`. The same FAQ: two
  <video>, or <video> and <audio>, at once "not officially supported
  ... only one media content ... can be played at a time" (9p, seen).
- LG's forum, "Does playing a fullscreen video reset the screensaver
  timeout counter?" (2026; LG's account narae0.kim): "The timeout count
  is reset when a fullscreen video playback starts." A forum thread
  of 2022 - 2023: "There are no specific methods or APIs. Just play
  your video with full size screen"; built-in apps "may have different
  specifications, but we do not disclose the details"; a third party:
  full-screen video in the TV's BROWSER did not hold it off (webOS 8,
  an OLED).
- THE screensaver guide: ON OLED TVs THE TIMEOUT IS "just a few
  minutes"; appinfo.json "screenSaverProperties": {"preferredType": 2}
  (UI dimmed, the timeout 30 minutes) or 3 (with "useGalleryMode":
  true) - OLED TVs of webOS TV 5.0 and later ONLY. The owner's
  43QNED is not an OLED: 30 minutes (9j).
- ZIP 19 - KEEP THE SCREEN ON (src/ScreenOn.ts), TO PROBE: every 28
  minutes without a key or the pointer the page has seen, while a book
  plays, the book is paused at a sentence's end (20 s at most), a
  10 s page-coloured video (app/media/screen.mp4) plays under the
  page's text for 1 s, is let go (its address taken away), and the
  book plays again from the word it was at. The log: "screen: ... a
  refresh", "the video plays N ms after the book paused", "let go",
  "the book plays again - N ms after it paused (the gap)". THE
  QUESTIONS: does the screen saver stay away past 30 minutes; does the
  TV count a 1 s video as playback started; THE GAP - Chrome here:
  1.4 s, the second of video in it; on the TV the book's sound may have
  to come back from the server (the index again: up to 10 s from the
  Pi Zero). ON AN OLED (a few minutes) 28 minutes is no use - "Later".
- FAKING A KEY: an event a page makes (dispatchEvent) never leaves the
  page - the TV counts its own remote's keys; LG: no API (9j). A
  system service that would do it is not in LG's pages: not tried.

### 9r. The reader 0.0.19 (21:55 - 23:33, 2026-12-13): KEEP THE SCREEN ON WORKS - SEEN

- The owner, 23:00 "No saver still", 23:33 "still have screen": 84
  minutes without a key, a book playing from the Pi Zero (1119 MB),
  THREE REFRESHES (22:24:12, 22:52:35, 23:20:56), each before the TV's
  30 minutes; no screen saver. LG's forum was right: a full-screen
  video's start resets the count - a 1 s one does.
- THE GAP: 2.5 s, 1.6 s, 1.7 s - the video 1331 ms after the pause the
  first time, 445 and 468 ms after; the book's sound back 0.06 - 0.15 s
  after the video was let go, NO index read again (the Pi Zero's 10 s
  first sound does not come back).
- THE SENTENCE'S END WAS NEVER FOUND (the 20 s fallback each time,
  paused mid-sentence): Creator writes the full stop AFTER the word's
  tag ("alarm</span>." - of 3731 words of an HP chapter, 211 with the
  full stop after the tag, 12 inside); 0.0.19 looked at the lit part
  only. Zip 20: the page's whole word (its part after the tag drawn in
  the same word).
- THE REMOTE MOVED (22:32, a gyro): the page saw no pointer ("56
  minutes without a key" at the second refresh).

### 9s. The reader 0.0.20 - NOTHING SEEN ON THE TV YET

TO PROBE: Keep the screen on ON BY DEFAULT; the pause timed by the
sound's clock to just past the next sentence's last clip (0.08 s), the
book played again from the next sentence's first word; the page's menu
> Test the screen refresh (the countdown in the clock's place); the
settings service asked for "general", "option", "picture" without keys
at the start ("tv: settings ..." - refused, or the keys' names and any
screen-ish values: CAN THE TIMEOUT BE READ?); appinfo.json
"screenSaverProperties": {"preferredType": 2} - OLED only by LG's page,
nothing on his LCD expected (does the packager or the TV say anything
of it?).

### 9t. The reader 0.0.20's test row - THE VIDEO'S GREY IS NOT THE PAGE'S (seen, 23:52) - and zip 21

- The owner, 23:52: "The test shows the background colour change -
  it's noticable but not a show-stopper. Could we possibly make the
  colour the same as background?" The clip is #1e1e1e to the byte (it
  decodes to 30,30,30) and Chrome shows no change: THE TV PUTS VIDEO
  THROUGH ITS OWN PICTURE PROCESSING (its picture mode), not the app's
  graphics' - the same value does not look the same, and would change
  with the picture mode. Not mended by a number.
- ZIP 21: "Refresh video" (Settings, for the making) - HIDDEN, the
  default: the video under the WHOLE page (the body's first child, z
  -1 under the page's stack), the page's background over it - nothing
  seen. SHOWN: as 0.0.19 / 0.0.20 (under the text). TO PROBE: DOES A
  HIDDEN VIDEO STILL RESET THE SAVER'S COUNT? (a run of 35 minutes
  without a key, a book playing; LG's FAQ says "occupies 100% of the
  viewport" - whether covered counts is not written).

### 9u. The reader 0.0.20, a night (2026-12-13 / 14) - and the settings service: Access denied

- The owner, 09:37: "Full night without screensaver" - 0.0.20's Keep
  the screen on, overnight. ITS LOG IS LOST: the TV switched on in the
  morning started the reader anew and logcatch wrote over reader.txt
  ("bye,bye overnight log as no rotation") - zip 22 keeps the last one.
- THE SETTINGS SERVICE REFUSES: getSystemSettings for "general",
  "option" and "picture" without keys - each "Access denied" (0.45 -
  1.17 s after the start). THE SCREEN SAVER'S TIMEOUT CANNOT BE READ
  by a Developer Mode app holding "systemconfig.query": the 28 minutes
  stay; an OLED rests on preferredType 2. askScreenSettings comes out
  with the test row.
- The TV's address was 192.168.1.240 this morning (192.168.1.234 the
  day before: DHCP).

### 9v. The reader 0.0.23: how short may the refresh's video be? - NOTHING SEEN ON THE TV YET

- The owner, 09:57 (during the hidden-video run begun 09:53:45): "We
  know one sec works but what about a frame or two?" LG: the count is
  reset "when a fullscreen video playback starts" - a start may be all.
- ZIP 23: Settings > Refresh length - 1 s (the default; what 0.0.19
  - 0.0.20 played), 0.5 s, 0.2 s, 2 frames (ended by
  requestVideoFrameCallback's count of two shown - Chromium 83 and
  later, his 108; on 68 by 80 ms). The log: "the video plays ... (Hidden
  | Shown, <length>)", "let go after N ms of play, F frames shown by the
  engine's count, C counted as shown".
- CHROME HERE: 1 s - the gap 1.1 s; 0.5 s - 0.6 s; 2 frames - 0.10 s
  (the video let go 19 - 34 ms after it began). On his TV the video's
  start was 0.45 s warm, 1.3 s cold (9r): 2 frames there would be about
  0.5 s of gap.
- TO PROBE, ONE 35-MINUTE RUN A LENGTH, the shortest first: 2 frames -
  no screen saver: done; else 0.2 s, 0.5 s.

### 9w. The reader 0.0.22 (09:53 - 10:36, 2026-12-14): A HIDDEN VIDEO RESETS THE COUNT - seen

- The owner, 10:49: "All good". The last key 09:53:34 (OK, the book
  opened); the refresh 10:21:34 - the video HIDDEN under the whole page
  ("(Hidden)"), 1145 ms to play (cold), 1046 ms played, the gap 2365
  ms; the TV's 30 minutes were up 10:23:34 - NO SCREEN SAVER (the next
  key 10:36:27, his menu). LG's "occupies 100% of the viewport" is the
  element's size, not what is seen: THE VIDEO NEED NOT SHOW. The grey's
  difference (9t) is gone.
- THE SENTENCE'S END WAS FOUND (zip 20's whole word): "the next
  sentence ends in 0.5 s", the test "in 1.1 s" - BUT THE LAST WORD WAS
  PLAYED AGAIN: paused at 3531.18 s (its end + 0.08), the reading on
  "from clip 4225 ... 3530.72 s" - a recording has a silence between
  sentences; paused in it, the last word is still the one lit, and the
  reading goes on from the word lit. Zip 24: paused 0.15 s INTO the
  next sentence's first clip.
- The test row's refresh (warm): the video 533 ms, the gap 1691 ms.

### 9x. The reader 0.0.24 (11:00 - 11:42, 2026-12-14): 80 ms OF HIDDEN VIDEO RESETS THE COUNT - seen; the TV counts no frames

- The owner, 11:42: "2 frames was OK". The last key 11:02:34 (OK, the
  book opened - "Going Postal" from the Pi Zero); the refresh 11:30:34:
  "(Hidden, 2 frames)", 672 ms to play, let go after 87 ms, THE GAP
  843 ms; the TV's 30 minutes were up 11:32:34 - no screen saver.
- THE TV COUNTS NO FRAMES: getVideoPlaybackQuality said 0 frames shown
  (the 1 s test too), requestVideoFrameCallback never called - its
  video is on the TV's own plane, out of the engine's sight. "2 frames"
  ended by its 80 ms. SO: THE COUNT IS RESET BY THE PLAYBACK'S START;
  80 ms is enough.
- THE READING WENT ON ONE WORD LATE: paused 0.15 s into the next
  sentence's first clip (zip 24), it went on from the word lit - on the
  TV the word after (156.18 s paused, on from 156.31 s: a 0.19 s word
  mostly unheard; 1835.85 / 1835.86 the same). The TV's clock steps 0.2
  s. Zip 25: paused in the silence, on from the next sentence's first
  clip BY ITS INDEX.
- The gaps: the test (1 s, warm) 2072 ms - the video 992 ms to play;
  the refresh (80 ms) 843 ms. The video's start is most of it.

### 9y. The reader 0.0.25 - NOTHING SEEN ON THE TV YET

Keep the screen on as it is meant to stay: 80 ms, hidden, paused in the
silence after a sentence and on from the next sentence's first clip
(Book.resumeAt). TO PROBE: no word played again, none lost ("sound:
from clip N" the clip after the sentence's last); the gap (about 0.8 s
expected). Then the test row comes OUT.

### 9z. The reader 0.0.30: Speed with the pitch NOT kept - NOTHING SEEN ON THE TV YET

9b: any playbackRate but 1 played no sound on his TV, the pitch kept
(as the element keeps it by itself). Zip 30's Reading > Speed (0.5x -
1.5x by 0.1, the Delphi reader's) sets preservesPitch (and
webkitPreservesPitch where it is) FALSE away from 1x, true at 1x; the
log: "sound: speed 1.2 (playbackRate reads 1.2, the pitch not kept)".
TO PROBE: is there sound at 1.2x and 0.8x so (the voice higher /
lower)? IF NOT: the TV plays no sound at any other speed whatever is
asked - the Speed row comes OUT (Chrome here: the element took 1.2 and
preservesPitch false).

### 9aa. A second TV: his sister's (seen 2026-12-14 20:04, its TV Information screen)

LG 50NANO81A6A (model code 50NANO81A6A.BEKJLJP): a 50" NanoCell - an
LCD, not OLED; the closing "A" LG's 2025 letter (his own QNED756RA's
"R" is 2023's). webOS TV version "webOS25 / 10.3.2-34" - one newer
than his (webOS 24, 9.2.2). Internal storage 0.41 of 0.95 GB free.
Its wired MAC address is further down the same screen (for LG's Alpha
Test, lg-store.md 2). Its web engine: not known until the probe runs
on it (LG's table gives webOS TV 24 Chromium 108). WORTH SEEING THERE:
the probe; the library's Back and the TV's exit popup (zip 34 - LG's
checklist names webOS 23 - 25); Keep the screen on through an evening.
Nothing run on it yet.

### 9ab. Deleting a Developer Mode app keeps what it saved (2026-12-14, 0.0.47 - 1.0.51) - from the log

He deleted the reader from his TV (22:36) to clear "Library order:
Recent", installed again, and it still said Recent. The log of 1.0.51
(23:30) says "library: order Recent (kept: "Recent")" and "servers: 4
kept, 2 of them paired" - the pairings, the settings, all of
localStorage there after the delete. SO ON WEBOS AN APP'S localStorage
OUTLIVES ITS REMOVAL (at least a Developer Mode install's; whether a
store install's does: not known). The probe's Forget is the way to
clear it.

### 9ac. The TV's splash lasts until the page draws (1.0.50 - 1.0.52)

appinfo's splashBackground (1.0.50) showed "for a very short time"
(23:21). 1.0.51 draws the same picture as the page's first element for
3 s ("splash: away (3 s)" at 3.123 s); "a bit of a flash" between the
two (23:31) - 1.0.52 makes it an <img decoding="sync"> and the page's
background navy before the stylesheet. SEEN (1.0.52, 23:38): "splash,
entire screen went the background colour, splash, app" - the page's
first paint came before its splash.png did. 1.0.53: the picture INSIDE
index.html (a data: address, 128 colours, 35 KB / 45 KB as base64).

### 9ad. A first start on his TV (1.0.52, 23:37, after the probe's Forget)

"library: order Title (the default - nothing kept)"; Public listed in
407 ms; ITS FIRST LOADING 52 BOOKS IN 21 s (4 calls, about 300 ms
each - Les Miserables 3.9 s), the covers 52 in about 24 s more (386 ms
each, all read: none kept); the look found 4 Private Servers in 10.8 s
on its own. (Here, through this workspace's proxy: 87 s.)

### 9ae. A sound file with a picture track never loads (1.0.53, 2026-12-15)

Alice's Adventures in Wonderland (Public) stuck on "Starting the
sound": the address given, then nothing but "sound: stalled at 0.00 s"
- no loadedmetadata, no error, 260 s and more, from 2 h 56 min in, 23
min in and the start of a chapter alike. Its .m4b (from LibriVox) has a
third track beside the sound and the chapter names: chapter pictures as
a 'vide' track (PNG). Of the Public books, the 7 with a PNG picture
track all stuck (the owner tried each, 07:36); the one with a JPEG
picture track (Crime and Punishment) played but "sounds awful". Books
with only the sound and a chapter-text track play - Anne of Green
Gables, Pride and Prejudice, Sons and Lovers, The Diary of a Nobody,
The Secret Garden, Frankenstein, Dracula, The Hound of the Baskervilles
seen; a cover picture as a TAG (Treasure Island) is no track. Not the
sample rate (32 kHz books without a picture track play) and not a late
start (a private book went to 2 h 8 min once loaded). THE TV'S PLAYER
TAKES A PICTURE TRACK FOR VIDEO: a sound file for it carries the sound
(and its chapter names) only. The 8 were taken out of the Public list
(44 left) until they are built again without it.

### 9af. A long chapter file is a slow start (1.0.53, 2026-12-15)

OK on a cover to the first sound: Anne of Green Gables 2 s (its chapter
2,844 words), Sons and Lovers 7.4 s (10,473), Pride and Prejudice 12.8 s
(20,483), The Diary of a Nobody 20 s (31,741 - nearly the whole book in
one file). The Diary's: the chapter read 3.4 s, drawn 3.3 s, laid out
5.2 s (to "sound: prepared"), the player's index 6.8 s more - for an
index of 2.7 MB, where Sons and Lovers' 5.9 MB came in 1.8 s: the
player's answer waits on the page's work too (likely; not shown). The
reader does all of the chapter before the player is given its address.
Gutenberg's editions keep several chapters in one file: 16 Public books
have chapter files of 2 MB of timings (SMIL) or more.
