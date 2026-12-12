# CLAUDE.md - working rules for this repository

Read README.md first, then this file. Keep both up to date with every
change. The rules follow Epubunum's CLAUDE.md (same owner, same
conventions) as ReaderVega's and fpcBookManager's do; where this file is
silent, that one applies.

## What this is

ReaderWebOS: epubunum's reader for LG TVs (webOS) - a packaged WEB APP
(`app/`; the reader's sources in `src/`), streaming only, written from
Epubunum's notes/Link-protocol.md with ReaderVega's behaviour as the
model (its plain TypeScript - Zip, Inflate, Xml, Epub, Book, Settings,
Log - is what the reader is being made from; Epubunum's
notes/OtherPlatforms.md 5). It speaks LINK 2 from
its first line (Link-protocol 12: "A reader written now writes section
12's calls, not the token's"). Its servers: fpcBookManager's
bookmanagerd and the Delphi BookManager; later the Public library.
Samsung's TVs (Tizen) are meant to take the same code with another
packaging (OtherPlatforms 4 - 5) - nothing of that here yet.

Started 2026-12-12 (the owner, 16:32: "I want to create a streaming
reader for LG SmartTVs ... it will also be fed by the sever at
fpcBookManager. I have a LG TV and think I have a dev account but have
never written a webapp for it").

## Rules

- THE SCREENS ARE THE OTHER READERS': Epubunum's notes/ui-design-*.md
  and notes/reader-menu.md ARE READ BEFORE A SCREEN OR A MENU IS MADE -
  where a row is, what it is called, what Back does. What a TV cannot
  have is left out, nothing is put elsewhere (zip 04 put "Private
  library" beside Menu; the owner looked for it in the menu, three
  starts running).
- NEVER commit or push, and never offer to. The owner applies the zips,
  packages, installs on his TV and pushes.
- Zips: ReaderWebOS-NN-topic.zip, only the files changed since the one
  before, paths from the repository's root, each saying what it goes on
  top of. A number is never reused. No unzip commands with a delivery.
  A zip's summary BEGINS with "NO PACKAGE CHANGE" or with what changed
  in package.json (then: `npm install`). What is built is never in a
  zip (`app/js/reader.js`, its map, `build/`, `node_modules/`): he
  builds. A command he knows is not repeated; a new or changed one is
  given in full.
- VERSIONS 0.0.N: every zip sets VERSION_BUILD in `app/js/version.js`
  (the probe's) AND "version" in `app/appinfo.json` (LG wants three
  numbers, no leading zeros; the reader's own version is built from it)
  to its own number, and "Last number used" at the end of this file.
  Major / minor only when the owner says.
- "NEXT" AFTER A ZIP MEANS IT RAN AND WAS RIGHT; what is wrong he says.
  Each zip says ONCE, in its summary, what is not known until the TV
  has run it.
- THE LOG FIRST: never a cause before the TV's log is read (README:
  "Getting the log off the TV"); its first line has the version that
  ran. A command given to the owner is given in full, every time -
  never "the command from earlier".
- THE OWNER'S EAR IS A FINDING, THE CLOCK IS NOT ITS JUDGE: what he
  hears or sees is written as he says it and is not explained away by
  what the test was doing (zips 01 - 03 put his "keeps cutting out"
  down to the test's seeks; it was the TV playing every speed but 1
  silent - the clock ran, so the log said "real").
- NOTHING ABOUT webOS FROM MEMORY: LG's own pages, named in
  notes/webOS.md with the day they were read; a third party's word is
  marked so; what only the TV can say is TO PROBE until a log says it.
  A fact learnt goes into notes/webOS.md in the same zip.
- THE OLDEST TV DECIDES THE JAVASCRIPT: CHROMIUM 68 (webOS TV 5.x,
  2020) and later - the owner, 22:08: "that base sounds good". THE
  READER is TypeScript in `src/`, bundled by esbuild into ONE classic
  script, `app/js/reader.js`, target chrome68 (tools/build.js); never a
  module script (notes/webOS.md 1). esbuild writes the language down,
  not what the engine lacks: nothing in `src/` or `app/css/reader.css`
  that Chromium 68 has not (notes/webOS.md 1 names them; tools/check.js
  looks for each - what is met is added to its list). No framework, no
  package that goes into the bundle, without the owner. THE PROBE
  (`app/probe.html`, `app/js/*.js`, `app/css/probe.css`) stays plain
  ES5 scripts. CHECKED BEFORE A DELIVERY: `npm run check` says "all
  right", and the page has run in Chrome (below).
- ONE media element (notes/webOS.md 5). Every screen works by the
  5-way keys AND by the pointer; a held key is one press where a press
  acts (OK, Back). The choice stands where the next press is wanted
  (the first book once there are books; OK once a code's six digits
  are typed; the address kept, OK chosen): the owner counts presses.
- ASCII-only sources; a comment on every declaration.
- SECRETS: a pairing's token is never logged, never shown, never in an
  address but link 1's - and link 1 is not spoken here. A /slice
  address's proof is cut from what is logged.
- WHAT A SERVER SAYS IS CHECKED BEFORE IT IS USED: lengths of a ZIP are
  never added before they are checked; a proof is compared before
  anything else goes to that address; a name of the other end is one
  line before it is shown.
- THE READER SENDS ITS LOG TO THE OWNER'S COMPUTER BY ITSELF
  (src/LogSend.ts: the address typed once, asked at each start) - for
  the making of it. OUT, or behind a setting, before any store.
- A change to what the reader sends is a change to the link: Epubunum's
  notes/Link-protocol.md first (its repository, its zips - ONE
  REPOSITORY'S ZIPS AT A TIME; what is owed to another repository's
  notes is listed here until its zip is made).
- No absolute paths, user names, machine names or addresses of the
  owner's network in tracked files.

## What the workspace can do (and did for zips 01 - 05)

- `npm run check` (tools/check.js): the compiler, the build, the built
  script as ES2018, the probe's seven as ES5 (acorn), nothing newer
  than Chromium 68 in `src/` or the reader's CSS, ASCII, the versions.
- THE PAGE RUNS IN CHROME THERE: `app/index.html` as a file in headless
  Chrome (Playwright, a kept profile so what is kept stays between
  runs), against a bookmanagerd built in the workspace (fpcBookManager's
  CLAUDE.md says how: apt's fp-compiler-3.2.2 and fp-units-rtl / -base
  / -fcl / -net-3.2.2; `fpc -Fu../common bookmanagerd.lpr`; a book
  folder with an EPUB whose audio is STORED, made with ffmpeg and
  Python's zipfile). The pairing code is read from the server's own
  state as the command line reads it (/admin/status with the settings
  file's local token, from 127.0.0.1). Chrome as it is refuses to read
  the server's answers (no CORS there yet): `--disable-web-security`.
  No TV there to tell the network: `index.html?bm=127.0.0.1`, or a
  stand-in for the TV's service bridge (window.PalmServiceBridge)
  giving 127.0.0.9 - every 127.0.0.x answers there, so a look finds
  the server at once. A pairing forgotten by the server: its settings
  file's "paired" emptied while it is stopped. A server away: killed
  and started again.
- PACKAGING: `npm i @webos-tools/cli`, then `npm run pack` with its
  .bin on the PATH.
- A stand-in Creator (a few lines of Python answering /info with
  "app":"EpubBuilder" on 47822) for what a look must not list; a sound
  whose index is at its end: `ffmpeg -i in.m4a -c copy -movflags
  -faststart out.m4a` (the ffmpeg there writes it first by itself).
- THE WEB IS REACHED FROM THERE: curl and the headless Chrome (with
  `--ignore-certificate-errors`) reach public.libunum.com - the Public
  library's row runs to its end there; Playwright's page.route can
  answer an address with a 404 to see what the probe makes of it. A
  book "still being copied": the first 2.5 MB of a test book under
  another name. LG's forum is read by WebFetch.
- THE TEST SCRIPTS ARE NOT IN THE REPOSITORY (Playwright, Python; a
  session writes its own from the lines above): what each zip saw is
  in its "SEEN HERE" - enough to write them again. The repository is
  cloned read-only there (`git fetch` works; a push is refused, and is
  never tried): what the owner pushed is compared with the zip's tree
  by `git archive origin/main`.
- NOT there: a TV, its engine, its player (CHROME PLAYS EVERY SPEED
  WITH SOUND - the TV does not), its remote, its Luna bus, Chromium 68.

## Where it stands (2026-12-12 23:40, zip 06 - A HANDOVER)

THE READER HAS BEGUN, AND ALL OF IT SO FAR HAS RUN ON THE TV (zip 04
22:38 - 23:15, zip 05 23:31 - 23:36; notes/webOS.md 9c, 9d): the bundle
runs; the probe's pairing stayed; ALL THREE of his BookManagers paired
from the TV (two of them once updated - an old server's code shows
nowhere, "Owed"); 67 books in one list; every start proves and lists
within 0.45 s; the log comes to his computer by itself; the menu where
the other readers have it ("All seems OK"); a held arrow repeats (0.5 s
to the first); OK held on a book opens its menu ("works"); Exit ends
`npm run tv`. How the screens LOOK he has not said, nor complained.
WHAT THE APP IS NOW: the library "Library : Private - N Books" - the
books of every paired BookManager BY FILE NAME, a plain list; its menu
(Select library, Settings, About, Exit; a book's by OK held); the link
panel "Private library" (Select library > Private chosen again), the
pad. No book opens yet. The probe is `probe.html`, a row of Settings.
ZIP 05 WAS DELIVERED 23:30; whether it is pushed: look (`git fetch`).

THE PROBE HAS RUN THREE TIMES ON THE OWNER'S TV, an LG 43QNED756RA
(0.0.1 at 17:37, 0.0.2 at 19:24, 0.0.3 at 22:15): notes/webOS.md 9, 9a
and 9b have every finding. In short, what the reader is built on:
- Chromium 108 (a 2023 set on the table's 2024 engine): modern
  JavaScript throughout. The build's floor is Chromium 68 all the same.
- NO CROSS-ORIGIN RULE BIT: bookmanagerd as it is (builds 46, 50, 66)
  was found, paired by its code, proved (link 2), listed and read by
  signed calls, its /slice played. NO SERVER CHANGE IS NEEDED for this
  TV. What is kept (the id, the pairing) survives restarts and an
  install over.
- THE SOUND: plays from /slice and from the Public library's route,
  seeks in about a second. ITS CLOCK MOVES IN 0.2 s STEPS (currentTime
  and timeupdate alike): the lit word needs the time reckoned between
  steps. THE FIRST SOUND of an .m4b with its index at the end, from a
  Pi Zero 2 W: 3.6 - 11.2 s, growing with the sound (11.2 s for 15.7
  hours); 1.1 s from the Public library, index first.
- SPEED: ANY playbackRate BUT 1 IS SILENT (the clock runs at it). LG's
  forum: so for every packaged app. No reading speed by playbackRate.
- THE REMOTE: arrows 37 - 40, OK 13, Back 461, 33 once by mistake (a
  key by the volume's), and a pointer with a wheel; no media or colour
  key has come from it. The page stands still while hidden;
  `webOSRelaunch` when it comes back.
NOT YET SAID: how fast a held key repeats after its first 0.5 s; when the screen saver comes (none in
7 minutes); a sound with its index first from BookManager (is the index
the wait?); whether the sound returns at once when a speed goes back to
1; anything of an older TV.

THE OWNER'S SET-UP: Windows, PowerShell, the repository in
C:\src\ReaderWebOS, Node 22.24, LG's tools 3.2.6 (global), the TV
named `tv` in them (by its cable's address). From zip 04: `npm install`
once, then `npm run tv` each time - it ends showing the TV's log
(reader.txt, which he uploads; the probe's is probe.txt). He had not
used npm or the tools before: every step met is in README. HE FOUND
THE PROBE "horrible to use" (22:21): few presses, nothing that waits
on him, nothing that takes the sound over.

## Next, in this order

1. AT HIS "next": ZIP 07 = (b), FIRST HALF - THE LIBRARY READS ITS
   BOOKS: each listed book's package read by signed /book calls
   (Link.ts's `call`, blocks of 512 KiB at most) - the ZIP's directory
   from its tail, META-INF/container.xml, the OPF: title, authors,
   dc:identifier, the cover's entry. From ReaderVega, nearly as they
   are: src/Zip.ts (the probe's app/js/zip.js is it in ES5),
   Inflate.ts, Xml.ts, Epub.ts's EpubArchive and readPackage (its
   lines 182 - 506), Covers.ts's BookMeta. ONE BOOK AT A TIME, off the
   screen's way; what was read KEPT (localStorage, by server id + path
   + size + modified) so a start reads only what is new; a book that is
   not a ZIP (no end record - still being copied, or a failed
   transfer) PASSED OVER QUIETLY and tried again when its size
   changes; lengths checked before they are added. The list then shows
   title and author; ONE ENTRY FOR ONE BOOK across servers (ui-design-1
   1.3, 1.6a: identity = dc:identifier and title; the same title by
   the same first author is one). ui-design-1 1.6d: "Getting books
   from <name>" with its progress the first time. THEN ZIP 08 = (b),
   SECOND HALF: the covers, the grid as ui-design-1 3 has the library
   screen (read it first - the rule above).
2. THE READER, further: (c) a book
   opened on its page at its kept place (Book, Settings); (d) the sound
   and the lit word - the element's time in 0.2 s steps, reckoned
   between; "getting the sound" said while the first sound is waited
   for (up to 11 s seen); Play / Pause on OK and on the screen (the
   remote has no media keys); NO SPEED SETTING until Open's first point
   is answered; (e) the page's menu. The screens new, in HTML / CSS, by
   Epubunum's notes/ui-design-*.md and ReaderVega's behaviour; every
   screen by the arrows AND the pointer.
3. Code-only linking (Link-protocol 6b) - the link site called from
   the page (by https; no cross-origin rule on this TV).
4. The Public library's books and sound in the reader (its route plays
   on the TV).
5. Other TVs: an LG of another year (does it hold the page to CORS?
   does Chromium 68 run the bundle?), Tizen's packaging and keys -
   BookManager's CORS only if one asks (notes/webOS.md 7); the stores
   (LG's rules to read then - Back on the first page, notes/webOS.md 3;
   whether a store install behaves as a Developer Mode one; the log's
   sending out).

## Open, the owner's

- READING SPEED ON LG: playbackRate is silent there (notes/webOS.md 5,
  9b). Either the LG reader has no speed, or another way is probed
  first - none tried: `preservesPitch = false`, a `<video>` element,
  Media Source Extensions, the sound decoded by the page and played
  through Web Audio (the page then stretches it itself: the largest of
  them). Told him 22:27; his to say before (d)'s speed.
- Back on the first screen: the readers' rule or LG's (notes/webOS.md 3).
- The app's id `com.epubunum.reader` (the other readers') and its title
  "epubunum" - both cannot change once published.
- The first sound of a book whose .m4b has its index at the end (up to
  11.2 s from the Zero for 15.7 hours): Creator could write the sound
  with its index first - Epubunum's, not this repository's. Likely the
  wait, not shown (no such sound played from BookManager yet).
- A log sent to BookManager and shown by its admin program (he asked
  19:21 "Can we use bookmanager in pc to see log?"; told: not in the
  link today - a proposal if he wants one). Since zip 04 the reader's
  log shows on his computer as it is written: perhaps answered.
- This repository has no licence file (as the others).

## Owed to other repositories' notes

- Epubunum, notes/OtherPlatforms.md: its map (LG TVs: WhisperBooks/
  ReaderWebOS, the probe run, the reader begun); section 3 - CORS NOT
  enforced on the owner's TV (so section 7's order: no BookManager zip
  before the web reader), the origin "file://<app id>-webos", the
  engine by the log not the year, webOS TV 26's ACG, no cookies in a
  packaged app, module scripts, THE CLOCK'S 0.2 s STEPS, NO SOUND AT
  ANY SPEED BUT 1 (LG's forum: every packaged app); section 5 - the
  build as chosen (TypeScript, esbuild, ONE classic script, Chromium
  68); section 6 - only if a TV asks. With its next zip.
- Epubunum, notes/Web-libraries.md and web/public-slice/README.md: THE
  WORKER'S workers.dev ADDRESS IS OFF (404, "error code: 1042") since
  the deploy that gave it its route; https://public.libunum.com/slice
  answers (206, the right headers - asked 2026-12-12) AND PLAYS ON THE
  TV (9b). Both notes still give the workers.dev address as the one
  that works; its CLAUDE.md's "zip 545's route and the curl test - not
  reported back" is answered. ReaderVega already uses the route.
- Epubunum, notes/Link-protocol.md 4.3 / 4.5: a look meets Creator's
  /info on the link's port ("app":"EpubBuilder") - a reader lists only
  "app":"BookManager" (it says so already; the probe did not do it).
  Its section 7: the paragraph on books not whole, written out in
  fpcBookManager's notes/books-not-whole.md 8.
- Epubunum (Creator): a book's sound written with its index FIRST -
  the first sound of a long book waits up to 11 s on a TV for an index
  at the end (notes/webOS.md 9b; likely, not shown).
- fpcBookManager: its deliveries 73 (notes/books-not-whole.md) and 74
  (kickstarter 5.5) took what this repository had found; its Proposal
  A (leave out a book with no end record) is the owner's to say there.
  NEW (notes/webOS.md 9c): a reader asked a server of BUILD 50 for a
  6a code, the server took the call, and the code did not show in the
  admin program (the owner 22:52) - its delivery 65 has the admin
  program refuse a server before 65: if that is it, the admin program
  should SAY so where the code would be, and a reader's /pair to such
  a server leaves a code nobody can read. (That server updated to 74:
  its code showed and the TV paired - 23:00.) AND: the admin program
  0.0.74 on Windows, "Find": "2 heard" - the two Linux servers, NOT
  the Mac's (build 74, restarted two minutes before, running, on the
  same network; the TV's look finds it) - his screenshot of 23:12.
  KNOWN of that computer since Epubunum's zip 671 (ui-design-3 5: it
  never hears the Mac's announcements by UDP; the Mac's address answers
  by TCP - why the readers got "Look on this network"). THE ADMIN
  PROGRAM HAS NO LOOK: its "Find" only hears; an address typed is its
  only way to such a server. To offer there.

## Zip 01 (on top of the empty repository): the probe

Files: everything - README.md, CLAUDE.md, .gitignore, app/ (appinfo.json,
index.html, css/probe.css, js/version.js, sha256.js, ui.js, link.js,
zip.js, sound.js, probe.js, icon.png, largeIcon.png), tools/make_icons.py,
notes/webOS.md.
- WHAT IT IS: README.md's "The probe". One screen: a list of rows (the
  5-way keys or the pointer), the log, a pad for digits (the pairing
  code, an address). js/link.js is link 2 as a reader speaks it (/pair
  and /pair/confirm with client=NAME&id=UUID, /info?client=&nonce= and
  its proof against the address called, signed calls, the signed /slice
  address); js/sha256.js checks itself at each start against FIPS's and
  RFC 4231's vectors and Link-protocol's 12a and 12c ones; js/zip.js is
  ReaderVega's Zip.ts in ES5 (the directory from the tail, a stored
  entry's data offset); js/sound.js the one <audio> and its test.
- SEEN HERE (Chrome 158 headless, bookmanagerd 0.0.72 built here): all
  seven scripts parse as ES5; the hashes agree with Node's crypto (12
  lengths, 5 keys) and the link's vectors. As a browser is: /info "the
  server answers but the page may not read it" (found by a second,
  no-cors question), and the log sent to `nc -l 8099` arrives whole
  with the call's own lines (`Origin: null` from Chrome). With Chrome's
  cross-origin checks off: a wrong code refused, paired by the code,
  the pairing PROVED, /books signed (a book whose name has accents, an
  apostrophe, "&" and brackets among them), a 512 KiB block, the
  directory, the sound by the signed /slice - played, speeds 1 / 1.25 /
  1.5 / 0.75 measured as asked, two seeks, a pause; the server's log
  "LG TV (webOS) paired by the code". The look round a network (a
  stand-in bridge): found once, its other addresses said once. The pad
  and the rows by keys and by the pointer. ares-package 3.2.6 made
  com.epubunum.reader_0.0.1_all.ipk from `app/`.
- NOT KNOWN UNTIL THE TV: everything of the TV's - that the app
  installs and starts; that the service bridge answers as written (the
  model, the version, the TV's address) and that webOS 26's ACG lets it;
  whether `requiredACG` troubles an older TV's installer; the layout on
  the TV's screen; every key code; and all that notes/webOS.md marks TO
  PROBE. The Public library's row has met only this workspace's proxy:
  nothing is known of it.

## Zip 02 (on top of zip 01): what the TV said; only BookManagers; the clock; the sound's index

Files: README.md, CLAUDE.md, notes/webOS.md, app/appinfo.json,
app/js/version.js, probe.js, sound.js, link.js (comments only).
- THE OWNER'S FIRST RUN (the logs of 17:52 and 17:59) is written up:
  notes/webOS.md 9 and its "SEEN" marks, README's Status and its
  Windows steps (Node 20 or later - the tools' own floor; PowerShell's
  execution policy; the Key Server and port 9991; which address;
  "prisoner"; the log by the inspector).
- probe.js: only "app":"BookManager" with an id is listed (the owner's
  look listed Creator, running on his PC: "Builder is running ATM");
  the others are said in one line. mp4Index: an MP4 sound's first 4
  KiB read by /book, its boxes walked - the index (moov) before the
  sound (mdat) or after it - said before the sound starts (the 5.4 s
  to the first sound of his .m4b: to be explained or not by it). The
  pointer's button down and up said once each (he "tried clicking" a
  row and no click came; later clicks did).
- sound.js: the test says it begins and names its seeks ("the gaps and
  jumps heard are the test's" - the owner 17:59: "a clip started
  playing then keeps cutting out"); after speed 1, currentTime is read
  every 20 ms for 3 s: how often it changes and its largest step (the
  lit word follows the sound by it; timeupdate comes every 200 ms).
- A comment on every function, the inner ones too.
- SEEN HERE (Chrome 158 headless, bookmanagerd 0.0.72): ES5 parse of
  all seven; the stand-in Creator said and not listed; mp4Index on two
  real files (index first, index last) and on nonsense; the whole run
  as zip 01's with the new lines - "index ... at its END", "currentTime
  read 150 times in 3 s: it changed 150 times, its largest step 22 ms"
  (Chrome's own clock: the TV's is the question); the package made.
- NOT KNOWN UNTIL THE TV: what the two new questions answer there; that
  an install over 0.0.1 keeps the pairing.

## Zip 03 (on top of zip 02): run 2's findings; the Public sound's address; a book that is not a ZIP; the speed row; the log taken by Node

Files: README.md, CLAUDE.md, notes/webOS.md, .gitignore (as zip 01's -
see below), app/appinfo.json, app/js/version.js, probe.js, sound.js,
tools/logcatch.js (new).
- THE LOG OF 0.0.2 (the owner's probe.txt, 19:35) is written up:
  notes/webOS.md 9a and the "SEEN" marks it moves.
- "Nothing happening" (the owner 19:28, after OK on the paired row):
  the log - the smallest book was "not a ZIP (no end record)" and the
  probe stopped there, twice; he was copying books onto that server.
  Now the chain goes on to the next book and says what such a book
  looks like.
- THE PUBLIC SOUND: the TV's player gave error 4 at once. Not the TV:
  the workers.dev address answers 404 "error code: 1042" (curl, from
  here), the route answers as it should. PUBLIC_SLICE is the route now.
  And a sound the player refuses is asked for again by the page (16
  bytes): its status, type, Content-Range and first bytes are logged -
  the 404 would have been in the log.
- "Sound: speed 1 > 1.25 > 1.5 > 0.75" in both lists (Sound.speed): the
  playing book at the next speed at each OK - for the owner's ear (the
  pitch), not said yet: the test's 5 s a speed among its jumps is no
  way to judge it.
- tools/logcatch.js (Node): takes the POSTed log into probe.txt, prints
  the computer's addresses and each log's size, sender and Origin -
  what the one-line listener given in the chat at 19:21 did (he used
  it: this probe.txt came by it). README's "Getting the log" leads with
  it.
- .gitignore (the owner 19:35: "Add probe.txt to gitignore"): it has
  named probe.txt since zip 01; the same file is in this zip again in
  case that one did not land.
- SEEN HERE (Chrome 158 headless, bookmanagerd 0.0.72): ES5 parse of
  all seven; the chain past a 2.5 MB "partial copy" to the next book;
  the Public row to its end by the route (first sound 1.6 s); its
  /slice made to answer 404: the same two error lines as the TV's log,
  then "HTTP 404 ... its first bytes "error code: 1042""; the speed row
  1.25, 1.5; logcatch.js taking the probe's log ("sent - HTTP 200");
  the package made.
- NOT KNOWN UNTIL THE TV: that its player takes the route's /slice
  (https, the Worker's headers).

## Zip 04 (on top of zip 03): the reader begins - the build, the link kept, the BookManagers and their books; run 3's findings; the log by itself

PACKAGE CHANGE: package.json is NEW (esbuild 0.28.2, typescript 7.0.2,
acorn 8.19.2 - the build's and the check's, nothing that goes onto the
TV) - `npm install` once.

Files: README.md, CLAUDE.md, .gitignore, notes/webOS.md, package.json
(new), package-lock.json (new), tsconfig.json (new), src/ (new: main,
Servers, Link, Sha256, Http, Store, Tv, Log, LogSend, Version, Ui,
Library, LinkPanel, PadBox, Box, MenuBox), app/appinfo.json,
app/index.html (now the reader's page), app/probe.html (new: the
probe's page, index.html as it was), app/css/reader.css (new),
app/js/version.js, app/js/probe.js, tools/build.js (new), tools/tv.js
(new), tools/check.js (new), tools/logcatch.js.
- THE BUILD (the owner 22:08: "OK, going to do #3 now and that base
  sounds good"): tools/build.js - esbuild bundles src/main.ts into
  app/js/reader.js, one classic script for Chromium 68, its version
  from appinfo.json. `npm run tv` (tools/tv.js): build, ares-package,
  ares-install, ares-launch, then the TV's log in the same window.
- THE READER SO FAR (Next 2a): Store.ts keeps the id and each
  BookManager (id, name, nick, where it answered, other addresses, the
  token) under ONE key; the probe's "readerId" and "linkTokens" are
  read over it and written with it, so the probe and the reader are
  one reader to a server and the pairing made by the probe on the
  owner's TV stays. Servers.ts: each known server asked every 10 s (a
  paired one to PROVE - nothing else is sent before; one not paired
  only /info), /books every 20 s, the look round the TV's /24 (32 at a
  time, 1.5 s each) at the first start, when a paired one has failed
  twice, every 5 minutes while one is away, and from its row; another
  address of its own tried first; "not on the network" after a whole
  look; a server that says it holds no pairing is believed (the token
  forgotten); one only ever found and gone thrice is dropped. Ui.ts:
  layers, the arrows / OK / Back (461, and Esc / Backspace on a
  keyboard), 1536 / 1537 never keys, a held OK or Back one press, the
  pointer's hover, click and wheel. Library.ts: the list (9 rows, the
  arrows past its ends, 33 / 34 a screenful, the wheel), "Unavailable"
  for a book whose server is away. LinkPanel.ts: ui-design-3 5's
  "Private library" - opens by itself while nothing is paired, closes
  by itself on pairing. PadBox.ts: the code or an address by the pad's
  keys, the pointer or number keys. MenuBox.ts: the log, the probe, the
  version, Exit.
- THE LOG BY ITSELF (the owner 22:25: "Your log instructions make it
  stay waiting for log before we try launching it"): LogSend.ts - the
  computer's address typed once and kept; asked once at each start (and
  once 8 s later); while it answers, new lines are POSTed to
  /reader-log?at=N as they are written. tools/logcatch.js prints them
  and writes reader.txt (at=0 begins it anew); the probe's whole log
  still goes to probe.txt. `npm run log` is the listener alone.
- THE PROBE: its page is probe.html; a row "Back to the reader" before
  Exit; "Forget everything kept" forgets the reader's too.
- RUN 3 (0.0.3, his probe.txt of 22:21) is written up: notes/webOS.md
  9b, 5 (SPEED), 3 (key 33), 8 (LG's forum). What it corrects: zips 01
  - 03 called the speeds "real" by the clock; they are silent.
- SEEN HERE (Chrome 158 headless, bookmanagerd 0.0.72): `npm run
  check` all right. A first start with ?bm=: the panel opens by
  itself, OK asks for a code, a wrong code "Not paired: wrong code
  (HTTP 403)", the right one by the arrows and OK alone - PAIRED,
  proved, 5 books, the panel closed, the choice on the first book. A
  second start: proved and listed in 40 ms with no code. THE TV'S
  STATE AFTER ZIP 03 (only the probe's "readerId" and "linkTokens"
  kept, a stand-in bridge): "1 pairing(s) taken from the probe", the
  look finds where it is, proved, listed - no code, no panel. The probe
  from the menu: it finds the server "PAIRED with this reader", proves,
  lists; "Back to the reader": proved again. With the stand-in bridge:
  the look (253 addresses; the server once, its other addresses said).
  19 books: Down past the 9th row, PageDown / PageUp, the wheel, Up to
  the buttons. The server killed: "no answer", the look, "not on the
  network", its books "Unavailable"; started again: back in 8 s. Its
  pairings emptied: "holds no pairing ... forgotten here", the panel
  open by itself, no token kept. The log: asked for once from the menu
  - the listener prints the lines; a second start sends by itself.
  `npm run pack` made com.epubunum.reader_0.0.4_all.ipk.
- NOT KNOWN UNTIL THE TV: all of it there - that the bundle runs; that
  the probe's pairing is taken over (the server paired at once, no
  code); the look's 11 s with three BookManagers of two addresses
  each and Creator; the layout and the size of the letters on the
  screen; the list by the remote and the pointer; that the log reaches
  the computer from `npm run tv` on Windows (the listener and LG's
  tools in one window).

## Zip 05 (on top of zip 04): the library's menu as the other readers'; a book's menu by OK held; the pairing box says what happens; Exit ends `npm run tv`

NO PACKAGE CHANGE.

Files: README.md, CLAUDE.md, notes/webOS.md, app/appinfo.json,
app/js/version.js, app/css/reader.css, src/Library.ts, MenuBox.ts,
LinkPanel.ts, PadBox.ts, Ui.ts, LogSend.ts, main.ts, tools/logcatch.js,
tools/tv.js.
- THE MENU WHERE HE LOOKS FOR IT (the owner 23:17: "I'm used to opening
  the menu to change library - see ui-design.md"; zip 04 had a "Private
  library" button beside Menu, and his first presses in three starts
  were Up, Right, OK - the Menu). As ui-design-1 1 / 3.12, ui-design-3
  5 - 6 and reader-menu.md: the title line "Library : Private - N Books
  (m unavailable)" with the ONE Menu button; the library's menu Select
  library (its value the library shown), Settings, About, Exit; a
  submenu over the menu, Back one level back to the row that opened it
  (Ui.ts: a box under another is not drawn); no Back rows. Select
  library: Private ("From your own server (if installed)") and Public
  (faint - "not in this version yet"); PRIVATE CHOSEN WHILE SHOWN
  OPENS THE LINK PANEL (1.6c). The panel's Done, and a pairing made,
  close every box; its Back only itself. Settings: Send the log to a
  computer, The probe (the making's rows; the real ones with what they
  set). About: the version, the TV's model and webOS. Back does
  nothing in the library.
- A BOOK'S MENU BY OK HELD (3.12: "A TV: OK held on a cover opens its
  menu, OK opens the book"; ReaderVega's LibraryMenu): its title the
  book's ("... - unavailable"), Open book first when it can be opened,
  then the library's rows. This book is left out (no files kept: none
  of its rows can do anything). Ui.ts: an item with a `hold` acts on
  OK's "up"; 0.6 s down is the hold; the pointer's button held too.
- THE PAIRING BOX SAYS WHAT HAPPENS IN IT (22:43's two requests left
  nothing in the log but "asking"): "the pad is open", "the pad says
  ...", "the pad closed with nothing sent (N typed)"; its words say
  where the code shows (the server's panel, or the admin program WHILE
  CONNECTED TO THAT SERVER). A failure inside a promise is logged
  ("unhandledrejection"). A held key is said once ("key: N held - it
  repeats"). WHICH number key came is never logged (a code is typed
  with them: the first-seen lines of 0.0.4 would have held its digits
  on a remote with number keys).
- EXIT ENDS `npm run tv` (the owner 23:15: "Why doesn't npm run tv exit
  when I exit the TV app?"): the menu's Exit sends the last lines with
  "&end=1" (LogSend.sayEnd, a second at most), then window.close();
  tools/logcatch.js says "the reader has ended", tools/tv.js ends
  there (`npm run log` goes on listening). Home only hides the reader:
  nothing can be sent then.
- THE LOGS OF 0.0.4 (22:38, 22:59, 23:13) and what was learnt of the
  servers' side are written up: notes/webOS.md 9c; "Owed" here.
- SEEN HERE (Chrome 158 headless, bookmanagerd 0.0.72): `npm run
  check` all right. A first start: the panel by itself; Back, then
  Menu > Select library > Private > the server > the pad; Back in the
  pad ("closed with nothing sent"); two digits and OK ("Six digits,
  please."); the code - PAIRED, every box closed, the first book
  chosen. OK short on a book: its box; OK held 0.9 s: its menu while
  the key is still down, Open book; the pointer held and clicked the
  same. Up to Menu, OK, OK, OK: the panel; Back x3: Select library on
  Private, the Menu on Select library, the library; a fourth Back:
  nothing. Settings and Back; About and Close: the menu again on their
  rows; the panel's Done: the library. 19 books: 10 rows, the arrows,
  33 / 34, the wheel. The probe's pairing taken over; a pairing the
  server forgot: the panel by itself. Exit with a listener that ends
  as tools/tv.js does: "the reader has ended", the listener gone.
- NOT KNOWN UNTIL THE TV: that OK's "up" comes from LG's remote as from
  a keyboard (if it does not, OK on a book does nothing for 0.6 s and
  then opens its MENU - the log will say "menu: of ..."); whether a
  held key repeats; that window.close() still ends the app after the
  wait for the listener; how the title line and the boxes look there.

## Zip 06 (on top of zip 05): a handover - notes only

NO PACKAGE CHANGE. No code changed: the version's number only.

Files: CLAUDE.md, notes/webOS.md, app/appinfo.json, app/js/version.js.
- The owner, 23:36: "you want to switch session?" - yes: this file and
  notes/webOS.md carry what the session knew.
- notes/webOS.md 9d: zip 05 on the TV (23:31 - 23:36) - OK's "up"
  comes; a held arrow repeats, 0.5 s to the first; OK held on a book
  opens its menu ("works"); Exit; "All seems OK".
- This file: where it stands, what zip 07 is (Next 1), that the test
  scripts are a session's own.
- NOT KNOWN UNTIL THE TV: nothing new - 0.0.6 is 0.0.5 with another
  number.

Last number used: 6
