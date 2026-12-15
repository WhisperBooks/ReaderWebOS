// ReaderWebOS - epubunum's reader for LG TVs (webOS).
//
// THE LIBRARY'S LOOK (zip 29 - the owner, 2026-12-14 16:16: "next
// library sorting, remember last book + make it 2x and the remaining menu
// items from ui-design.md"): Settings > Look and Feel's library rows, as
// Epubunum's notes/reader-menu.md has them (revision 34) -
//   Library order       Recent, Title, Author, Year, Genre (MENU_SORT)
//   Columns             Auto (8 on the TV's 16:9) or 3 to 12 (MENU_COLUMNS)
//   Current book larger On / Off - the book read last twice the size (MENU_BIG_BOOK)
//   Show unavailable books  On / Off - Off leaves them out (MENU_UNAVAILABLE)
// The defaults: Title (the owner, 2026-12-14 17:24: "make the default
// library sort by title (this also needs to be done in others)" - zip 32;
// Recent before, as the Delphi reader's), Auto, On, On. RECENT (zip 47):
// the book read last, then by the later of last opened and first added to
// this TV's library (Library.ts addedAt). Kept in
// localStorage; Library.ts draws anew when one changes. (The book read
// last is first in every order still: the cover chosen at the start.)

import {log} from './Log';

/** The orders, in the row's order. */
export const ORDERS = ['Recent', 'Title', 'Author', 'Year', 'Genre'];
/** The columns' values, in the row's order: Auto, then 3 - 12. */
const COLUMNS = ['Auto', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'];

/** The settings and their kept names. */
const KEYS = {order: 'readerLibraryOrder', columns: 'readerColumns', big: 'readerBigBook', unavailable: 'readerShowUnavailable'};

/** The values (null = not read yet). */
let values: {order: string; columns: string; big: string; unavailable: string} | null = null;
/** Who is told when one changes. */
const listeners: (() => void)[] = [];

/**
 * The settings, read once.
 * @returns them.
 */
function read(): {order: string; columns: string; big: string; unavailable: string} {
  if (values) {
    return values;
  }
  // A kept value if it is one of those offered, else the default.
  const get = (key: string, offered: string[], fallback: string): string => {
    try {
      const v = window.localStorage.getItem(key);
      return v && offered.indexOf(v) >= 0 ? v : fallback;
    } catch (e) {
      return fallback;
    }
  };
  values = {
    order: get(KEYS.order, ORDERS, 'Title'),
    columns: get(KEYS.columns, COLUMNS, 'Auto'),
    big: get(KEYS.big, ['On', 'Off'], 'On'),
    unavailable: get(KEYS.unavailable, ['On', 'Off'], 'On')
  };
  // (whether each is kept or the default - zip 47: his TV showed Recent with nothing changed, the log could not say)
  let kept = '';
  try {
    kept = window.localStorage.getItem(KEYS.order) || '';
  } catch (e) {
    // (none)
  }
  log('library: order ' + values.order + (kept ? ' (kept: "' + kept + '")' : ' (the default - nothing kept)') +
    ', columns ' + values.columns + ', larger ' + values.big + ', unavailable shown ' + values.unavailable);
  return values;
}

/**
 * Steps one setting through what it offers (no wrap), keeps it and tells
 * the listeners.
 * @param which the setting.
 * @param offered its values, in order.
 * @param by -1 or 1.
 * @returns its value now.
 */
function step(which: 'order' | 'columns' | 'big' | 'unavailable', offered: string[], by: number): string {
  const v = read();
  const at = offered.indexOf(v[which]);
  const next = offered[Math.max(0, Math.min(offered.length - 1, at + (by > 0 ? 1 : -1)))];
  if (next !== v[which]) {
    v[which] = next;
    try {
      window.localStorage.setItem(KEYS[which], next);
    } catch (e) {
      // (not kept: this run only)
    }
    log('library: ' + which + ' - ' + next);
    listeners.forEach((fn) => fn());
  }
  return next;
}

/** @returns the library's order. */
export function libraryOrder(): string {
  return read().order;
}

/** @returns the columns setting: 'Auto' or '3' - '12'. */
export function columnsSetting(): string {
  return read().columns;
}

/** @returns the columns there are: Auto is 8 on the TV's 16:9 screen (ui-design-1 3.2). */
export function columnCount(): number {
  const c = read().columns;
  return c === 'Auto' ? 8 : Number(c);
}

/** @returns 'On' when the book read last is twice the size. */
export function bigBook(): string {
  return read().big;
}

/** @returns 'On' when unavailable books are shown. */
export function showUnavailable(): string {
  return read().unavailable;
}

/** Library order: Left / Right. @param by -1 or 1. @returns the order now. */
export function stepOrder(by: number): string {
  return step('order', ORDERS, by);
}

/** Columns: Left / Right. @param by -1 or 1. @returns the setting now. */
export function stepColumns(by: number): string {
  return step('columns', COLUMNS, by);
}

/** Current book larger: Left / Right. @param by -1 (Off) or 1 (On). @returns it now. */
export function stepBigBook(by: number): string {
  return step('big', ['Off', 'On'], by);
}

/** Show unavailable books: Left / Right. @param by -1 (Off) or 1 (On). @returns it now. */
export function stepUnavailable(by: number): string {
  return step('unavailable', ['Off', 'On'], by);
}

/**
 * Asks to be told when a setting changes.
 * @param fn the listener.
 */
export function onLibraryLook(fn: () => void): void {
  listeners.push(fn);
}
