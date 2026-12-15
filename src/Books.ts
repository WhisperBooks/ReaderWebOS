// ReaderWebOS - epubunum's reader for LG TVs (webOS).
//
// WHAT THE LIBRARY KNOWS OF EACH BOOK FROM THE BOOK ITSELF (ReaderVega's
// Covers.ts and its BookMeta, ReaderTVOS's CoverStore): its title, its
// authors, its dc:identifier, where its cover is. A listed book's package
// is read by signed /book calls (Link-protocol 7: blocks of 512 KiB at
// most) - the ZIP's directory from its tail, META-INF/container.xml, the
// OPF - ONE BOOK AT A TIME, the thread given back as it goes (Slicer), so
// the screen and the remote never wait for it.
//
// WHAT WAS READ IS KEPT (localStorage, "readerBooks"): by the server's
// id and the book's path, with the size and the "modified" it was listed
// with - a start reads only what is new or changed.
//
// A BOOK THAT IS NOT A ZIP (no end record: still being copied onto the
// server, or a transfer that failed - fpcBookManager's
// notes/books-not-whole.md) is PASSED OVER QUIETLY: kept as such, said
// once in the log, tried again when the server lists it with another
// size or date - AND ONLY ONCE IT HAS STOPPED CHANGING (the same size and
// date for STILL_MS): a book being copied onto a Pi Zero was tried at
// every list for ten minutes, reads of up to 11 s from a server busy
// with the copy (the owner's log of 0.0.11). A book that cannot be read for what it is (copy-
// protected, no package) is kept with its problem and shown by its file's
// name. A call that failed keeps nothing: the book changed under the read
// - tried again a minute later; the server did not answer - its books
// wait until it has proved the pairing anew (a minute at most).
//
// A BookManager's FIRST loading - none of its books kept yet - is told
// apart (ui-design-1 1.6d): the library shows "Getting books from <name>".

import {EpubArchive, readPackage} from './Epub';
import {bytesText} from './Http';
import {log, tidy} from './Log';
import {Slicer} from './Slice';
import {allSources, Book, onServersChanged, readBook, Server, shownName, theSources} from './Servers';

/** What is known of a book from its package. */
export interface BookMeta {
  /** The size it was listed with when it was read. */
  size: number;
  /** The "modified" it was listed with when it was read. */
  modified: string;
  /** dc:title ('' = none, or not read: the file's name is shown). */
  title: string;
  /** dc:creator, each ([] = none). */
  authors: string[];
  /** dc:identifier ('' = none). */
  identifier: string;
  /** dc:date's year (0 = none; -1 = kept by a version that did not read it: read again - zip 29). */
  year: number;
  /** dc:subject, the first - often a genre ('' = none). */
  genre: string;
  /** Why it cannot be read ('' = it can; 'not a ZIP' = not whole on the server). */
  problem: string;
  /** The cover's path in the book ('' = none). */
  coverPath: string;
  /** The cover's media type ('' = none). */
  coverType: string;
  /** Which rule found the cover ('' = none). */
  coverHow: string;
  /** Where the cover's own bytes begin in the book (0 = not known yet: Covers.ts finds it). */
  coverOffset: number;
  /** The cover's bytes in the book (0 = not known yet). */
  coverLength: number;
  /** The cover's bytes once inflated. */
  coverSize: number;
  /** How the cover lies in the book: 0 stored, 8 deflated. */
  coverMethod: number;
}

/** How the reading stands, for the library's progress. */
export interface Reading {
  /** The server whose books are being read (null = nothing is being read). */
  server: Server | null;
  /** Whether it is that server's first loading (none of its books was kept). */
  first: boolean;
  /** The book being read, counted from 1. */
  n: number;
  /** The books this run reads. */
  total: number;
  /** The file name of the book being read. */
  name: string;
}

/** The name the books are kept under. */
const KEY = 'readerBooks';
/** A /book call asks for this much at most (Link-protocol 7). */
const BLOCK = 524288;
/** A book whose read failed on the way is tried again after this, ms. */
const RETRY_MS = 60000;
/** A problem a book is kept with when the server has not the whole of it. */
const NOT_WHOLE = 'not a ZIP';
/**
 * A book that was not whole is tried again once it has been listed the same for this long, ms - doubled each
 * time it is still not whole (a copy onto a Pi Zero pauses for longer than a list or two: the owner's log of
 * 0.0.12 - tried every half minute still), to STILL_MOST_MS.
 */
const STILL_MS = 25000;
/** The longest such wait, ms. */
const STILL_MOST_MS = 300000;
/** The most characters kept of a title, an author, an identifier, a path. */
const TEXT_MOST = 300;

