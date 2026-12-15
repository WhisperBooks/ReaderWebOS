// ReaderWebOS - epubunum's reader for LG TVs (webOS).
//
// THE LIBRARY'S COVERS (ReaderVega's Covers.ts and ReaderTVOS's CoverStore,
// as a web page can have them). A book's cover is a picture inside the
// book: its bytes are read by signed /book calls (512 KiB at most each -
// Books.readAt), inflated when the book holds it deflated, and MADE SMALL
// - drawn once onto a canvas no larger than the library's largest cover
// space, kept as a JPEG. The library shows that small picture: 67 covers
// of a megabyte each are never all in the TV's memory, and the grid moves
// without a picture being fetched again.
//
// THE SMALL PICTURES ARE KEPT (IndexedDB "reader", store "covers", by the
// server's id, the book's path, its size and date - a changed book gets a
// new one): a start shows them with no call at all. Where the engine has
// no IndexedDB for a packaged app, or it refuses, they are made again at
// each start - said once in the log.
//
// ONE COVER AT A TIME, in the order the library asks for (what is on the
// screen first), off the screen's way. A picture is taken for what its
// first bytes say it is (JPEG, PNG, GIF, WebP), not for what the book
// calls it; anything else is no cover, and the library draws its own.
// The cover's place in the book is kept with the book's details; a book
// read before places were kept has its place looked up here (two calls).
//
// Why not the player's way (an <img> given the signed /slice address)? A
// picture from another origin cannot be made small - the canvas is then
// closed to the page - and a full-size picture a cover is too much to hold.

import {CallFailed, coverPlace, CoverPlace, detailsOf, keepCoverPlace, readAt} from './Books';
import {EpubArchive} from './Epub';
import {inflate} from './Inflate';
import {log, tidy} from './Log';
import {Slicer} from './Slice';
import {available, Book, shownName} from './Servers';

/** The most a cover may be in the book. */
const PACKED_MOST = 12 * 1048576;
/** The most a cover may be once inflated. */
const PICTURE_MOST = 24 * 1048576;
/** The small picture's most width: the library's double cover space (ui-design-1 3.3). */
const SMALL_W = 444;
/** The small picture's most height. */
const SMALL_H = 666;
/** A cover whose call failed is tried again after this, ms. */
const RETRY_MS = 60000;
/** The database's name. */
const DB_NAME = 'reader';
/** The store's name. */
const DB_STORE = 'covers';

/** The small pictures ready, by the book's cover key: an address for an <img> ('' = the book has no cover). */
const ready: Record<string, string> = {};
/** When a cover may be tried again, by its key (ms). */
const later: Record<string, number> = {};
/** The books whose kept cover was looked for while their library was away (none was kept), by key. */
const keptOnly: Record<string, boolean> = {};
/** The books wanted, in the library's order. */
let queue: Book[] = [];
/** Whether a cover is being made. */
let busy = false;
/** The database: undefined = not opened yet, null = there is none here. */
let db: IDBDatabase | null | undefined;
/** Who is told when a cover has come. */
const listeners: (() => void)[] = [];
/** How many covers were made, and taken from the kept ones, since the last word in the log. */
const counted = {made: 0, kept: 0, none: 0, ms: 0};

/**
 * Bytes as a picture for the engine.
 * @param bytes the bytes.
 * @param type what they are.
 * @returns the blob.
 */
function blobOf(bytes: Uint8Array, type: string): Blob {
  // (exactly these bytes: a view's buffer may be longer)
  return new Blob([bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer], {type: type});
}

/**
 * A book's cover key: its server, path, size and date.
 * @param book the book.
 * @returns the key.
 */
function keyOf(book: Book): string {
  return book.server.id + ' ' + book.path + ' ' + book.size + ' ' + book.modified;
}

/**
 * Names somebody to tell when a cover has come.
 * @param fn called then.
 */
export function onCoversChanged(fn: () => void): void {
  listeners.push(fn);
}

/**
 * A book's small cover, when it is ready.
 * @param book the book.
 * @returns an address for an <img>; '' = not ready, or the book has none.
 */
export function coverOf(book: Book): string {
  return ready[keyOf(book)] || '';
}

/**
 * Opens the database (once).
 * @returns it, or null when there is none here.
 */
function openDb(): Promise<IDBDatabase | null> {
  if (db !== undefined) {
    return Promise.resolve(db);
  }
  return new Promise<IDBDatabase | null>((resolve) => {
    // Answers once, and says a refusal.
    const done = (opened: IDBDatabase | null, why: string): void => {
      if (db === undefined) {
        db = opened;
        if (!opened) {
          log('covers: NO PLACE TO KEEP THEM on this TV (' + tidy(why) + ') - made again at each start');
        }
        resolve(opened);
      }
    };
    try {
      const request = window.indexedDB.open(DB_NAME, 1);
      request.onupgradeneeded = () => {
        if (!request.result.objectStoreNames.contains(DB_STORE)) {
          request.result.createObjectStore(DB_STORE);
        }
      };
      request.onsuccess = () => done(request.result, '');
      request.onerror = () => done(null, String(request.error));
      request.onblocked = () => done(null, 'blocked');
      setTimeout(() => done(null, 'no answer in 5 s'), 5000);
    } catch (e) {
      done(null, String(e));
    }
  });
}

