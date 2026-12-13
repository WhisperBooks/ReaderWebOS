// ReaderWebOS - epubunum's reader for LG TVs (webOS).
//
// THE PAGE: an open book's text, as ReaderVega's Page has it (the model -
// Epubunum's notes/ui-design-2.md 3c, 3c0): the chapter shown as its
// blocks - headings, paragraphs, notes - one under the other; THE PAGE
// MOVES ONLY WITH THE READING: the lit word's line is kept 0.35 down the
// screen, else the cursor's block 0.2 down. The word at the place is lit,
// its sentence shaded, and while nothing plays the cursor's block has a
// bar at its left. The page's own dark colours (the readers' DARK_PAGE).
//
// THE REMOTE (3c's table, as far as there is something to do):
//   Up / Down      the paragraph before / the next one (held: it goes on);
//                  past a chapter's top or foot, the chapter before / after
//   Left / Right   the sentence before / the next one
//   OK             the page's menu - Play / Pause its first row, chosen
//                  (LG's remote has no Play key): OK, OK plays or pauses
//   Back           the library the book was opened from
//   33 / 34        the chapter before / after (a keyboard's Page Up / Down)
//   Play, Pause, Stop, Play/Pause (415, 19, 413, 179) - should a remote,
//                  a keyboard or a headset ever send them (the owner's
//                  remote has none; his Bluetooth headset's button sent
//                  the page nothing - 0.0.11). The engine's MEDIA SESSION
//                  is asked for play and pause too: the other way such a
//                  button may come (NOT KNOWN to work on a TV).
// The pointer: a click does nothing on a page; its wheel moves the text by
// hand while the book is paused, until the next step.
//
// THE SOUND (Sound.ts, Book.ts): a book plays by itself when it is opened,
// from its place (ui-design-2 3a). While it plays the word being spoken
// is lit, the text moves AT ONCE to keep its line (no glide - 3c), the
// cursor's bar is off. "Starting the sound" shows while the player has
// been asked and no sound has come (a long book's first sound took the TV
// up to 11 s - notes/webOS.md 9b). The reader left for another app (the
// page hidden) pauses, and stays paused. A sound the player cannot play
// pauses the book and says so.
//
// Over the text: the chapter's name at the top right; at the foot the
// book's title and authors at the left, how far through the book in the
// middle, the time at the right (3c0). What the book is doing ("Opening
// ...", "Reading ...") shows in a box once it has lasted 0.4 s
// (ui-design-1, "Opening shows what it is doing" - ReaderVega's way).

import {Book, BookState} from './Book';
import {readAt} from './Books';
import {openBox} from './Box';
import {Block} from './Epub';
import {log} from './Log';
import {openPageMenu} from './MenuBox';
import {Book as Copy, onServersChanged, shownName, sliceOf} from './Servers';
import {Entry} from './Shelf';
import {Sound} from './Sound';
import {closeLayer, KEY, Layer, make, openLayer} from './Ui';

/** Where the lit word's line is kept on the screen: this far down the text's window. */
const READ_LINE = 0.35;
/** Where the cursor's block is kept when no word is lit in it. */
const BLOCK_LINE = 0.2;
/** What the book is doing is shown after this much waiting, ms. */
const WAIT_SHOWN_MS = 400;
/** The wheel moves the text this far, px. */
const WHEEL_PX = 138;
/** The paragraph's size at a text size of 1, px (ReaderVega's SIZE_PARA; the other sizes are the CSS's, in its ems). */
const PARA_PX = 32;
/** The paragraph sizes offered, px (ReaderVega's TEXT_PTS); headings and notes keep their proportion. */
const TEXT_PX = [8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30, 32, 36, 40, 44, 48, 54, 60, 68];
/** The name the text size is kept under (the paragraph's px). */
const KEY_TEXT_SIZE = 'readerTextSize';
/** A new text size is drawn once Left / Right have rested this long, ms (every word is laid out again). */
const SIZE_WAIT_MS = 350;

/** The sound. */
const sound = new Sound();
/** The one book it reads. */
const book = new Book(sound);
/** The copy the open book is read from (null = none open). */
let copy: Copy | null = null;
/** The session of its server that the sound's addresses were made with. */
let session = '';
/** What the box over the page says now ('' = no box). */
let waitWords = '';
/** The page's layer. */
const layer = new Layer('page');
/** Whether the page is open. */
let isOpen = false;
/** Told when the page has closed. */
let whenClosed: () => void = () => undefined;
/** The TV's own words for itself, for the menu's About. */
let tvWords = '';

