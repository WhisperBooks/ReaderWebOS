// ReaderWebOS - epubunum's reader for LG TVs (webOS).
//
// KEEP THE SCREEN ON (zip 19 - the owner, 21:48: "We can add it as a
// feature specific to LG TVs that once every 30 you get a brief
// refresh"). The TV's screen saver comes 30 minutes after the last key,
// over a page being read aloud (notes/webOS.md 9j); LG: "The timeout
// count is reset when a fullscreen video playback starts" (its forum,
// read 2026-12-13 - notes/webOS.md 9q). The TV plays ONE media element
// at a time (9p), so every 28 minutes without a key (or the pointer)
// the page has seen, while a book plays:
//
//   1. the end of the next sentence is found ahead of the sound (its
//      clip's end - zip 20: Creator writes the full stop after the
//      word's tag, so the page's whole word is read), and the book is
//      paused just past it (no sentence end within 20 s: in 20 s);
//   2. media/screen.mp4 - 10 s of 1920 x 1080 H.264 in the page's own
//      colour #1e1e1e, no sound track - plays under the page's text for
//      a second (the screen looks the same: the text stays over it);
//   3. the video is let go (its address taken away: the TV's player is
//      free) and the book plays again from the word it was at.
//
// Each step is said in the log with its time: the gap heard is the
// finding. On by default (zip 20 - the owner, 23:37: "On by default";
// Settings > Keep the screen on, kept "readerKeepScreen"). Only while a
// book is open and playing ("The video is in-reader only. If not reading
// then screen saver as normal"). FOR THE MAKING (zip 20, "a temp menu
// option"): the page's menu > Test the screen refresh - the refresh at
// the next sentence's end now, the clock a countdown till then. Made by:
//   ffmpeg -f lavfi -i color=c=0x1e1e1e:s=1920x1080:r=25:d=10
//     -c:v libx264 -profile:v main -level 4.0 -pix_fmt yuv420p
//     -crf 30 -movflags +faststart -an app/media/screen.mp4

import {log} from './Log';

/** The video's file, in the package. */
const SRC = 'media/screen.mp4';
/** The name the setting is kept under. */
const KEY = 'readerKeepScreen';
/** The name "Refresh video" is kept under (zip 21, for the making). */
const KEY_SHOWN = 'readerRefreshVideo';
/** Time without a key before a refresh (the TV's is 30 minutes). */
const DUE_MS = 28 * 60 * 1000;
/** How far ahead a sentence's end is looked for, seconds. */
const SENTENCE_MOST_S = 20;
/** How far past the sentence's last clip the book is paused, seconds (the next word lit: played again from it). */
const PAST_END_S = 0.08;
/** The lengths the video may play (zip 23, for the making - "We know one sec works but what about a frame or two?"). */
const LENGTHS = ['1 s', '0.5 s', '0.2 s', '2 frames'];
/** Each length's time, ms ("2 frames": the most waited if the frames are not counted - 25 fps). */
const LENGTH_MS = [1000, 500, 200, 80];
/** The name "Refresh length" is kept under. */
const KEY_LENGTH = 'readerRefreshLength';
/** The longest wait for the video to play before the book goes on without it. */
const VIDEO_MOST_MS = 6000;
/** The longest wait for the book's sound to come back before it is said. */
const BACK_MOST_MS = 30000;
/** The longest wait for a book to play when the test is asked for. */
const TEST_WAIT_MS = 15000;
/** How often it looks (the pause is timed by it). */
const LOOK_MS = 100;

/** What the page lends the refresh. */
export interface ScreenHost {
  /** The page's element (the video is its bottom-most child). */
  root: HTMLElement;
  /** Whether a book is open and its sound playing now. */
  playing(): boolean;
  /** Whether a book is open. */
  open(): boolean;
  /** The sound's time now, seconds. */
  soundTime(): number;
  /** Seconds from now to the end of the next sentence (its last clip), -1 when none within `most`. */
  nextEnd(most: number): number;
  /** Shows words in the clock's place, or the clock again (null). */
  countdown(words: string | null): void;
  /** Pauses the book. */
  pause(): void;
  /** Plays the book again. */
  resume(): void;
}

