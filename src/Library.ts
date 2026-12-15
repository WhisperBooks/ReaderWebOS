// ReaderWebOS - epubunum's reader for LG TVs (webOS).
//
// The library screen (Epubunum's notes/ui-design-1.md 3): THE LIBRARY SHOWN
// (zip 38 - Servers.libraryShown): Public - the web's free read-along books
// (a first start's), or Private - the books of every paired BookManager on ONE SHELF, one entry
// a book however many of them list it (Shelf.ts), by title - as COVERS IN
// A GRID that scrolls up and down: 8 columns on the TV's 16:9 screen, a
// cover's space 1 wide by 1.5 high with its picture fitted inside, 16
// between covers and round the grid; about three rows show. The chosen
// cover has a frame, and the grid scrolls just enough to keep it and its
// frame whole in view. A book without a cover - and every book until its
// cover has come (Covers.ts) - has a made one: its title and author on a
// plain colour. A book whose BookManager is away or unproved has
// "Unavailable" over a dark shade.
//
// THE ORDER AND THE LOOK (zip 29 - Settings > Look and Feel, LibraryLook.ts;
// ui-design-1 3.3 and 3.8, the Delphi reader's SortedRecent): the book read
// last FIRST in every order - and, Current book larger On, twice the size
// at the top left, two columns and two rows, the others beside it, then in
// full rows; Recent - by when each was last opened here, those never opened
// after by title; Title; Author (one key per author, surname first, then
// title); Year (none last, then author, then title); Genre (the first
// dc:subject, none last, then author, then title). Columns: Auto (8) or 3 -
// 12, the covers' size from them. Show unavailable books Off leaves them
// out. AT THE START the first cover is chosen - under Recent, the book read
// last: "remember last book".
//
// The title line as every reader's (1, 3.7, 3.10, 3.12): "Library :
// Private - 67 Books" - the count is of books, not of copies -, what is
// going on beside it, the time HH:MM:SS and the Menu button at its right.
// OK on a cover opens the book on its page (Page.ts), OK HELD on it opens its
// menu; the Menu button is the library's own menu, where everything else
// is - Select library first of all. BACK HERE ASKS THE TV TO LEAVE (zip
// 34 - LG's App Self Checklist, mandatory: "Back button on the entry
// page must show the Home screen"; LG's Back Button guide: on webOS TV 6
// and later the system's popup asking whether to exit): the system
// object's platformBack(), as webOSTV.js's webOS.platformBack(). Before
// zip 34 Back did nothing here (the other readers' rule, ui-design-2).
//
// A BOOKMANAGER'S FIRST LOADING SHOWS ITS PROGRESS (1.6d, and "Phones,
// tablets and TVs" under 3.12): a box over the library, 80 % of the
// screen wide - "Getting books from <its own name>", a bar, "Book n of N
// - fetching <the file's name>" - that takes no key until it is done; the
// covers appear when all are in. Books that come later are read behind
// the grid, the title line saying so.
//
// A COVER'S ELEMENT IS KEPT while its book is as it was: a list that
// comes, a proof, a cover that arrives leave the others as they are.

import {onBooksChanged, theReading} from './Books';
import {openBox} from './Box';
import {coverOf, onCoversChanged, pruneCovers, wantCovers} from './Covers';
import {bigBook, columnCount, libraryOrder, onLibraryLook, showUnavailable} from './LibraryLook';
import {log} from './Log';
import {onCloseBoxes} from './LinkPanel';
import {openMenu} from './MenuBox';
import {lastOpened, openBook, pageOpen} from './Page';
import {allBooks, libraryShown, noNetwork, onServersChanged, shownName, theLook, thePublic, theServers} from './Servers';
import {Entry, theShelf} from './Shelf';
import {closeLayer, closeOver, Item, KEY, Layer, make, onTop, openLayer} from './Ui';

/** The gap between covers and round the grid (3.4). */
const GAP = 16;
/** The size the made covers' words are set for: a cover 222 wide (8 columns) - they scale with the cover. */
const BASE_W = 222;
/** Where the grid begins under the title line. */
const GRID_TOP = 116;
/** The grid's height on the screen. */
const GRID_H = 1080 - GRID_TOP;
/** Pictures are in the page only for covers within this many rows of those shown. */
const NEAR_ROWS = 4;
/** The made covers' colours (a book without a cover: its title and author on a plain colour - 3.9). */
const MADE = ['#7a3b2e', '#2e5a7a', '#3f6b3a', '#6a4a7c', '#7a6a2e', '#2e6f6a', '#7a2e55', '#4a4f7c'];

