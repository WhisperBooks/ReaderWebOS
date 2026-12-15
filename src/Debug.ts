// ReaderWebOS - epubunum's reader for LG TVs (webOS).
//
// DEVELOPER MODE (zip 37 - the owner, 2026-12-14 20:42: "Can we hide Probe
// behind a debug menu like we do for other devices? This was About + 7
// clicks on others"): as the other readers' (Epubunum's ui-design-3,
// About): Build chosen 7 times in a row on About turns it on, 7 times
// more turns it off. Kept ("readerDebug" = "1"). What it shows: Settings'
// "The probe" - the rows for the making of the reader, which LG's testers
// and a reader from the store do not see.

import {log} from './Log';

/** The name it is kept under. */
const KEY = 'readerDebug';

/**
 * Whether developer mode is on.
 * @returns true when on.
 */
export function isDebug(): boolean {
  try {
    return window.localStorage.getItem(KEY) === '1';
  } catch (e) {
    return false;
  }
}

/**
 * Turns developer mode on or off, and keeps it.
 * @param on true = on.
 */
export function setDebug(on: boolean): void {
  try {
    if (on) {
      window.localStorage.setItem(KEY, '1');
    } else {
      window.localStorage.removeItem(KEY);
    }
  } catch (e) {
    // (not kept: this run only - nothing to do)
  }
  log('debug: developer mode ' + (on ? 'on' : 'off'));
}
