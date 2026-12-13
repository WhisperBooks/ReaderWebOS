// ReaderWebOS - epubunum's reader for LG TVs (webOS).
//
// THE BOOK'S SOUND: ReaderVega's Sound, on the page's ONE <audio> element
// (LG: two media elements at once are not supported - notes/webOS.md 5;
// the probe's app/js/sound.js ran this element on the owner's TV: plain
// http /slice plays, a seek takes about a second). A clip in the file
// already loaded is a seek; another file is another address given to the
// same element.
//
// THE TV'S CLOCK MOVES IN 0.2 s STEPS (notes/webOS.md 9a: currentTime and
// timeupdate alike) and a word lasts about 0.3 s: THE TIME TOLD TO THE
// BOOK IS RECKONED BETWEEN THE STEPS - from the moment the element's time
// was last seen to change, by the page's own clock, while it plays - never
// further than one step ahead of what the element says. The element is
// looked at every 25 ms while it plays.
//
// SPEED: any playbackRate but 1 plays NO SOUND on the owner's TV (9b). The
// rate is kept for the book and set on the element as ReaderVega does -
// nothing offers another speed yet.
//
// A /slice ADDRESS HOLDS A PROOF: an address is never logged.

import {log, tidy} from './Log';

/** What the player is doing, for the screen and the book. */
export interface SoundState {
  /** A file is given to the player. */
  loaded: boolean;
  /** It plays (it is not paused - its first sound may still be on its way). */
  playing: boolean;
  /** Where it is, seconds (reckoned between the element's steps while it plays). */
  time: number;
  /** How long it is, seconds (0 = not known yet). */
  duration: number;
  /** The speed. */
  rate: number;
  /** The time is where it was asked to be (false between a load and its first seek). */
  settled: boolean;
  /** It came to its end. */
  ended: boolean;
  /** Its time is moving: sound is coming (false from a load or a seek until the element's time first moves on). */
  moving: boolean;
}

/** Told at every change of the sound's state. */
export type SoundListener = (state: SoundState) => void;

/** A seek not seen in currentTime by then is taken as done anyway, ms. */
const SETTLE_MS = 8000;
/** The element is looked at this often while it plays, ms. */
const LOOK_MS = 25;
/** The reckoned time goes no further past the element's own than this, s (its step is 0.2 s). */
const AHEAD_MOST = 0.25;

/** The state when there is no file. */
const NONE: SoundState = {
  loaded: false, playing: false, time: 0, duration: 0, rate: 1, settled: true, ended: false, moving: false
};

/** The book's sound. */
export class Sound {
  /** The one element (made at the first use, kept until the other kind is asked for). */
  private audio: HTMLMediaElement | null = null;
  /** The kind of element: false an <audio>, true a <video> the size of the screen behind the page (Awake.ts's test). */
  private video = false;
  /** The address given to it ('' when none). */
  private address = '';
  /** A time to go to once the file has its metadata (-1 = none). */
  private pendingSeek = -1;
  /** When the pending seek was asked (ms) - settled anyway after SETTLE_MS. */
  private pendingSince = 0;
  /** The file has its metadata (a seek can be made now). */
  private ready = false;
  /** Play once the metadata has come and the seek is set - never before, or the file's start is heard first. */
  private playWhenReady = false;
  /** The element's time as last seen, s. */
  private seenTime = 0;
  /** When it was seen to change to that (the page's clock, ms). */
  private seenAt = 0;
  /** The element's time has moved on since the last load or seek. */
  private moving = false;
  /** When the address was given (ms), for the log's "first sound". */
  private began = 0;
  /** Whether the first sound of this address was said. */
  private saidFirst = false;
  /** The timer that looks at the element while it plays (0 = none). */
  private timer = 0;
  /** Who is told. */
  private listeners: SoundListener[] = [];
  /** The state, replaced at every change. */
  private state: SoundState = NONE;
  /** Told when the player cannot play what it was given (in words; no address in them). */
  onError: (words: string) => void = () => undefined;

  /**
   * Listens (told the state at once).
   * @param listener told at every change.
   */
  listen(listener: SoundListener): void {
    this.listeners.push(listener);
    listener(this.state);
  }

  /** The address loaded ('' = none). */
  get url(): string {
    return this.address;
  }

  /** The state now. */
  get current(): SoundState {
    return this.state;
  }

  /**
   * Replaces the state and tells the listeners.
   * @param next the new state.
   */
  private set(next: SoundState): void {
    this.state = next;
    this.listeners.forEach((l) => l(next));
  }