/** Where a cover lies in the grid: its first row and column, how many of each it takes. */
interface Place {
  /** Its first row. */
  row: number;
  /** Its first column. */
  col: number;
  /** Rows it takes (2: the book read last, larger). */
  rows: number;
  /** Columns it takes. */
  cols: number;
}

/** A cover in the grid. */
interface Cell {
  /** Its element. */
  el: HTMLElement;
  /** What it was last drawn from (drawn anew only when this changes). */
  drawn: string;
  /** Its picture's address ('' = none: the made cover shows). */
  picture: string;
  /** Its <img>, while its picture is in the page. */
  img: HTMLImageElement | null;
}

/** The screen. */
const screen = new Layer('library');
/** The books as last drawn, in the library's order. */
let books: Entry[] = [];
/** Each book's place in the grid, as `books`. */
let places: Place[] = [];
/** The columns now (LibraryLook: Auto is 8). */
let cols = 8;
/** A cover's space now: its width ... */
let cellW = 222;
/** ... and height, 1.5 of it (3.4). */
let cellH = 333;
/** The covers, by their book's key. */
let cells: Record<string, Cell> = {};
/** How far the grid is scrolled, px. */
let scrolled = 0;
/** Whether the choice was last moved by a key (the grid then follows it; the pointer's choice it does not). */
let byKey = true;
/** The title: "Library : Private - 67 Books" (or Public). */
let titleEl: HTMLElement;
/** What is going on, beside the title ('' when nothing is). */
let status: HTMLElement;
/** The time, HH:MM:SS (3.10). */
let clock: HTMLElement;
/** The TV's own words for itself, for About ('' = not known). */
let tvWords = '';
/** The grid's window. */
let gridEl: HTMLElement;
/** What moves in it: every cover. */
let innerEl: HTMLElement;
/** The words of an empty library. */
let emptyEl: HTMLElement;
/** The title line's button (the Menu). */
let buttons: Item[] = [];
/** The first loading's box while it is open: its layer, its title, its bar's filling, its line. */
let getting: {layer: Layer; title: HTMLElement; fill: HTMLElement; line: HTMLElement} | null = null;
/** Whether the kept covers of books no longer listed were forgotten this run. */
let pruned = false;

/**
 * A size in MB (in KB under one).
 * @param bytes the size.
 * @returns the text.
 */
function mb(bytes: number): string {
  return bytes < 1048576 ? Math.max(1, Math.round(bytes / 1024)) + ' KB' : Math.round(bytes / 1048576) + ' MB';
}

/**
 * The library's title, as every reader's: "Library : Private - 67 Books",
 * " (3 unavailable)" after it when some are faint.
 * @returns the title.
 */
function titleWords(): string {
  const away = books.filter((b) => !b.available).length;
  return 'Library : ' + (libraryShown() === 'public' ? 'Public' : 'Private') + ' - ' + books.length + (books.length === 1 ? ' Book' : ' Books') +
    (away ? ' (' + away + ' unavailable)' : '');
}

/**
 * What is going on, beside the title: the look while it runs, a paired
 * BookManager that is not giving its books - nothing when all is well.
 * @returns the words.
 */
function statusWords(): string {
  // (the TV itself has no network: that is what is said, not a library "not answering" - zip 40)
  if (noNetwork()) {
    return 'No network';
  }
  if (libraryShown() === 'public') {
    const pub = thePublic();
    const reading = theReading();
    if (reading.server === pub && !getting && pub.state === 'books') {
      return (reading.first ? 'Getting books from ' : 'Reading new books from ') + shownName(pub) + ': ' + reading.n +
        ' of ' + reading.total;
    }
    return pub.state === 'books' ? '' : pub.state === 'not answering' ? 'Public library: not answering' :
      'Public library: getting its list';
  }
  const look = theLook();
  const servers = theServers();
  const paired = servers.filter((s) => !!s.token);
  if (look.running) {
    return 'Looking on this network: ' + look.asked + ' of ' + look.total;
  }
  if (!servers.length) {
    return 'No Private Server found on this network';
  }
  if (!paired.length) {
    return 'Not paired with a Private Server';
  }
  const away = paired.filter((s) => s.state !== 'books').map((s) => shownName(s) + ': ' + s.state);
  const reading = theReading();
  // (the first loading's box says it itself while it is up)
  if (reading.server && !getting && reading.server.state === 'books') {
    away.push((reading.first ? 'Getting books from ' : 'Reading new books from ') + shownName(reading.server) + ': ' +
      reading.n + ' of ' + reading.total);
  }
  return away.join(', ');
}

