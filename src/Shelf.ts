// ReaderWebOS - epubunum's reader for LG TVs (webOS).
//
// THE SHELF: every paired BookManager's books together, ONE ENTRY FOR ONE
// BOOK (Epubunum's notes/ui-design-1.md 1.3, 1.6a, 1.7). A book is known
// by its identity, not by its file's name or where it is read from:
//
// - its dc:identifier and title - the file's name until its package has
//   been read (Books.ts);
// - ACROSS EDITIONS TOO (1.6a): the same title - cut at ':', ' (' or
//   ' [', without a leading The / A / An - by the same first author is one
//   book; never merged without a title or an author. The keys are the
//   Delphi reader's (EditionKey, AuthorKeyOf, TitleSortOf), so one book
//   here is one book there - but for ONE thing the owner's own books
//   asked for (zip 08): a typographic quote is the plain one in every
//   key ("Foundation's Edge" with a curly apostrophe in one file and a
//   straight one in the other were two rows on his TV).
//
// The copy an entry shows and opens is one that can be read now, when
// there is one. The title's count is of entries.

import {BookMeta, detailsOf} from './Books';
import {available, Book, shownName, theBooks} from './Servers';

/** One book of the shelf, however many BookManagers list it. */
export interface Entry {
  /** What it is found by again when the shelf is made anew (its first copy's server and path). */
  key: string;
  /** Its title: dc:title, the file's name until that is read (or when the book has none). */
  title: string;
  /** Its authors, ', ' between them ('' = none known). */
  author: string;
  /** What it is ordered by: the title without case and without a leading The / A / An. */
  sort: string;
  /** Its first author, surname first (authorKeyOf - the order Author; '' = none). */
  authorKey: string;
  /** Its year (dc:date's; 0 = none or not read yet - the order Year). */
  year: number;
  /** Its first subject, often a genre ('' = none - the order Genre). */
  genre: string;
  /** What the open book's place and its "last opened" are kept by (Book.ts identityOf). */
  identity: string;
  /** Its copies, the one shown first. */
  copies: Book[];
  /** The copy shown and opened. */
  book: Book;
  /** Whether it can be read now (a copy's BookManager has proved the pairing and answers). */
  available: boolean;
  /** Why it cannot be read as a book ('' = it can, or is not read yet). */
  problem: string;
}

/** A word before a surname that goes with it (the Delphi reader's IsNameParticle). */
const PARTICLES = ['le', 'la', 'de', 'du', 'da', 'di', 'del', 'della', 'des', 'van', 'von', 'der', 'den', 'ten',
  'ter', 'st.'];

/**
 * A text with its typographic quotes made the plain ones (U+2018 - 201B
 * the apostrophe, U+201C - 201F the double quote): one book's files do
 * not agree on them.
 * @param text the text.
 * @returns it with plain quotes.
 */
function plainQuotes(text: string): string {
  return text.replace(/[\u2018-\u201b]/g, '\'').replace(/[\u201c-\u201f]/g, '"');
}

/**
 * A title as sorted (the Delphi reader's TitleSortOf): without case, and
 * without a leading The / A / An - and with plain quotes.
 * @param title the title.
 * @returns the key.
 */
export function titleSortOf(title: string): string {
  const t = plainQuotes(title).trim().toLowerCase();
  return t.indexOf('the ') === 0 ? t.substring(4) : t.indexOf('an ') === 0 ? t.substring(3) :
    t.indexOf('a ') === 0 ? t.substring(2) : t;
}

/**
 * An author's name, surname first (the Delphi reader's AuthorSortOf):
 * "Orson Scott Card" - "Card, Orson Scott"; a particle stays with the
 * surname ("Le Guin, Ursula K."), Jr / Sr / II - IV too; a name written
 * with a comma is kept as it is.
 * @param name the name as the book shows it.
 * @returns the key ('' = no name).
 */
export function authorKeyOf(name: string): string {
  const whole = name.trim().replace(/[; ]+$/, '');
  if (!whole || whole.indexOf(',') >= 0) {
    return whole;
  }
  const words = whole.split(' ').filter((w) => !!w);
  let n = words.length;
  if (n < 2) {
    return whole;
  }
  let last = words[n - 1];
  const tail = last.replace(/[.,]+$/, '').toUpperCase();
  if (n > 2 && (tail === 'JR' || tail === 'SR' || tail === 'II' || tail === 'III' || tail === 'IV')) {
    n--;
    last = words[n - 1] + ' ' + last;
  }
  if (n > 2 && PARTICLES.indexOf(words[n - 2].toLowerCase()) >= 0) {
    n--;
    last = words[n - 1] + ' ' + last;
  }
  return last + ', ' + words.slice(0, n - 1).join(' ');
}