/** The chapter's name, top right. */
let whereEl: HTMLElement;
/** The text's window. */
let viewEl: HTMLElement;
/** The text: every block of the chapter. */
let textEl: HTMLElement;
/** Why the book cannot be read. */
let problemEl: HTMLElement;
/** What the book is doing. */
let waitEl: HTMLElement;
/** The foot: the book's title and authors. */
let footLeft: HTMLElement;
/** The foot: how far through the book. */
let footMiddle: HTMLElement;
/** The foot: the time. */
let footRight: HTMLElement;
/** How far through the book, as a line's filling. */
let fillEl: HTMLElement;

/** The blocks drawn (a chapter's are drawn once). */
let drawn: Block[] | null = null;
/** Each block's element. */
let blockEls: HTMLElement[] = [];
/** The parts of words each id is around. */
let partsOf: Record<string, HTMLElement[]> = {};
/** The words each id is in. */
let wordsOf: Record<string, HTMLElement[]> = {};
/** The parts lit now. */
let litParts: HTMLElement[] = [];
/** The words of the sentence shaded now. */
let unitWords: HTMLElement[] = [];
/** The block with the cursor's bar (null = none). */
let cursorEl: HTMLElement | null = null;
/** What the text was last moved for: the lit id and the cursor. */
let movedFor = '';
/** How far the text is moved, px. */
let scrolled = 0;
/** The timer of the box that says what the book is doing (0 = none). */
let waitTimer = 0;
/** The text size: the paragraph's px. */
let textPx = PARA_PX;
/** The timer of a new text size's drawing (0 = none). */
let sizeTimer = 0;

/**
 * Steps the text size (the page's menu's Reading > Text size): kept at
 * once, drawn when the stepping rests - the reading stays where it was
 * on the screen.
 * @param by -1 smaller, 1 larger.
 * @returns the size's words now.
 */
function stepTextSize(by: number): string {
  let at = 0;
  TEXT_PX.forEach((px, i) => {
    if (Math.abs(px - textPx) < Math.abs(TEXT_PX[at] - textPx)) {
      at = i;
    }
  });
  const next = TEXT_PX[Math.max(0, Math.min(at + by, TEXT_PX.length - 1))];
  if (next !== textPx) {
    textPx = next;
    try {
      window.localStorage.setItem(KEY_TEXT_SIZE, String(textPx));
    } catch (e) {
      // (not kept: this run only)
    }
    window.clearTimeout(sizeTimer);
    sizeTimer = window.setTimeout(() => {
      const started = Date.now();
      sizeTimer = 0;
      textEl.style.fontSize = textPx + 'px';
      movedFor = '';
      follow(book.current);
      log('page: text size ' + textPx + ' px - laid out again in ' + (Date.now() - started) + ' ms');
    }, SIZE_WAIT_MS);
  }
  return textPx + ' pt';
}

/**
 * Draws a chapter's blocks: each a block of words; a word is its parts
 * (the word's own text, the comma after it) up to and with its space - so
 * a sentence is shaded word by word and only the word's own part is lit.
 * @param blocks the chapter's blocks.
 */
function drawBlocks(blocks: Block[]): void {
  const started = Date.now();
  let count = 0;
  drawn = blocks;
  blockEls = [];
  partsOf = {};
  wordsOf = {};
  litParts = [];
  unitWords = [];
  cursorEl = null;
  movedFor = '';
  scrolled = 0;
  textEl.innerHTML = '';
  textEl.style.transform = 'translateY(0px)';
  const all = document.createDocumentFragment();
  for (const block of blocks) {
    const el = make('div', 'block ' + (block.kind === 'h' ? (block.level > 2 ? 'subheading' : 'heading') : block.kind === 'n' ?
      'note' : 'para'));
    let word: HTMLElement | null = null;
    // Ends the word being made.
    const close = (): void => {
      word = null;
    };
    // Adds a piece of text to the word being made, under the ids around it.
    const add = (text: string, ids: string[]): void => {
      if (!word) {
        word = make('span', 'w');
        el.appendChild(word);
        count++;
      }
      const part = make('span', '', text);
      word.appendChild(part);
      for (const id of ids) {
        const key = '$' + id;
        (partsOf[key] || (partsOf[key] = [])).push(part);
        const words = wordsOf[key] || (wordsOf[key] = []);
        if (words[words.length - 1] !== word) {
          words.push(word);
        }
      }
    };
    for (const seg of block.segments) {
      // (a br's line break may be joined to the text around it: every "\n" is a break of its own)
      const lines = seg.text.split('\n');
      for (let n = 0; n < lines.length; n++) {
        if (n > 0) {
          close();
          el.appendChild(document.createElement('br'));
        }
        for (const piece of lines[n].match(/[^ ]+ *| +/g) || []) {
          const m = /^(.*?)( *)$/.exec(piece) as RegExpExecArray;
          if (m[1]) {
            add(m[1], seg.ids);
          }
          if (m[2]) {
            // the space after a word is the word's, never lit: it ends the word
            if (word) {
              (word as HTMLElement).appendChild(document.createTextNode(m[2]));
            } else {
              el.appendChild(document.createTextNode(m[2]));
            }
            close();
          }
        }
      }
    }
    blockEls.push(el);
    all.appendChild(el);
  }
  textEl.appendChild(all);
  if (blocks.length) {
    log('page: ' + blocks.length + ' blocks, ' + count + ' words drawn in ' + (Date.now() - started) + ' ms');
  }
}