/**
 * What the empty list says.
 * @returns the words.
 */
function emptyWords(): string {
  if (noNetwork()) {
    return 'No network: this TV is not connected.  The books come as soon as it is.';
  }
  if (libraryShown() === 'public') {
    return thePublic().state === 'not answering' ? 'The Public library is not answering - it is asked again every ' +
      'minute.  Your own books: the menu\'s Select library, Private.' : 'Getting the Public library\'s books ...';
  }
  const servers = theServers();
  const paired = servers.filter((s) => !!s.token);
  if (theLook().running && !paired.length) {
    return 'Looking for Private Servers on this network ...';
  }
  if (!servers.length) {
    return 'No Private Server was found on this network.  The menu\'s Select library looks again.';
  }
  if (!paired.length) {
    return 'Pair with a Private Server to see its books: the menu\'s Select library.';
  }
  if (paired.some((s) => s.state === 'checking' || s.state === 'getting')) {
    return 'Getting the books ...';
  }
  if (paired.some((s) => s.state === 'books')) {
    return 'The Private Server has no books yet.';
  }
  return 'No books from the Private Server now: ' + paired.map((s) => shownName(s) + ' is ' + s.state).join(', ') + '.';
}

/**
 * Whether a book can be opened now: one of its copies answers, and it
 * could be read as a book.
 * @param entry the book.
 * @returns the answer.
 */
function canOpen(entry: Entry): boolean {
  return entry.available && !entry.problem;
}

/**
 * OK on a book: it opens on its page (Page.ts); one that cannot be opened
 * now says why - its BookManager is away, or it cannot be read as a book.
 * @param entry the book.
 */
function thisBook(entry: Entry): void {
  const book = entry.book;
  if (canOpen(entry)) {
    // (back from the book: its cover is still the chosen one - ui-design-1 3.5)
    openBook(entry, draw);
    return;
  }
  const from: string[] = [];
  for (const copy of entry.copies) {
    if (from.indexOf(shownName(copy.server)) < 0) {
      from.push(shownName(copy.server));
    }
  }
  log('library: "' + entry.title + '" chosen - it cannot be opened now' +
    (entry.problem ? ' (' + entry.problem + ')' : ' (unavailable)'));
  openBox(entry.title, (entry.author ? 'By ' + entry.author + '.  ' : '') + 'From ' + from.join(', ') + ', ' +
    mb(book.size) +
    (entry.available ? '.' : ' - unavailable now: ' + (noNetwork() ? 'this TV has no network' :
      shownName(book.server) + ' is ' + book.server.state) + '.') +
    (entry.problem === 'not a ZIP' ? '  ' + shownName(book.server) + ' does not have the whole of this book (yet).' :
      entry.problem ? '  It cannot be read here: ' + entry.problem + '.' : ''), [{label: 'Close'}]);
}

/**
 * The first loading's box (ui-design-1 1.6d): opened when a BookManager's
 * first loading begins while the library is the screen on top, kept to
 * the book being fetched, closed when the loading ends. It takes no key
 * and has nothing to click until then.
 * @returns whether the box is open now.
 */
function showGetting(): boolean {
  const reading = theReading();
  // (its BookManager no longer answering: the box does not wait for the call under way to give up)
  if (!reading.server || !reading.first || reading.server.state !== 'books') {
    if (getting) {
      closeLayer(getting.layer);
    }
    return false;
  }
  if (!getting) {
    if (!onTop(screen) || pageOpen()) {
      // (a menu, the link panel or a book is open: the title line says it instead)
      return false;
    }
    const layer = new Layer('shade');
    const box = make('div', 'box wide');
    const bar = make('div', 'bar');
    const mine = {layer: layer, title: make('div', 'boxtitle'), fill: make('div', 'barfill'),
      line: make('div', 'boxabout')};
    bar.appendChild(mine.fill);
    box.appendChild(mine.title);
    box.appendChild(bar);
    box.appendChild(mine.line);
    layer.root.appendChild(box);
    // every key is the box's, and none does anything
    layer.onKey = () => true;
    layer.onClosed = () => {
      if (getting === mine) {
        getting = null;
      }
    };
    getting = mine;
    openLayer(layer);
  }
  getting.title.textContent = 'Getting books from ' + shownName(reading.server);
  getting.fill.style.width = Math.round(100 * Math.max(0, reading.n - 1) / Math.max(1, reading.total)) + '%';
  getting.line.textContent = 'Book ' + reading.n + ' of ' + reading.total + ' - fetching ' + reading.name;
  return true;
}