/**
 * A kept small picture.
 * @param key the cover key.
 * @returns its bytes; null = none kept; an empty array = kept as "this book has no cover".
 */
async function kept(key: string): Promise<Uint8Array | null> {
  const base = await openDb();
  if (!base) {
    return null;
  }
  return new Promise<Uint8Array | null>((resolve) => {
    try {
      const request = base.transaction(DB_STORE, 'readonly').objectStore(DB_STORE).get(key);
      request.onsuccess = () => resolve(request.result instanceof ArrayBuffer ? new Uint8Array(request.result) : null);
      request.onerror = () => resolve(null);
    } catch (e) {
      resolve(null);
    }
  });
}

/**
 * Keeps a small picture (a refusal is the log's, once: it is made again next time).
 * @param key the cover key.
 * @param bytes its bytes (empty = the book has no cover).
 */
async function keep(key: string, bytes: Uint8Array): Promise<void> {
  const base = await openDb();
  if (!base) {
    return;
  }
  await new Promise<void>((resolve) => {
    try {
      const tx = base.transaction(DB_STORE, 'readwrite');
      // (exactly these bytes: a view's buffer may be longer)
      tx.objectStore(DB_STORE).put(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), key);
      tx.oncomplete = () => resolve();
      tx.onerror = tx.onabort = () => {
        log('covers: a cover was not kept (' + tidy(String(tx.error)) + ')');
        resolve();
      };
    } catch (e) {
      log('covers: a cover was not kept (' + tidy(String(e)) + ')');
      resolve();
    }
  });
}

/**
 * Forgets the kept covers of books that are no longer listed as they were.
 * @param books every book listed now - called only when every paired BookManager has listed.
 */
export async function pruneCovers(books: Book[]): Promise<void> {
  const base = await openDb();
  if (!base) {
    return;
  }
  const mine: Record<string, boolean> = {};
  for (const book of books) {
    mine['$' + keyOf(book)] = true;
  }
  try {
    const store = base.transaction(DB_STORE, 'readwrite').objectStore(DB_STORE);
    const request = store.getAllKeys();
    request.onsuccess = () => {
      let gone = 0;
      for (const key of request.result) {
        if (typeof key === 'string' && !mine['$' + key]) {
          store.delete(key);
          gone++;
        }
      }
      if (gone) {
        log('covers: ' + gone + ' kept cover(s) of books no longer listed forgotten');
      }
    };
  } catch (e) {
    // (nothing forgotten this time)
  }
}

/**
 * What a picture's first bytes say it is.
 * @param b the bytes.
 * @returns its media type, or '' when it is none an <img> is given here.
 */
function kindOf(b: Uint8Array): string {
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) {
    return 'image/jpeg';
  }
  if (b.length > 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) {
    return 'image/png';
  }
  if (b.length > 6 && b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x38) {
    return 'image/gif';
  }
  if (b.length > 12 && b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 &&
      b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) {
    return 'image/webp';
  }
  return '';
}

/**
 * A picture made small: decoded by the engine, drawn onto a canvas that
 * fits SMALL_W x SMALL_H (never larger than the picture), written as JPEG.
 * @param bytes the picture.
 * @param type what it is.
 * @returns the small picture's bytes.
 */
function small(bytes: Uint8Array, type: string): Promise<Uint8Array> {
  return new Promise<Uint8Array>((resolve, reject) => {
    const address = URL.createObjectURL(blobOf(bytes, type));
    const img = new Image();
    // Ends: the full picture let go, the answer given once.
    let ended = false;
    const end = (out: Uint8Array | null, why: string): void => {
      if (ended) {
        return;
      }
      ended = true;
      URL.revokeObjectURL(address);
      if (out) {
        resolve(out);
      } else {
        reject(new Error(why));
      }
    };
    img.onerror = () => end(null, 'the engine cannot show it');
    img.onload = () => {
      try {
        const w = img.naturalWidth;
        const h = img.naturalHeight;
        if (!(w > 0) || !(h > 0)) {
          end(null, 'a picture of no size');
          return;
        }
        const scale = Math.min(1, SMALL_W / w, SMALL_H / h);
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(w * scale));
        canvas.height = Math.max(1, Math.round(h * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          end(null, 'no canvas');
          return;
        }
        // (a picture with see-through parts: on white, as paper)
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        canvas.toBlob((blob) => {
          if (!blob) {
            end(null, 'the canvas gave nothing');
            return;
          }
          const reader = new FileReader();
          reader.onload = () => end(reader.result instanceof ArrayBuffer ? new Uint8Array(reader.result) : null,
            'the small picture could not be read back');
          reader.onerror = () => end(null, 'the small picture could not be read back');
          reader.readAsArrayBuffer(blob);
        }, 'image/jpeg', 0.86);
      } catch (e) {
        end(null, String(e));
      }
    };
    setTimeout(() => end(null, 'not decoded in 20 s'), 20000);
    img.src = address;
  });
}

