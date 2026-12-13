// ReaderWebOS - epubunum's reader for LG TVs (webOS).
//
// The BookManagers this reader knows, and what it does about them all the
// time (Epubunum's notes/Link-protocol.md 4, 12; notes/ui-design-3.md 5):
//
// - each is asked where it was last reached, every CHECK_MS: a paired one
//   to PROVE the pairing (nothing else is sent to it before) - once: from
//   then on whether it is still there, its ONE session kept (a playing
//   book's sound holds it) until it fails to answer -, one not paired
//   only whether it is still there;
// - a proved one is asked for its books every BOOKS_MS;
// - "Look on this network" asks every address of the TV's network for
//   /info on the link's first port - a web page hears no announcements -
//   by itself at the start when nothing is known or a paired one does not
//   answer (it may have another address now), and from its row;
// - a server that says it holds no pairing with us any more is believed:
//   its token is forgotten and it is "not paired" again.
//
// A BookManager is known by its ID, never its name; one row however many
// addresses it answers at.

import {Answer} from './Http';
import {askBooks, askInfo, askPair, call, confirmPair, Info, LINK_HTTP_PORT, prove, sliceUrl, Target} from './Link';
import {log} from './Log';
import {isAddress, KeptServer, load, save} from './Store';

/** A known server is asked this often, ms. */
const CHECK_MS = 10000;
/** A proved server's books are asked for this often, ms (a reader asks every 20 s). */
const BOOKS_MS = 20000;
/** A look begun by itself is not begun again sooner than this, ms. */
const LOOK_PAUSE_MS = 60000;
/** While a paired server is away, a look is made again this often, ms. */
const LOOK_AGAIN_MS = 300000;
/** Addresses asked at once by a look. */
const LOOK_AT_ONCE = 32;
/** A look gives an address this long, ms. */
const LOOK_WAIT_MS = 1500;

/** Where a server stands. */
export type State = 'not paired' | 'checking' | 'getting' | 'books' | 'not answering' | 'not checked' |
  'needs updating' | 'not on the network';

/** A BookManager the reader knows. */
export interface Server extends Target {
  /** Its name. */
  name: string;
  /** Its nickname ('' = none). */
  nick: string;
  /** Other addresses it has answered at. */
  others: string[];
  /** Where it stands. */
  state: State;
  /** Its books as last listed. */
  books: Book[];
  /** Whether it has been listed at all since this start. */
  listed: boolean;
  /** When its books were last listed (ms; 0 = never). */
  listedAt: number;
  /** When it was last asked (ms; 0 = never: asked at the next turn). */
  checkedAt: number;
  /** How many askings in a row got no answer. */
  fails: number;
  /** Whether a call to it is under way. */
  busy: boolean;
}

/** A book of a server's list. */
export interface Book {
  /** The server that lists it. */
  server: Server;
  /** Its path there - sent back as it came. */
  path: string;
  /** Its file name. */
  name: string;
  /** What is shown for it until the book itself is read (Books.ts): the file's name without ".epub" and "_". */
  title: string;
  /** Its size. */
  size: number;
  /** When it was last changed. */
  modified: string;
}

/** How a look stands. */
export interface Look {
  /** Whether one is running. */
  running: boolean;
  /** Addresses asked so far. */
  asked: number;
  /** Addresses to ask. */
  total: number;
  /** BookManagers found by this look. */
  found: number;
  /** Whether a look has ended since this start. */
  done: boolean;
  /** When the last look began (ms; 0 = never). */
  at: number;
  /** Set to end a running look. */
  stop: boolean;
}

/** The servers known. */
const servers: Server[] = [];
/** The look. */
const look: Look = {running: false, asked: 0, total: 0, found: 0, done: false, at: 0, stop: false};
/** This TV's address ('' = not known: no look). */
let tvAddress = '';
/** This reader's id. */
let readerId = '';
/** Who is told when anything here changes. */
const listeners: (() => void)[] = [];
/** Whether the listeners are due to be told. */
let due = false;