/**
 * A number of a title, to choose a made cover's colour by.
 * @param text the title.
 * @returns the number.
 */
function hashOf(text: string): number {
  let h = 0;
  for (let i = 0; i < text.length; i++) {
    h = (h * 31 + text.charCodeAt(i)) & 0xffff;
  }
  return h;
}

/**
 * How many rows of covers there are.
 * @returns the count.
 */
function rowCount(): number {
  let n = 0;
  for (const p of places) {
    n = Math.max(n, p.row + p.rows);
  }
  return n;
}

/**
 * The library's order (ui-design-1 3.8; the Delphi reader's SortedRecent):
 * the book read last first in every order, the rest as the order says;
 * the same in it - as last opened. Show unavailable books Off: those
 * that cannot be read now left out.
 * @param shelf the shelf (by title).
 * @returns the books to draw, in order.
 */
function ordered(shelf: Entry[]): Entry[] {
  const shown = showUnavailable() === 'On' ? shelf : shelf.filter((b) => b.available);
  const opened: Record<string, number> = {};
  for (const b of shown) {
    opened[b.key] = lastOpened(b.identity);
  }
  // Two texts compared without case.
  const text = (x: string, y: string): number => {
    const a = x.toLowerCase();
    const b = y.toLowerCase();
    return a < b ? -1 : a > b ? 1 : 0;
  };
  // Two keys compared, an empty one after the others (CompareSortKeys).
  const keys = (x: string, y: string): number => (x === '') !== (y === '') ? (x === '' ? 1 : -1) : text(x, y);
  const byTitle = (a: Entry, b: Entry): number => text(a.sort, b.sort) || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0);
  // Recent: the last opened first; those never opened after, by title
  const recent = shown.slice().sort((a, b) => (opened[b.key] - opened[a.key]) || byTitle(a, b));
  const order = libraryOrder();
  if (order === 'Recent' && recent.length >= 2) {
    // RECENT IS OPENED OR ADDED (zip 47 - the owner, 22:33: "Recent sorting is wrong. I just added a load of
    // books from another library - they're more recent. The library shows them sorted by Title"; the Delphi
    // reader puts a book new to its library right after the book read last - uMain's ScanReadDone): the book
    // read last first (its large cover); then by the later of when each was last opened and when it first
    // came into this TV's library (addedAt) - newest first; the same time (a library listed at once) by title
    const first = opened[recent[0].key] > 0 ? recent[0] : null;
    const rest = first ? recent.slice(1) : recent.slice();
    const now = Date.now();
    const when: Record<string, number> = {};
    for (const b of rest) {
      when[b.key] = Math.max(opened[b.key], addedAt(b, now));
    }
    keepAdded();
    rest.sort((a, b) => (when[b.key] - when[a.key]) || byTitle(a, b));
    return first ? [first].concat(rest) : rest;
  }
  if (order === 'Recent' || recent.length < 3) {
    return recent;
  }
  const first = opened[recent[0].key] > 0 ? recent[0] : null;
  const rest = first ? recent.slice(1) : recent.slice();
  const at: Record<string, number> = {};
  rest.forEach((b, i) => {
    at[b.key] = i;
  });
  rest.sort((a, b) => {
    let r = 0;
    if (order === 'Author') {
      r = keys(a.authorKey, b.authorKey);
    } else if (order === 'Year') {
      r = (a.year === 0) !== (b.year === 0) ? (a.year === 0 ? 1 : -1) : a.year - b.year;
    } else if (order === 'Genre') {
      r = keys(a.genre, b.genre);
    }
    // a year's or a genre's books by author; then by title; the same - as last opened
    if (!r && (order === 'Year' || order === 'Genre')) {
      r = keys(a.authorKey, b.authorKey);
    }
    return r || text(a.sort, b.sort) || at[a.key] - at[b.key];
  });
  return first ? [first].concat(rest) : rest;
}