  /**
   * The element, made at its first use with its listeners.
   * @returns it.
   */
  private element(): HTMLMediaElement {
    if (this.audio) {
      return this.audio;
    }
    const audio: HTMLMediaElement = document.createElement(this.video ? 'video' : 'audio');
    this.audio = audio;
    audio.preload = 'auto';
    if (this.video) {
      // the size of the screen, under everything (the page is drawn over it)
      audio.className = 'soundvideo';
      document.body.insertBefore(audio, document.body.firstChild);
    } else {
      document.body.appendChild(audio);
    }
    log('sound: the player is a <' + (this.video ? 'video' : 'audio') + '> element');
    // Listens to this element - for as long as it is the one in use (an element let go says things too).
    const on = (name: string, heard: () => void): void => {
      audio.addEventListener(name, () => {
        if (this.audio === audio) {
          heard();
        }
      });
    };
    // Two decimals of a time.
    const at = (): string => (Number(audio.currentTime) || 0).toFixed(2);
    on('loadedmetadata', () => {
      log('sound: its index is here after ' + (Date.now() - this.began) + ' ms - ' +
        (Number(audio.duration) || 0).toFixed(0) + ' s of sound');
      this.seekNow();
    });
    for (const name of ['loadedmetadata', 'playing', 'pause', 'seeked', 'ended', 'timeupdate']) {
      on(name, () => this.update());
    }
    on('seeking', () => {
      this.moving = false;
    });
    on('playing', () => {
      if (!this.saidFirst) {
        this.saidFirst = true;
        log('sound: the first sound ' + (Date.now() - this.began) + ' ms after its address was given, at ' + at() + ' s');
      } else {
        log('sound: the player plays at ' + at() + ' s');
      }
      this.watch(true);
    });
    on('pause', () => {
      log('sound: the player paused at ' + at() + ' s');
      this.watch(false);
    });
    for (const name of ['ended', 'waiting', 'stalled']) {
      on(name, () => {
        if (this.address) {
          log('sound: ' + name + ' at ' + at() + ' s');
        }
      });
    }
    on('error', () => {
      // (an element whose address was taken away says "error" too: not one)
      if (!this.address) {
        return;
      }
      const error = audio.error;
      const words = 'code ' + (error ? error.code : '?') + (error && error.message ? ' ' + tidy(error.message) : '');
      log('sound: ERROR ' + words + ' at ' + at() + ' s');
      this.watch(false);
      this.onError(words);
    });
    return audio;
  }

  /**
   * Looks at the element every LOOK_MS while it plays - or stops looking.
   * @param on whether it plays.
   */
  private watch(on: boolean): void {
    window.clearInterval(this.timer);
    this.timer = on ? window.setInterval(() => this.update(), LOOK_MS) : 0;
  }

  /**
   * The element's state taken: its time reckoned between its steps while
   * it plays, the pending seek settled when the time is there.
   */
  private update(): void {
    const audio = this.audio;
    if (!audio || !this.address) {
      return;
    }
    const now = performance.now();
    const own = Number(audio.currentTime) || 0;
    const plays = !audio.paused && !audio.ended;
    if (own !== this.seenTime) {
      // its time has changed: this moment is that time (a jump - a seek - is no moving on)
      if (own > this.seenTime && own - this.seenTime < 1 && plays) {
        this.moving = true;
      }
      this.seenTime = own;
      this.seenAt = now;
    }
    let time = own;
    if (plays && this.moving) {
      time = own + Math.min(AHEAD_MOST, Math.max(0, (now - this.seenAt) / 1000) * (Number(audio.playbackRate) || 1));
    }
    let settled = this.pendingSeek < 0;
    if (!settled && (Math.abs(own - this.pendingSeek) < 1.5 || Date.now() - this.pendingSince > SETTLE_MS)) {
      this.pendingSeek = -1;
      settled = true;
    }
    this.set({
      loaded: true,
      playing: !audio.paused,
      time: time,
      duration: Number(audio.duration) || 0,
      rate: this.state.rate,
      settled: settled,
      ended: Boolean(audio.ended),
      moving: this.moving && plays
    });
  }

  /**
   * The metadata is here: the pending seek made, then - asked for - played.
   */
  private seekNow(): void {
    const audio = this.audio;
    if (!audio || !this.address) {
      return;
    }
    this.ready = true;
    if (this.pendingSeek >= 0) {
      log('sound: to ' + this.pendingSeek.toFixed(2) + ' s');
      try {
        audio.currentTime = this.pendingSeek;
      } catch (e) {
        log('sound: seek - ' + tidy(String(e)));
      }
    }
    if (this.playWhenReady) {
      this.playWhenReady = false;
      this.start();
    }
  }