/** A call that failed, not the book: nothing is kept, the book is tried again. */
export class CallFailed extends Error {
  /** True = the server itself did not answer or refused us: its other books wait too. */
  server: boolean;

  /**
   * Makes one.
   * @param words what happened.
   * @param server whether it is the server's failure, not this book's.
   */
  constructor(words: string, server: boolean) {
    super(words);
    this.server = server;
  }
}

/** What is kept, by "<server id> <path>" (null = not read from the storage yet). */
let kept: Record<string, BookMeta> | null = null;
/** Whether what is kept has changed since it was written. */
let dirty = false;
/** Whether the storage's refusal was said. */
let refused = false;
/** When a book may be tried again, by its key (ms). */
const later: Record<string, number> = {};
/** A book that was not whole, as it was last listed, and since when it is listed so (by its key). */
const still: Record<string, {size: number; modified: string; since: number; tries: number}> = {};
/** When a server's books may be tried again, by its id (ms). */
const serverLater: Record<string, number> = {};
/** The books said to be passed over, by key + size (each once a run). */
const said: Record<string, boolean> = {};
/** How the reading stands. */
const reading: Reading = {server: null, first: false, n: 0, total: 0, name: ''};
/** Whether a run is under way. */
let running = false;
/** Who is told when a book's details or the reading's state change. */
const listeners: (() => void)[] = [];

/**
 * A book's key among the kept.
 * @param book the book.
 * @returns the key.
 */
function keyOf(book: Book): string {
  return book.server.id + ' ' + book.path;
}

/**
 * A text of the book's, made fit to keep and to show: one line, cut.
 * @param value what the book said.
 * @returns the text.
 */
function fit(value: unknown): string {
  return typeof value === 'string' ? value.replace(/[\x00-\x1f\x7f]+/g, ' ').trim().substring(0, TEXT_MOST) : '';
}

/**
 * A count that was kept: a whole number from 0 up, else 0.
 * @param value what was kept.
 * @returns the count.
 */
function count(value: unknown): number {
  return typeof value === 'number' && value >= 0 && value <= 0xffffffff && Math.floor(value) === value ? value : 0;
}

/**
 * One kept book, checked (what the storage holds is not believed either).
 * @param o what was kept.
 * @returns the book's details, or null when they are not right.
 */
function metaOf(o: unknown): BookMeta | null {
  if (!o || typeof o !== 'object') {
    return null;
  }
  const m = o as Record<string, unknown>;
  if (typeof m.size !== 'number' || !(m.size >= 0)) {
    return null;
  }
  const authors: string[] = [];
  if (m.authors instanceof Array) {
    for (const a of m.authors) {
      if (fit(a) && authors.length < 8) {
        authors.push(fit(a));
      }
    }
  }
  return {
    size: m.size, modified: fit(m.modified), title: fit(m.title), authors: authors, identifier: fit(m.identifier),
    year: typeof m.year === 'number' && m.year >= 0 && m.year < 10000 ? Math.floor(m.year) : -1, genre: fit(m.genre),
    problem: fit(m.problem), coverPath: fit(m.coverPath), coverType: fit(m.coverType), coverHow: fit(m.coverHow),
    coverOffset: count(m.coverOffset), coverLength: count(m.coverLength), coverSize: count(m.coverSize),
    coverMethod: m.coverMethod === 8 ? 8 : 0
  };
}

/**
 * What is kept (read from the storage once).
 * @returns it, by key.
 */
function all(): Record<string, BookMeta> {
  if (kept) {
    return kept;
  }
  kept = {};
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(KEY) || '{}');
    if (parsed && typeof parsed === 'object' && !(parsed instanceof Array)) {
      for (const key of Object.keys(parsed as Record<string, unknown>)) {
        const meta = metaOf((parsed as Record<string, unknown>)[key]);
        if (meta) {
          kept[key] = meta;
        }
      }
    }
  } catch (e) {
    // (no storage, or not JSON: nothing kept)
  }
  return kept;
}

/**
 * Writes what is kept, when it has changed. A storage that refuses (it is
 * full) is said once: the reader goes on and reads those books again at
 * its next start.
 */
function write(): void {
  if (!dirty || !kept) {
    return;
  }
  dirty = false;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(kept));
  } catch (e) {
    if (!refused) {
      refused = true;
      log('books: THE STORAGE REFUSED to keep the books\' details (' + tidy(String(e)) + ') - read again at the next start');
    }
  }
}

/**
 * Tells the listeners.
 */
function tell(): void {
  listeners.forEach((fn) => fn());
}