/**
 * Tells the listeners, once a turn however much changed.
 */
function changed(): void {
  if (!due) {
    due = true;
    setTimeout(() => {
      due = false;
      listeners.forEach((fn) => fn());
    }, 0);
  }
}

/**
 * Names somebody to tell when the servers, their books or the look change.
 * @param fn called then.
 */
export function onServersChanged(fn: () => void): void {
  listeners.push(fn);
}

/**
 * A server's name as a reader shows it: its nick, else its name without
 * "BookManager on", else its address.
 * @param server the server.
 * @returns the name.
 */
export function shownName(server: Server): string {
  return server.nick || server.name.replace(/^BookManager on /, '') || server.host || 'BookManager';
}

/**
 * A server's state as the link panel's row says it (ui-design 5).
 * @param server the server.
 * @returns the words.
 */
export function stateWords(server: Server): string {
  switch (server.state) {
    case 'not paired': return 'not paired';
    case 'checking': return 'paired - checking';
    case 'getting': return 'paired - getting its books';
    case 'books': return 'paired - ' + server.books.length + (server.books.length === 1 ? ' book' : ' books');
    case 'not answering': return 'paired - not answering';
    case 'not checked': return 'paired - could not be checked';
    case 'needs updating': return 'paired - needs updating';
    default: return 'paired - not on the network';
  }
}

/**
 * Writes the servers to what is kept.
 */
function keep(): void {
  const kept = load();
  kept.servers = servers.slice(0, 32).map((s): KeptServer => ({
    id: s.id, name: s.name, nick: s.nick, host: s.host, port: s.port, others: s.others.slice(0, 8), token: s.token
  }));
  save();
}

/**
 * What is shown for a book before the book itself is read.
 * @param name its file name.
 * @returns the title.
 */
function titleOf(name: string): string {
  return name.replace(/\.epub$/i, '').replace(/_+/g, ' ').replace(/\s+/g, ' ').trim() || name;
}

/**
 * Takes a BookManager that answered /info at an address: a known one's
 * address is learnt (and it comes back by itself when it was away), a new
 * one is listed "not paired".
 * @param host where it answered.
 * @param port its port there.
 * @param info what it said.
 * @returns true when it was not known before.
 */
function found(host: string, port: number, info: Info): boolean {
  const known = servers.filter((s) => s.id === info.id)[0];
  if (!known) {
    servers.push({
      id: info.id, name: info.name, nick: info.nick, host: host, port: port, others: [], token: '', session: '',
      state: 'not paired', books: [], listed: false, listedAt: 0, checkedAt: Date.now(), fails: 0, busy: false
    });
    log('servers: found "' + (info.nick || info.name) + '" at ' + host + ':' + port + ' - link ' + info.link +
      (info.version ? ', version ' + info.version : '') + ', not paired');
    keep();
    changed();
    return true;
  }
  // (its name as it says it now - a pairing taken over from the probe has none yet)
  known.name = info.name;
  known.nick = info.nick;
  if (known.host === host && known.port === port) {
    return false;
  }
  if (!known.host || known.state === 'not answering' || known.state === 'not on the network') {
    // it was away, or its place was never known: this is where it is now
    if (known.host && known.others.indexOf(known.host) < 0) {
      known.others.unshift(known.host);
    }
    known.others = known.others.filter((o) => o !== host);
    known.host = host;
    known.port = port;
    known.fails = 0;
    known.checkedAt = 0;
    known.state = known.token ? 'checking' : 'not paired';
    log('servers: "' + shownName(known) + '" is at ' + host + ':' + port + ' now');
    setTimeout(turn, 0);
  } else if (port === known.port && known.others.indexOf(host) < 0 && known.others.length < 8) {
    known.others.push(host);
    log('servers: "' + shownName(known) + '" answers at ' + host + ' too');
  } else {
    return false;
  }
  keep();
  changed();
  return false;
}

/**
 * Asks a proved server for its books.
 * @param server the server.
 * @returns whether it gave them.
 */
