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

import {isDebug, setDebug} from './Debug';
import {closeOverLibrary, openLinkPanel} from './LinkPanel';
import {libraryShown, showLibrary, theServers} from './Servers';
import {log} from './Log';
import {sayEnd} from './LogSend';
import {
  bigBook, columnsSetting, libraryOrder, showUnavailable, stepBigBook, stepColumns, stepOrder, stepUnavailable
} from './LibraryLook';
import {stepTheme, themeName} from './Themes';
import {keepScreen, stepKeepScreen} from './ScreenOn';
import {closeLayer, Item, KEY, Layer, make, openLayer} from './Ui';
import {VERSION} from './Version';

/** A row of a menu. */
interface Row {
  /** Its words. */
  label: string;
  /** What it is found by, where two rows may have the same words (a book's contents); else its words are. */
  key?: string;
  /** How far in it stands (a book's contents: an entry under another), 0 = not. */
  level?: number;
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
  /** A value's row that another row's value can switch off: true = faint now, its steps do nothing. */
  faded?: () => boolean;
}

/** What the page's menu sets, the page's to do (Page.ts opens the menu with them). */
export interface PageRows {
  /** The reading mode in use: 'Normal' or 'Bedtime' (never kept: a book opened is Normal). */
  mode: () => string;
  /** Sets the reading mode and closes every menu over the page. */
  setMode: (mode: string) => void;
  /** Bedtime's bookmarks of the open book, the newest first: when (words) and in which chapter. */
  marks: () => {when: string; where: string}[];
  /** Goes to a bookmark and plays; closes every menu over the page. */
  recall: (index: number) => void;
  /** Whether the book plays now. */
  playing: () => boolean;
  /** Plays, or pauses. */
  togglePlay: () => void;
  /** The book's contents: each entry's words and how far in it stands. */
  contents: () => {title: string; level: number}[];
  /** The entry the reading is in (-1 = none). */
  entryNow: () => number;
  /** Goes to an entry of the contents. */
  goTo: (index: number) => void;
  /** The text size's words now ("32 pt"). */
  textSize: () => string;
  /** Steps the text size down (-1) or up (1); its words after. */
  stepTextSize: (by: number) => string;
  /** The speed's words now ("1.0x" - zip 30). */
  speed: () => string;
  /** Steps the speed down (-1) or up (1); its words after. */
  stepSpeed: (by: number) => string;
  /** Follow reading now: Scroll or Page turns (zip 30). */
  follow: () => string;
  /** Steps Follow reading; its value after. */
  stepFollow: (by: number) => string;
  /** Highlight's value now: Word, Phrase, Sentence or Off. */
  highlight: () => string;
  /** Steps Highlight; its value after. */
  stepHighlight: (by: number) => string;
  /** Highlight type's value now: All or Trailing. */
  highlightType: () => string;
  /** Steps Highlight type; its value after. */
  stepHighlightType: (by: number) => string;
  /** Highlight word's value now: On or Off. */
  highlightWord: () => string;
  /** Steps Highlight word; its value after. */
  stepHighlightWord: (by: number) => string;
}

/** The rows a menu shows at once; one with more scrolls, the chosen row kept in view. */
const ROWS_SHOWN = 11;
/** A row's height with the gap under it, px (the CSS's .row: 60, its border 4 + 4, the gap 8). */
const ROW_PITCH = 76;

/**
 * Opens a menu box: its title, its rows; Back closes it (what is under
 * it shows again). More rows than ROWS_SHOWN: the list scrolls, just
 * enough to keep the chosen row in view (the pointer's wheel moves it a
 * row).
 * @param title the box's title.
 * @param rows its rows.
 * @param first the key (its words) of the row chosen at the start ('' = the first).
 * @returns the layer.
 */
