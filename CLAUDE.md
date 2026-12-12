# CLAUDE.md - working rules for this repository

Read README.md first, then this file. Keep both up to date with every
change. The rules follow Epubunum's CLAUDE.md (same owner, same
conventions) as ReaderVega's and fpcBookManager's do; where this file is
silent, that one applies.

## What this is

ReaderWebOS: epubunum's reader for LG TVs (webOS) - a packaged WEB APP
(`app/`), streaming only, written from Epubunum's notes/Link-protocol.md
with ReaderVega's behaviour as the model (its plain TypeScript - Zip,
Inflate, Xml, Epub, Book, Settings, Log - is what the reader will be
made from; Epubunum's notes/OtherPlatforms.md 5). It speaks LINK 2 from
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

- NEVER commit or push, and never offer to. The owner applies the zips,
  packages, installs on his TV and pushes.
- Zips: ReaderWebOS-NN-topic.zip, only the files changed since the one
  before, paths from the repository's root, each saying what it goes on
  top of. A number is never reused. No unzip commands with a delivery.
- VERSIONS 0.0.N: every zip sets VERSION_BUILD in `app/js/version.js`
  AND "version" in `app/appinfo.json` (LG wants three numbers, no
  leading zeros) to its own number, and "Last number used" at the end
  of this file. Major / minor only when the owner says.
- "NEXT" AFTER A ZIP MEANS IT RAN AND WAS RIGHT; what is wrong he says.
  Each zip says ONCE, in its summary, what is not known until the TV
  has run it.
- THE LOG FIRST: never a cause before the TV's log is read (README:
  "Getting the log off the TV"); its first line has the version that
  ran. A command given to the owner is given in full, every time -
  never "the command from earlier".
- NOTHING ABOUT webOS FROM MEMORY: LG's own pages, named in
  notes/webOS.md with the day they were read; a third party's word is
  marked so; what only the TV can say is TO PROBE until a log says it.
  A fact learnt goes into notes/webOS.md in the same zip.
