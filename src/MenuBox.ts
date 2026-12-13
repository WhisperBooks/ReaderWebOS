// ReaderWebOS - epubunum's reader for LG TVs (webOS).
//
// THE LIBRARY'S MENU, as every reader has it (Epubunum's notes/
// ui-design-3.md 6 and notes/reader-menu.md, "Library - in order"): Open
// book, This book, Select library, Settings, About, Exit - a row that
// can do nothing here is left out (This book: this reader keeps no
// files, so it has nothing to download, remove or move). As on the other
// TVs (ReaderVega's LibraryMenu): the Menu button gives the library's own
// rows; OK HELD on a book gives that book's menu - its title, Open book,
// then the same rows.
//
// SUBMENUS ARE A STACK: one opens over the menu, and whatever closes it
// - Back, its own choice - shows the menu again on the row that opened
// it; closing that closes the menu. No Back rows. A library chosen, a
// pairing made or Done closes them all: the library again.
//
// SELECT LIBRARY is where a library is changed - and Private chosen
// while it is the one shown opens the link panel (ui-design-1 1, 6c:
// "the link panel is the same row chosen again").

import {openBox} from './Box';
import {openLinkPanel} from './LinkPanel';
import {log} from './Log';
import {logGoesTo, sayEnd, sendLogTo} from './LogSend';
import {openPad} from './PadBox';
import {load} from './Store';
import {closeLayer, Item, KEY, Layer, make, openLayer} from './Ui';
import {VERSION} from './Version';

/** A row of a menu. */
interface Row {
  /** Its words. */
  label: string;
  /** Its value, at the right ('' = none). */
  value?: string;
  /** A line under the menu while it is the row chosen (Select library's). */
  about?: string;
  /** True = it opens a submenu (an arrow shows). */
  more?: boolean;
  /** What choosing it does (none = it is faint and cannot be chosen). */
  run?: () => void;
  /**
   * A row that holds a value (Text size): Left / Right on it step the
   * value down / up, OK steps it up; the new value's words come back and
   * show between "<" and ">". Such a row needs no `run`.
   */
  step?: (by: number) => string;
}

/** What the page's menu sets, the page's to do (Page.ts opens the menu with them). */
export interface PageRows {
  /** Whether the book plays now. */
  playing: () => boolean;
  /** Plays, or pauses. */
  togglePlay: () => void;
  /** The text size's words now ("32 pt"). */
  textSize: () => string;
  /** Steps the text size down (-1) or up (1); its words after. */
  stepTextSize: (by: number) => string;
}

/**
 * Opens a menu box: its title, its rows; Back closes it (what is under
 * it shows again).
 * @param title the box's title.
 * @param rows its rows.
 * @param first the label of the row chosen at the start ('' = the first).
 * @returns the layer.
 */
function openRows(title: string, rows: Row[], first: string): Layer {
  const menu = new Layer('shade');
  const box = make('div', 'box');
  const list = make('div', 'rows');
  const about = make('div', 'boxabout');
  const items: Item[][] = rows.map((row): Item[] => {
    const el = make('div', 'row' + (row.run || row.step ? '' : ' dim'));
    const value = row.step ? '<  ' + (row.value || '') + '  >' : (row.value || '') + (row.more ? '  >' : '');
    const valueEl = make('span', 'value', value);
    if (value) {
      el.appendChild(valueEl);
    }
    el.appendChild(document.createTextNode(row.label));
    list.appendChild(el);
    // (a value's row: OK is a step up)
    const step = row.step;
    const run = step ? (): void => {
      valueEl.textContent = '<  ' + step(1) + '  >';
    } : row.run;
    return [{key: row.label, el: el, run: run}];
  });
  // Left / Right on a value's row step it
  menu.onKey = (code: number): boolean => {
    const at = menu.chosen();
    const row = at ? rows.filter((r) => r.label === at.key)[0] : null;
    if (!at || !row || !row.step || (code !== KEY.LEFT && code !== KEY.RIGHT)) {
      return false;
    }
    const valueEl = at.el.querySelector('.value');
    if (valueEl) {
      valueEl.textContent = '<  ' + row.step(code === KEY.RIGHT ? 1 : -1) + '  >';
    }
    return true;
  };
  // Shows the chosen row's line under the rows.
  const say = (): void => {
    const at = menu.chosen();
    const row = at ? rows.filter((r) => r.label === at.key)[0] : null;
    about.textContent = row && row.about ? row.about : '';
  };
  box.appendChild(make('div', 'boxtitle', title));
  box.appendChild(list);
  if (rows.some((r) => !!r.about)) {
    box.appendChild(about);
  }
  menu.root.appendChild(box);
  menu.onBack = () => closeLayer(menu);
  menu.onChoice = say;
  menu.setRows(items);
  if (first) {
    menu.chooseKey(first);
  }
  say();
  openLayer(menu);
  return menu;
}

/**
 * Asks for the computer's address (the last one is there to take) and
 * begins sending it the log.
 */
