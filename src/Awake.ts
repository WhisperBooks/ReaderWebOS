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
//   Silent video  (zip 16 - Colour and Video did not keep it away, the
//            owner, 18:29) a REAL video with pictures - app/media/
//            awake.mp4, 10 s of 1920 x 1080 H.264 in the page's own
//            colour #1e1e1e, no sound track - played muted and looping
//            while a book plays, as the page's bottom-most thing (it
//            cannot be told from the page's background), the book's
//            sound still the <audio> one. A SECOND MEDIA ELEMENT: LG's
//            FAQ has two at once unsupported (notes/webOS.md 5) - whether
//            the book's sound goes on when it starts is the test's other
//            question. Made by:
//              ffmpeg -f lavfi -i color=c=0x1e1e1e:s=1920x1080:r=25:d=10
//                -c:v libx264 -profile:v main -level 4.0 -pix_fmt yuv420p
//                -crf 30 -movflags +faststart -an app/media/awake.mp4
//
// Kept ("readerAwakeTest"); the page does what it says (Page.ts). With
// any try on, the log says when 30 minutes have gone by without a key or
// the pointer as the page saw them - when the screen saver is due.

import {log} from './Log';

/** The tries, in the row's order. */
const TRIES = ['Off', 'Colour', 'Video', 'Silent video'];
/** The silent video's file, in the package. */
const SILENT_SRC = 'media/awake.mp4';
/** The screen saver's wait on the owner's TV, from the last key (notes/webOS.md 9j). */
const SAVER_MS = 30 * 60 * 1000;

/** The silent video's element, made at its first use (null = not yet). */
let silent: HTMLVideoElement | null = null;
/** Whether the silent video refused to play this time (asked again at the next book). */
let refused = false;
/** Whether a play of the silent video has been asked for and not answered yet. */
let asking = false;
/** Whether the next "pause" of the silent video is the reader's own (else the TV's - a finding). */
let ourPause = false;
/** Plays of the silent video cut short by a pause this book (zip 17: 0.0.16's one was, and it was given up). */
let cutShort = 0;
/** When a play of the silent video was last asked for (Date.now). */
let triedAt = 0;
/** Plays cut short before it is given up for the book. */
const CUT_SHORT_MOST = 5;
/** The least time between two plays asked for (ms). */
const RETRY_MS = 10000;
/** When the page last saw a key or the pointer move (Date.now). */
let lastSeen = Date.now();
/** Whether the screen saver's 30 minutes have been said since that. */
let dueSaid = false;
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

/**
 * The silent video's element, made once with its listeners: muted,
 * looping, the size of the screen. Its events are said in the log (they
 * are the test's findings).
 * @returns it.
 */
function silentElement(): HTMLVideoElement {
  if (silent) {
    return silent;
  }
  const v = document.createElement('video');
  silent = v;
  v.className = 'awakevideo';
  v.muted = true;
  v.defaultMuted = true;
  v.setAttribute('muted', '');
  v.loop = true;
  v.setAttribute('playsinline', '');
  v.preload = 'auto';
  // Two decimals of its time.
  const at = (): string => (Number(v.currentTime) || 0).toFixed(2);
  // its loop's wrap (a "waiting" at its start, then "playing", every 10 s): said the first time only
  let played = false;
  let wrapping = false;
  let wraps = 0;
  v.addEventListener('playing', () => {
    if (wrapping) {
      wrapping = false;
      return;
    }
    played = true;
    log('awake: the silent video plays at ' + at() + ' s');
  });
  v.addEventListener('pause', () => {
    if (ourPause) {
      ourPause = false;
      log('awake: the silent video paused at ' + at() + ' s');
      return;
    }
    // a pause not the reader's: played again 10 s on - five of them (and of plays cut short) and it is given up
    cutShort++;
    refused = refused || cutShort >= CUT_SHORT_MOST;
    log('awake: the silent video paused at ' + at() + ' s - NOT BY THE READER (' + cutShort + ' of ' + CUT_SHORT_MOST +
      (refused ? ': given up for this book)' : ': played again shortly)'));
  });
  v.addEventListener('waiting', () => {
    if (played && !v.paused && (Number(v.currentTime) || 0) < 0.5) {
      wrapping = true;
      wraps++;
      if (wraps === 1) {
        log('awake: the silent video loops (its start again every 10 s is not said again)');
      }
      return;
    }
    log('awake: the silent video - waiting at ' + at() + ' s');
  });
  for (const name of ['stalled', 'ended']) {
    v.addEventListener(name, () => log('awake: the silent video - ' + name + ' at ' + at() + ' s'));
  }
  v.addEventListener('error', () => {
    const error = v.error;
    refused = true;
    log('awake: the silent video - ERROR code ' + (error ? error.code : '?') +
      (error && error.message ? ' ' + String(error.message).substring(0, 200) : ''));
  });
  v.src = SILENT_SRC;
  log('awake: the silent video is made - a second media element, muted, looping, ' +
    'the size of the screen under the page (' + SILENT_SRC + ')');
  return v;
}