/** The setting (null = not read yet). */
let on: boolean | null = null;
/** Whether the video is shown under the page's text (false: hidden under the whole page; null = not read yet). */
let shown: boolean | null = null;
/** The length's index in LENGTHS (-1 = not read yet). */
let lengthAt = -1;
/** Frames shown since the video began to play (counted by requestVideoFrameCallback where there is one). */
let frames = 0;
/** Which refresh it is (a frame's callback left over from an earlier one is not counted). */
let refreshNo = 0;
/** The page's lending (null = not started). */
let host: ScreenHost | null = null;
/** The video element, made at the first refresh. */
let video: HTMLVideoElement | null = null;
/** When the page last saw a key or the pointer (Date.now). */
let lastSeen = Date.now();
/** When the last refresh's video played (Date.now; 0 = none yet). */
let lastRefresh = 0;
/** Where a refresh is: idle, due (waiting for the sentence's end), video, back (the book asked to play again). */
let step: 'idle' | 'due' | 'video' | 'back' = 'idle';
/** When the step began (Date.now). */
let stepAt = 0;
/** The sound's time at which the book is paused (-1 = no sentence's end found: by `deadline`). */
let pauseAt = -1;
/** When the book is paused at the latest (Date.now). */
let deadline = 0;
/** Whether this refresh is the menu's test (the clock a countdown). */
let testing = false;
/** When the test was asked for and the book is not playing yet (0 = none asked). */
let testAsked = 0;
/** When the book was paused for the refresh (Date.now). */
let pausedAt = 0;
/** When the video began to play (0 = not yet). */
let playedAt = 0;
/** The timer that ends the video's second (0 = none). */
let endTimer = 0;
/** Whether the next "pause" of the video is the reader's own. */
let ourPause = false;

/**
 * Whether the screen is kept on (On unless set Off).
 * @returns 'On' or 'Off'.
 */
export function keepScreen(): string {
  if (on === null) {
    on = true;
    try {
      on = window.localStorage.getItem(KEY) !== 'Off';
    } catch (e) {
      // (no storage: On)
    }
  }
  return on ? 'On' : 'Off';
}

/**
 * Steps the setting (Left / Right on its row) and keeps it.
 * @param by -1 (Off) or 1 (On).
 * @returns the setting now.
 */
export function stepKeepScreen(by: number): string {
  const next = by > 0;
  if (next !== (keepScreen() === 'On')) {
    on = next;
    try {
      window.localStorage.setItem(KEY, next ? 'On' : 'Off');
    } catch (e) {
      // (not kept: this run only)
    }
    log('screen: keep the screen on - ' + (next ? 'On' : 'Off'));
  }
  return keepScreen();
}

/**
 * Where the refresh's video is (zip 21 - the owner, 23:52: "The test
 * shows the background colour change - it's noticable but not a
 * show-stopper"): the TV puts video through its own picture processing,
 * so the page's grey in a video is not the page's grey on the screen.
 * HIDDEN (the default): under the whole page - its background over it,
 * nothing seen; whether the TV still counts it as full-screen playback
 * is the question. SHOWN: under the page's text, over its background
 * (zip 19's, which reset the count on his TV). For the making.
 * @returns 'Hidden' or 'Shown'.
 */
export function refreshVideo(): string {
  if (shown === null) {
    shown = false;
    try {
      shown = window.localStorage.getItem(KEY_SHOWN) === 'Shown';
    } catch (e) {
      // (no storage: Hidden)
    }
  }
  return shown ? 'Shown' : 'Hidden';
}

/**
 * Steps "Refresh video" (Left / Right on its row) and keeps it.
 * @param by -1 (Hidden) or 1 (Shown).
 * @returns the value now.
 */
export function stepRefreshVideo(by: number): string {
  const next = by > 0;
  if (next !== (refreshVideo() === 'Shown')) {
    shown = next;
    try {
      window.localStorage.setItem(KEY_SHOWN, next ? 'Shown' : 'Hidden');
    } catch (e) {
      // (not kept: this run only)
    }
    log('screen: the refresh video - ' + (next ? 'Shown' : 'Hidden'));
  }
  return refreshVideo();
}

/**
 * How long the refresh's video plays (for the making - zip 23: LG resets
 * the count "when a fullscreen video playback starts"; is a start enough?).
 * @returns one of LENGTHS ('1 s' unless set).
 */
export function refreshLength(): string {
  if (lengthAt < 0) {
    lengthAt = 0;
    try {
      const kept = LENGTHS.indexOf(window.localStorage.getItem(KEY_LENGTH) || '');
      lengthAt = kept >= 0 ? kept : 0;
    } catch (e) {
      // (no storage: 1 s)
    }
  }
  return LENGTHS[lengthAt];
}

/**
 * Steps "Refresh length" (Left / Right on its row) and keeps it.
 * @param by -1 (longer) or 1 (shorter).
 * @returns the length now.
 */
export function stepRefreshLength(by: number): string {
  refreshLength();
  const next = Math.max(0, Math.min(LENGTHS.length - 1, lengthAt + (by > 0 ? 1 : -1)));
  if (next !== lengthAt) {
    lengthAt = next;
    try {
      window.localStorage.setItem(KEY_LENGTH, LENGTHS[next]);
    } catch (e) {
      // (not kept: this run only)
    }
    log('screen: the refresh length - ' + LENGTHS[next]);
  }
  return LENGTHS[lengthAt];
}

