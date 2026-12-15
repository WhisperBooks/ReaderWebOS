# The LG store: Seller Lounge, the Alpha Test, the checklist, the UX scenario

Written 2026-12-14 (zip 34), after the owner's 17:29: "This is now good
enough for alpha testing - how do I get to that stage ?". What is here
comes from LG's pages and from the Seller Lounge user guide the owner
pasted at 17:38 (Seller Lounge's own site cannot be fetched from here -
its robots.txt). Nothing in it has been tried yet: mark what is, with
its date, as it is.

## 1. The two routes to testers

- **LG's Alpha Test** (Seller Lounge > Applications > Alpha Test): the
  app from the store, on named TVs only, before it is in the store.
  ITS CATCH: "This feature will only be opened to sellers that have
  entered a separate commercial contract for the time being for
  stabilization." - so ASK (1:1 Q&A > Partnership) before counting on
  it. The question, as given to the owner:

  > I'm an individual seller preparing a free read-along e-book reader
  > for webOS TV (app ID com.epubunum.reader), currently working on
  > webOS 9.2 / 2023 models. Before submitting it for QA I'd like to run
  > an Alpha Test with about N testers. The user guide says Alpha Test
  > is only opened to sellers with a separate commercial contract. Is it
  > available to me, or what would I need to do to get access?

- **Developer Mode** (no LG say-so needed): each tester makes a free LG
  developer account, installs Developer Mode from the store, switches
  it on, and installs the IPK - webOS Dev Manager (the webOS Homebrew
  project's desktop app, Windows / Mac / Linux) needs no Node and no
  ares tools. A session is at most 1000 hours (LG's forum: ares-extend-
  dev went in CLI 3.0.0 for that reason); EXTEND before it runs out, or
  the TV removes the app (README, "Once: the TV").

## 2. The Alpha Test, as the user guide has it

- webOS 3.0 (2016) and later. BY THE TV'S **WIRED** MAC ADDRESS - every
  TV has one even on Wi-Fi: Settings > All Settings > General > Devices
  > TV > TV Information. (StanbyME models: wireless only - no Alpha
  Test.)
- The Alpha Test menu opens once the app's registration has every
  mandatory field: File Upload, Images, Service Country Info., Display
  Info, Feature Info., Test Info. Terms agreed once per app, at its
  first test.
- CREATE: choose the IPK, the period (AT MOST 30 DAYS from its start),
  the TVs' MAC addresses (AT MOST 100; "Search Device" takes them from
  Membership > Device Info., which also takes an Excel file). Publish:
  10 - 40 minutes later the app is on those TVs only, under "Newly
  Updated Apps".
- ONE TEST AT A TIME per app. While it runs: its end date (up to 30
  days) and its TVs can change (Publish again: 10 - 40 min) - not its
  IPK. SO A NEW BUILD = Terminate, a higher version, a new test.
- Not straight after an approval ("wait for a certain period"). An app
  released before: the alpha's version must be higher than the last
  submitted. While a test is Published the app cannot be submitted:
  Terminate it, the submitted version the alpha's or newer.
- After a test: delete the alpha's app from the TVs ("to prevent
  confusion"). A device in a running test cannot be deleted from
  Device Info.
- His own TV: remove the Developer Mode copy first (the same app id).

## 3. Before registering

- A SELLER LOUNGE ACCOUNT is not the LG developer account (the one that
  signs in to Developer Mode); individual or corporate; no fee.
- THE APP ID: `com.epubunum.reader` - FINAL (the owner, 20:27: he owns
  epubunum.com). It is the Delphi readers' too (their Android package
  and iOS bundle identifier). LG's rules (pasted 20:24): set once,
  never changed after publishing; lowercase a-z, 0-9, minus, period, at
  least 2 long, starting with a letter or digit; not com.palm /
  com.webos / com.lge / com.palmdts; recommended: the company's domain
  reversed, ending in the app's name; with JS (Luna) services no minus
  and no period followed by a digit. Seller Lounge's form must spell it
  as appinfo.json does (a typo there, 20:30, fixed by him while a
  draft).
- THE PACKAGE: `npm run pack` - an unsigned IPK (LG signs it when
  submitted), without the source map since zip 35. The version in
  appinfo.json rises with every zip - each alpha must be higher than
  the last anyway.

## 3a. The registration's screens, as he went through them (2026-12-14)

- SERVICE PLATFORMS: webOS (not NetCast - LG TVs before 2014).
- WEBOS TV VERSIONS (if asked): for the alpha 24 and 25 - the two seen
  (his, his sister's); older ones once someone has tried them (the
  reader is built for Chromium 68 = webOS 5.0, 2020) - LG's QA tests
  every version ticked, and one failure sends the app back.