function openRows(title: string, rows: Row[], first: string): Layer {
  const menu = new Layer('shade');
  menu.wrap = true;
  const box = make('div', 'box');
  const list = make('div', 'rows');
  const about = make('div', 'boxabout');
  // A row's key.
  const keyOf = (row: Row): string => row.key || row.label;
  // The value's words as its row shows them.
  const shown = (row: Row, value: string): string => row.step ? '<  ' + value + '  >' :
    value + (row.more ? '  >' : '');
  const valueEls: HTMLElement[] = [];
  // Every row's faintness as it is now (a value stepped may have switched another row off).
  const fade = (): void => {
    rows.forEach((row, i) => {
      const faint = !(row.run || row.step) || (!!row.faded && row.faded());
      const el = valueEls[i].parentElement || list.children[i];
      if (el instanceof HTMLElement && el.classList.contains('dim') !== faint) {
        el.classList.toggle('dim', faint);
      }
    });
  };
  // Steps a value's row and shows its value.
  const stepRow = (row: Row, i: number, by: number): void => {
    if (row.step && !(row.faded && row.faded())) {
      valueEls[i].textContent = shown(row, row.step(by));
      fade();
    }
  };
  const items: Item[][] = rows.map((row, i): Item[] => {
    const el = make('div', 'row');
    const value = shown(row, row.value || '');
    const valueEl = make('span', 'value', value);
    valueEls.push(valueEl);
    // (an empty value's span stays in the row: found again by its place)
    el.appendChild(valueEl);
    el.appendChild(document.createTextNode(row.label));
    if (row.level) {
      el.style.paddingLeft = (24 + 36 * Math.min(row.level, 4)) + 'px';
    }
    list.appendChild(el);
    // (a value's row: OK is a step up)
    const run = row.step ? (): void => stepRow(row, i, 1) : row.run;
    return [{key: keyOf(row), el: el, run: run}];
  });
  fade();
  // The chosen row's place among the rows (-1 = none chosen).
  const chosenIndex = (): number => {
    const at = menu.chosen();
    for (let i = 0; at && i < rows.length; i++) {
      if (keyOf(rows[i]) === at.key) {
        return i;
      }
    }
    return -1;
  };
  // Left / Right on a value's row step it
  menu.onKey = (code: number): boolean => {
    const i = chosenIndex();
    if (i < 0 || !rows[i].step || (code !== KEY.LEFT && code !== KEY.RIGHT)) {
      return false;
    }
    stepRow(rows[i], i, code === KEY.RIGHT ? 1 : -1);
    return true;
  };
  // a long list: a window of ROWS_SHOWN rows, the list moved in it
  let top = 0;
  // Moves the list so that row `to` is its first shown (kept within what there is).
  const scroll = (to: number): void => {
    top = Math.max(0, Math.min(to, rows.length - ROWS_SHOWN));
    list.style.transform = 'translateY(' + (-top * ROW_PITCH) + 'px)';
  };
  if (rows.length > ROWS_SHOWN) {
    const frame = make('div', 'rowswindow');
    frame.style.height = (ROWS_SHOWN * ROW_PITCH - 8) + 'px';
    frame.appendChild(list);
    box.appendChild(make('div', 'boxtitle', title));
    box.appendChild(frame);
    menu.onWheel = (down: boolean) => scroll(top + (down ? 1 : -1));
  } else {
    box.appendChild(make('div', 'boxtitle', title));
    box.appendChild(list);
  }
  // Shows the chosen row's line under the rows, and brings the chosen row into view.
  const say = (): void => {
    const i = chosenIndex();
    about.textContent = i >= 0 && rows[i].about ? rows[i].about || '' : '';
    if (i >= 0 && rows.length > ROWS_SHOWN) {
      if (i < top) {
        scroll(i);
      } else if (i >= top + ROWS_SHOWN) {
        scroll(i - ROWS_SHOWN + 1);
      }
    }
  };
  if (rows.some((r) => !!r.about)) {
    box.appendChild(about);
  }
  menu.root.appendChild(box);
  menu.onBack = () => closeLayer(menu);
  menu.onChoice = say;
  menu.setRows(items);
  if (first) {
    menu.chooseKey(first);
    // (a long list opened at a row far down: that row in the middle of what shows)
    if (rows.length > ROWS_SHOWN) {
      scroll(chosenIndex() - Math.floor(ROWS_SHOWN / 2));
    }
  }
  say();
  openLayer(menu);
  return menu;
}