/**
 * Names somebody to tell when a book's details have come, or the reading
 * begins, moves on or ends.
 * @param fn called then.
 */
export function onBooksChanged(fn: () => void): void {
  listeners.push(fn);
}

/**
 * How the reading stands.
 * @returns it.
 */
export function theReading(): Reading {
  return reading;
}

/**
 * What is known of a book from its package - only while it is still the
 * book that was read (the same size and date).
 * @param book the book as its server lists it.
 * @returns its details (a `problem` says it could not be read), or null when it is not read yet.
 */
export function detailsOf(book: Book): BookMeta | null {
  const meta = all()[keyOf(book)];
  return meta && meta.size === book.size && meta.modified === book.modified ? meta : null;
}

/**
 * Reads a book's bytes by signed /book calls, BLOCK at most each. What is
 * asked is checked against the book's size first; what comes must be
 * exactly what was asked.
 * @param book the book.
 * @param offset the first byte.
 * @param length how many.
 * @returns the bytes.
 */
export async function readAt(book: Book, offset: number, length: number): Promise<Uint8Array> {
  if (!(offset >= 0) || !(length >= 0) || offset > book.size || length > book.size - offset) {
    throw new Error('it names bytes past its own end (' + length + ' at ' + offset + ' of ' + book.size + ')');
  }
  let out: Uint8Array | null = null;
  for (let at = 0; at < length;) {
    const n = Math.min(BLOCK, length - at);
    const answer = await readBook(book, offset + at, n);
    if (answer.status !== 200) {
      // (the error is JSON though bytes were asked for)
      const words = answer.status === 0 ? 'no answer (' + answer.why + ')' :
        'HTTP ' + answer.status + ' ' + tidy(bytesText(answer.bytes));
      throw new CallFailed('/book: ' + words, answer.status === 0 || answer.status === 401 || answer.status === 403);
    }
    if (answer.bytes.length !== n) {
      throw new CallFailed('/book gave ' + answer.bytes.length + ' bytes for ' + n + ' at ' + (offset + at) +
        ' - the book is not as it was listed', false);
    }
    if (n === length) {
      return answer.bytes;
    }
    out = out || new Uint8Array(length);
    out.set(answer.bytes, at);
    at += n;
  }
  return out || new Uint8Array(0);
}

/** Where a cover lies in its book. */
export interface CoverPlace {
  /** Where its own bytes begin. */
  offset: number;
  /** Its bytes in the book. */
  length: number;
  /** Its bytes once inflated. */
  size: number;
  /** 0 stored, 8 deflated. */
  method: number;
}

/**
 * Where a book's cover lies: its entry's sizes and how it is packed, and
 * where its bytes begin (its local header read).
 * @param zip the book, open.
 * @param path the cover's path in it.
 * @returns the place, or null when it is not a picture that can be read (encrypted, packed otherwise, empty).
 */
export async function coverPlace(zip: EpubArchive, path: string): Promise<CoverPlace | null> {
  const entry = zip.entries.get(path);
  if (!entry || (entry.flags & 1) || (entry.method !== 0 && entry.method !== 8) || !entry.compressedSize) {
    return null;
  }
  return {offset: await zip.dataOffset(path), length: entry.compressedSize, size: entry.size, method: entry.method};
}

/**
 * Keeps where a book's cover lies, found after the book was read (a book
 * read by a version that did not look).
 * @param book the book.
 * @param place the place (null = it has no cover that can be read: no longer looked for).
 */
export function keepCoverPlace(book: Book, place: CoverPlace | null): void {
  const meta = detailsOf(book);
  if (!meta) {
    return;
  }
  if (place) {
    meta.coverOffset = place.offset;
    meta.coverLength = place.length;
    meta.coverSize = place.size;
    meta.coverMethod = place.method;
  } else {
    meta.coverPath = '';
    meta.coverType = '';
    meta.coverHow = '';
  }
  dirty = true;
  write();
}

/**
 * The year in a date (the Delphi reader's YearOf): its first four digits
 * together - "2007-01-01", "c. 1898" ...
 * @param date the date.
 * @returns the year (0 = none).
 */
function yearOf(date: string): number {
  const m = /\d{4}/.exec(date);
  return m ? Number(m[0]) : 0;
}

/**
 * Reads one book's package and keeps what it says.
 * @param book the book.
 * @returns '' when something was kept of it (its details, or its problem);
 *   'book' when a call failed for this book; 'server' when its server failed.
 */