- FILE UPLOAD (0.0.42 uploaded 22:03): "Notification for using
  appinfo.json" - YES copies the id, version, resolution, icon, tile
  colour, title and description from the package (appDescription
  "Read-along books, streamed from BookManager" and iconColor #1c3454
  were out of date - CHANGED IN ZIP 44: "Read-along books, streamed from
  public or private epubunum servers" (the owner's words, 22:08) and
  #1e1e1e (Dark's page); 0.0.44's IPK uploaded over 0.0.42's). Then the
  icon refused (above).
- FILE UPLOAD: the IPK; Resolution 1920x1080 (LG recommends a second
  1280x720 package for HD TVs - not made: the app is scaled there);
  Chipset all (a web app); SDK version and file version from the
  package; Deep Link empty. A FILE VERSION MAY NEVER BE LOWER THAN ONE
  UPLOADED BEFORE - always the newest build. AND NONE BELOW 1.0.0
  ("File Version can't smaller than 1.0.0", 22:59): 1.0.N since zip 48.
- SERVICE PLATFORM: he chose "2020 and later" (SDK 5.0.0) - advised
  2023 and later (only a 2023 and a 2025 set have run it; whether an
  older engine holds the page to CORS - Private Servers - is not
  known). QA may test a 2020 - 2022 set.
- IMAGES: THE APP ICON FOR THE STORE IS 400 x 400 OR LARGER, square
  (Seller Lounge, 22:04: "Upload 400 x 400 pixels and greater icons
  only" - when "use the data of appinfo.json" took appinfo's 80 x 80
  icon; LG's appinfo page: the 80 x 80 is for testing, the store has
  its own) - store/icon-512.png (512 x 512 since zip 45 - "it says
  minimum"; zip 43's was 400 x 400; tools/make_icons.py).
- THE IMAGES PAGE (23:04): App Icon (no gradation on its background;
  400 x 400 or more, square; JPG / PNG, 5 MB); App Tile Color ("Background
  colors of icon and tile must be same" - picked by clicking the uploaded
  icon); Screenshots (AT LEAST THREE, 1920 x 1080, the first the primary,
  5 MB each); a Splash Screen Background (1920 x 1080, 10 MB). SO SINCE
  ZIP 49: every icon a FULL NAVY SQUARE (#1c3454 to the edge - the
  rounded tile on transparent corners would not match a tile), the tile
  #1c3454 (appinfo's iconColor again - zip 44's #1e1e1e undone, the
  owner 23:09 "We could add a Navy theme": a Navy theme owed to
  Epubunum), app/splash.png (appinfo's splashBackground, and the
  upload; zip 50: the title "epubunum Reader", the strap-line "You've
  seen the Film, now Watch the Book", a shelf of books, on the navy); store/screenshot-1-library.png (the primary: the Public
  library), -2-reading.png (Alice playing, the word and sentence lit),
  -3-book-menu.png (taken in Chrome, 1920 x 1080, from the real Public
  library).
  The app has icon.png 80 x 80 and largeIcon.png 130 x 130 (iconColor
  #1e1e1e since zip 44 - was #1c3454, the navy before themes; settled
  with the store's images).
- A BOOK FOR LG'S QA TESTERS: since zip 38 the first start shows the
  PUBLIC LIBRARY (public.libunum.com, 52 books on 2026-12-14): LG's QA
  sees books at once with nothing set up. A BookManager is optional -
  Select library > Private. (Before zip 38 the reader showed nothing
  without a BookManager on the same network: the store would have had
  to wait.) Mind the Public library's Worker cap (Epubunum's
  Web-libraries.md, "Costs, a cap and caching"): 100,000 requests a day
  - LG's testing is well inside it.

## 4. LG's App Self Checklist, item by item

From webostv.developer.lge.com, Distribute > App Self Checklist (the
full list is in a template downloaded from Seller Lounge: TAKE A FRESH
COPY each time - an old one is turned away). The reader's answer:

Content (every item required): sexual content, violence,
discrimination, crime and drugs, gambling, religious or national
themes - THE READER HAS NONE OF ITS OWN: the books are the user's, from
the user's own BookManager. (The public library's books, when it
comes, are public-domain titles: to look at then; the stores' age
ratings - supporter-packs.md.)