/**
 * The silent video (the try "Silent video"): played while a book's sound
 * plays, paused while it is paused, let go when no book is open. A play
 * cut short by a pause the reader did not make (0.0.16 on the TV: the
 * video paused 90 ms after the book's <audio> was given its address - the
 * TV's one player at a time, it seems) is asked for again 10 s on, at
 * most five times a book; a pause that is not the reader's is said so.
 * @param parent the page's element (the video is its bottom-most child).
 * @param state 'off' (no book, or another try), 'paused' or 'playing'
 *   (the book's sound is playing now - the player's own state).
 */
export function silentVideo(parent: HTMLElement, state: 'off' | 'paused' | 'playing'): void {
  if (state === 'off') {
    if (silent) {
      if (!silent.paused) {
        ourPause = true;
        silent.pause();
      }
      silent.style.display = 'none';
    }
    // (the next book asks again)
    refused = false;
    cutShort = 0;
    triedAt = 0;
    return;
  }
  const v = silentElement();
  if (v.parentNode !== parent) {
    parent.insertBefore(v, parent.firstChild);
  }
  v.style.display = 'block';
  if (state === 'paused') {
    if (!v.paused) {
      ourPause = true;
      v.pause();
    }
    return;
  }
  if (!v.paused || refused || asking || Date.now() - triedAt < RETRY_MS) {
    return;
  }
  asking = true;
  triedAt = Date.now();
  let promise: Promise<void> | undefined;
  try {
    promise = v.play();
  } catch (e) {
    asking = false;
    refused = true;
    log('awake: the silent video would not play - ' + String(e).substring(0, 200));
    return;
  }
  if (promise && typeof promise.then === 'function') {
    promise.then(() => {
      asking = false;
    }, (e: unknown) => {
      asking = false;
      const words = String(e).substring(0, 200);
      if (/AbortError/.test(words) && cutShort < CUT_SHORT_MOST) {
        log('awake: the silent video\'s play was cut short (' + cutShort + ' of ' + CUT_SHORT_MOST +
          ') - asked again in 10 s: ' + words);
        return;
      }
      refused = true;
      log('awake: the silent video would not play - given up for this book: ' + words);
    });
  } else {
    asking = false;
  }
}

/**
 * Watches for keys and the pointer as the page sees them, and with a try
 * on and a book playing says once in the log when 30 minutes have gone by
 * without either - when the TV's screen saver is due (the volume's keys
 * never come to the page: what they do to the TV's own count is not seen).
 * @param playing whether a book is open and playing now.
 */
export function watchIdle(playing: () => boolean): void {
  // Something the page saw: the count begins again.
  const seen = (): void => {
    lastSeen = Date.now();
    dueSaid = false;
  };
  for (const name of ['keydown', 'mousemove', 'mousedown', 'wheel']) {
    document.addEventListener(name, seen, true);
  }
  window.setInterval(() => {
    if (!dueSaid && Date.now() - lastSeen >= SAVER_MS && awakeTest() !== 'Off' && playing()) {
      dueSaid = true;
      log('awake: ' + Math.floor((Date.now() - lastSeen) / 60000) + ' minutes without a key or the pointer ' +
        '(as the page saw them) - the screen saver is due (' + awakeTest() + ')');
    }
  }, 5000);
}