async function list(server: Server): Promise<boolean> {
  const got = await askBooks(server, readerId);
  server.listedAt = Date.now();
  if (!got.books) {
    log('servers: "' + shownName(server) + '" - its books: ' + got.why);
    return false;
  }
  const before = server.books.length;
  server.books = got.books.map((b): Book => ({
    server: server, path: b.path, name: b.name, title: titleOf(b.name), size: b.size, modified: b.modified
  }));
  if (!server.listed || server.books.length !== before) {
    log('servers: "' + shownName(server) + '" lists ' + server.books.length + ' book(s)');
  }
  server.listed = true;
  server.state = 'books';
  return true;
}

/**
 * Asks one server: a paired one for its proof (and, proved, for its books
 * when they are due), one not paired whether it is still there.
 * @param server the server.
 */
async function check(server: Server): Promise<void> {
  server.busy = true;
  server.checkedAt = Date.now();
  try {
    if (!server.token) {
      const info = await askInfo(server.host, server.port, 3000);
      if (info && info.id === server.id) {
        server.fails = 0;
        if (info.name !== server.name || info.nick !== server.nick) {
          server.name = info.name;
          server.nick = info.nick;
          keep();
        }
      } else if (++server.fails >= 3) {
        // it was only ever found, and is gone: no row for it
        log('servers: "' + shownName(server) + '" (not paired) is gone from ' + server.host);
        servers.splice(servers.indexOf(server), 1);
        keep();
      }
      return;
    }
    const was = server.state;
    // A CALLER KEEPS ONE SESSION PER SERVER (Link-protocol 12b): every proof is a NEW one, and the server
    // keeps a caller's newest few - a proof every 10 s would end the session a playing book's /slice address
    // holds within the minute. So a server that has proved is asked only whether it is still there (/info,
    // nothing of ours in it), and for its books by the session it gave (a signed call keeps that in use; "session
    // gone" proves anew - Link.call). It proves again when it has not answered, or answers as another.
    if (server.session && (was === 'books' || was === 'getting')) {
      const info = await askInfo(server.host, server.port, 3000);
      if (info && info.id === server.id && info.link >= 2) {
        server.fails = 0;
        if (info.name !== server.name || info.nick !== server.nick) {
          server.name = info.name;
          server.nick = info.nick;
          keep();
        }
        // (its books refused - the pairing gone there, say: the proof below finds out what it is)
        if (!(!server.listed || Date.now() - server.listedAt >= BOOKS_MS) || await list(server)) {
          return;
        }
      }
    }
    const proved = await prove(server, readerId);
    if (proved.info && proved.why !== 'other' && (proved.info.name !== server.name || proved.info.nick !== server.nick)) {
      server.name = proved.info.name;
      server.nick = proved.info.nick;
      keep();
    }
    if (proved.why === '') {
      server.fails = 0;
      if (was !== 'books' && was !== 'getting') {
        log('servers: "' + shownName(server) + '" at ' + server.host + ':' + server.port + ' proved our pairing (link 2)');
        server.state = server.listed ? 'books' : 'getting';
        // (where it answered is where it is asked first at the next start)
        keep();
        changed();
      }
      if (!server.listed || Date.now() - server.listedAt >= BOOKS_MS) {
        await list(server);
      }
      return;
    }
    if (proved.why === 'no answer') {
      server.fails++;
      // (a whole look that did not find it has said "not on the network": that stands until it answers)
      server.state = was === 'not on the network' ? was : 'not answering';
      if (was !== server.state) {
        log('servers: "' + shownName(server) + '" at ' + server.host + ':' + server.port + ' - ' + proved.words);
      }
      // another address of its own first; then, once, a look: it may have moved
      if (server.others.length) {
        server.others.push(server.host);
        server.host = server.others.shift() as string;
      }
      if (server.fails === 2 && Date.now() - look.at > LOOK_PAUSE_MS) {
        startLook();
      }
      return;
    }
    if (proved.why === 'not paired') {
      // the server's word that the pairing is gone: forgotten here too
      log('servers: "' + shownName(server) + '" holds no pairing with this reader any more - forgotten here');
      server.token = '';
      server.session = '';
      server.books = [];
      server.listed = false;
      server.state = 'not paired';
      keep();
      return;
    }
    server.state = proved.why === 'link 1' ? 'needs updating' : 'not checked';
    if (was !== server.state) {
      log('servers: "' + shownName(server) + '" at ' + server.host + ':' + server.port + ' - ' + proved.words);
    }
  } finally {
    server.busy = false;
    changed();
  }
}

