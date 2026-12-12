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

## What the workspace can do (and did for zip 01)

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
- NOT there: a TV, its engine, its player, its remote, its Luna bus.

## Where it stands (2026-12-12, zip 01)

The probe is delivered; nothing has run on a TV. The owner has an LG TV
(model and webOS version not yet said - the probe's log has them) and
thinks he has an LG developer account; he has not made a web app
before: README.md's "Once" sections are his first steps - whether they
are right for his TV is the first thing to hear.

## Next, in this order

1. THE PROBE'S LOG from the owner's TV. It says: the engine and webOS
   version; the page's origin and the `Origin` sent; whether
   BookManager's answers can be read at all; the keys; and - when they
   can be read - pairing, link 2, the blocks, the sound.
2. FROM THE LOG, most likely: BOOKMANAGER'S CORS - bookmanagerd first
   (fpcBookManager's uServer: the headers on every answer, `OPTIONS`
   answered without a token, the headers exposed), then the Delphi
   server (Epubunum's uLink) and notes/Link-protocol.md; the Public
   bucket's CORS policy (the owner, in Cloudflare). Epubunum's
   notes/OtherPlatforms.md 6 has what and why. THE OWNER'S TO DECIDE
   FIRST: every origin, or only a packaged app's - with the TV's real
   `Origin` in hand. Then the probe again, to its end.
3. THE OLDEST TV to support, with his TV's engine known: it decides the
   language level and so the build (TypeScript compiled down to one
   classic script, as OtherPlatforms 5 proposes; or plain scripts).
4. The reader: Zip, Inflate, Xml, Epub, Book, Settings, Log from
   ReaderVega (copies, as the readers keep them); the link from this
   probe's link.js and sha256.js (ReaderVega still speaks link 1); the
   screens new, in HTML / CSS, by Epubunum's notes/ui-design-*.md.
5. Code-only linking (Link-protocol 6b): the link site's api called
   from the page - it owes CORS too (notes/webOS.md 7).
6. The Public library's books and sound.
7. Tizen's packaging and keys; the stores (LG's rules to read then -
   Back on the first page, notes/webOS.md 3).

## Open, the owner's

- CORS for every origin or only a packaged app's (Next 2).
- The oldest TV supported (Next 3).
- Back on the first screen: the readers' rule or LG's (notes/webOS.md 3).
- The app's id `com.epubunum.reader` (the other readers') and its title
  "epubunum" - both cannot change once published.
- This repository has no licence file (as the others).

## Owed to other repositories' notes

- Epubunum: notes/OtherPlatforms.md's map (LG TVs: WhisperBooks/
  ReaderWebOS, begun, zip 01 the probe) and its section 3 (webOS TV 26's
  ACG; no cookies in a packaged app; module scripts) - with its next
  zip, or the CORS one.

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

Last number used: 1