/** When each copy first came into this TV's library, by "<server id> <path>" (ms; null = not read yet). */
let added: Record<string, number> | null = null;
/** Whether `added` has changed since it was kept. */
let addedDirty = false;
/** The most copies whose time is kept (the oldest forgotten past it). */
const ADDED_MOST = 5000;

/**
 * When a book first came into this TV's library (the Recent order): its
 * earliest copy's - a copy not seen before is given `now` (every copy of
 * one listing the same time: a library's books listed at once are in
 * title order among themselves).
 * @param entry the book.
 * @param now the time a copy not seen before is given.
 * @returns the time (ms).
 */
function addedAt(entry: Entry, now: number): number {
  if (!added) {
    added = {};
    try {
      const kept = JSON.parse(window.localStorage.getItem('readerAdded') || '{}') as Record<string, number>;
      if (kept && typeof kept === 'object') {
        added = kept;
      }
    } catch (e) {
      // (none kept)
    }
  }
  let at = 0;
  for (const copy of entry.copies) {
    const k = '$' + copy.server.id + ' ' + copy.path;
    if (!(added[k] > 0)) {
      added[k] = now;
      addedDirty = true;
    }
    at = at ? Math.min(at, added[k]) : added[k];
  }
  return at;
}

/**
 * Keeps when the copies came (only when a new one came): the newest
 * ADDED_MOST.
 */
function keepAdded(): void {
  if (!added || !addedDirty) {
    return;
  }
  addedDirty = false;
  const keys = Object.keys(added);
  if (keys.length > ADDED_MOST) {
    const all = added;
    keys.sort((a, b) => all[b] - all[a]).slice(ADDED_MOST).forEach((k) => delete all[k]);
  }
  try {
    window.localStorage.setItem('readerAdded', JSON.stringify(added));
  } catch (e) {
    // (not kept: given the time again at the next start)
  }
}

/**
 * The grid's places for this many books (3.3): Current book larger On,
 * the first twice the size - two columns, two rows - at the top left,
 * the others beside it in the first two rows, then in full rows. The
 * covers' size from the columns (3.2, 3.4).
 * @param n the books.
 */
function layout(n: number): void {
  cols = columnCount();
  cellW = Math.floor((1920 - GAP * (cols + 1)) / cols);
  cellH = Math.round(cellW * 1.5);
  const big = bigBook() === 'On' && n > 0 && cols >= 3;
  places = [];
  let row = 0;
  let col = 0;
  for (let i = 0; i < n; i++) {
    if (i === 0 && big) {
      places.push({row: 0, col: 0, rows: 2, cols: 2});
      continue;
    }
    // (beside the larger cover in its two rows)
    if (big && row < 2 && col < 2) {
      col = 2;
    }
    places.push({row: row, col: col, rows: 1, cols: 1});
    if (++col >= cols) {
      col = 0;
      row++;
    }
  }
}

/**
 * Moves the grid: scrolled to `to` (kept within what there is), and the
 * pictures of the covers near what shows put into the page - the others'
 * taken out (a TV's memory: only what is near is held decoded).
 * @param to how far, px.
 */
function scrollTo(to: number): void {
  const pitch = cellH + GAP;
  scrolled = Math.max(0, Math.min(to, GAP + rowCount() * pitch - GRID_H));
  innerEl.style.transform = 'translateY(' + (-scrolled) + 'px)';
  const first = Math.floor(scrolled / pitch);
  const last = Math.floor((scrolled + GRID_H) / pitch);
  books.forEach((book, i) => {
    const cell = cells[book.key];
    const place = places[i];
    const near = !!cell.picture && place.row + place.rows - 1 >= first - NEAR_ROWS && place.row <= last + NEAR_ROWS;
    if (near && !cell.img) {
      cell.img = document.createElement('img');
      cell.img.src = cell.picture;
      cell.el.insertBefore(cell.img, cell.el.firstChild);
    } else if (!near && cell.img) {
      cell.el.removeChild(cell.img);
      cell.img = null;
    }
  });
}

/**
 * Scrolls the grid just enough to keep the whole chosen cover and its
 * frame in view (3.5); the Menu button chosen: nothing moves.
 */