/**
 * Controls (reader-menu.md: "What the buttons or keys do (a TV: the
 * remote's page)"): each key and what it does, in the library and on a
 * page. Read: OK on a row does nothing, Back closes it. A KEY CHANGED IN
 * Library.ts OR Page.ts IS CHANGED HERE IN THE SAME ZIP.
 */
function openControls(): void {
  // A row that is only read: it can be chosen, so that the list scrolls with it, and does nothing.
  const read = (label: string, value: string, key?: string): Row => ({
    label: label, value: value, key: key, level: value ? 1 : 0, run: () => undefined
  });
  log('menu: Controls');
  openRows('Controls', [
    read('In the library', ''),
    read('Arrows', 'choose a book'),
    read('OK', 'open the book'),
    read('OK held', 'the book\'s menu'),
    read('Up to the Menu button, OK', 'the library\'s menu'),
    read('On a page', ''),
    read('OK', 'the menu - Pause / Play chosen: OK again', 'page OK'),
    read('Up / Down', 'the paragraph before / after'),
    read('Left / Right', 'the sentence before / after'),
    read('Back', 'the library', 'page Back'),
    read('A headset\'s Play / Pause', 'plays / pauses'),
    read('On a page in Bedtime', ''),
    read('Any key, a headset\'s too', 'only marks the place'),
    read('OK held', 'the menu: Reading mode, About, Exit', 'bed OK held')
  ], '');
}

/**
 * Look and Feel (reader-menu.md, "Submenu: Look and Feel": Library order,
 * Columns, Current book larger, Show unavailable books - in the library;
 * Theme - both; Modify Theme Colours - to come): the library's rows, zip
 * 29 (LibraryLook.ts; the library is drawn anew as each changes); Theme,
 * zip 31 (Themes.ts) - a page's Look and Feel has only it.
 * @param inLibrary whether it is opened from the library's menu (else a page's).
 */
function openLookAndFeel(inLibrary: boolean): void {
  log('menu: Look and Feel');
  const theme: Row = {
    label: 'Theme', value: themeName(), step: stepTheme,
    about: 'Light, Dark, Sepia, Black, High contrast, the e-ink ones, or System (the TV\'s own)'
  };
  if (!inLibrary) {
    openRows('Look and Feel', [theme], '');
    return;
  }
  openRows('Look and Feel', [
    {
      label: 'Library order', value: libraryOrder(), step: stepOrder,
      about: 'Recent, Title, Author, Year or Genre - the book read last first in each'
    },
    {label: 'Columns', value: columnsSetting(), step: stepColumns, about: 'Auto (8), or 3 to 12'},
    {label: 'Current book larger', value: bigBook(), step: stepBigBook, about: 'On: the book read last twice the size'},
    {
      label: 'Show unavailable books', value: showUnavailable(), step: stepUnavailable,
      about: 'On: a book that cannot be read now is shown, faint. Off: left out'
    },
    theme
  ], '');
}

/**
 * Settings (reader-menu.md, "Submenu: Settings"): Look and Feel (in the
 * library - its book rows are the library's; a page's has the Theme),
 * Controls; then this reader's own - Keep the screen on (LG's TVs), and
 * the rows for the making of the reader.
 * @param inLibrary whether it is opened from the library's menu (else a page's).
 */
