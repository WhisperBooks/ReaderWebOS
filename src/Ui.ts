// ReaderWebOS - epubunum's reader for LG TVs (webOS).
//
// What every screen and box of the reader is made of: LAYERS, the last
// opened on top and taking the keys, each with rows of items that are
// chosen BY THE REMOTE'S ARROWS AND OK OR BY ITS POINTER (seen on the
// owner's TV: arrows 37 - 40, OK 13, Back 461; the pointer's hover, click
// and wheel as a mouse's; showing and hiding it also come as "keys" 1536
// and 1537, which are not keys).
//
// A held OK or Back is one press; held arrows repeat. Where an item has
// a HOLD of its own (a book in the library: its menu - ui-design-1 3.12,
// "A TV: OK held on a cover opens its menu, OK opens the book"), OK acts
// when the key comes UP, and after HOLD_MS down it is the hold instead.
// (What a held key sends on LG's remote is not known yet: the hold waits
// for the key's "up", not for repeats.)

/** The remote's keys (and a computer keyboard's stand-ins). */
export const KEY = {LEFT: 37, UP: 38, RIGHT: 39, DOWN: 40, OK: 13, BACK: 461, ESC: 27, BACKSPACE: 8,
  // 33 came from the owner's remote (which button: not known); 34 is taken to be its pair - not seen yet
  PAGE_UP: 33, PAGE_DOWN: 34,
  // a conventional remote's (LG's page - notes/webOS.md 3; none seen: the owner's Magic Remote has none), and
  // the web's own code for a keyboard's or a headset's Play / Pause key
  PLAY: 415, PAUSE: 19, STOP: 413, PLAY_PAUSE: 179};

/** Something on a layer that can be chosen - or, without `run`, only shown. */
export interface Item {
  /** What it is, to find it again when its layer is drawn anew. */
  key: string;
  /** Its element. */
  el: HTMLElement;
  /** What OK or a click on it does (none = it cannot be chosen). */
  run?: () => void;
  /** What OK HELD on it, or the pointer's button held, does (none = a hold is a press). */
  hold?: () => void;
}

/** How long OK or the pointer's button is down before it is a hold, ms. */
const HOLD_MS = 600;

/**
 * An element.
 * @param tag its tag.
 * @param className its class ('' = none).
 * @param text its text ('' = none).
 * @returns the element.
 */
export function make(tag: string, className: string, text?: string): HTMLElement {
  const el = document.createElement(tag);
  if (className) {
    el.className = className;
  }
  if (text) {
    el.textContent = text;
  }
  return el;
}

/** A screen or a box: its element, its rows of items, which one is chosen. */
export class Layer {
  /** Its element, put into the page while it is open. */
  root: HTMLElement;
  /** Its rows of items. */
  rows: Item[][] = [];
  /** The chosen item's row. */
  r = 0;
  /** The chosen item's place in its row. */
  c = 0;
  /** What Back does (null = nothing: the first screen stays). */
  onBack: (() => void) | null = null;
  /** Given each key first; true = taken. */
  onKey: ((code: number, e: KeyboardEvent) => boolean) | null = null;
  /** Given the pointer's wheel (down positive). */
  onWheel: ((down: boolean) => void) | null = null;
  /** Told when the layer has been closed, however it was. */
  onClosed: (() => void) | null = null;
  /** Told when the choice has moved to another item. */
  onChoice: (() => void) | null = null;
  /** Whether Up on the first row goes to the last and Down on the last to the first (a menu's, zip 33). */
  wrap = false;

  /**
   * Makes a layer.
   * @param className its element's class.
   */
  constructor(className: string) {
    this.root = make('div', className);
  }

  /**
   * The chosen item.
   * @returns it, or null when the layer has none.
   */
  chosen(): Item | null {
    const row = this.rows[this.r];
    return row && row[this.c] ? row[this.c] : null;
  }

  /**
   * Gives the layer its rows (drawn anew): the choice stays on the item
   * of the same key, else on the nearest that can be chosen; the pointer
   * is listened for on each.
   * @param rows the rows.
   */
  setRows(rows: Item[][]): void {
    const was = this.chosen();
    this.rows = rows;
    let kept = false;
    rows.forEach((row, r) => row.forEach((item, c) => {
      // (its first place, an item in more than one)
      if (!kept && was && item.key === was.key && item.run) {
        this.r = r;
        this.c = c;
        kept = true;
      }
      if (item.run) {
        // (the pointer's button held: the item's hold, and the click that follows is not a press)
        let timer = 0;
        let held = false;
        item.el.onmouseenter = () => this.choose(r, c);
        item.el.onmousedown = () => {
          held = false;
          if (item.hold) {
            timer = window.setTimeout(() => {
              held = true;
              this.choose(r, c);
              (item.hold as () => void)();
            }, HOLD_MS);
          }
        };
        item.el.onmouseleave = () => window.clearTimeout(timer);
        item.el.onclick = () => {
          window.clearTimeout(timer);
          if (!held) {
            this.choose(r, c);
            this.press();
          }
        };
      }
    }));
    if (!kept) {
      this.nearest();
    }
    this.show();
  }