function sendLog(): void {
  const start = load().logHost;
  const pad = openPad({
    title: 'Send the log to a computer',
    name: 'log',
    hint: 'On the computer, in the repository:  npm run log  - it prints the address to type here.  The log then ' +
      'goes there by itself, now and at every start.',
    address: true,
    most: 21,
    start: start,
    submit: (text: string): Promise<string> => sendLogTo(text, true),
    closed: () => undefined
  });
  if (start) {
    pad.chooseKey('OK');
  }
}

/**
 * Settings - what there is of it: the two rows for the making of the
 * reader (the others come with what they set).
 */
function openSettings(): void {
  log('menu: Settings');
  openRows('Settings', [
    {label: 'Send the log to a computer', value: logGoesTo() ? 'going to ' + logGoesTo() : '', run: sendLog},
    {
      label: 'The probe', value: 'what this TV is and does', run: () => {
        log('menu: to the probe');
        window.location.href = 'probe.html';
      }
    }
  ], '');
}

/**
 * Select library: the libraries' rows, the one shown chosen. Private is
 * the only library this reader has yet: chosen (it is the one shown), it
 * opens the link panel.
 */
export function openSelectLibrary(): void {
  log('menu: Select library - Private shown');
  openRows('Select library', [
    {
      label: 'Private', value: 'shown', about: 'From your own server (if installed)', run: () => {
        log('menu: Private chosen again - the link panel');
        openLinkPanel();
      }
    },
    {label: 'Public', value: 'not in this version yet', about: 'Free read-along books on the web'}
  ], 'Private');
}

/**
 * About: what this is and what it runs on.
 * @param tv the TV's own words for itself ('' = not known).
 */
function openAbout(tv: string): void {
  log('menu: About');
  openBox('About', 'epubunum for LG TVs, version ' + VERSION + '.  Read-along books, streamed from your own ' +
    'BookManager.' + (tv ? '  This TV: ' + tv + '.' : ''), [{label: 'Close'}]);
}

/**
 * The rows every menu ends with: Settings, About, Exit.
 * @param tv the TV's own words for itself, for About.
 * @returns the rows.
 */
function commonRows(tv: string): Row[] {
  return [
    {label: 'Settings', more: true, run: openSettings},
    {label: 'About', run: () => openAbout(tv)},
    {
      label: 'Exit', run: () => {
        log('menu: Exit');
        // the computer that takes the log is told first, then the reader ends
        void sayEnd().then(() => window.close());
      }
    }
  ];
}

/**
 * Reading (reader-menu.md, "Submenu: Reading": Speed, Text size, Reading
 * mode, Follow reading, Network while reading) - of them, what can do
 * something yet: Text size.
 * @param page what the rows set.
 */
function openReading(page: PageRows): void {
  log('menu: Reading');
  openRows('Reading', [
    {label: 'Text size', value: page.textSize(), about: 'Left / Right: smaller / larger', step: page.stepTextSize}
  ], '');
}

/**
 * Opens the page's menu (reader-menu.md, "Page - in order"): of its rows
 * - Play, Contents, Reading, Highlighting, Settings, About, Exit - those
 * that can do something yet: Play (Pause while it plays - a TV's row: LG's
 * remote has no key for it; the row chosen when the menu opens, so OK, OK
 * is play / pause), Reading, Settings, About, Exit. Back closes it: the
 * book again.
 * @param title the open book's title (the menu's).
 * @param tv the TV's own words for itself, for About.
 * @param page what the rows set.
 */
export function openPageMenu(title: string, tv: string, page: PageRows): void {
  const play = page.playing() ? 'Pause' : 'Play';
  let menu: Layer | null = null;
  const rows: Row[] = [
    {
      label: play, run: () => {
        if (menu) {
          closeLayer(menu);
        }
        log('menu: ' + play);
        page.togglePlay();
      }
    },
    {label: 'Reading', more: true, run: () => openReading(page)}
  ];
  log('menu: the page\'s, of "' + title + '"');
  for (const row of commonRows(tv)) {
    rows.push(row);
  }
  menu = openRows(title || 'Menu', rows, play);
}

/**
 * Opens the library's menu - its own rows (the Menu button), or a book's
 * (OK held on it): the book's title the menu's, Open book first when it
 * can be opened now, then the library's rows.
 * @param book the title of the book the menu is for (null = the library's own menu).
 * @param canOpen whether that book can be opened now.
 * @param open opens that book.
 * @param tv the TV's own words for itself, for About.
 */
export function openMenu(book: string | null, canOpen: boolean, open: () => void, tv: string): void {
  const rows: Row[] = [];
  let menu: Layer | null = null;
  log('menu: ' + (book !== null ? 'of "' + book + '"' + (canOpen ? '' : ' (unavailable)') : 'the library\'s'));
  if (book !== null && canOpen) {
    rows.push({
      label: 'Open book', run: () => {
        if (menu) {
          closeLayer(menu);
        }
        open();
      }
    });
  }
  rows.push({label: 'Select library', value: 'Private', more: true, run: openSelectLibrary});
  for (const row of commonRows(tv)) {
    rows.push(row);
  }
  menu = openRows(book !== null ? book + (canOpen ? '' : ' - unavailable') : 'Menu', rows,
    book !== null && canOpen ? 'Open book' : 'Select library');
}