- THE OLDEST TV DECIDES THE JAVASCRIPT. Until the owner has chosen it
  (the probe's log says what his TV takes): ES5 only in `app/js/` - no
  let / const, arrow functions, template strings, Promise, classes.
  Never a module script (notes/webOS.md 1). Checked before a delivery:
  every file parses as ES5 (below).
- ONE media element (notes/webOS.md 5). Every screen works by the
  5-way keys AND by the pointer; a held key is one press where a press
  acts (OK, Back).
- ASCII-only sources; a comment on every declaration.
- SECRETS: a pairing's token is never logged, never shown, never in an
  address but link 1's - and link 1 is not spoken here. A /slice
  address's proof is cut from what is logged.
- WHAT A SERVER SAYS IS CHECKED BEFORE IT IS USED: lengths of a ZIP are
  never added before they are checked; a proof is compared before
  anything else goes to that address; a name of the other end is one
  line before it is shown.
- A change to what the reader sends is a change to the link: Epubunum's
  notes/Link-protocol.md first (its repository, its zips - ONE
  REPOSITORY'S ZIPS AT A TIME; what is owed to another repository's
  notes is listed here until its zip is made).
- No absolute paths, user names, machine names or addresses of the
  owner's network in tracked files.

## What the workspace can do (and did for zips 01 - 02)

- ES5: `npm i acorn`, then acorn.parse(file, {ecmaVersion: 5}) on every
  file of `app/js/`.
- THE PAGE RUNS IN CHROME THERE: `app/index.html` as a file in headless
  Chrome (Playwright), against a bookmanagerd built in the workspace
  (fpcBookManager's CLAUDE.md says how: apt's fp-compiler-3.2.2 and
  fp-units-rtl / -base / -fcl / -net-3.2.2; `fpc -Fu../common
  bookmanagerd.lpr`; a book folder with an EPUB whose audio is STORED,
  made with ffmpeg and Python's zipfile). The pairing code is read from
  the server's own state as the command line reads it (/admin/status
  with the settings file's local token, from 127.0.0.1). Chrome as it
  is refuses to read the server's answers (no CORS there yet): the run
  of the whole probe needs `--disable-web-security`. A stand-in for the
  TV's service bridge (window.PalmServiceBridge) gives the page an
  address to look from.
- PACKAGING: `npm i @webos-tools/cli`, `ares-package --no-minify app`.
- A stand-in Creator (a few lines of Python answering /info with
  "app":"EpubBuilder" on 47822) for what a look must not list; a sound
  whose index is at its end: `ffmpeg -i in.m4a -c copy -movflags
  -faststart out.m4a` (the ffmpeg there writes it first by itself).
- NOT there: a TV, its engine, its player, its remote, its Luna bus.

## Where it stands (2026-12-12 18:00, zip 02)

THE PROBE HAS RUN ON THE OWNER'S TV (zip 01, 17:37 - 17:58), an LG
43QNED756RA: notes/webOS.md 9 has every finding. In short:
- Chromium 108 (a 2023 set on the table's 2024 engine): modern
  JavaScript throughout.
- NO CROSS-ORIGIN RULE BIT: bookmanagerd as it is (builds 46, 50, 66)
  was found, paired by its code, proved (link 2), listed and read by
  signed calls, its /slice played. NO SERVER CHANGE IS NEEDED for this
  TV - "Next" 2 of zip 01 (BookManager's CORS) is parked.
- The sound: plays, seeks (about a second), speeds 1.25 / 1.5 / 0.75
  real, timeupdate every 200 ms; 5.4 s to the first sound of a 752 MB
  .m4b from a Pi Zero 2 W.
- The TV's services answer through the bridge called directly.
NOT YET SAID by any log: the remote's keys but OK (arrows, Back, media,
colours), how finely currentTime moves between timeupdates (zip 02
asks), where the slow-starting sound's index lies (zip 02 asks),
whether the voice keeps its pitch at speed (the owner's ear), when the
screen saver comes (none in 7 minutes), whether what is kept survives a
restart and an install over (zip 02's install says: "this is launch
N", the row "paired"), the Public library's row.

THE OWNER'S SET-UP: Windows, PowerShell, the repository in
C:\src\ReaderWebOS, Node 22.24, the tools 3.2.6, the TV named `tv`
in them (by its cable's address); the log taken by the inspector
(`Log.text()` in its Console - README). He had not used npm or the
tools before: every step met is in README now (the execution policy,
the Key Server, "prisoner", which address).

## Next, in this order

1. ZIP 02'S LOG: the keys, the clock between timeupdates, the sound's
   index, launch 2 - and his ear on the voice at 1.25 and 1.5.
2. THE OLDEST TV to support - THE OWNER'S to say: his own is Chromium
   108. It decides the language level and so the build: TypeScript
   compiled down to ONE classic script (as OtherPlatforms 5 proposes -
   then Node and a bundler are part of every build), or plain scripts
   as the probe. ASK before the reader's first zip, with one proposal.
3. THE READER, in small zips: (a) the link kept between starts - the
   BookManagers found, paired and proved at each start, their books
   listed (the probe's link.js and sha256.js are its base; ReaderVega
   still speaks link 1); (b) the library screen - covers, titles,
   authors (ReaderVega's Zip, Inflate, Xml, Epub, Covers); (c) a book
   opened on its page at its kept place (Book, Settings); (d) the sound
   and the lit word - by what the clock test says; (e) the page's
   menu. The screens new, in HTML / CSS, by Epubunum's
   notes/ui-design-*.md and ReaderVega's behaviour.
4. Code-only linking (Link-protocol 6b) - the link site called from
   the page (by https; no cross-origin rule on this TV).
5. The Public library's books and sound.
6. Other TVs: an LG of another year (does it hold the page to CORS?),
   Tizen's packaging and keys - BookManager's CORS only if one asks
   (notes/webOS.md 7); the stores (LG's rules to read then - Back on
   the first page, notes/webOS.md 3; whether a store install behaves as
   a Developer Mode one).

## Open, the owner's

- The oldest TV supported, and so TypeScript with a build or plain
  scripts (Next 2).
- Back on the first screen: the readers' rule or LG's (notes/webOS.md 3).
- The app's id `com.epubunum.reader` (the other readers') and its title
  "epubunum" - both cannot change once published.
- The first sound of a book whose .m4b has its index at the end (if
  zip 02 says that is the 5.4 s): Creator could write the sound with
  its index first - Epubunum's, not this repository's.
- This repository has no licence file (as the others).

## Owed to other repositories' notes

- Epubunum, notes/OtherPlatforms.md: its map (LG TVs: WhisperBooks/
  ReaderWebOS, the probe run); section 3 - CORS NOT enforced on the
  owner's TV (so section 7's order: no BookManager zip before the web
  reader), the origin "file://<app id>-webos", the engine by the log
  not the year, webOS TV 26's ACG, no cookies in a packaged app, module
  scripts; section 6 - only if a TV asks. With its next zip.
- Epubunum, notes/Link-protocol.md 4.3 / 4.5: a look meets Creator's
  /info on the link's port ("app":"EpubBuilder") - a reader lists only
  "app":"BookManager" (it says so already; the probe did not do it).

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
  seven scripts parse as ES5; the hashes agree with Node's crypto (13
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

Last number used: 2