/**
 * One turn, every second: whoever is due is asked.
 */
function turn(): void {
  const now = Date.now();
  for (const server of servers.slice(0)) {
    if (!server.busy && server.host && now - server.checkedAt >= CHECK_MS) {
      void check(server);
    }
  }
  // a paired server that is away may be at another address by now
  if (!look.running && now - look.at > LOOK_AGAIN_MS &&
      servers.some((s) => !!s.token && s.fails >= 2)) {
    startLook();
  }
}

/**
 * Asks a server now (its row chosen in the link panel).
 * @param server the server.
 */
export function askAgain(server: Server): void {
  server.checkedAt = 0;
  turn();
}

/**
 * "Look on this network": every address of the TV's network (a.b.c.1 -
 * 254) asked for /info on the link's first port, LOOK_AT_ONCE at a time.
 * @returns false when it cannot begin (one runs, or the TV's address is not known).
 */
export function startLook(): boolean {
  if (look.running || !isAddress(tvAddress)) {
    return false;
  }
  const parts = tvAddress.split('.');
  let next = 1;
  let busy = 0;
  look.running = true;
  look.stop = false;
  look.asked = 0;
  look.total = 253;
  look.found = 0;
  look.at = Date.now();
  log('look: asking ' + parts[0] + '.' + parts[1] + '.' + parts[2] + '.1 - 254 for BookManager ...');
  // Asks the next addresses; ends the look when all were asked (or it was stopped).
  const more = (): void => {
    while (busy < LOOK_AT_ONCE && next <= 254 && !look.stop) {
      const host = parts[0] + '.' + parts[1] + '.' + parts[2] + '.' + next++;
      if (host === tvAddress) {
        continue;
      }
      busy++;
      void askInfo(host, LINK_HTTP_PORT, LOOK_WAIT_MS).then((info) => {
        busy--;
        look.asked++;
        if (info && found(host, LINK_HTTP_PORT, info)) {
          look.found++;
        }
        changed();
        more();
      });
    }
    if (busy === 0 && look.running && (next > 254 || look.stop)) {
      look.running = false;
      look.done = !look.stop;
      log('look: ' + (look.stop ? 'stopped after ' : 'asked ') + look.asked + ' addresses in ' +
        Math.round((Date.now() - look.at) / 100) / 10 + ' s - ' + servers.length + ' BookManager(s) known, ' +
        look.found + ' new');
      if (look.done) {
        // a paired one that still does not answer after a whole look is not on this network
        for (const server of servers) {
          if (server.token && (!server.host || server.state === 'not answering')) {
            server.state = 'not on the network';
          }
        }
      }
      changed();
    }
  };
  changed();
  more();
  return true;
}

/**
 * Ends a running look.
 */
export function stopLook(): void {
  if (look.running) {
    look.stop = true;
  }
}

/**
 * How the look stands.
 * @returns it.
 */
export function theLook(): Look {
  return look;
}

/**
 * Whether a look can be made at all (the TV's address is known).
 * @returns the answer.
 */
export function canLook(): boolean {
  return isAddress(tvAddress);
}

/**
 * The servers, paired ones first, then by name.
 * @returns them.
 */
export function theServers(): Server[] {
  return servers.slice(0).sort((a, b) => {
    if (!a.token !== !b.token) {
      return a.token ? -1 : 1;
    }
    const x = shownName(a).toLowerCase();
    const y = shownName(b).toLowerCase();
    return x < y ? -1 : x > y ? 1 : 0;
  });
}

/**
 * Every listed book of every server, by title.
 * @returns the books.
 */