  /**
   * Puts the choice on the first item that can be chosen at or after
   * where it stands (else before it).
   */
  private nearest(): void {
    const flat: [number, number][] = [];
    this.rows.forEach((row, r) => row.forEach((item, c) => {
      if (item.run) {
        flat.push([r, c]);
      }
    }));
    if (!flat.length) {
      this.r = 0;
      this.c = 0;
      return;
    }
    const at = flat.filter((p) => p[0] > this.r || (p[0] === this.r && p[1] >= this.c))[0] || flat[flat.length - 1];
    this.r = at[0];
    this.c = at[1];
  }

  /**
   * Marks the chosen item's element (class "focus") and no other.
   */
  private show(): void {
    // (by the item, not its place: an item in more than one place - the library's larger cover - framed once)
    const chosen = this.chosen();
    this.rows.forEach((row) => row.forEach((item) => {
      const on = item === chosen && !!item.run;
      if (item.el.classList.contains('focus') !== on) {
        item.el.classList.toggle('focus', on);
      }
    }));
  }

  /**
   * Chooses an item, when it can be chosen.
   * @param r its row.
   * @param c its place in the row.
   */
  choose(r: number, c: number): void {
    const row = this.rows[r];
    if (row && row[c] && row[c].run) {
      const moved = this.r !== r || this.c !== c;
      this.r = r;
      this.c = c;
      this.show();
      if (moved && this.onChoice) {
        this.onChoice();
      }
    }
  }

  /**
   * Chooses the item of a key.
   * @param key the key.
   * @returns whether it was found.
   */
  chooseKey(key: string): boolean {
    for (let r = 0; r < this.rows.length; r++) {
      for (let c = 0; c < this.rows[r].length; c++) {
        if (this.rows[r][c].key === key && this.rows[r][c].run) {
          this.choose(r, c);
          return true;
        }
      }
    }
    return false;
  }

  /**
   * Moves the choice by the arrows: up and down to the next row that has
   * an item to choose (the nearest place in it; a layer that wraps goes
   * round from the last to the first and back), left and right within
   * the row.
   * @param dr rows, down positive.
   * @param dc places, right positive.
   * @param held whether it is a held key's repeat (one does not wrap: a list held down stops at its end).
   * @returns whether it moved.
   */
  move(dr: number, dc: number, held = false): boolean {
    // (an item in more than one place - the library's larger cover, zip 29: its other places are passed over)
    const now = this.chosen();
    if (dc) {
      const row = this.rows[this.r] || [];
      for (let c = this.c + dc; c >= 0 && c < row.length; c += dc) {
        if (row[c].run && row[c] !== now) {
          this.choose(this.r, c);
          return true;
        }
      }
      return false;
    }
    for (let r = this.r + dr; r >= 0 && r < this.rows.length; r += dr) {
      const row = this.rows[r];
      let best = -1;
      row.forEach((item, c) => {
        if (item.run && (best < 0 || Math.abs(c - this.c) < Math.abs(best - this.c))) {
          best = c;
        }
      });
      if (best >= 0 && row[best] !== now) {
        this.choose(r, best);
        return true;
      }
    }
    // (a menu wraps round: past its last row to its first, above its first to its last - the owner, 2026-12-14
    // 17:25: "The menus should wrap around"); a fresh press only - a key held stops at the end)
    if (this.wrap && !held) {
      for (let r = dr > 0 ? 0 : this.rows.length - 1; r !== this.r; r += dr) {
        const row = this.rows[r];
        for (let c = 0; c < row.length; c++) {
          if (row[c].run && row[c] !== now) {
            this.choose(r, c);
            return true;
          }
        }
      }
    }
    return false;
  }

  /**
   * Does the chosen item.
   */
  press(): void {
    const item = this.chosen();
    if (item && item.run) {
      item.run();
    }
  }
}

/** The layers open, the last on top. */
const layers: Layer[] = [];

/**
 * Opens a layer on top of the others.
 * @param layer the layer.
 */
