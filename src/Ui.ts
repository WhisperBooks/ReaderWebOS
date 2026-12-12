// ReaderWebOS - epubunum's reader for LG TVs (webOS).
//
// What every screen and box of the reader is made of: LAYERS, the last
// opened on top and taking the keys, each with rows of items that are
// chosen BY THE REMOTE'S ARROWS AND OK OR BY ITS POINTER (seen on the
// owner's TV: arrows 37 - 40, OK 13, Back 461; the pointer's hover, click
// and wheel as a mouse's; showing and hiding it also come as "keys" 1536
// and 1537, which are not keys).
//
// A held OK or Back is one press; held arrows repeat.

/** The remote's keys (and a computer keyboard's stand-ins). */
export const KEY = {LEFT: 37, UP: 38, RIGHT: 39, DOWN: 40, OK: 13, BACK: 461, ESC: 27, BACKSPACE: 8,
  // 33 came from the owner's remote (which button: not known); 34 is taken to be its pair - not seen yet
  PAGE_UP: 33, PAGE_DOWN: 34};

/** Something on a layer that can be chosen - or, without `run`, only shown. */
export interface Item {
  /** What it is, to find it again when its layer is drawn anew. */
  key: string;
  /** Its element. */
  el: HTMLElement;
  /** What OK or a click on it does (none = it cannot be chosen). */
  run?: () => void;
}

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
      if (was && item.key === was.key && item.run) {
        this.r = r;
        this.c = c;
        kept = true;
      }
      if (item.run) {
        item.el.onmouseenter = () => this.choose(r, c);
        item.el.onclick = () => {
          this.choose(r, c);
          this.press();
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
    this.rows.forEach((row, r) => row.forEach((item, c) => {
      const on = r === this.r && c === this.c && !!item.run;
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
      this.r = r;
      this.c = c;
      this.show();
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
   * an item to choose (the nearest place in it), left and right within
   * the row.
   * @param dr rows, down positive.
   * @param dc places, right positive.
   * @returns whether it moved.
   */
  move(dr: number, dc: number): boolean {
    if (dc) {
      const row = this.rows[this.r] || [];
      for (let c = this.c + dc; c >= 0 && c < row.length; c += dc) {
        if (row[c].run) {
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
      if (best >= 0) {
        this.choose(r, best);
        return true;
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
  document.addEventListener('keydown', (e) => {
    const code = e.keyCode;
    const layer = layers[layers.length - 1];
    // the pointer shown and hidden: not keys
    if (code === 1536 || code === 1537 || !layer) {
      return;
    }
    onAny(code, e);
    let taken = true;
    if (layer.onKey && layer.onKey(code, e)) {
      // (the layer's own)
    } else if (code === KEY.UP) {
      layer.move(-1, 0);
    } else if (code === KEY.DOWN) {
      layer.move(1, 0);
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