/**
 * Makes one book's cover ready: from the kept ones, else read, made small and kept.
 * @param book the book.
 */
async function one(book: Book): Promise<void> {
  const key = keyOf(book);
  const started = Date.now();
  try {
    let bytes = await kept(key);
    if (bytes) {
      counted.kept++;
    } else if (!available(book)) {
      // (its library is away: only a kept cover is taken - none is read - zip 40; tried again when it is back)
      keptOnly[key] = true;
      return;
    } else {
      const meta = detailsOf(book);
      if (!meta || meta.problem || !meta.coverPath) {
        // (no cover in the book: nothing to keep - its details say so already)
        ready[key] = '';
        return;
      }
      let place: CoverPlace | null = meta.coverLength ?
        {offset: meta.coverOffset, length: meta.coverLength, size: meta.coverSize, method: meta.coverMethod} : null;
      if (!place) {
        // a book read before places were kept: its directory again, the cover's local header
        const zip = await EpubArchive.open(book.size, (offset, length) => readAt(book, offset, length));
        place = await coverPlace(zip, meta.coverPath);
        keepCoverPlace(book, place);
      }
      let why = '';
      bytes = new Uint8Array(0);
      if (!place) {
        why = 'it cannot be read from the book';
      } else if (place.length > PACKED_MOST || place.size > PICTURE_MOST) {
        why = 'too large (' + Math.max(place.length, place.size) + ' bytes)';
      } else {
        let picture = await readAt(book, place.offset, place.length);
        if (place.method === 8) {
          picture = await inflate(picture, place.size, new Slicer(), PICTURE_MOST);
        }
        const kind = kindOf(picture);
        if (!kind) {
          why = 'not a JPEG, PNG, GIF or WebP picture';
        } else {
          bytes = await small(picture, kind);
        }
      }
      if (why) {
        log('covers: "' + tidy(book.name) + '" of "' + shownName(book.server) + '" - its cover ' + why +
          ': the library draws one');
        counted.none++;
      } else {
        counted.made++;
        counted.ms += Date.now() - started;
      }
      await keep(key, bytes);
    }
    ready[key] = bytes.length ? URL.createObjectURL(blobOf(bytes, 'image/jpeg')) : '';
  } catch (e) {
    if (e instanceof CallFailed) {
      later[key] = Date.now() + RETRY_MS;
      log('covers: "' + tidy(book.name) + '" of "' + shownName(book.server) + '" - ' + tidy(e.message) +
        ': tried again later');
      return;
    }
    // the picture's own fault (it does not inflate, the engine cannot show it): no cover, kept as that
    log('covers: "' + tidy(book.name) + '" of "' + shownName(book.server) + '" - its cover: ' +
      tidy(e instanceof Error ? e.message : String(e)) + ': the library draws one');
    counted.none++;
    ready[key] = '';
    await keep(key, new Uint8Array(0));
  }
}

/**
 * Makes the wanted covers ready, one at a time.
 */
async function run(): Promise<void> {
  if (busy) {
    return;
  }
  busy = true;
  try {
    for (;;) {
      const now = Date.now();
      // (a book whose library is away: its kept cover, if any, all the same - once: zip 40, "No network")
      const book = queue.filter((b) => ready[keyOf(b)] === undefined && (later[keyOf(b)] || 0) <= now &&
        (available(b) || !keptOnly[keyOf(b)]) && !!detailsOf(b))[0];
      if (!book) {
        break;
      }
      await one(book);
      if (ready[keyOf(book)] !== undefined) {
        listeners.forEach((fn) => fn());
      }
      // the screen's turn between two covers
      await new Promise<void>((resolve) => setTimeout(resolve, 0));
    }
    if (counted.made || counted.kept || counted.none) {
      log('covers: ' + counted.kept + ' from the kept ones, ' + counted.made + ' read and made small' +
        (counted.made ? ' (' + Math.round(counted.ms / counted.made) + ' ms each)' : '') +
        (counted.none ? ', ' + counted.none + ' that cannot be shown' : ''));
      counted.made = 0;
      counted.kept = 0;
      counted.none = 0;
      counted.ms = 0;
    }
  } finally {
    busy = false;
  }
}

/**
 * The books whose covers the library wants, in the order it wants them
 * (what is on the screen first): those not ready are made, one at a time.
 * @param books the books.
 */
export function wantCovers(books: Book[]): void {
  queue = books;
  run().catch((e) => {
    log('covers: stopped - ' + tidy(String(e)));
  });
}
