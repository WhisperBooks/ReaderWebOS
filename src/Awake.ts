// ReaderWebOS - epubunum's reader for LG TVs (webOS).
//
// THE SCREEN SAVER TEST (for the making - Settings > Screen saver test).
// The owner's TV starts its screen saver 30 minutes to the second after
// the last key, over a page that is being read aloud, and has no setting
// for it (2026-12-13). LG: the screensaver always runs "except while
// playing a video in full screen", and there is no call for an app to
// stop it (notes/webOS.md 4, 9k). What the TV takes for that is not
// written down, so it is TRIED - each try is one run of 30 minutes
// without a key:
//
//   Off      the reader as it is.
//   Colour   the owner's idea: a frame round the whole screen whose
//            colour changes slowly while a book plays - a full-screen
//            effect.
//   Video    the book's sound played by a <video> element the size of
//            the screen, behind the page, in place of the <audio> one
//            (still ONE media element). The file has no picture: whether
//            the TV takes it for a video is the question - and whether
//            the sound still plays.
//
// Kept ("readerAwakeTest"); the page does what it says (Page.ts).

import {log} from './Log';

/** The tries, in the row's order. */
const TRIES = ['Off', 'Colour', 'Video'];
/** The name the try is kept under. */
const KEY = 'readerAwakeTest';

/** The try in use (null = not read from the storage yet). */
let now: string | null = null;
/** Who is told when it changes. */
const listeners: (() => void)[] = [];

/**
 * The try in use.
 * @returns 'Off', 'Colour' or 'Video'.
 */
export function awakeTest(): string {
  if (now === null) {
    now = 'Off';
    try {
      const kept = window.localStorage.getItem(KEY) || '';
      if (TRIES.indexOf(kept) >= 0) {
        now = kept;
      }
    } catch (e) {
      // (no storage: Off)
    }
  }
  return now;
}

/**
 * Steps the try (it stops at its ends), keeps it and tells the page.
 * @param by -1 or 1.
 * @returns the try now.
 */
export function stepAwakeTest(by: number): string {
  const next = TRIES[Math.max(0, Math.min(TRIES.indexOf(awakeTest()) + by, TRIES.length - 1))];
  if (next !== now) {
    now = next;
    try {
      window.localStorage.setItem(KEY, next);
    } catch (e) {
      // (not kept: this run only)
    }
    log('awake: the screen saver test is ' + next);
    listeners.forEach((fn) => fn());
  }
  return next;
}

/**
 * Names somebody to tell when the try changes.
 * @param fn called then.
 */
export function onAwakeTest(fn: () => void): void {
  listeners.push(fn);
}