export function openLayer(layer: Layer): void {
  layers.push(layer);
  document.body.appendChild(layer.root);
  mark();
}

/**
 * Marks every layer but the top one "under": a box under another is not
 * drawn (a menu behind its submenu), so one box shows at a time.
 */
function mark(): void {
  layers.forEach((layer, i) => {
    const under = i < layers.length - 1;
    if (layer.root.classList.contains('under') !== under) {
      layer.root.classList.toggle('under', under);
    }
  });
}

/**
 * Closes a layer (and any opened over it).
 * @param layer the layer.
 */
export function closeLayer(layer: Layer): void {
  const at = layers.indexOf(layer);
  if (at < 0) {
    return;
  }
  for (const gone of layers.splice(at)) {
    if (gone.root.parentNode) {
      gone.root.parentNode.removeChild(gone.root);
    }
    if (gone.onClosed) {
      gone.onClosed();
    }
  }
  mark();
}

/**
 * Closes every layer over one (the boxes over the library).
 * @param layer the layer that stays, on top.
 */
export function closeOver(layer: Layer): void {
  const at = layers.indexOf(layer);
  if (at >= 0 && at < layers.length - 1) {
    closeLayer(layers[at + 1]);
  }
}

/**
 * Whether a layer is the one on top.
 * @param layer the layer.
 * @returns the answer.
 */
export function onTop(layer: Layer): boolean {
  return layers[layers.length - 1] === layer;
}

/**
 * Listens for the remote: the keys go to the layer on top.
 * @param onAny told of every key that came (its code), for the log.
 */
export function listenForKeys(onAny: (code: number, e: KeyboardEvent) => void): void {
  // OK down on an item that has a hold: what it is waits for the key to come up, or for HOLD_MS
  let waiting: {layer: Layer; item: Item; timer: number} | null = null;
  // Ends the wait; true = there was one for the layer on top.
  const settle = (): boolean => {
    const was = waiting;
    waiting = null;
    if (!was) {
      return false;
    }
    window.clearTimeout(was.timer);
    // (the same item BY ITS KEY: the library draws its rows anew as each cover comes - new Item objects - and a
    // hold begun on one was lost, OK held opening nothing while covers were coming: the owner, 21:44, zip 42)
    const now = was.layer.chosen();
    return layers[layers.length - 1] === was.layer && !!now && now.key === was.item.key;
  };
  document.addEventListener('keyup', (e) => {
    // OK up before HOLD_MS: a press
    if (e.keyCode === KEY.OK && waiting) {
      const layer = waiting.layer;
      if (settle()) {
        layer.press();
      }
      e.preventDefault();
    }
  });
  document.addEventListener('keydown', (e) => {
    const code = e.keyCode;
    const layer = layers[layers.length - 1];
    // the pointer shown and hidden: not keys
    if (code === 1536 || code === 1537 || !layer) {
      return;
    }
    onAny(code, e);
    if (code === KEY.OK && waiting) {
      // (the held key's own repeats)
      e.preventDefault();
      return;
    }
    settle();
    const item = layer.chosen();
    if (code === KEY.OK && !e.repeat && item && item.hold && !(layer.onKey && layer.onKey(code, e))) {
      const mine = {
        layer: layer, item: item, timer: window.setTimeout(() => {
          if (waiting === mine && settle()) {
            // (the item as it is now - drawn anew meanwhile, maybe)
            const now = layer.chosen();
            const hold = (now && now.hold) || item.hold;
            (hold as () => void)();
          }
        }, HOLD_MS)
      };
      waiting = mine;
      e.preventDefault();
      return;
    }
    let taken = true;
    if (layer.onKey && layer.onKey(code, e)) {
      // (the layer's own)
    } else if (code === KEY.UP) {
      layer.move(-1, 0, e.repeat);
    } else if (code === KEY.DOWN) {
      layer.move(1, 0, e.repeat);
    } else if (code === KEY.LEFT) {
      layer.move(0, -1);
    } else if (code === KEY.RIGHT) {
      layer.move(0, 1);
    } else if (code === KEY.OK) {
      if (!e.repeat) {
        layer.press();
      }
    } else if (code === KEY.BACK || code === KEY.ESC || code === KEY.BACKSPACE) {
      if (!e.repeat && layer.onBack) {
        layer.onBack();
      }
    } else {
      taken = false;
    }
    if (taken) {
      e.preventDefault();
    }
  });
  document.addEventListener('wheel', (e) => {
    const layer = layers[layers.length - 1];
    if (layer && layer.onWheel) {
      layer.onWheel(e.deltaY > 0);
    }
  });
}