/**
 * Moves the text so the lit word's line - else the cursor's block - is
 * where the reading is kept on the screen.
 * @param s the book's state.
 */
function follow(s: BookState): void {
  const key = s.litId + '\n' + s.litBlock + '\n' + s.cursor;
  if (key === movedFor) {
    return;
  }
  movedFor = key;
  const height = viewEl.clientHeight;
  let to = 0;
  if (s.litBlock >= 0 && s.litBlock === s.cursor && litParts.length) {
    to = litParts[0].offsetTop - height * READ_LINE;
  } else if (blockEls[s.cursor]) {
    to = blockEls[s.cursor].offsetTop - height * BLOCK_LINE;
  }
  moveTo(to);
}

/**
 * Moves the text (never above its top; at its end, 0.7 of the window may
 * be empty under it - ReaderVega's foot - so the last lines too come up
 * to where the reading is kept).
 * @param to how far, px.
 */
function moveTo(to: number): void {
  const most = Math.max(0, textEl.offsetHeight - viewEl.clientHeight * 0.3);
  scrolled = Math.round(Math.max(0, Math.min(to, most)));
  textEl.style.transform = 'translateY(' + (-scrolled) + 'px)';
}

/**
 * The box over the page: what the book is doing ("Opening ...", "Reading
 * ..."), or "Starting the sound" while it is to play and no sound has
 * come - said once it has lasted WAIT_SHOWN_MS, gone at once.
 */
function wait(): void {
  const s = book.current;
  const words = !isOpen || s.problem ? '' : s.busy ? s.busy :
    s.playing && !sound.current.moving ? 'Starting the sound' : '';
  if (words === waitWords) {
    return;
  }
  waitWords = words;
  if (words) {
    waitEl.textContent = words;
    if (!waitTimer && waitEl.style.display !== 'block') {
      waitTimer = window.setTimeout(() => {
        waitTimer = 0;
        waitEl.style.display = 'block';
      }, WAIT_SHOWN_MS);
    }
  } else {
    window.clearTimeout(waitTimer);
    waitTimer = 0;
    waitEl.style.display = 'none';
  }
}

/**
 * Shows the book's state: the chapter drawn when it is a new one, the lit
 * word, its sentence, the cursor, the text moved to the reading, the foot.
 * @param s the state.
 */
function show(s: BookState): void {
  if (!isOpen || !s.open) {
    return;
  }
  whereEl.textContent = s.chapterTitle;
  footLeft.textContent = s.title + (s.author ? ' - ' + s.author : '');
  footMiddle.textContent = Math.floor(s.progress * 100) + '%';
  fillEl.style.width = (s.progress * 100).toFixed(2) + '%';
  problemEl.textContent = s.problem;
  problemEl.style.display = s.problem ? 'block' : 'none';
  viewEl.style.display = s.problem ? 'none' : 'block';
  wait();
  // while it plays the text moves at once; paused, it glides
  if (textEl.classList.contains('playing') !== s.playing) {
    textEl.classList.toggle('playing', s.playing);
  }
  if (s.blocks !== drawn) {
    drawBlocks(s.blocks);
  }
  // the lit word and its sentence: only what changes is touched
  const parts = s.litId ? partsOf['$' + s.litId] || [] : [];
  if (parts !== litParts) {
    litParts.forEach((el) => el.classList.remove('lit'));
    parts.forEach((el) => el.classList.add('lit'));
    litParts = parts;
  }
  const words: HTMLElement[] = [];
  if (s.litUnit) {
    for (const id of s.litUnit.split(' ')) {
      for (const el of wordsOf['$' + id] || []) {
        words.push(el);
      }
    }
  }
  if (words.length !== unitWords.length || words[0] !== unitWords[0] ||
      words[words.length - 1] !== unitWords[unitWords.length - 1]) {
    unitWords.forEach((el) => el.classList.remove('unit'));
    words.forEach((el) => el.classList.add('unit'));
    unitWords = words;
  }
  const cursor = s.playing ? null : blockEls[s.cursor] || null;
  if (cursor !== cursorEl) {
    if (cursorEl) {
      cursorEl.classList.remove('cursor');
    }
    if (cursor) {
      cursor.classList.add('cursor');
    }
    cursorEl = cursor;
  }
  follow(s);
}