async function readOne(book: Book): Promise<'' | 'book' | 'server'> {
  const key = keyOf(book);
  const started = Date.now();
  const slicer = new Slicer();
  const meta: BookMeta = {
    size: book.size, modified: book.modified, title: '', authors: [], identifier: '', year: 0, genre: '', problem: '',
    coverPath: '',
    coverType: '', coverHow: '', coverOffset: 0, coverLength: 0, coverSize: 0, coverMethod: 0
  };
  let calls = 0;
  try {
    const zip = await EpubArchive.open(book.size, (offset, length) => {
      calls++;
      return readAt(book, offset, length);
    });
    const pkg = await readPackage(zip, slicer);
    meta.title = fit(pkg.title);
    meta.authors = pkg.authors.map(fit).filter((a) => !!a);
    meta.identifier = fit(pkg.identifier);
    meta.year = yearOf(pkg.date);
    meta.genre = fit(pkg.subject);
    meta.coverPath = pkg.coverPath.length <= TEXT_MOST ? pkg.coverPath : '';
    meta.coverType = meta.coverPath ? fit(pkg.coverType) : '';
    meta.coverHow = meta.coverPath ? pkg.coverHow : '';
    // where the cover lies, while the book is open (one small call more): Covers.ts then asks for it at once
    const place = meta.coverPath ? await coverPlace(zip, meta.coverPath).catch((e) => {
      // (the call's failure is the book's to try again; a cover that does not lie right is no cover)
      if (e instanceof CallFailed) {
        throw e;
      }
      return null;
    }) : null;
    if (place) {
      meta.coverOffset = place.offset;
      meta.coverLength = place.length;
      meta.coverSize = place.size;
      meta.coverMethod = place.method;
    } else {
      meta.coverPath = '';
      meta.coverType = '';
      meta.coverHow = '';
    }
    delete still[key];
    log('books: "' + tidy(book.name) + '" of "' + shownName(book.server) + '" ' +
      (meta.title ? 'is "' + tidy(meta.title) + '"' : 'has no title') +
      (meta.authors.length ? ' by ' + tidy(meta.authors.join(', ')) : '') + ' - ' + calls + ' call(s), ' +
      (Date.now() - started) + ' ms' + (meta.coverPath ? '' : ', no cover'));
  } catch (e) {
    if (e instanceof CallFailed) {
      log('books: "' + tidy(book.name) + '" of "' + shownName(book.server) + '" - ' + tidy(e.message) +
        ': tried again later');
      // (the server's failure: its books wait together - run; this book's own: it waits alone)
      if (!e.server) {
        later[key] = Date.now() + RETRY_MS;
      }
      return e.server ? 'server' : 'book';
    }
    const why = tidy(e instanceof Error ? e.message : String(e));
    if (why.indexOf('not a ZIP') === 0) {
      // not whole on the server (still being copied, a failed transfer): passed over, said once - and when
      // it had been waited for already, the next wait is twice as long
      meta.problem = NOT_WHOLE;
      if (still[key]) {
        still[key].tries++;
      }
      if (!said[key]) {
        said[key] = true;
        log('books: "' + tidy(book.name) + '" of "' + shownName(book.server) + '" is ' + why +
          ' - passed over until the server lists it anew');
      }
    } else {
      meta.problem = why || 'it cannot be read';
      log('books: "' + tidy(book.name) + '" of "' + shownName(book.server) + '" cannot be read: ' + meta.problem);
    }
  }
  all()[key] = meta;
  dirty = true;
  return '';
}

/**
 * Whether a changed book may be read now: one that was NOT WHOLE when it
 * was last read is being copied - it waits until the server has listed it
 * with the same size and date for STILL_MS. Any other book: at once.
 * @param book the book as listed now (its kept details are of another size or date).
 * @param now the time, ms.
 * @returns the answer.
 */
function settled(book: Book, now: number): boolean {
  const key = keyOf(book);
  const old = all()[key];
  if (!old || old.problem !== NOT_WHOLE) {
    return true;
  }
  const seen = still[key];
  if (!seen || seen.size !== book.size || seen.modified !== book.modified) {
    still[key] = {size: book.size, modified: book.modified, since: now, tries: seen ? seen.tries : 0};
    return false;
  }
  return now - seen.since >= Math.min(STILL_MS * Math.pow(2, seen.tries), STILL_MOST_MS);
}

/**
 * The books of a server that are to be read now: listed, not kept as they
 * are listed, and not waiting to be tried again.
 * @param server the server.
 * @returns them, by file name.
 */