function reveal(): void {
  const chosen = screen.chosen();
  const i = chosen ? books.findIndex((b) => b.key === chosen.key) : -1;
  if (screen.r < 1 || i < 0) {
    return;
  }
  // (the larger cover: its two rows)
  const place = places[i];
  const top = place.row * (cellH + GAP);
  const height = place.rows * cellH + (place.rows - 1) * GAP;
  if (top < scrolled) {
    scrollTo(top);
  } else if (top + height + 2 * GAP > scrolled + GRID_H) {
    scrollTo(top + height + 2 * GAP - GRID_H);
  }
}

/**
 * Draws one cover from its book: the picture when it is ready, else the
 * made cover - title and author on a plain colour; "Unavailable" over a
 * dark shade when it cannot be read now (3.6).
 * @param cell the cover.
 * @param book its book.
 */
function drawCell(cell: Cell, book: Entry): void {
  const picture = coverOf(book.book);
  const what = book.title + '\n' + book.author + '\n' + (book.available ? '' : 'away') + '\n' + picture;
  if (cell.drawn === what) {
    return;
  }
  cell.drawn = what;
  cell.picture = picture;
  cell.img = null;
  cell.el.innerHTML = '';
  cell.el.className = 'cover' + (cell.el.classList.contains('focus') ? ' focus' : '');
  if (!picture) {
    const made = make('div', 'made');
    made.style.background = MADE[hashOf(book.title) % MADE.length];
    made.appendChild(make('div', 'madetitle', book.title));
    if (book.author) {
      made.appendChild(make('div', 'madeauthor', book.author));
    }
    cell.el.appendChild(made);
  }
  if (!book.available) {
    const shade = make('div', 'away');
    shade.appendChild(make('span', '', 'Unavailable'));
    cell.el.appendChild(shade);
  }
}

/**
 * Draws the library: the title line, and the grid from the shelf - a
 * cover kept as it is while its book is as it was, put where the order
 * has it now.
 */
function draw(): void {
  // (while a first loading's box is up the grid stays as it is: the covers appear when all are in)
  const loaded = !!getting;
  if (showGetting()) {
    status.textContent = statusWords();
    return;
  }
  const none = !books.length;
  const before = cells;
  books = ordered(theShelf());
  layout(books.length);
  cells = {};
  // the rows the keys move in, a place a column: the larger cover in each of its places (Ui.ts passes over it)
  const grid: Item[][] = [];
  books.forEach((book, i) => {
    const cell = before[book.key] || {el: make('div', 'cover'), drawn: '', picture: '', img: null};
    cells[book.key] = cell;
    drawCell(cell, book);
    const place = places[i];
    const w = place.cols * cellW + (place.cols - 1) * GAP;
    cell.el.style.left = (GAP + place.col * (cellW + GAP)) + 'px';
    cell.el.style.top = (GAP + place.row * (cellH + GAP)) + 'px';
    cell.el.style.width = w + 'px';
    cell.el.style.height = (place.rows * cellH + (place.rows - 1) * GAP) + 'px';
    // (a made cover's words in ems of this: as large as the cover)
    cell.el.style.fontSize = (w / BASE_W) + 'px';
    if (cell.el.parentNode !== innerEl) {
      innerEl.appendChild(cell.el);
    }
    const item: Item = {key: book.key, el: cell.el, run: () => thisBook(book), hold: () => menu(book)};
    for (let r = place.row; r < place.row + place.rows; r++) {
      grid[r] = grid[r] || [];
      for (let c = place.col; c < place.col + place.cols; c++) {
        grid[r][c] = item;
      }
    }
  });
  const rows: Item[][] = [buttons].concat(grid.map((row) => row.filter((item) => !!item)));
  for (const key of Object.keys(before)) {
    if (!cells[key] && before[key].el.parentNode) {
      innerEl.removeChild(before[key].el);
    }
  }
  emptyEl.textContent = books.length ? '' : emptyWords();
  titleEl.textContent = titleWords();
  status.textContent = statusWords();
  screen.setRows(rows);
  // the first books there are, or a first loading just ended: the first cover (3.5), the grid at its top
  if (books.length && (loaded || (none && screen.r === 0))) {
    screen.chooseKey(books[0].key);
    scrolled = 0;
  }
  if (byKey) {
    reveal();
  }
  scrollTo(scrolled);
  // the covers wanted: those on the screen first, then the rest in the library's order
  const pitch = cellH + GAP;
  const firstRow = Math.floor(scrolled / pitch);
  let first = places.findIndex((p) => p.row + p.rows - 1 >= firstRow);
  first = first < 0 ? 0 : first;
  const onScreen = Math.ceil(GRID_H / pitch) * cols;
  const shown = books.slice(first, first + onScreen).concat(books.slice(first + onScreen), books.slice(0, first));
  wantCovers(shown.map((b) => b.book));
  // once every paired BookManager has listed: the kept covers of books no longer there are forgotten (those
  // of every library: the Public library's too - kept as they were when it has not listed this run)
  const paired = theServers().filter((s) => !!s.token);
  if (!pruned && paired.length && paired.every((s) => s.listed)) {
    pruned = true;
    void pruneCovers(allBooks());
  }
}

