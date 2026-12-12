// ReaderWebOS - epubunum's reader for LG TVs (webOS).
//
// The library screen, as far as it is built: the books of every paired
// BookManager, by title - a plain list still (the file's name; covers,
// titles and authors come from the books themselves, the next step).
// Above it "Private library" (the link panel) and "Menu". A book whose
// BookManager is away or unproved is faint: "Unavailable".

import {openBox} from './Box';
import {lastLines, log, onLogLine} from './Log';
import {openLinkPanel} from './LinkPanel';
import {openMenu} from './MenuBox';
import {available, Book, onServersChanged, shownName, theBooks, theLook, theServers} from './Servers';
import {Item, KEY, Layer, make, onTop, openLayer} from './Ui';
import {VERSION} from './Version';

/** The book rows the screen has room for. */
const ROOM = 9;

/** The screen. */
const screen = new Layer('library');
/** The books as last drawn. */
let books: Book[] = [];
/** The first book row shown. */
let top = 0;
/** The status line. */
let status: HTMLElement;
/** The rows' place. */
let listEl: HTMLElement;
/** The two buttons' items. */
let buttons: Item[] = [];
/** The log's last lines. */
let logEl: HTMLElement;

/**
 * A size in MB (in KB under one).
 * @param bytes the size.
 * @returns the text.
 */
function mb(bytes: number): string {
  return bytes < 1048576 ? Math.max(1, Math.round(bytes / 1024)) + ' KB' : Math.round(bytes / 1048576) + ' MB';
}

/**
 * A book's key among the rows.
 * @param book the book.
 * @returns the key.
 */
function keyOf(book: Book): string {
  return 'book ' + book.server.id + ' ' + book.path;
}

/**
 * What the status line says: the look while it runs, else the libraries.
 * @returns the words.
 */
function statusWords(): string {
  const look = theLook();
  const servers = theServers();
  const paired = servers.filter((s) => !!s.token);
  if (look.running) {
    return 'Looking on this network: ' + look.asked + ' of ' + look.total + ' addresses asked';
  }
  if (!servers.length) {
    return 'No BookManager found on this network';
  }
  if (!paired.length) {
    return servers.length + (servers.length === 1 ? ' BookManager found' : ' BookManagers found') + ' - not paired';
  }
  return paired.map((s) => shownName(s) + (s.state === 'books' ? '' : ' (' + s.state + ')')).join(', ') + ' - ' +
    books.length + (books.length === 1 ? ' book' : ' books');
}

/**
 * What the empty list says.
 * @returns the words.
 */
function emptyWords(): string {
  const servers = theServers();
  const paired = servers.filter((s) => !!s.token);
  if (theLook().running && !paired.length) {
    return 'Looking for BookManager on this network ...';
  }
  if (!servers.length) {
    return 'No BookManager was found on this network.  Private library looks again.';
  }
  if (!paired.length) {
    return 'Pair with BookManager to see its books: Private library.';
  }
  if (paired.some((s) => s.state === 'checking' || s.state === 'getting')) {
    return 'Getting the books ...';
  }
  if (paired.some((s) => s.state === 'books')) {
    return 'BookManager has no books yet.';
  }
  return 'No books from BookManager now: ' + paired.map((s) => shownName(s) + ' is ' + s.state).join(', ') + '.';
}

/**
 * This book - all there is to it until books can be opened.
 * @param book the book.
 */
function thisBook(book: Book): void {
  log('library: "' + book.title + '" chosen - opening books is not built yet');
  openBox(book.title, 'From ' + shownName(book.server) + ', ' + mb(book.size) +
    (available(book) ? '.' : ' - unavailable now: ' + shownName(book.server) + ' is ' + book.server.state + '.') +
    '  Opening a book comes with the next versions of this reader.', [{label: 'Close'}]);
}

/**
 * Draws the list's rows from `top`, and the status line.
 */