function wanted(server: Server): Book[] {
  const now = Date.now();
  if (server.state !== 'books' || (serverLater[server.id] || 0) > now) {
    return [];
  }
  // (zip 29: a book kept by a version that read no year and genre is read again - after the books not read at all)
  const fresh = (b: Book): number => detailsOf(b) ? 1 : 0;
  return server.books.filter((b) => {
    const meta = detailsOf(b);
    return (!meta || (meta.year < 0 && !meta.problem)) && (later[keyOf(b)] || 0) <= now && settled(b, now);
  }).sort((a, b) => fresh(a) - fresh(b) ||
    (a.name.toLowerCase() < b.name.toLowerCase() ? -1 : a.name.toLowerCase() > b.name.toLowerCase() ? 1 : 0));
}

/**
 * Forgets the kept books a server no longer lists, and those of servers
 * this reader is no longer paired with.
 */
function prune(): void {
  // (the Public library's books are kept as a paired BookManager's: Servers.ts)
  const servers = allSources();
  const listed: Record<string, boolean> = {};
  const answered: Record<string, boolean> = {};
  const paired: Record<string, boolean> = {};
  for (const server of servers) {
    if (server.token || server.web) {
      paired[server.id] = true;
    }
    if (server.listed) {
      answered[server.id] = true;
      for (const book of server.books) {
        listed[keyOf(book)] = true;
      }
    }
  }
  const mine = all();
  for (const key of Object.keys(mine)) {
    const id = key.substring(0, key.indexOf(' '));
    // (a server that has not listed since this start is "not known", never "gone": ui-design-1 2.3)
    if (!paired[id] || (answered[id] && !listed[key])) {
      delete mine[key];
      dirty = true;
    }
  }
}

/**
 * Reads what is to be read, one server after another, one book at a time.
 */
async function run(): Promise<void> {
  if (running) {
    return;
  }
  running = true;
  try {
    for (;;) {
      prune();
      // (the library shown's: the Public library's packages are read only while it is shown)
      const server = theSources().filter((s) => wanted(s).length > 0)[0];
      if (!server) {
        break;
      }
      const books = wanted(server);
      const first = !server.books.some((b) => !!detailsOf(b));
      const started = Date.now();
      let read = 0;
      log('books: ' + (first ? 'getting books from "' : 'reading ' + books.length + ' new or changed book(s) of "') +
        shownName(server) + '"' + (first ? ' - ' + books.length + ' to read, its first loading' : ''));
      reading.server = server;
      reading.first = first;
      reading.total = books.length;
      for (let i = 0; i < books.length; i++) {
        // (the server may have gone, or listed anew, while the last book was read)
        // (or another library is shown now: the Public library's are read only while it is shown)
        if (server.state !== 'books' || (!server.token && !server.web) || theSources().indexOf(server) < 0) {
          break;
        }
        // (each list makes its books anew: the one read is the server's own of now, if it is still the same)
        const listed = books[i];
        const book = server.books.filter((b) => b.path === listed.path && b.size === listed.size &&
          b.modified === listed.modified)[0];
        if (!book) {
          continue;
        }
        reading.n = i + 1;
        reading.name = book.name;
        tell();
        const how = await readOne(book);
        if (how === 'server') {
          // still taken to be there: its books wait a while. Known to be away already: they wait for its
          // proof alone (startBooks).
          if (server.state === 'books') {
            serverLater[server.id] = Date.now() + RETRY_MS;
          }
          break;
        }
        if (how === '') {
          read++;
          // (kept as it goes: a reader ended in the middle has what it read)
          if (read % 8 === 0) {
            write();
          }
          if (!first) {
            tell();
          }
        }
        // the screen's turn between two books
        await new Promise<void>((resolve) => setTimeout(resolve, 0));
      }
      write();
      log('books: "' + shownName(server) + '" - ' + read + ' of ' + books.length + ' read in ' +
        Math.round((Date.now() - started) / 100) / 10 + ' s');
      reading.server = null;
      reading.first = false;
      reading.n = 0;
      reading.total = 0;
      reading.name = '';
      tell();
    }
    write();
  } finally {
    running = false;
    reading.server = null;
  }
}

/**
 * Begins: whenever the servers or their lists change - and every 20 s,
 * for what waits to be tried again - what is new is read.
 */
export function startBooks(): void {
  all();
  // Reads what is to be read (a failure in it is the log's, never the page's).
  const go = (): void => {
    // a server seen away has nothing to wait for when it is back: its books are read once it has proved anew
    for (const server of allSources()) {
      if (server.state !== 'books') {
        delete serverLater[server.id];
      }
    }
    run().catch((e) => log('books: the reading stopped - ' + tidy(String(e))));
  };
  onServersChanged(go);
  setInterval(go, 20000);
}