/**
 * Counts the video's frames as they are shown (requestVideoFrameCallback,
 * Chromium 83 and later - not on Chromium 68: the time alone then), and
 * ends the play at the second when the length is "2 frames".
 * @param v the video.
 */
function countFrames(v: HTMLVideoElement): void {
  const ask = (v as unknown as {requestVideoFrameCallback?: (fn: () => void) => number}).requestVideoFrameCallback;
  if (typeof ask !== 'function') {
    return;
  }
  const mine = refreshNo;
  // One frame shown: counted, the next asked for while the video is this refresh's.
  const shownOne = (): void => {
    if (step !== 'video' || mine !== refreshNo) {
      return;
    }
    frames++;
    if (refreshLength() === '2 frames' && frames >= 2) {
      end('');
      return;
    }
    ask.call(v, shownOne);
  };
  ask.call(v, shownOne);
}

/**
 * The video element, made once with its listeners (muted, the size of
 * the screen; where it lies is refreshVideo's).
 * @returns it.
 */
function element(): HTMLVideoElement {
  if (video) {
    return video;
  }
  const v = document.createElement('video');
  video = v;
  v.className = 'screenvideo';
  v.muted = true;
  v.defaultMuted = true;
  v.setAttribute('muted', '');
  v.setAttribute('playsinline', '');
  v.preload = 'auto';
  v.addEventListener('playing', () => {
    if (step === 'video' && !playedAt) {
      playedAt = Date.now();
      log('screen: the video plays ' + (playedAt - pausedAt) + ' ms after the book paused (' + refreshVideo() + ', ' +
        refreshLength() + ')');
      // (2 frames: ended by their count where they are counted, by the time at the most)
      endTimer = window.setTimeout(() => end(''), LENGTH_MS[LENGTHS.indexOf(refreshLength())]);
    }
  });
  v.addEventListener('pause', () => {
    if (ourPause) {
      ourPause = false;
    } else if (step === 'video') {
      log('screen: the video paused - NOT BY THE READER');
    }
  });
  v.addEventListener('error', () => {
    // (the address taken away says "error" too: not one)
    if (step === 'video') {
      const error = v.error;
      end('the video\'s ERROR code ' + (error ? error.code : '?') +
        (error && error.message ? ' ' + String(error.message).substring(0, 200) : ''));
    }
  });
  return v;
}

/**
 * A refresh is due (28 minutes without a key, or the menu's test): the
 * sentence's end ahead found, the pause timed.
 * @param why for the log.
 */
function due(why: string): void {
  if (!host) {
    return;
  }
  step = 'due';
  stepAt = Date.now();
  const secs = host.nextEnd(SENTENCE_MOST_S);
  if (secs >= 0) {
    pauseAt = host.soundTime() + secs + PAST_END_S;
    // (the sound's clock is the timer; this is in case it stops moving)
    deadline = stepAt + (secs + PAST_END_S + 3) * 1000;
    log('screen: ' + why + ' - the next sentence ends in ' + secs.toFixed(1) + ' s (the sound at ' +
      host.soundTime().toFixed(2) + ' s, the pause at ' + pauseAt.toFixed(2) + ' s)');
  } else {
    pauseAt = -1;
    deadline = stepAt + SENTENCE_MOST_S * 1000;
    log('screen: ' + why + ' - no sentence ends within ' + SENTENCE_MOST_S + ' s: in ' + SENTENCE_MOST_S + ' s');
  }
}

/**
 * The refresh begins: the book paused, the video played.
 */
function begin(): void {
  if (!host) {
    return;
  }
  step = 'video';
  stepAt = Date.now();
  pausedAt = stepAt;
  playedAt = 0;
  frames = 0;
  refreshNo++;
  host.pause();
  const v = element();
  // Shown: the page's bottom-most child (over its background); Hidden: the body's, under the whole page
  const parent = refreshVideo() === 'Shown' ? host.root : document.body;
  if (v.parentNode !== parent) {
    parent.insertBefore(v, parent.firstChild);
  }
  v.style.display = 'block';
  v.src = SRC;
  countFrames(v);
  let promise: Promise<void> | undefined;
  try {
    promise = v.play();
  } catch (e) {
    end('the video would not play - ' + String(e).substring(0, 200));
    return;
  }
  if (promise && typeof promise.then === 'function') {
    promise.then(undefined, (e: unknown) => {
      if (step === 'video') {
        end('the video would not play - ' + String(e).substring(0, 200));
      }
    });
  }
}

