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

**Zip 01: the probe.** Not the reader yet - a small app that asks the TV
the questions the reader hangs on and writes the answers to a log (the
plan of Epubunum's `notes/OtherPlatforms.md`, section 7: "its first zip
a PROBE on the LG TV"). `CLAUDE.md` has where it stands and what is next;
`notes/webOS.md` what LG's pages say, each with its page.

| Folder | What it is |
|---|---|
| `app/` | the app as it is packaged: `appinfo.json`, `index.html`, `js/`, `css/`, the icons |
| `tools/` | `make_icons.py` - draws `app/icon.png` and `app/largeIcon.png` |
| `notes/` | `webOS.md` - the platform, from LG's own pages |

No build step: the probe is plain scripts (ES5, so it runs on the oldest
TV it meets), packaged as they are.

## Once: the computer

Node.js with npm, then LG's command-line tools (any of Windows, macOS,
Linux; LG tests them with Node 14.15.1 - 16.20.2, and version 3.2.6
packaged this app under Node 22 too):

    npm install -g @webos-tools/cli
    ares -V

## Once: the TV

LG's page: "App Testing with Developer Mode App"
(webostv.developer.lge.com, Develop > Getting Started).

1. An LG developer account: sign in at https://webostv.developer.lge.com
   to see that you have one (or make one there).
2. On the TV, in the LG Content Store, find **Developer Mode** and
   install it. Open it and sign in with that account.
3. **Dev Mode Status** on - the TV restarts. Open Developer Mode again:
   **Key Server** on. The app now shows the TV's address and a
   6-character passphrase.
4. On the computer, TV-ADDRESS being the address the app shows:

       ares-setup-device -a tv -i "username=prisoner" -i "host=TV-ADDRESS" -i "port=9922"
       ares-setup-device -f tv
       ares-novacom --device tv --getkey

   (the last asks for the passphrase - as shown, capitals matter), then

       ares-device --system-info --device tv

   answers with the TV's model and its webOS version (`sdkVersion`).

**Developer Mode runs out.** The app shows the time left ("Remain
Session"); **EXTEND** gives more, while there is still some. If it runs
out and the TV restarts, Developer Mode goes off and THE APPS INSTALLED
WITH IT ARE REMOVED - sign in, switch it on and install again.

## Each time: package, install, start

In the repository's root:

    ares-package --no-minify app -o build
    ares-install --device tv build/com.epubunum.reader_0.0.1_all.ipk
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
   `/info` on port 47821.
2. **Choose the BookManager found** (the first row; OK): it is asked for
   a pairing code - shown in BookManagerAdmin's Devices tab, or on the
   panel - which is typed on the pad that opens (the arrows and OK, the
   pointer, or a remote's number keys). Then by itself: link 2's proof,
   the book list by a signed call, a book's block and ZIP directory, and
   its narration through ONE `<audio>` element by `/slice` - the first
   sound, speeds 1, 1.25, 1.5 and 0.75 measured, two seeks timed, a
   pause, how often `timeupdate` comes. About 40 seconds; it ends with a
   block "FINDINGS so far". "Its books" plays another book.
3. **Press every key of the remote once**, and hold one (each key code
   is written down the first time), move the pointer, turn its wheel,
   press Back. Leave it alone for a while to see when the TV's screen
   saver comes (a line a minute says how long no key came).
4. **Public library**: its list, a book by HTTPS ranges, its sound by the
   web's `/slice`.

**Left / Right** scroll the log. **Back** leaves a list, stops the
sound, and never leaves the probe - its last row, Exit, does.

The likeliest first finding: `SOMETHING ANSWERS at ... BUT THE PAGE MAY
NOT READ IT`. A web page may read another server's answer only when the
server allows it (CORS), and BookManager does not say so yet. Then
pairing and everything after it wait for a BookManager that does - send
the log all the same: it says exactly what the TV wants allowed.

### Getting the log off the TV

Either way, please send the whole log.

- **To a listening computer** (macOS, Linux): there, run

      nc -l 8099 > probe.txt

  (a Debian with the traditional netcat: `nc -l -p 8099 > probe.txt`),
  then on the TV **Send the log to a computer** and type that computer's
  address. `probe.txt` holds the call as the TV made it - its first
  lines include the `Origin:` the TV sends, which BookManager's CORS
  answer will be written from - and then the log. `nc` ends by itself.
- **By the inspector** (any computer with Chrome):

      ares-inspect --device tv --app com.epubunum.reader --open

  and in its Console: `copy(Log.text())` - the log is on the clipboard.
  The Console also shows the engine's own words for a refused call.

### Without a TV

`app/index.html` opens in Chrome on a computer as a file: there is no TV
to ask, so "Type BookManager's address" - and Chrome, like a browser,
refuses to read BookManager's answer (the same finding as above). The
icons are drawn by `python3 tools/make_icons.py` (Pillow).

## Privacy

The probe keeps on the TV: an id made at its first start, a pairing's
token per BookManager, the addresses typed. It calls only the
BookManagers on your network, the Public library when its row is
chosen, and the computer you type for the log. The log holds addresses
on your network, BookManager's name and id, and book names - no token.
