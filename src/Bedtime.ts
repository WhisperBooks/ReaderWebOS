// ReaderWebOS - epubunum's reader for LG TVs (webOS).
//
// BEDTIME'S BOOKMARKS (Epubunum's notes/ui-design-3.md 6b, as the Delphi
// reader has them since 0.0.708). In Bedtime the book plays as normal and
// EVERY BUTTON IS ONLY A "STILL AWAKE" MARK: where the reading was, and
// when. Whoever falls asleep listening finds the place again by the last
// press - Recall lists the marks, the newest first.
//
// - THE CURRENT BOOKMARK is the newest. A press less than 2 minutes after
//   it was BEGUN moves it to the press; a press 2 minutes or more after it
//   was begun is a new bookmark, the current one from then (2 minutes from
//   its beginning, not from its last move: presses every minute make a
//   bookmark every 2 minutes, not one moving for ever). Nothing is thrown
//   away, so the newest bookmark is always the last press.
// - The newest 20 of a book are kept, saved at once (localStorage,
//   "readerBedMarks", by the book's identity - the bookmarks are the
//   book's, whichever BookManager it is read from).
// - Bedtime chosen again resets the book's bookmarks and begins with no
//   current one; so does a start of the reader (no current one - the
//   bookmarks stay for Recall).

import {log, tidy} from './Log';

/** One bookmark. */
export interface Mark {
  /** The chapter (spine document) it is in. */
  chapter: number;
  /** The text that was being read (an element's id; '' = the chapter's start). */
  id: string;
  /** When the button was pressed, ms since 1970. */
  at: number;
  /** The chapter's name then, for Recall's list ('' = none known). */
  where: string;
}

/** The name the bookmarks are kept under: a JSON object, a book's identity -> its marks, the newest first. */
const KEY = 'readerBedMarks';
/** The bookmarks kept of a book (BED_MARKS_KEPT). */
const KEPT = 20;
/** A press this long after the current bookmark was begun makes a new one, ms. */
const APART_MS = 120000;
/** The books whose bookmarks are kept (the ones marked last). */
const BOOKS_KEPT = 40;

/** Every book's bookmarks (null = not read from the storage yet). */
let all: Record<string, Mark[]> | null = null;
/** The book the current bookmark is of ('' = there is no current one). */
let currentOf = '';
/** When the current bookmark was begun, ms. */
let begun = 0;

/**
 * Every book's bookmarks, read once (what the storage holds is checked).
 * @returns them, by identity.
 */
function load(): Record<string, Mark[]> {
  if (all) {
    return all;
  }
  all = {};
  try {
    const read: unknown = JSON.parse(window.localStorage.getItem(KEY) || '{}');
    if (read && typeof read === 'object' && !(read instanceof Array)) {
      for (const identity of Object.keys(read as Record<string, unknown>)) {
        const list = (read as Record<string, unknown>)[identity];
        const marks: Mark[] = [];
        for (const m of list instanceof Array ? list : []) {
          const o = m as {chapter?: unknown; id?: unknown; at?: unknown; where?: unknown} | null;
          if (o && typeof o === 'object' && typeof o.chapter === 'number' && o.chapter >= 0 &&
              Math.floor(o.chapter) === o.chapter && typeof o.id === 'string' && o.id.length <= 300 &&
              typeof o.at === 'number' && o.at > 0 && marks.length < KEPT) {
            marks.push({chapter: o.chapter, id: o.id, at: o.at, where: tidy(String(o.where || '')).substring(0, 200)});
          }
        }
        if (marks.length) {
          all[identity] = marks;
        }
      }
    }
  } catch (e) {
    // (no storage, or not JSON: none kept)
  }
  return all;
}

/**
 * Writes the bookmarks (a storage that refuses is the log's).
 */
function save(): void {
  const mine = load();
  // the books marked last, when there are too many
  const books = Object.keys(mine).sort((a, b) => mine[b][0].at - mine[a][0].at);
  for (const gone of books.slice(BOOKS_KEPT)) {
    delete mine[gone];
  }
  try {
    window.localStorage.setItem(KEY, JSON.stringify(mine));
  } catch (e) {
    log('bedtime: the bookmarks not kept - ' + tidy(String(e)));
  }
}

/**
 * A book's bookmarks, the newest first.
 * @param identity the book's identity.
 * @returns them ([] = none).
 */
export function marksOf(identity: string): Mark[] {
  return load()[identity] || [];
}

/**
 * Bedtime chosen for a book: its bookmarks reset, no current one.
 * @param identity the book's identity.
 */
export function beginBedtime(identity: string): void {
  delete load()[identity];
  currentOf = '';
  begun = 0;
  save();
}

/**
 * A button pressed in Bedtime: the current bookmark moved to the press
 * when it was begun less than 2 minutes ago, else a new bookmark - the
 * current one from now.
 * @param identity the book's identity.
 * @param mark where the reading was, and when.
 * @param by what was pressed, for the log.
 * @param clip the clip being read, counted from 1, for the log (0 = none).
 */
export function press(identity: string, mark: Mark, by: string, clip: number): void {
  if (!identity) {
    return;
  }
  const mine = load();
  const marks = mine[identity] || (mine[identity] = []);
  if (currentOf === identity && marks.length && mark.at - begun < APART_MS) {
    marks[0] = mark;
    log('bedtime: ' + by + ' - the current bookmark (begun ' + Math.round((mark.at - begun) / 1000) +
      ' s ago) moved to clip ' + clip + ' of chapter ' + (mark.chapter + 1));
  } else {
    marks.unshift(mark);
    marks.length = Math.min(marks.length, KEPT);
    currentOf = identity;
    begun = mark.at;
    log('bedtime: ' + by + ' - a new bookmark at clip ' + clip + ' of chapter ' + (mark.chapter + 1) + ' (' +
      marks.length + ' kept)');
  }
  save();
}
