# ReaderWebOS

epubunum's reader for LG TVs (webOS): read-along books (EPUB 3 with media
overlays) streamed from BookManager on the home network - the headless
[fpcBookManager](https://github.com/WhisperBooks/fpcBookManager) or the
Delphi BookManager - and later from the Public library, read aloud with
each word lit as it is spoken.

The other readers: one Delphi program in
[WhisperBooks/Epubunum](https://github.com/WhisperBooks/Epubunum)
(desktops, Steam Deck, Android, iPhone and iPad), Swift on the Apple TV
(ReaderTVOS) and React Native on Vega Fire TV sticks
([ReaderVega](https://github.com/WhisperBooks/ReaderVega)). An LG TV runs
none of them: its apps are WEB APPS - HTML, CSS and JavaScript in a
package - so this one is a web page, and it talks to BookManager as the
others do: Epubunum's `notes/Link-protocol.md`, link 2 from the start.

## Status

**The reader's first steps (zips 04 - 05).** It starts on the TV as the
reader now (run there 2026-12-12: three BookManagers paired from the TV,
67 books in one list): it keeps its BookManagers between starts, finds them on the
network, pairs by the 6-digit code, has each prove the pairing (link 2)
at every start and lists their books - a plain list of file names
still. A book cannot be opened yet: covers and titles, the page, the
sound and the lit word come in the next zips (`CLAUDE.md`, "Next").

**The probe (zips 01 - 03)** is still in the package, behind the
reader's Menu: the small app that asked the TV the questions the reader
hangs on. It ran three times on an LG TV of 2023 (2026-12-12): three
bookmanagerd found, one paired by its code and proved (link 2), books
listed and read by signed calls, narration played from `/slice` and
from the Public library - WITH NO CHANGE TO BOOKMANAGER: that TV does
not hold a packaged app to a browser's cross-origin rules. What it also
said: the player's clock moves in 0.2 s steps, and A SPEED OTHER THAN 1
PLAYS NO SOUND there. `notes/webOS.md` section 9 has everything.

| Folder | What it is |
|---|---|
| `src/` | THE READER, in TypeScript: `main.ts` (the start), `Servers.ts` (the BookManagers known, asked all the time), `Link.ts` (link 2 as a reader speaks it), `Sha256.ts`, `Http.ts`, `Store.ts` (what is kept), `Tv.ts` (the TV's own services), `Log.ts`, `LogSend.ts`, and the screens: `Ui.ts` (layers, the remote's keys, the pointer), `Library.ts`, `LinkPanel.ts`, `PadBox.ts`, `Box.ts`, `MenuBox.ts` |
| `app/` | the app as it is packaged: `appinfo.json`, `index.html` (the reader - its script `js/reader.js` is BUILT from `src/`, not tracked), `css/reader.css`, `probe.html` with `js/*.js` and `css/probe.css` (the probe, plain ES5 scripts), the icons |
| `tools/` | `build.js` - builds `app/js/reader.js`; `tv.js` - builds, packages, installs, starts, shows the log; `check.js` - what is checked before a delivery; `logcatch.js` - takes the TV's log on the computer; `make_icons.py` - draws the icons |
| `notes/` | `webOS.md` - the platform: LG's own pages, and what the TV itself said |

THE BUILD: the reader is TypeScript, bundled by esbuild into ONE classic
script (a packaged webOS app cannot load module scripts) written for
Chromium 68 and later - webOS TV 5.x, LG's TVs of 2020, and newer. Only
the owner's TV (Chromium 108) has run it.

## Once: the computer

Node.js 20 or later, with npm (LG's page still names Node 14 - 16; the
tools' own package refuses anything below 20 - seen working: 22). On
Windows:

    winget install OpenJS.NodeJS.22

and a NEW terminal after it. Then LG's command-line tools:

    npm install -g @webos-tools/cli
    ares -V

**Windows PowerShell** may answer `npm` - and every `ares-...` command -
with "running scripts is disabled on this system". Either allow your own
user's scripts, once:

    Set-ExecutionPolicy -Scope CurrentUser RemoteSigned

or use a Command Prompt, which has no such rule.

## Once: the TV

LG's page: "App Testing with Developer Mode App"
(webostv.developer.lge.com, Develop > Getting Started).

1. An LG developer account: sign in at https://webostv.developer.lge.com
   to see that you have one (or make one there).
2. On the TV, in the LG Content Store, find **Developer Mode** and
   install it. Open it and sign in with that account.
3. **Dev Mode Status** on - the TV restarts. Open Developer Mode again:
   **Key Server** on. The app shows the TV's address (both, when it has
   a cable and Wi-Fi: take the cable's) and, at the bottom left, a
   6-character passphrase.
4. On the computer, TV-ADDRESS being that address:

       ares-setup-device -a tv -i "username=prisoner" -i "host=TV-ADDRESS" -i "port=9922"
       ares-setup-device -f tv
       ares-novacom --device tv --getkey

   `prisoner` is the name LG gives the account on every TV - not yours
   to choose. The last line asks for the passphrase - as the app shows
   it, capitals matter. Then

       ares-device --system-info --device tv

   answers with the TV's model and its `sdkVersion`.

**"Failed to get ssh private key"** from the third line: the Key Server
was not on. It hands the key out on port 9991 (the webOS homebrew
project's word, and seen: closed while Key Server was off), the tools
talk to the TV on 9922. In PowerShell:

    Test-NetConnection TV-ADDRESS -Port 9991
    Test-NetConnection TV-ADDRESS -Port 9922

`TcpTestSucceeded : True` for 9922 and `False` for 9991 = switch Key
Server on in the app, leave the app open, and ask for the key again.
To give the entry another address: `ares-setup-device -m tv -i
"host=TV-ADDRESS"`.

**Developer Mode runs out.** The app shows the time left ("Remain
Session"); **EXTEND** gives more, while there is still some. If it runs
out and the TV restarts, Developer Mode goes off and THE APPS INSTALLED
WITH IT ARE REMOVED - sign in, switch it on and install again.

## Once: this repository

In the repository's root, once - and again whenever a zip's summary says
`package.json` changed:

    npm install

It fetches the build's three tools (esbuild, TypeScript, acorn) into
`node_modules/` (not tracked).

## Each time: build, install, start, read the log

In the repository's root:

    npm run tv

That builds the reader, packages `app/` into `build/` (not tracked),
installs the package on the TV named `tv`, starts it - and then stays,
showing the TV's log as the reader writes it (below), UNTIL THE READER
IS LEFT BY ITS MENU'S EXIT (or Ctrl+C; leaving by the Home key only
hides the reader, which can then say nothing).
The app is on the TV's home row as "epubunum".

The steps one by one, when one of them is wanted alone:

    npm run build
    ares-package --no-minify app -o build
    ares-install --device tv build/com.epubunum.reader_0.0.4_all.ipk
    ares-launch --device tv com.epubunum.reader

(the number in the file's name is the zip's; `npm run pack` is the first
two). To end the app from the computer, and to take it off the TV:

    ares-launch --device tv --close com.epubunum.reader
    ares-install --device tv --remove com.epubunum.reader

### The TV's log on the computer

ONCE: with `npm run tv` (or `npm run log`) running, it prints this
computer's addresses (Windows asks once whether Node may be reached
from the network: yes, on private networks). On the TV: **Menu >
Settings > Send the log to a computer**, one of those addresses on the
pad, OK. (A TV that sent the probe's log there before knows the address
already.)

FROM THEN ON the reader remembers the computer: at every start it asks
it once, and when it listens, every line of the log goes there as it is
written - printed in that window and written to `reader.txt` (not
tracked; a new start begins the file anew). When nothing listens,
nothing is sent. So nothing has to be waiting before the TV is started:
`npm run tv` listens by itself, and `npm run log` (only the listening)
can be started before or after the reader.

Other ways: the inspector,

    ares-inspect --device tv --app com.epubunum.reader --open

opens a page with the TV's screen beside the inspector; in its Console
`Reader.log()` prints the reader's log (`copy(Reader.log())` puts it on
the clipboard; in the probe: `Log.text()`).

## The reader

Its screens follow the other readers' (Epubunum's `notes/ui-design-*.md`
and `notes/reader-menu.md`).

- **The library** is the first screen. Its title line: "Library :
  Private - 67 Books" and the **Menu** button. Under it the books of
  every paired BookManager, one shelf - a plain list still. The arrows
  and OK, or the pointer and its wheel; a key that sends 33 or 34
  (PageUp / PageDown) moves the list a screenful. A book whose
  BookManager is not answering is faint, "Unavailable". **OK** on a
  book opens it (says what it is - no more yet); **OK held** on a book
  (or the pointer's button held) opens that book's menu. **Back** does
  nothing here.
- **The menu** (Up from the first book, OK; or a click): Select library,
  Settings, About, Exit - a book's menu has Open book first. A submenu
  opens over the menu; Back steps back one level, to the row that
  opened it.
- **Select library**: Private - "From your own server (if installed)" -
  and Public (not in this version yet). PRIVATE CHOSEN WHILE IT IS
  SHOWN OPENS THE LINK PANEL.
- **The link panel, "Private library"**: a row per BookManager with its
  state - "paired - 12 books", "paired - not answering", "not paired"
  ... - then "Look on this network" and "Done". OK on one that is not
  paired asks it for a code: six digits, shown on that BookManager's
  own panel or in the admin program WHILE IT IS CONNECTED TO THAT
  SERVER (its Devices tab; a server older than build 65 is refused by
  the admin program of today and shows its code nowhere - update it),
  typed on the pad that opens. The panel opens by itself while nothing
  is paired and closes by itself when a pairing is made; Done closes
  it and the menus.
- **Settings**: Send the log to a computer, The probe - the two rows
  for the making of the reader; the real ones come with what they set.
- **By itself**: every BookManager known is asked every 10 s (a paired
  one must PROVE the pairing before anything else is sent to it), its
  books every 20 s; the network is looked over at the first start, when
  a paired one stops answering (it may have another address), and from
  its row. A BookManager that says it no longer holds the pairing is
  believed: it is "not paired" again.
- **Exit** (the menu's last row) ends the reader - and `npm run tv` on
  the computer with it.

## The probe

The reader's **Menu > Settings > The probe**; its row "Back to the
reader" returns.
It and the reader are ONE reader to a BookManager: the same id, the
same pairings. Start it with a BookManager running on the network (bookmanagerd build
30 or later, or a Delphi BookManager of link 2). By itself it writes
down what the TV is and looks for BookManagers; the rest is one press:

1. **At the start**: the engine (which Chromium), the page's origin, what
   JavaScript it takes, the TV's model, webOS version and address, then
   "Look on this network" - every address of the TV's network asked for
   `/info` on port 47821 (about 11 s). Only a BookManager is listed:
   Creator answers `/info` too while it runs, and is said and left out.
2. **Choose a BookManager** (the remote's Down and OK, or point at the
   row and click): the first time it is asked for a pairing code - shown
   on bookpanel's screen or in BookManagerAdmin's Devices tab - which is
   typed on the pad that opens. Then by itself: link 2's proof, the book
   list by a signed call, a book's block and ZIP directory, where its
   sound's index lies, and its narration through ONE `<audio>` element
   by `/slice`. THE SOUND TEST takes about 40 s and is meant to be
   heard jumping: the first sound, speed 1, how finely the clock moves,
   a seek to the middle, speeds 1.25, 1.5 and 0.75, a pause, a seek
   back - then it plays on. It ends with a block "FINDINGS so far".
   "Its books" plays another book; "Sound: speed" steps the playing
   book through 1.25, 1.5, 0.75 and back to 1 - ON THE OWNER'S TV EVERY
   SPEED BUT 1 IS SILENT (the test's speeds too: its 20 s of them are
   the "gap" heard). A book the server lists while it is still being
   copied there is "not a ZIP" and is passed over.
3. **Press every key of the remote once**, and hold one (each key code
   is written down the first time), move the pointer, turn its wheel,
   press Back. Leave it alone for a while to see when the TV's screen
   saver comes (a line a minute says how long no key came).
4. **Public library**: its list, a book by HTTPS ranges, its sound by the
   web's `/slice` (https://public.libunum.com/slice). A sound the TV's
   player refuses is asked for again by the page, and what the address
   really answers is written down.

**Left / Right** scroll the log. **Back** leaves a list, stops the
sound, and never leaves the probe - its last row, Exit, does.

`SOMETHING ANSWERS at ... BUT THE PAGE MAY NOT READ IT` would mean a TV
that does hold the page to a browser's cross-origin rules (CORS), which
BookManager does not answer. The TV of zip 01's run does not; a TV that
says it is news - send its log.

### The probe's log

Its own "Send the log to a computer" sends the whole log in one piece to
the same listener (`npm run log`): it is written to `probe.txt` (not
tracked). Or the inspector, as above, with `Log.text()`.

### Without a TV

`app/index.html` opens in Chrome on a computer as a file once `npm run
build` has made its script. There is no TV to tell the network, so the
page's address names a BookManager: `index.html?bm=ADDRESS` (or
`?bm=ADDRESS:PORT`). Chrome, being a browser, refuses to read
BookManager's answers where the TV does not: it must be started with
`--disable-web-security` (and a `--user-data-dir` of its own) for that.
`npm run check` is what is checked before a delivery. The icons are
drawn by `python3 tools/make_icons.py` (Pillow).

## Privacy

The reader keeps on the TV: an id made at its first start, each
BookManager's id, name, address and pairing token, and the address of
the computer the log last went to. It calls only the BookManagers on
your network (and, looking for them, every address of the TV's own
network on port 47821), the Public library when the probe's row is
chosen, and the computer you typed for the log - which it asks once at
every start from then on. The log holds addresses on your network,
BookManager's name and id, and book names and paths - no token.