/**
 * Play or pause asked for from outside the menu: a key of a remote, a
 * keyboard or a headset, or the engine's media session. Said in the log
 * (which way it came is a finding), done when it is not so already.
 * @param what 'play' or 'pause'.
 * @param by how it came.
 */
function asked(what: 'play' | 'pause', by: string): void {
  log('page: ' + what + ' asked for by ' + by + (isOpen ? '' : ' - no book is open'));
  if (isOpen && !book.current.busy && book.current.playing !== (what === 'play')) {
    book.togglePlay();
  }
}

/**
 * Asks the engine's media session for play and pause (a headset's button,
 * a keyboard's key - where the engine hands them to the page this way),
 * and says in the log whether there is one.
 */
function takeMediaSession(): void {
  const session = (navigator as unknown as {
    mediaSession?: {setActionHandler?: (action: string, handler: (() => void) | null) => void};
  }).mediaSession;
  if (!session || typeof session.setActionHandler !== 'function') {
    log('page: this engine has no media session - a headset\'s Play / Pause can only come as a key');
    return;
  }
  const taken: string[] = [];
  for (const action of ['play', 'pause', 'stop']) {
    try {
      session.setActionHandler(action, () => asked(action === 'play' ? 'play' : 'pause', 'the media session ("' +
        action + '")'));
      taken.push(action);
    } catch (e) {
      // (an action this engine does not know: left out)
    }
  }
  log('page: the engine\'s media session is asked for ' + taken.join(', ') +
    ' - whether a headset\'s button comes by it: the log says when one does');
}

/**
 * Closes the book and the page: the place is kept, the library shows.
 */
function close(): void {
  if (!isOpen) {
    return;
  }
  const s = book.current;
  log('page: closed - "' + s.title + '" at ' + Math.floor(s.progress * 100) + '%');
  isOpen = false;
  copy = null;
  wait();
  void book.close();
  closeLayer(layer);
  drawn = null;
  textEl.innerHTML = '';
  whenClosed();
}

/**
 * Whether a book is open on its page.
 * @returns the answer.
 */
export function pageOpen(): boolean {
  return isOpen;
}

/**
 * Opens a book on its page, at its kept place.
 * @param entry the book (the copy it shows is read).
 * @param closed told when the page has closed (the library's to show itself).
 */
export function openBook(entry: Entry, closed: () => void): void {
  if (isOpen) {
    return;
  }
  const from = entry.book;
  log('page: opening "' + entry.title + '" from "' + shownName(from.server) + '"');
  copy = from;
  session = from.server.session;
  isOpen = true;
  whenClosed = closed;
  whereEl.textContent = '';
  footLeft.textContent = entry.title + (entry.author ? ' - ' + entry.author : '');
  footMiddle.textContent = '';
  fillEl.style.width = '0';
  openLayer(layer);
  // its sound: where a file lies in the book, by a signed /slice address of the copy's server
  void book.open(entry.title, from.size, (offset, length) => readAt(from, offset, length),
    (offset, length, type) => sliceOf(from, offset, length, type));
}

/**
 * Makes the page (once, at the reader's start).
 * @param tv the TV's own words for itself, for About.
 */