function draw(): void {
  const several = theServers().filter((s) => !!s.token).length > 1;
  const rows: Item[][] = [buttons];
  const none = !books.length;
  books = theBooks();
  top = Math.max(0, Math.min(top, books.length - ROOM));
  listEl.innerHTML = '';
  if (!books.length) {
    listEl.appendChild(make('div', 'empty', emptyWords()));
  }
  for (let i = top; i < books.length && i < top + ROOM; i++) {
    const book = books[i];
    const el = make('div', 'row' + (available(book) ? '' : ' dim'));
    el.appendChild(make('span', 'value', (available(book) ? '' : 'Unavailable   ') +
      (several ? shownName(book.server) + '   ' : '') + mb(book.size)));
    el.appendChild(document.createTextNode(book.title));
    listEl.appendChild(el);
    rows.push([{key: keyOf(book), el: el, run: () => thisBook(book)}]);
  }
  if (books.length > ROOM) {
    listEl.appendChild(make('div', 'more', (top + 1) + ' - ' + Math.min(top + ROOM, books.length) + ' of ' + books.length));
  }
  status.textContent = statusWords();
  screen.setRows(rows);
  // the first books there are: the choice goes from the buttons to the first of them
  if (none && books.length && screen.r === 0) {
    screen.chooseKey(keyOf(books[0]));
  }
}

/**
 * Moves the list's window by a row and puts the choice on the row that came in.
 * @param down true = towards the end.
 * @returns whether there was a row to come in.
 */
function scroll(down: boolean): boolean {
  if (down ? top + ROOM >= books.length : top <= 0) {
    return false;
  }
  top += down ? 1 : -1;
  draw();
  screen.chooseKey(keyOf(books[down ? top + ROOM - 1 : top]));
  return true;
}

/**
 * Moves the list's window by a screenful; the choice goes to the first row shown.
 * @param down true = towards the end.
 */
function page(down: boolean): void {
  if (books.length <= ROOM) {
    return;
  }
  top = Math.max(0, Math.min(top + (down ? ROOM : -ROOM), books.length - ROOM));
  draw();
  screen.chooseKey(keyOf(books[top]));
}

/**
 * Whether the library is the screen on top (no box over it).
 * @returns the answer.
 */
export function libraryOnTop(): boolean {
  return onTop(screen);
}

/**
 * Opens the library screen (the reader's first, never closed).
 */
export function openLibrary(): void {
  const head = make('div', 'head');
  const bar = make('div', 'bar');
  const names: [string, () => void][] = [['Private library', openLinkPanel], ['Menu', openMenu]];
  head.appendChild(make('span', 'title', 'epubunum'));
  status = make('span', 'status');
  head.appendChild(status);
  buttons = names.map((pair): Item => {
    const el = make('div', 'button', pair[0]);
    bar.appendChild(el);
    return {key: pair[0], el: el, run: pair[1]};
  });
  listEl = make('div', 'list');
  logEl = make('div', 'log');
  screen.root.appendChild(head);
  screen.root.appendChild(bar);
  screen.root.appendChild(listEl);
  screen.root.appendChild(logEl);
  screen.root.appendChild(make('div', 'version', VERSION));
  // the list goes on past its last and first rows shown
  screen.onKey = (code: number): boolean => {
    if (code === KEY.PAGE_UP || code === KEY.PAGE_DOWN) {
      page(code === KEY.PAGE_DOWN);
      return true;
    }
    const at = screen.chosen();
    if (!at || at.key.indexOf('book ') !== 0) {
      return false;
    }
    if (code === KEY.DOWN && screen.r === screen.rows.length - 1) {
      scroll(true);
      return true;
    }
    if (code === KEY.UP && screen.r === 1 && top > 0) {
      scroll(false);
      return true;
    }
    return false;
  };
  screen.onWheel = (down: boolean) => {
    scroll(down);
  };
  openLayer(screen);
  onServersChanged(draw);
  onLogLine(() => {
    logEl.textContent = lastLines(4).join('\n');
  });
  draw();
}