/**
 * The key two editions of one book share (the Delphi reader's
 * EditionKey): the title before its subtitle, by the first author.
 * @param title the book's title.
 * @param author its first author.
 * @returns the key ('' = it has no title or no author: never taken for another's).
 */
export function editionKeyOf(title: string, author: string): string {
  let t = title.trim();
  for (const mark of [':', ' (', ' [']) {
    const at = t.indexOf(mark);
    if (at > 0) {
      t = t.substring(0, at).trim();
    }
  }
  const a = authorKeyOf(plainQuotes(author));
  return t && a ? titleSortOf(t) + '|' + a.toLowerCase() : '';
}

/**
 * The identities a copy goes by: its package's when it is read, its
 * file's name until then.
 * @param book the copy.
 * @param meta what is known of it (null = not read yet).
 * @returns its keys (two copies with one in common are one book).
 */
function keysOf(book: Book, meta: BookMeta | null): string[] {
  if (!meta || meta.problem || !meta.title) {
    // (not read, or it cannot be: its file's name is all there is)
    return ['f|' + book.name.toLowerCase()];
  }
  const keys: string[] = [];
  if (meta.identifier) {
    keys.push('i|' + meta.identifier + '|' + plainQuotes(meta.title).toLowerCase());
  }
  const edition = editionKeyOf(meta.title, meta.authors[0] || '');
  if (edition) {
    keys.push('e|' + edition);
  }
  // (a title alone is no identity across files: such a book is itself)
  return keys.length ? keys : ['p|' + book.server.id + ' ' + book.path];
}

/**
 * Whether one copy is the better one to show (ui-design-1 1.6a: one that
 * can be read now first; then - nothing being kept on a TV - one whose
 * package is read; then by its BookManager's name, so the choice stays).
 * @param a a copy.
 * @param b another.
 * @returns a negative number when `a` is the better.
 */
function better(a: Book, b: Book): number {
  const x = (available(a) ? 0 : 2) + (goodDetails(a) ? 0 : 1);
  const y = (available(b) ? 0 : 2) + (goodDetails(b) ? 0 : 1);
  if (x !== y) {
    return x - y;
  }
  const m = shownName(a.server).toLowerCase();
  const n = shownName(b.server).toLowerCase();
  return m < n ? -1 : m > n ? 1 : a.path < b.path ? -1 : a.path > b.path ? 1 : 0;
}

/**
 * A copy's details when it could be read as a book.
 * @param book the copy.
 * @returns them, or null (not read yet, or it has a problem).
 */
function goodDetails(book: Book): BookMeta | null {
  const meta = detailsOf(book);
  return meta && !meta.problem ? meta : null;
}

/**
 * The shelf: every listed book, one entry a book, by title.
 * @returns the entries.
 */
export function theShelf(): Entry[] {
  const books = theBooks();
  // each copy's group: the first copy met with one of its keys (groups joined when a copy has keys of two)
  const group: number[] = [];
  const byKey: Record<string, number> = {};
  // The group a copy's group has been joined to, at its end.
  const root = (i: number): number => {
    while (group[i] !== i) {
      group[i] = group[group[i]];
      i = group[i];
    }
    return i;
  };
  books.forEach((book, i) => {
    group[i] = i;
    for (const key of keysOf(book, detailsOf(book))) {
      // (a key is the book's own words: kept apart from an object's own names)
      const k = '$' + key;
      if (byKey[k] === undefined) {
        byKey[k] = i;
      } else {
        group[root(i)] = root(byKey[k]);
      }
    }
  });
  const found: Record<number, Book[]> = {};
  const order: number[] = [];
  books.forEach((book, i) => {
    const r = root(i);
    if (!found[r]) {
      found[r] = [];
      order.push(r);
    }
    found[r].push(book);
  });
  const shelf = order.map((r): Entry => {
    const copies = found[r].sort(better);
    const book = copies[0];
    const meta = goodDetails(book);
    const shown = detailsOf(book);
    const title = meta && meta.title ? meta.title : book.title;
    const ids = copies.map((c) => c.server.id + ' ' + c.path).sort();
    return {
      key: 'book ' + ids[0],
      title: title,
      author: meta ? meta.authors.join(', ') : '',
      sort: titleSortOf(title),
      authorKey: meta && meta.authors.length ? authorKeyOf(plainQuotes(meta.authors[0])) : '',
      year: meta && meta.year > 0 ? meta.year : 0,
      genre: meta ? meta.genre : '',
      // (as Book.open makes it: the package's identifier and title, the title shown as the name)
      identity: meta && (meta.identifier || meta.title) ? meta.identifier + '|' + meta.title : title,
      copies: copies,
      book: book,
      available: available(book),
      problem: shown ? shown.problem : ''
    };
  });
  return shelf.sort((a, b) => a.sort < b.sort ? -1 : a.sort > b.sort ? 1 : a.key < b.key ? -1 : a.key > b.key ? 1 : 0);
}