/**
 * The refresh's video ends: let go (the TV's player freed) and the book
 * asked to play again.
 * @param why '' when the video played its second, else what went wrong.
 */
function end(why: string): void {
  window.clearTimeout(endTimer);
  endTimer = 0;
  const v = video;
  // the frames the engine says it showed (getVideoPlaybackQuality), and those counted - before the video is let go
  let shownFrames = '';
  if (v && typeof v.getVideoPlaybackQuality === 'function') {
    try {
      const q = v.getVideoPlaybackQuality();
      shownFrames = ', ' + (q.totalVideoFrames - q.droppedVideoFrames) + ' frames shown by the engine\'s count';
    } catch (e) {
      // (not said)
    }
  }
  if (frames) {
    shownFrames += ', ' + frames + ' counted as shown';
  }
  if (v) {
    try {
      if (!v.paused) {
        ourPause = true;
        v.pause();
      }
      v.removeAttribute('src');
      v.load();
    } catch (e) {
      // (it is let go whatever it says)
    }
    v.style.display = 'none';
  }
  // (a refresh that failed is not tried again for another 28 minutes either)
  lastRefresh = Date.now();
  if (why) {
    log('screen: ' + why + ' - the book goes on');
  } else {
    log('screen: the video let go after ' + (Date.now() - playedAt) + ' ms of play' + shownFrames);
  }
  if (host && host.open()) {
    step = 'back';
    stepAt = Date.now();
    host.resume();
  } else {
    idle();
  }
}

/**
 * Back to waiting: the clock shown again.
 */
function idle(): void {
  step = 'idle';
  if (testing && host) {
    host.countdown(null);
  }
  testing = false;
}

/**
 * Asks for a refresh at the next sentence's end now (the page's menu >
 * Test the screen refresh): the clock is a countdown till then. A book
 * not playing is waited for (the page plays it).
 */
export function screenTest(): void {
  if (step !== 'idle') {
    log('screen: the test - a refresh is already under way');
    return;
  }
  testAsked = Date.now();
  log('screen: the test asked for');
}

/**
 * Looks at the time and the book (every 0.1 s and at each change of the
 * page): a refresh due, the pause's moment, the book come back.
 */
export function screenTick(): void {
  if (!host) {
    return;
  }
  const now = Date.now();
  if (step === 'idle') {
    if (testAsked) {
      if (host.playing()) {
        testAsked = 0;
        testing = true;
        due('the test');
      } else if (!host.open() || now - testAsked >= TEST_WAIT_MS) {
        testAsked = 0;
        log('screen: the test - no book played');
      }
    } else if (keepScreen() === 'On' && host.playing() && now - Math.max(lastSeen, lastRefresh) >= DUE_MS) {
      due(Math.floor((now - lastSeen) / 60000) + ' minutes without a key');
    }
  }
  if (step === 'due') {
    if (!host.playing()) {
      // paused or closed: the screen saver as it is
      log('screen: the book paused or closed - no refresh now');
      idle();
    } else if (!testing && now - Math.max(lastSeen, lastRefresh) < DUE_MS) {
      // a key came: not now
      idle();
    } else if ((pauseAt >= 0 && host.soundTime() >= pauseAt) || now >= deadline) {
      begin();
    } else if (testing) {
      const left = pauseAt >= 0 ? pauseAt - host.soundTime() : (deadline - now) / 1000;
      host.countdown('Refresh in ' + Math.max(0, Math.ceil(left)) + ' s');
    }
  }
  if (step === 'video') {
    if (testing) {
      host.countdown('Refreshing');
    }
    if (!playedAt && now - stepAt >= VIDEO_MOST_MS) {
      end('the video did not play in ' + (VIDEO_MOST_MS / 1000) + ' s');
    }
  } else if (step === 'back') {
    if (host.playing()) {
      log('screen: the book plays again - ' + (now - pausedAt) + ' ms after it paused (the gap)');
      idle();
    } else if (!host.open() || now - stepAt >= BACK_MOST_MS) {
      log('screen: the book has not played again ' + Math.round((now - stepAt) / 1000) + ' s after the refresh');
      idle();
    }
  }
}

/**
 * Starts watching: keys and the pointer the page sees, a look every 0.1 s.
 * @param lent what the page lends.
 */
export function startScreenOn(lent: ScreenHost): void {
  host = lent;
  // Something the page saw: the count begins again.
  const seen = (): void => {
    lastSeen = Date.now();
  };
  for (const name of ['keydown', 'mousemove', 'mousedown', 'wheel']) {
    document.addEventListener(name, seen, true);
  }
  window.setInterval(screenTick, LOOK_MS);
}