  /**
   * Has the element play (a refusal is the log's and the page's).
   */
  private start(): void {
    const audio = this.audio;
    if (!audio) {
      return;
    }
    try {
      const asked = audio.play();
      if (asked && typeof asked.catch === 'function') {
        asked.catch((e) => {
          // (a pause or another address before it began is not a refusal)
          if (e && e.name === 'AbortError') {
            return;
          }
          log('sound: play refused - ' + tidy(String(e)));
          this.onError('the player refused to play (' + tidy(String(e && e.name)) + ')');
        });
      }
    } catch (e) {
      log('sound: play - ' + tidy(String(e)));
    }
  }

  /**
   * Plays an address from a time: a seek when it is the one loaded, else
   * the address given to the element.
   * @param url the address (BookManager's /slice).
   * @param at seconds into it.
   * @param rate the speed.
   */
  async playFrom(url: string, at: number, rate: number): Promise<void> {
    const audio = this.audio;
    if (audio && url === this.address) {
      try {
        this.pendingSeek = at;
        this.pendingSince = Date.now();
        this.moving = false;
        this.set({...this.state, ended: false, settled: false, moving: false});
        if (this.ready) {
          audio.currentTime = at;
          if (audio.paused) {
            this.start();
          }
        } else {
          // the metadata not here yet: played by seekNow, after its seek
          this.playWhenReady = true;
        }
        this.setRate(rate);
      } catch (e) {
        log('sound: seek - ' + tidy(String(e)));
      }
      return;
    }
    this.load(url, at, rate, true);
  }

  /**
   * Loads an address and seeks it to a time, without playing - at a book's
   * open, so that Play then starts at once.
   * @param url the address.
   * @param at seconds into it.
   * @param rate the speed.
   */
  async prepare(url: string, at: number, rate: number): Promise<void> {
    if (this.audio && url === this.address) {
      return;
    }
    log('sound: prepared at ' + at.toFixed(2) + ' s');
    this.load(url, at, rate, false);
  }

  /**
   * Gives the element an address, sought to a time once it has its metadata.
   * @param url the address.
   * @param at seconds into it.
   * @param rate the speed.
   * @param play play once it is there (else wait for playFrom).
   */
  private load(url: string, at: number, rate: number, play: boolean): void {
    const audio = this.element();
    this.watch(false);
    this.address = url;
    this.ready = false;
    this.moving = false;
    this.saidFirst = false;
    this.began = Date.now();
    this.seenTime = 0;
    this.seenAt = performance.now();
    this.pendingSeek = at > 0.05 ? at : -1;
    this.pendingSince = Date.now();
    this.set({...NONE, rate: this.state.rate, loaded: true, settled: this.pendingSeek < 0});
    // never autoplay: the start of the file would be heard before the seek - seekNow plays
    audio.autoplay = false;
    this.playWhenReady = play;
    audio.src = url;
    audio.load();
    this.setRate(rate);
  }

  /**
   * The kind of element the sound is played by, from the next address on:
   * the one there is let go when it is the other kind (ONE media element
   * at any time). Asked for while nothing is loaded.
   * @param video true = a <video> the size of the screen, false = an <audio>.
   */
  useVideo(video: boolean): void {
    if (video === this.video) {
      return;
    }
    this.video = video;
    const old = this.audio;
    if (old) {
      this.audio = null;
      try {
        old.pause();
        old.removeAttribute('src');
        old.load();
      } catch (e) {
        // (it is let go whatever it says)
      }
      if (old.parentNode) {
        old.parentNode.removeChild(old);
      }
    }
  }

  /** Pauses. */
  pause(): void {
    const audio = this.audio;
    this.playWhenReady = false;
    if (audio && !audio.paused) {
      audio.pause();
    }
  }

  /**
   * The speed (on the owner's TV any but 1 is silent - nothing asks for another yet).
   * @param rate the speed.
   */
  setRate(rate: number): void {
    this.set({...this.state, rate: rate});
    if (this.audio) {
      try {
        this.audio.playbackRate = rate;
      } catch (e) {
        log('sound: rate - ' + tidy(String(e)));
      }
    }
  }

  /** Stops and takes the address away from the element. */
  async stop(): Promise<void> {
    const audio = this.audio;
    const had = this.address !== '';
    this.address = '';
    this.pendingSeek = -1;
    this.ready = false;
    this.playWhenReady = false;
    this.moving = false;
    this.watch(false);
    this.set({...NONE, rate: this.state.rate});
    if (!audio || !had) {
      return;
    }
    try {
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
    } catch (e) {
      log('sound: stop - ' + tidy(String(e)));
    }
  }
}