UX, MANDATORY:
1. All navigation keys work (4-way, OK, Back) - PASS.
2. Every cursor works with OK - PASS (OK on a row, a cover, a key of the
   pad; the pointer's click the same).
3. Back on the entry page shows the Home screen (webOS 23 - 25) - WAS
   A FAIL (Back did nothing in the library); FIXED IN ZIP 34: Back in
   the library calls the system's platformBack() - on webOS TV 6 and
   later the TV's own "exit the app?" popup, LG's Back Button guide.
   NOT YET SEEN ON THE TV.
4. Every object has a selection effect - PASS (the frame and colour of
   "focus"; the chosen cover's frame).

UX, recommended:
1. 1920 x 1080 - PASS (appinfo's resolution).
2. Buttons at least 75 x 75 - a row is 68 px high (60 + its frame): a
   near miss on a recommendation; a cover is far larger.
3. Text at least 20 px - PASS at the default columns (the smallest: a
   made cover's author, 20 px at 8 columns); BELOW at 9 - 12 columns (a
   made cover's author 13 px at 12) - the user's own choice.
4. Selectable states seen - PASS (dim rows faint).
5. A cue while loading - PASS ("Getting books from ...", its bar;
   "Starting the sound").
6. The wheel as a mouse wheel - PASS (down moves the grid / list down).
7. LG's virtual keyboard - NOT USED (digits come from the reader's own
   pad).
8. Playback from an on-screen menu - PASS (the page's menu: Pause /
   Play first).
9. Play and Pause keys each play AND pause - NOT SO: Play (415) plays,
   Pause (19) and Stop pause, Play/Pause (179) and a headset's toggle.
   To decide: make Play pause while playing and Pause play while
   paused?

Privacy and credentials:
1. No passwords, keys or tokens in the source; flagged: variable names
   with passwd / pwd / password / credential / TOKEN, and PEM headers.
   NONE HARD-CODED - but the pairing's words are "token" throughout
   (Store.ts, Servers.ts, Link.ts: the pairing token the BookManager
   gives the TV, kept on the TV; the header X-Link-Token): app/js/
   reader.js has "token" 56 times, "tokens" 8, "linkTokens" 2. A
   scanner by names will flag them. Either say so in Test Info. ("the
   per-TV pairing token issued by the user's own server at pairing; none
   is in the code") or rename them in the reader (the protocol's header
   is BookManager's: it stays). Encrypting stored settings: the pairing
   is in localStorage, in the clear.
2. No file named with those words - PASS.
3. (Not LG's item: the log.) The reader sends its log only to a
   computer `npm run tv` named in the launch's parameters (zip 36 - the
   menu row "Send the log to a computer" is gone): a store or alpha
   install is never given one, so it sends nothing anywhere. The probe
   row is in Settings only in developer mode (zip 37: About's Build 7
   times, as the other readers) - LG's testers see neither.

## 5. The UX scenario (a draft for Test Info.)

LG's testers follow it; the template is Seller Lounge's - this is what
goes in it.

epubunum is a read-along e-book reader: it shows a book's text and plays
its narration, the word being spoken lit. The books come from the
Public library on the web (free public-domain books, shown at the first
start) or from the user's own Private Server (BookManager - a free
server program on a computer or a Raspberry Pi on the same home
network).

1. FIRST START: the Public library - "Getting books from Public library"
   and a bar while each book's details are read (about a minute), then
   its covers: free public-domain read-along books (LibriVox
   recordings), nothing to set up.
2. YOUR OWN BOOKS (optional): Menu > Select library > Private opens
   "Private library": a row per Private Server found on the network (a
   free server program on a computer or a Raspberry Pi), then "Look on
   this network" and "Done". OK on one: a pad of digits; its six-digit
   code is on the server's own panel or its admin program's
   Devices tab - typed with the arrows and OK, the pointer or the
   number keys. Paired: the panel closes and that server's books
   are shown. Select library > Public goes back.
3. THE LIBRARY: covers in a grid; the arrows choose, OK opens the book,
   OK held opens its menu. Up from the top row reaches the Menu button:
   Select library, Settings (Look and Feel - the library's order,
   columns, theme; Controls - the keys; Keep the screen on), About,
   Exit. Back in the library: the TV's "exit the app?".
4. THE PAGE: the book opens where it was left and plays by itself; the
   word spoken is lit, its sentence shaded, the text follows. Up /
   Down: the paragraph before / after; Left / Right: the sentence; OK:
   the page's menu (Pause / Play, Contents, Reading - speed, text size,
   reading mode, follow reading -, Highlighting, Settings, About,
   Exit); Back: the library; a headset's or remote's Play / Pause plays
   and pauses.
5. BEDTIME (Reading > Reading mode): for listening in bed - the book
   plays on and every key only marks the place (nothing pauses or
   moves); OK held: its short menu (Reading mode, About, Exit), where
   Normal leaves it and Recall lists the marks.
6. EXIT: the menu's last row, or Back in the library and the TV's popup.

Test Info.: nothing to set up - the Public library is shown at the
first start. (A Private Server is only for the user's own books.)

## 6. The submission (2026-12-15, 1.0.53) - every answer given

Submitted by the owner about 08:30 with com.epubunum.reader_1.0.53_all.ipk.
Section 5's draft above was replaced by LG's own template (below).

FILE UPLOAD: App ID com.epubunum.reader (final - he owns epubunum.com);
Service Platform 2020 and later (SDK 5.0.0); Resolution 1920x1080 ONLY -
Seller Lounge's last question (Confirm Graphics Display Resolution)
answered YES: FULL HD MODELS (a 1280x720 graphics plane) ARE LEFT OUT,
every UHD model gets it. The reader's screens are fixed at 1920 x 1080
(reader.css), so a 1280x720 file today would be cut off. LATER: a second
IPK marked 1280x720 with every screen scaled to two-thirds, tested here
at 1280 x 720, added on File Upload in an update. Chipset All; Deep Link
Default.

IMAGES (store/): icon-512.png (navy to the edge, the tile #1c3454 the
same), splash.png, screenshot-1-library, -2-reading, -3-book-menu. They
show Alice and "52 Books" - the Public list has 44 since 2026-12-15
(webOS.md 9ae); new ones when the 8 are back.

SERVICE COUNTRY: all but China and Russia. DISPLAY / SERVICE INFO:
English; Entertainment > Etc.; app version 1.0.53; rating General
Audiences (Brazil's self-check all No: "L"); adult content No; tags
given; contact https://epubunum.com, support@epubunum.com (he made the
mailbox); privacy policy Yes - https://www.epubunum.com/privacy.html
(Epubunum's zip 806, web/www/privacy.html); data collected No, shared
No.

FEATURE INFO: none; both remotes; DIAL empty.

TEST INFO: Geo IP block No; Billing NOT APPLICABLE (LG's note: a paid
account or a payment on the app's website counts as paid content -
nothing of the kind: no account, nothing to unlock, the Public library
free, BookManager free; EpubBuilder on Steam is a separate desktop
program the TV app does not sell, name or need. IF the app or its store
page ever points to supporter packs, Patreon or a donation: Transaction /
Subscription then); in-app ad Not Applicable; PLAYER SPEC:
HTTP/HTTPS progressive download and AAC, each with the five titles SEEN
PLAYING ON HIS TV - Anne of Green Gables, Frankenstein, Dracula, The
Hound of the Baskervilles, The Secret Garden (Alice, Pride and Prejudice
and Bleak House were the first choice: Alice never loads - 9ae; Bleak
House and Pride and Prejudice start slowly - 9af); MP3 not ticked (all
Public sound is .m4b); test account, voucher, update info Not
applicable; reference e-mail support@epubunum.com; note for tester Not
Applicable.

UX SCENARIO (Max 3 files): store/epubunum-UX-scenario.ppt and .pdf (the
same 17 slides) - LG's "UX Scenario Document v4.4" (Download Template on
that page) filled in: title page, basic information (written over the
template's picture of a table), history, login Not applicable, the
splash, the library, a flow chart, the library's menu, a page, the
book's menu, the Private library (optional), paid content and both ad
pages Not applicable, an appendix for QA (the five titles; a Private
Server is optional; "token" in the code is the pairing's; the keys; no
network; contact and privacy). LG's guideline slide (5) left as it
came. Filled by a python-pptx script from the template (not kept: edit
the .ppt in PowerPoint and save a PDF beside it).

SELF-CHECK LIST (v5.0, 53 items; reset at every new version): All Pass,
then N/A for 4 (ads), 9 (video full size), 11 (no on-screen Back
button), 17 (LG's virtual keyboard), 18 - 21 (terms, sign up / in / out),
22 (search), 23 (adult), 24 - 25 (payment), 32 (colour keys), 34 - 35
(Magic Remote ONLY apps), 41 (language setting), 44 (full / original
screen), 47 (live streams), 48 (subtitles), 50 (video resolution), 52
(DRM). Pass, judged: 15 - 16 (the pairing pad is input), 42 (sound on /
off is Pause), 43 (AAC; no resolution to change), 45 (Play 415, Pause 19,
Stop 413, Play/Pause 179 work; Fast Forward / Rewind do nothing - no
on-screen button for them; mapping them to the next / last sentence:
offered), 53 (a factory reset = a first start with nothing kept). TO TRY
ON THE TV (QA will): 3 - the TV off and on by the remote AND by the plug,
the app then from Recent and from the launcher; 46 - a book to its end,
then again from Contents (what the reader does at a file's end: not seen).

NOT FOR US: webOS Cloud Test Lab (its agreement goes round in circles)
and the Alpha Test - both for sellers with a commercial contract. His
sister's TV (100 miles away) gets it from the store after QA; Developer
Mode is no way for her.
