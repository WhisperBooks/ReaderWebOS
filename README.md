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

**The probe (zips 01 - 02).** Not the reader yet - a small app that asks
the TV the questions the reader hangs on and writes the answers to a
log. It has run on an LG TV of 2023 (zip 01, 2026-12-12): found three
bookmanagerd on the network, paired with one by its code, had it prove
the pairing (link 2), listed and read a book by signed calls and played
its narration from `/slice` - WITH NO CHANGE TO BOOKMANAGER: that TV
does not hold a packaged app to a browser's cross-origin rules.
`notes/webOS.md` section 9 has everything it said; `CLAUDE.md` where it
stands and what is next.

| Folder | What it is |
|---|---|
| `app/` | the app as it is packaged: `appinfo.json`, `index.html`, `js/`, `css/`, the icons |
| `tools/` | `make_icons.py` - draws `app/icon.png` and `app/largeIcon.png` |
| `notes/` | `webOS.md` - the platform: LG's own pages, and what the TV itself said |

No build step: the probe is plain scripts (ES5, so it runs on the oldest
TV it meets), packaged as they are.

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

## Each time: package, install, start

In the repository's root (the number in the file's name is the zip's):

    ares-package --no-minify app -o build
    ares-install --device tv build/com.epubunum.reader_0.0.2_all.ipk
    ares-launch --device tv com.epubunum.reader

(`build/` is not tracked. `--no-minify` keeps the scripts readable in the
inspector.) The app is then on the TV's home row as "epubunum". To end it
from the computer, and to take it off the TV:

    ares-launch --device tv --close com.epubunum.reader
    ares-install --device tv --remove com.epubunum.reader

## The probe

Start it with a BookManager running on the network (bookmanagerd build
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
   "Its books" plays another book.
3. **Press every key of the remote once**, and hold one (each key code
   is written down the first time), move the pointer, turn its wheel,
   press Back. Leave it alone for a while to see when the TV's screen
   saver comes (a line a minute says how long no key came).
4. **Public library**: its list, a book by HTTPS ranges, its sound by the
   web's `/slice`.

**Left / Right** scroll the log. **Back** leaves a list, stops the
sound, and never leaves the probe - its last row, Exit, does.

`SOMETHING ANSWERS at ... BUT THE PAGE MAY NOT READ IT` would mean a TV
that does hold the page to a browser's cross-origin rules (CORS), which
BookManager does not answer. The TV of zip 01's run does not; a TV that
says it is news - send its log.

### Getting the log off the TV

Either way, please send the whole log.

- **By the inspector** (any computer with Chrome or Edge):

      ares-inspect --device tv --app com.epubunum.reader --open

  A page opens that shows the TV's screen beside the inspector. Click in
  the inspector and press Esc (or `>>`, Console): at the `>` type

      copy(Log.text())

  It answers `undefined` and the log is on the clipboard; or type
  `Log.text()` and copy what it prints. The Console also shows the
  engine's own words for a refused call. Keys typed into that page
  reach the app.
- **To a listening computer** (macOS, Linux): there, run

      nc -l 8099 > probe.txt

  (a Debian with the traditional netcat: `nc -l -p 8099 > probe.txt`),
  then on the TV **Send the log to a computer** and type that computer's
  address. `probe.txt` holds the call as the TV made it - its first
  lines include the `Origin:` the TV sends - and then the log. `nc`
  ends by itself.

### Without a TV

`app/index.html` opens in Chrome on a computer as a file: there is no TV
to ask, so "Type BookManager's address" - and Chrome, being a browser,
refuses to read BookManager's answer, where the TV does not. The icons
are drawn by `python3 tools/make_icons.py` (Pillow).

## Privacy

The probe keeps on the TV: an id made at its first start, a pairing's
token per BookManager, the addresses typed. It calls only the
BookManagers on your network, the Public library when its row is
chosen, and the computer you type for the log. The log holds addresses
on your network, BookManager's name and id, and book names and paths -
no token.
