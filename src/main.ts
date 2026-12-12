// ReaderWebOS - epubunum's reader for LG TVs (webOS).
//
// The reader's start: the log's first lines, the hashes checked, the TV
// asked where it is, the BookManagers kept asked at once - and the link
// panel opened by itself while none is paired.

import {libraryOnTop, openLibrary} from './Library';
import {linkPanelOnTop, openLinkPanel} from './LinkPanel';
import {log, logText} from './Log';
import {startLogSending} from './LogSend';
import {selfTest} from './Sha256';
import {onServersChanged, startServers, theServers, tryAddress} from './Servers';
import {isAddress, load} from './Store';
import {askTv} from './Tv';
import {listenForKeys} from './Ui';
import {VERSION} from './Version';

/** The keys already written to the log (each code once). */
const seen: Record<number, boolean> = {};

/**
 * The reader's start.
 */
async function start(): Promise<void> {
  log('ReaderWebOS ' + VERSION);
  log('started: ' + new Date().toString());
  log('engine: ' + navigator.userAgent);
  const wrong = selfTest();
  if (wrong) {
    log('hashes: WRONG - ' + wrong + ': link 2 cannot be spoken here');
  }
  // what the inspector's console can ask for:  Reader.log()
  (window as unknown as Record<string, unknown>).Reader = {log: logText};
  listenForKeys((code, e) => {
    if (!seen[code]) {
      seen[code] = true;
      log('key: ' + code + ' - first seen (key="' + e.key + '")');
    }
  });
  document.addEventListener('visibilitychange', () => log('page: ' + (document.hidden ? 'hidden' : 'shown again')));
  window.addEventListener('error', (e) => log('SCRIPT ERROR: ' + e.message + ' at ' +
    String(e.filename).replace(/^.*\//, '') + ':' + e.lineno));
  load();
  startLogSending();
  openLibrary();
  const tv = await askTv();
  startServers(tv.address);
  // a computer has no TV to tell the network: the page's address may name a BookManager (?bm=10.0.0.20:47821)
  const m = /[?&]bm=(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})(?::(\d{1,5}))?/.exec(window.location.search);
  if (m && isAddress(m[1])) {
    await tryAddress(m[1], Number(m[2] || 47821));
  }
  // no pairing (none yet, or the last one gone): the link panel by itself, over the library only
  let paired = -1;
  // Opens the panel when the pairings have just come to none.
  const none = (): void => {
    const now = theServers().filter((s) => !!s.token).length;
    if (now === 0 && paired !== 0 && libraryOnTop() && !linkPanelOnTop()) {
      openLinkPanel();
    }
    paired = now;
  };
  onServersChanged(none);
  none();
}

void start();
