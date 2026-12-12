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
import {Book} from './Servers';
import {load} from './Store';
import {closeLayer, Item, Layer, make, openLayer} from './Ui';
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
    const el = make('div', 'row' + (row.run ? '' : ' dim'));
    const value = (row.value || '') + (row.more ? '  >' : '');
    if (value) {
      el.appendChild(make('span', 'value', value));
    }
    el.appendChild(document.createTextNode(row.label));
    list.appendChild(el);
    return [{key: row.label, el: el, run: row.run}];
  });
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
 * Opens the library's menu - its own rows (the Menu button), or a book's
 * (OK held on it): the book's title the menu's, Open book first when it
 * can be opened now, then the library's rows.
 * @param book the book the menu is for (null = the library's own menu).
 * @param canOpen whether that book can be opened now.
 * @param open opens that book.
 * @param tv the TV's own words for itself, for About.
 */
export function openMenu(book: Book | null, canOpen: boolean, open: () => void, tv: string): void {
  const rows: Row[] = [];
  let menu: Layer | null = null;
  log('menu: ' + (book ? 'of "' + book.title + '"' + (canOpen ? '' : ' (unavailable)') : 'the library\'s'));
  if (book && canOpen) {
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
  rows.push({label: 'Settings', more: true, run: openSettings});
  rows.push({label: 'About', run: () => openAbout(tv)});
  rows.push({
    label: 'Exit', run: () => {
      log('menu: Exit');
      // the computer that takes the log is told first, then the reader ends
      void sayEnd().then(() => window.close());
    }
  });
  menu = openRows(book ? book.title + (canOpen ? '' : ' - unavailable') : 'Menu', rows,
    book && canOpen ? 'Open book' : 'Select library');
}
