// ReaderWebOS - epubunum's reader for LG TVs (webOS).
//
// A box to type digits in - a pairing's code, an address: its own keys on
// the screen (the arrows and OK, or the pointer), and a remote's or a
// keyboard's number keys where there are any. The readers' own box: no
// system keyboard, no system dialog (ui-design 5).

import {log} from './Log';
import {closeLayer, Item, KEY, Layer, make, openLayer} from './Ui';

/** How a pad is asked for. */
export interface PadAsk {
  /** The box's title. */
  title: string;
  /** Its name in the log ("pair", "log"). */
  name: string;
  /** What is wanted, a line or two. */
  hint: string;
  /** True = an address ('.' and ':' too), false = digits only. */
  address: boolean;
  /** The most characters. */
  most: number;
  /** What it begins with. */
  start: string;
  /** Given what was typed at OK: '' = done (the box closes), else why not (shown, the box stays). */
  submit(text: string): Promise<string>;
  /** Told when the box closes: true = by OK and done, false = cancelled. */
  closed(done: boolean): void;
}

/** The keys, three a row. */
const KEYS = [['1', '2', '3'], ['4', '5', '6'], ['7', '8', '9'], ['.', '0', ':'], ['Del', 'OK', 'Cancel']];

/**
 * Opens a pad.
 * @param ask what is asked.
 * @returns the layer, for whoever must close it from outside.
 */
export function openPad(ask: PadAsk): Layer {
  const layer = new Layer('shade');
  const box = make('div', 'box pad');
  const field = make('div', 'padfield');
  const said = make('div', 'padsaid');
  const keys = make('div', 'padkeys');
  let text = ask.start.substring(0, ask.most);
  let busy = false;

  // Shows what is typed.
  const show = (): void => {
    field.textContent = text + '_';
  };

  // Closes the box and tells who asked.
  const close = (done: boolean): void => {
    if (!done) {
      log(ask.name + ': the pad closed with nothing sent (' + text.length + ' typed)');
    }
    closeLayer(layer);
    ask.closed(done);
  };

  // One of the pad's keys.
  const press = (key: string): void => {
    if (busy) {
      return;
    }
    if (key === 'Cancel') {
      close(false);
    } else if (key === 'OK') {
      busy = true;
      said.textContent = '';
      void ask.submit(text).then((why) => {
        busy = false;
        if (!why) {
          close(true);
          return;
        }
        said.textContent = why;
        log(ask.name + ': the pad says "' + why + '"');
        // a code is typed anew; an address stays to be put right
        if (!ask.address) {
          text = '';
          layer.chooseKey('1');
        }
        show();
      });
    } else if (key === 'Del') {
      text = text.substring(0, text.length - 1);
      show();
    } else if (text.length < ask.most) {
      // (what was said of the last try is over once typing begins again)
      said.textContent = '';
      text += key;
      show();
      // (all its characters typed: OK is the next press)
      if (text.length === ask.most) {
        layer.chooseKey('OK');
      }
    }
  };

  box.appendChild(make('div', 'boxtitle', ask.title));
  box.appendChild(make('div', 'boxhint', ask.hint));
  box.appendChild(field);
  box.appendChild(said);
  const rows: Item[][] = KEYS.map((row) => row.map((key): Item => {
    const usable = ask.address || (key !== '.' && key !== ':');
    const el = make('div', 'padkey' + (usable ? '' : ' none'), usable ? key : '');
    keys.appendChild(el);
    return usable ? {key: key, el: el, run: () => press(key)} : {key: key, el: el};
  }));
  box.appendChild(keys);
  box.appendChild(make('div', 'boxfoot', 'The arrows and OK, the pointer, or number keys.  Back cancels.'));
  layer.root.appendChild(box);
  layer.onBack = () => close(false);
  layer.onKey = (code: number): boolean => {
    if (code >= 48 && code <= 57) {
      press(String(code - 48));
    } else if (code >= 96 && code <= 105) {
      press(String(code - 96));
    } else if ((code === 190 || code === 110) && ask.address) {
      press('.');
    } else if (code === 186 && ask.address) {
      press(':');
    } else if (code === KEY.BACKSPACE) {
      press('Del');
    } else {
      return false;
    }
    return true;
  };
  layer.setRows(rows);
  layer.chooseKey(text.length >= ask.most ? 'OK' : '1');
  show();
  openLayer(layer);
  log(ask.name + ': the pad is open - "' + ask.title + '"');
  return layer;
}