function openSettings(inLibrary: boolean): void {
  log('menu: Settings');
  const rows: Row[] = [{
    label: 'Look and Feel', more: true, run: () => openLookAndFeel(inLibrary),
    about: inLibrary ? 'The library\'s order and layout, which books it shows, the theme' : 'The theme'
  }];
  openRows('Settings', rows.concat([
    {label: 'Controls', about: 'What the remote\'s keys do', more: true, run: openControls},
    {
      label: 'Keep the screen on', value: keepScreen(), step: stepKeepScreen,
      about: 'While a book plays, every 28 minutes without a key: a pause of about a second at a sentence\'s end for a video that holds off the TV\'s screen saver'
    }
  ]).concat(isDebug() ? [{
    // (developer mode only - About's Build 7 times: Debug.ts)
    label: 'The probe', value: 'what this TV is and does', run: () => {
      log('menu: to the probe');
      window.location.href = 'probe.html';
    }
  }] : []), '');
}

/**
 * Select library: the libraries' rows, the one shown chosen (zip 38 -
 * Web-libraries.md). Public: shown, the menus closed. Private: shown when a
 * BookManager is paired or any of its books is known (ui-design-1 6c);
 * with nothing of it - or chosen while it is shown - the link panel, the
 * library shown staying as it is until a pairing is made (5).
 */
export function openSelectLibrary(): void {
  const now = libraryShown();
  log('menu: Select library - ' + (now === 'public' ? 'Public' : 'Private') + ' shown');
  openRows('Select library', [
    {
      label: 'Private', value: now === 'private' ? 'shown' : '', about: 'From your own server (if installed)', run: () => {
        const known = theServers().some((sv) => !!sv.token || sv.books.length > 0);
        if (now === 'private' || !known) {
          log('menu: Private chosen' + (now === 'private' ? ' again' : ' - nothing of it known') + ' - the link panel');
          openLinkPanel();
          return;
        }
        showLibrary('private');
        closeOverLibrary();
      }
    },
    {
      label: 'Public', value: now === 'public' ? 'shown' : '', about: 'Free read-along books on the web', run: () => {
        showLibrary('public');
        closeOverLibrary();
      }
    }
  ], now === 'public' ? 'Public' : 'Private');
}

/**
 * About: what this is and what it runs on - and its Build row, as the other
 * readers' (Epubunum's ui-design-3, About): OK on it only counts; the 7th in
 * a row turns developer mode on (or, on already, off) - the foot counts down
 * from the 3rd press and says when it has changed. No Close row (the owner,
 * 20:42: "it's pointless as back does the same thing"): Back closes it.
 * @param tv the TV's own words for itself ('' = not known).
 */
function openAbout(tv: string): void {
  log('menu: About');
  const layer = new Layer('shade');
  const box = make('div', 'box');
  box.appendChild(make('div', 'boxtitle', 'About'));
  // (the owner, 22:13: "Check for BookManager everywhere - it's a "Private Server"" - the words as appinfo's
  // description, zip 44)
  box.appendChild(make('div', 'boxtext', 'epubunum for LG TVs.  Read-along books, streamed from public or private ' +
    'epubunum servers.' + (tv ? '  This TV: ' + tv + '.' : '')));
  const list = make('div', 'rows');
  const build = make('div', 'row', 'Build ' + VERSION);
  list.appendChild(build);
  box.appendChild(list);
  const foot = make('div', 'boxabout', '');
  box.appendChild(foot);
  layer.root.appendChild(box);
  let presses = 0;
  const press = (): void => {
    presses++;
    const on = isDebug();
    const left = 7 - presses;
    if (left <= 0) {
      setDebug(!on);
      presses = 0;
      foot.textContent = on ? 'Developer mode is now off' : 'Developer mode is now on: Settings has The probe';
    } else if (presses >= 3) {
      foot.textContent = left + ' more press' + (left === 1 ? '' : 'es') + ': developer mode ' + (on ? 'off' : 'on');
    }
  };
  layer.onBack = () => closeLayer(layer);
  layer.setRows([[{key: 'build', el: build, run: press}]]);
  openLayer(layer);
}

