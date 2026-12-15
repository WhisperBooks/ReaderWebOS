// ReaderWebOS - epubunum's reader for LG TVs (webOS).
//
// The reader's start: the log's first lines, the hashes checked, the TV
// asked where it is, the BookManagers kept asked at once, their books'
// own details read as they are listed - and the link panel opened by
// itself while none is paired.

import {startBooks} from './Books';
import {libraryOnTop, openLibrary, setTvWords} from './Library';
import {linkPanelOnTop, openLinkPanel} from './LinkPanel';
import {startPage} from './Page';
import {log, logText, tidy} from './Log';
import {startLogSending} from './LogSend';
import {selfTest} from './Sha256';
import {libraryShown, onServersChanged, startServers, theServers, tryAddress} from './Servers';
import {isAddress, load} from './Store';
import {applyTheme, themeName, themesRevision} from './Themes';
import {askTv} from './Tv';
import {listenForKeys} from './Ui';
import {VERSION} from './Version';

/** The keys already written to the log (each code once). */
const seen: Record<number, boolean> = {};
/** The keys whose repeat while held is already written to the log. */
const held: Record<number, boolean> = {};

/**
 * The reader's start.
 */
/** The splash is shown this long from the page's start, ms (zip 51). */
const SPLASH_MS = 3000;
/** When the page started (the splash's time counts from it). */
const PAGE_START = Date.now();

/**
 * The splash (index.html's, drawn before the script): kept SPLASH_MS from
 * the page's start, then faded out and taken away; a key or a click
 * before that takes it away at once, and goes no further (the library
 * under it does not take it). The TV's own splash (appinfo's
 * splashBackground, the same picture) shows only until the page draws -
 * "a very short time" (the owner, 23:21).
 */
function holdSplash(): void {
  const el = document.getElementById('splash');
  if (!el) {
    return;
  }
  let gone = false;
  // Fades it out, then takes it out of the page.
  const away = (why: string): void => {
    if (gone) {
      return;
    }
    gone = true;
    log('splash: away (' + why + ')');
    el.className += ' gone';
    window.removeEventListener('keydown', key, true);
    window.removeEventListener('mousedown', key, true);
    setTimeout(() => {
      if (el.parentNode) {
        el.parentNode.removeChild(el);
      }
    }, 700);
  };
  // A key or a click while it shows: it goes, and the press with it.
  const key = (e: Event): void => {
    e.preventDefault();
    e.stopImmediatePropagation();
    away('a ' + e.type);
  };
  window.addEventListener('keydown', key, true);
  window.addEventListener('mousedown', key, true);
  setTimeout(() => away(SPLASH_MS / 1000 + ' s'), Math.max(0, SPLASH_MS - (Date.now() - PAGE_START)));
}

async function start(): Promise<void> {
  log('ReaderWebOS ' + VERSION);
  log('started: ' + new Date().toString());
  log('engine: ' + navigator.userAgent);
  applyTheme();
  log('theme: ' + themeName() + ' (themes revision ' + themesRevision() + ')');
  const wrong = selfTest();
  if (wrong) {
    log('hashes: WRONG - ' + wrong + ': link 2 cannot be spoken here');
  }
  // what the inspector's console can ask for:  Reader.log()
  (window as unknown as Record<string, unknown>).Reader = {log: logText};
  listenForKeys((code, e) => {
    // (which number key is never said: a pairing code is typed with them)
    const digit = (code >= 48 && code <= 57) || (code >= 96 && code <= 105);
    if (!seen[digit ? 48 : code]) {
      seen[digit ? 48 : code] = true;
      log(digit ? 'key: a number key - first seen' : 'key: ' + code + ' - first seen (key="' + e.key + '")');
    }
    // (what a held key does on this remote is not known yet: said once a key)
    if (e.repeat && !digit && !held[code]) {
      held[code] = true;
      log('key: ' + code + ' held - it repeats');
    }
  });
  document.addEventListener('visibilitychange', () => log('page: ' + (document.hidden ? 'hidden' : 'shown again')));
  window.addEventListener('error', (e) => log('SCRIPT ERROR: ' + e.message + ' at ' +
    String(e.filename).replace(/^.*\//, '') + ':' + e.lineno));
  // (a failure inside a promise comes this way, not as an "error")
  window.addEventListener('unhandledrejection', (e) => log('SCRIPT ERROR in a promise: ' + tidy(String(e.reason))));
  load();
  startLogSending();
  openLibrary();
  holdSplash();
  const tv = await askTv();
  const words = tv.model ? tv.model + (tv.sdk ? ', webOS ' + tv.sdk : '') : '';
  setTvWords(words);
  startPage(words);
  startServers(tv.address);
  startBooks();
  // a computer has no TV to tell the network: the page's address may name a BookManager (?bm=10.0.0.20:47821)
  const m = /[?&]bm=(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})(?::(\d{1,5}))?/.exec(window.location.search);
  if (m && isAddress(m[1])) {
    await tryAddress(m[1], Number(m[2] || 47821));
  }
  // no pairing (none yet, or the last one gone) while Private is shown: the link panel by itself, over the library only
  let paired = -1;
  // Opens the panel when the pairings have just come to none.
  const none = (): void => {
    const now = theServers().filter((s) => !!s.token).length;
    // (only while Private is the library shown: a first start shows Public - zip 38)
    if (now === 0 && paired !== 0 && libraryShown() === 'private' && libraryOnTop() && !linkPanelOnTop()) {
      openLinkPanel();
    }
    paired = now;
  };
  onServersChanged(none);
  none();
}

void start();