export function startPage(tv: string): void {
  tvWords = tv;
  const top = make('div', 'pagetop');
  const foot = make('div', 'pagefoot');
  const track = make('div', 'pagetrack');
  whereEl = make('div', 'pagewhere');
  viewEl = make('div', 'pageview');
  textEl = make('div', 'pagetext');
  problemEl = make('div', 'pageproblem');
  waitEl = make('div', 'pagewait');
  footLeft = make('div', 'footleft');
  footMiddle = make('div', 'footmiddle');
  footRight = make('div', 'footright');
  fillEl = make('div', 'pagefill');
  top.appendChild(whereEl);
  viewEl.appendChild(textEl);
  track.appendChild(fillEl);
  foot.appendChild(footLeft);
  foot.appendChild(footRight);
  foot.appendChild(footMiddle);
  layer.root.appendChild(top);
  layer.root.appendChild(viewEl);
  layer.root.appendChild(problemEl);
  layer.root.appendChild(track);
  layer.root.appendChild(foot);
  layer.root.appendChild(waitEl);
  layer.onBack = close;
  layer.onKey = (code: number, e: KeyboardEvent): boolean => {
    switch (code) {
      case KEY.UP:
        book.move(-1);
        return true;
      case KEY.DOWN:
        book.move(1);
        return true;
      case KEY.LEFT:
        book.sentence(-1);
        return true;
      case KEY.RIGHT:
        book.sentence(1);
        return true;
      case KEY.PAGE_UP:
        void book.go(-1);
        return true;
      case KEY.PAGE_DOWN:
        void book.go(1);
        return true;
      case KEY.OK:
        // (a held OK is one press)
        if (!e.repeat) {
          openPageMenu(book.current.title, tvWords, {
            playing: () => book.current.playing,
            togglePlay: () => book.togglePlay(),
            textSize: () => textPx + ' pt',
            stepTextSize: stepTextSize
          });
        }
        return true;
      default:
        return false;
    }
  };
  // the wheel moves the text by hand while paused; the next step brings it back
  layer.onWheel = (down: boolean) => {
    if (!book.current.playing && !book.current.busy) {
      moveTo(scrolled + (down ? WHEEL_PX : -WHEEL_PX));
      movedFor = '';
    }
  };
  // the time, where the library shows it
  const tick = (): void => {
    const now = new Date();
    const two = (n: number): string => (n < 10 ? '0' : '') + n;
    footRight.textContent = two(now.getHours()) + ':' + two(now.getMinutes()) + ':' + two(now.getSeconds());
  };
  setInterval(tick, 1000);
  tick();
  // the text size kept (one of those offered, else the page's own)
  try {
    const kept = Number(window.localStorage.getItem(KEY_TEXT_SIZE));
    if (TEXT_PX.indexOf(kept) >= 0) {
      textPx = kept;
    }
  } catch (e) {
    // (no storage: the page's own size)
  }
  textEl.style.fontSize = textPx + 'px';
  book.loadOpened();
  book.listen(show);
  // the sound's own changes: only the box follows them here (the book follows the rest)
  sound.listen(wait);
  // a sound the player cannot play: the book paused, its addresses made anew (an old session's address is
  // the likeliest - Play then asks by the new one), and said
  sound.onError = (words: string) => {
    if (!isOpen) {
      return;
    }
    if (book.current.playing) {
      book.togglePlay();
    }
    void book.renewAudio();
    openBox('The sound stopped', 'The TV\'s player could not play this book\'s sound (' + words +
      ').  The book is paused: Play is the first row of its menu (OK).', [{label: 'Close'}]);
  };
  // its server has proved anew: another session - the sound's addresses made with the old one are made anew
  onServersChanged(() => {
    if (isOpen && copy && copy.server.session && copy.server.session !== session) {
      session = copy.server.session;
      log('page: "' + shownName(copy.server) + '" has given another session - the sound\'s addresses made anew');
      void book.renewAudio();
    }
  });
  takeMediaSession();
  // a Play / Pause key, whatever is on top of the page (its menu too)
  document.addEventListener('keydown', (e: KeyboardEvent) => {
    const code = e.keyCode;
    if (!isOpen || e.repeat) {
      return;
    }
    if (code === KEY.PLAY) {
      asked('play', 'key 415');
    } else if (code === KEY.PAUSE || code === KEY.STOP) {
      asked('pause', 'key ' + code);
    } else if (code === KEY.PLAY_PAUSE) {
      asked(book.current.playing ? 'pause' : 'play', 'key 179');
    }
  });
  // left for another app: paused, and it stays paused on coming back (ui-design-2 3c)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && isOpen && book.current.playing) {
      log('page: hidden while playing - paused');
      book.togglePlay();
    }
  });
}