/**
 * The rows every menu ends with: Settings, About, Exit.
 * @param tv the TV's own words for itself, for About.
 * @param inLibrary whether it is the library's menu (Settings then has Look and Feel).
 * @returns the rows.
 */
function commonRows(tv: string, inLibrary: boolean): Row[] {
  return [
    {label: 'Settings', more: true, run: () => openSettings(inLibrary)},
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
 * mode, Follow reading, Network while reading) - all but Network while
 * reading (a book here is always read from the network: nothing to
 * pause - zip 30).
 * @param page what the rows set.
 */
function openReading(page: PageRows): void {
  log('menu: Reading');
  openRows('Reading', [
    {
      label: 'Speed', value: page.speed(), step: page.stepSpeed,
      about: 'Left / Right: 0.5x to 1.5x - away from 1x the voice is higher or lower (this TV is silent otherwise)'
    },
    {label: 'Text size', value: page.textSize(), about: 'Left / Right: smaller / larger', step: page.stepTextSize},
    {
      label: 'Reading mode', value: page.mode(), more: true, about: 'Normal, or Bedtime: every button only marks the place',
      run: () => openReadingMode(page)
    },
    {
      label: 'Follow reading', value: page.follow(), step: page.stepFollow,
      about: 'Scroll: the line read kept in place. Page turns: the page still, turned whole when the reading leaves it'
    }
  ], '');
}

/**
 * Reading mode (Epubunum's notes/ui-design-3.md 6b): Normal, Learning,
 * Bedtime - "(now)" beside the one in use - and Recall with its count of
 * bookmarks. Learning (learn to read) is not in this reader yet. Bedtime
 * chosen: the book plays and every button is only a "still awake" mark;
 * its bookmarks begin anew. Recall: the bookmarks' list.
 * @param page what the rows set.
 */
function openReadingMode(page: PageRows): void {
  const mode = page.mode();
  const marks = page.marks().length;
  log('menu: Reading mode - ' + mode + ', ' + marks + ' bookmark(s)');
  openRows('Reading mode', [
    {
      label: 'Normal', value: mode === 'Normal' ? '(now)' : '', about: 'The reading as it is',
      run: () => page.setMode('Normal')
    },
    {label: 'Learning', value: 'not in this version yet', about: 'Learn to read'},
    {
      label: 'Bedtime', value: mode === 'Bedtime' ? '(now)' : '',
      about: 'Every button only marks the place.  OK held: this menu',
      run: () => page.setMode('Bedtime')
    },
    {
      label: 'Recall', value: marks + (marks === 1 ? ' bookmark' : ' bookmarks'), more: marks > 0,
      about: 'The places marked in Bedtime, the newest first', run: marks ? () => openRecall(page) : undefined
    }
  ], mode);
}

/**
 * Recall: Bedtime's bookmarks of the open book, the newest first - each
 * its time (its day when not today) and its chapter; one chosen is gone
 * to and played.
 * @param page what the rows set.
 */
function openRecall(page: PageRows): void {
  const marks = page.marks();
  log('menu: Recall - ' + marks.length + ' bookmark(s)');
  openRows('Recall', marks.map((mark, i): Row => ({
    label: mark.when,
    key: 'mark ' + i,
    value: mark.where,
    run: () => {
      log('menu: Recall - to the bookmark of ' + mark.when);
      page.recall(i);
    }
  })), '');
}

/**
 * Highlighting (reader-menu.md, "Submenu: Highlighting"): what is lit as
 * the book is read aloud - Highlight (Word, Phrase, Sentence, Off),
 * Highlight type (All, or Trailing: only up to the word) and Highlight
 * word (On: the word in its own colour) - the last two faint with Word
 * or Off, where they have nothing to do.
 * @param page what the rows set.
 */
function openHighlighting(page: PageRows): void {
  // Whether the two rows under Highlight have nothing to do.
  const plain = (): boolean => page.highlight() === 'Word' || page.highlight() === 'Off';
  log('menu: Highlighting');
  openRows('Highlighting', [
    {
      label: 'Highlight', value: page.highlight(), step: page.stepHighlight,
      about: 'What is lit: the word, its phrase, its sentence, or nothing'
    },
    {
      label: 'Highlight type', value: page.highlightType(), step: page.stepHighlightType, faded: plain,
      about: 'All of it, or Trailing: only up to the word being read'
    },
    {
      label: 'Highlight word', value: page.highlightWord(), step: page.stepHighlightWord, faded: plain,
      about: 'On: the word being read in its own colour'
    }
  ], '');
}

/**
 * Contents: the open book's chapters, the one being read chosen; OK goes
 * there and closes the menus (the book again).
 * @param page what the rows set.
 * @param close closes the page's menu under this list.
 */
function openContents(page: PageRows, close: () => void): void {
  const entries = page.contents();
  const now = page.entryNow();
  let list: Layer | null = null;
  log('menu: Contents - ' + entries.length + ' entries, at ' + (now + 1));
  list = openRows('Contents', entries.map((entry, i): Row => ({
    label: entry.title || '(no name)',
    key: 'entry ' + i,
    level: Math.max(0, entry.level),
    value: i === now ? 'here' : '',
    run: () => {
      if (list) {
        closeLayer(list);
      }
      close();
      log('menu: Contents - to "' + entry.title + '"');
      page.goTo(i);
    }
  })), now >= 0 ? 'entry ' + now : '');
}

/**
 * Opens the page's menu (reader-menu.md, "Page - in order": Play,
 * Contents, Reading, Highlighting, Settings, About, Exit). Play is Pause
 * while it plays - a TV's row: LG's remote has no key for it; the row
 * chosen when the menu opens, so OK, OK is play / pause. Back closes it:
 * the book again.
 * @param title the open book's title (the menu's).
 * @param tv the TV's own words for itself, for About.
 * @param page what the rows set.
 */
export function openPageMenu(title: string, tv: string, page: PageRows): void {
  // IN BEDTIME (ui-design-3 6b): Reading mode, About, Exit - nothing more; only a change of the mode leaves it
  if (page.mode() === 'Bedtime') {
    log('menu: the page\'s in Bedtime, of "' + title + '"');
    openRows(title || 'Menu', [
      {label: 'Reading mode', value: 'Bedtime', more: true, run: () => openReadingMode(page)},
      commonRows(tv, false)[1],
      commonRows(tv, false)[2]
    ], 'Reading mode');
    return;
  }
  const play = page.playing() ? 'Pause' : 'Play';
  let menu: Layer | null = null;
  // Closes this menu.
  const close = (): void => {
    if (menu) {
      closeLayer(menu);
    }
  };
  const rows: Row[] = [
    {
      label: play, run: () => {
        close();
        log('menu: ' + play);
        page.togglePlay();
      }
    }
  ];
  // (a book with no contents has no such row)
  if (page.contents().length) {
    rows.push({label: 'Contents', more: true, run: () => openContents(page, close)});
  }
  rows.push({label: 'Reading', more: true, run: () => openReading(page)});
  rows.push({label: 'Highlighting', more: true, run: () => openHighlighting(page)});
  log('menu: the page\'s, of "' + title + '"');
  for (const row of commonRows(tv, false)) {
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
  // (the library shown - zip 39: it said Private whatever was shown)
  rows.push({label: 'Select library', value: libraryShown() === 'public' ? 'Public' : 'Private', more: true,
    run: openSelectLibrary});
  for (const row of commonRows(tv, true)) {
    rows.push(row);
  }
  menu = openRows(book !== null ? book + (canOpen ? '' : ' - unavailable') : 'Menu', rows,
    book !== null && canOpen ? 'Open book' : 'Select library');
}