/**
 * Moves the choice by rows of covers (a key that sends 33 or 34).
 * @param down true = towards the end.
 */
function page(down: boolean): void {
  for (let i = 0; i < 2; i++) {
    screen.move(down ? 1 : -1, 0);
  }
}

/**
 * Whether the library is the screen on top (no box over it).
 * @returns the answer.
 */
export function libraryOnTop(): boolean {
  return onTop(screen);
}

/**
 * Opens the library's menu - its own (the Menu button), or a book's (OK
 * held on it).
 * @param book the book, or null for the library's own.
 */
function menu(book: Entry | null): void {
  openMenu(book ? book.title : null, !!book && canOpen(book), () => {
    if (book) {
      thisBook(book);
    }
  }, tvWords);
}

/**
 * Gives the library the TV's own words for itself (About shows them).
 * @param words the words.
 */
export function setTvWords(words: string): void {
  tvWords = words;
}

/**
 * Opens the library screen (the reader's first, never closed).
 */
export function openLibrary(): void {
  const head = make('div', 'head');
  const button = make('div', 'button', 'Menu');
  titleEl = make('span', 'title');
  status = make('span', 'status');
  clock = make('div', 'clock');
  head.appendChild(button);
  head.appendChild(clock);
  head.appendChild(titleEl);
  head.appendChild(status);
  buttons = [{key: 'Menu', el: button, run: () => menu(null)}];
  gridEl = make('div', 'grid');
  innerEl = make('div', 'gridinner');
  emptyEl = make('div', 'empty');
  gridEl.appendChild(innerEl);
  gridEl.appendChild(emptyEl);
  screen.root.appendChild(head);
  screen.root.appendChild(gridEl);
  // a key moves the choice and the grid follows it; 33 / 34 move it two rows
  screen.onKey = (code: number): boolean => {
    byKey = true;
    if (code === KEY.PAGE_UP || code === KEY.PAGE_DOWN) {
      page(code === KEY.PAGE_DOWN);
      return true;
    }
    return false;
  };
  screen.onChoice = () => {
    if (byKey) {
      reveal();
    }
  };
  // the pointer: its wheel moves the grid a row; the cover under it is chosen where it is
  screen.onWheel = (down: boolean) => {
    byKey = false;
    scrollTo(scrolled + (down ? 1 : -1) * (cellH + GAP));
  };
  // (before the cover under it is chosen: "mouseover" comes first, and is caught on its way down)
  screen.root.addEventListener('mouseover', () => {
    byKey = false;
  }, true);
  // the time, as large as the title (3.10)
  const tick = (): void => {
    const now = new Date();
    const two = (n: number): string => (n < 10 ? '0' : '') + n;
    clock.textContent = two(now.getHours()) + ':' + two(now.getMinutes()) + ':' + two(now.getSeconds());
  };
  setInterval(tick, 1000);
  tick();
  // Back: the TV's own "exit the app?" (above)
  screen.onBack = (): void => {
    const w = window as unknown as Record<string, {platformBack?: () => void} | undefined>;
    const system = [w.webOSSystem, w.PalmSystem].filter((o) => !!o && typeof o.platformBack === 'function')[0];
    if (system && system.platformBack) {
      log('library: Back - the TV asks whether to leave (platformBack)');
      system.platformBack();
    } else {
      log('library: Back - not on a TV: nothing');
    }
  };
  onCloseBoxes(() => closeOver(screen));
  openLayer(screen);
  onServersChanged(draw);
  // a book's details have come, or the reading has moved on: while a first loading's box is up only the box
  // changes (the titles appear together when all are in - 1.6d)
  onBooksChanged(draw);
  onCoversChanged(draw);
  // Look and Feel's library rows: drawn anew in the new order or shape, the choice kept on its book
  onLibraryLook(() => {
    byKey = true;
    draw();
  });
  draw();
}