export function theBooks(): Book[] {
  const all: Book[] = [];
  for (const server of servers) {
    for (const book of server.books) {
      all.push(book);
    }
  }
  return all.sort((a, b) => {
    const x = a.title.toLowerCase();
    const y = b.title.toLowerCase();
    return x < y ? -1 : x > y ? 1 : 0;
  });
}

/**
 * Whether a book can be read now: its server has proved the pairing and answers.
 * @param book the book.
 * @returns the answer.
 */
export function available(book: Book): boolean {
  return book.server.state === 'books';
}

/**
 * Bytes of a book by a signed call: GET /book with offset and length
 * (Link-protocol 5; a reader asks 512 KiB at most at a time - 7).
 * @param book the book (its server proved).
 * @param offset the first byte.
 * @param length how many.
 * @returns the answer (status 200 with the bytes, or why not).
 */
export function readBook(book: Book, offset: number, length: number): Promise<Answer> {
  return call(book.server, readerId, 'GET', '/book', [['path', book.path], ['offset', offset], ['length', length]],
    {binary: true, timeoutMs: 15000});
}

/**
 * The address the player is given for part of a book (a signed /slice -
 * Link.sliceUrl; never logged).
 * @param book the book (its server proved).
 * @param offset the part's first byte.
 * @param length its length.
 * @param type its media type.
 * @returns the address ('' = its server cannot give one now).
 */
export function sliceOf(book: Book, offset: number, length: number, type: string): string {
  return available(book) ? sliceUrl(book.server, readerId, book.path, offset, length, type) : '';
}

/**
 * Asks a server to show a pairing code (6a).
 * @param server the server.
 * @returns '' when it shows one now, else why not.
 */
export function pairAsk(server: Server): Promise<string> {
  log('pair: asking "' + shownName(server) + '" for a code');
  return askPair(server.host, server.port, readerId);
}

/**
 * Sends the code typed; paired, the token is kept under the server's id
 * and the server is asked to prove it at once.
 * @param server the server.
 * @param code the 6 digits.
 * @returns '' when paired, else why not.
 */
export async function pairConfirm(server: Server, code: string): Promise<string> {
  const got = await confirmPair(server.host, server.port, readerId, code);
  if (!got.token) {
    log('pair: "' + shownName(server) + '" - not paired: ' + got.why);
    return got.why;
  }
  log('pair: PAIRED with "' + shownName(server) + '"');
  server.token = got.token;
  server.session = '';
  server.state = 'checking';
  server.fails = 0;
  server.checkedAt = 0;
  keep();
  changed();
  turn();
  return '';
}

/**
 * Asks one address whether a BookManager is there (the page's own
 * "?bm=address" - a computer has no TV to tell the network's addresses).
 * @param host the address.
 * @param port the port.
 */
export async function tryAddress(host: string, port: number): Promise<void> {
  const info = await askInfo(host, port, 3000);
  if (info) {
    found(host, port, info);
  } else {
    log('servers: no BookManager answers at ' + host + ':' + port);
  }
}

/**
 * Begins: the kept servers, each asked at once; a look when nothing has
 * an address, or a pairing has none.
 * @param address this TV's address ('' = not known).
 */
export function startServers(address: string): void {
  const kept = load();
  readerId = kept.id;
  tvAddress = isAddress(address) ? address : '';
  for (const k of kept.servers) {
    servers.push({
      id: k.id, name: k.name, nick: k.nick, host: k.host, port: k.port, others: k.others.slice(0), token: k.token,
      session: '', state: k.token ? (k.host ? 'checking' : 'not on the network') : 'not paired', books: [],
      listed: false, listedAt: 0, checkedAt: 0, fails: 0, busy: false
    });
  }
  log('servers: ' + servers.length + ' kept, ' + servers.filter((s) => s.token).length + ' of them paired');
  setInterval(turn, 1000);
  turn();
  if (!servers.some((s) => !!s.host) || servers.some((s) => !!s.token && !s.host)) {
    startLook();
  }
  changed();
}
