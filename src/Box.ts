// ReaderWebOS - epubunum's reader for LG TVs (webOS).
//
// A box that says something and offers a few answers - the readers' own
// box for every question (no system dialog, ever: ui-design 5).

import {closeLayer, Item, Layer, make, openLayer} from './Ui';

/** An answer the box offers. */
export interface Choice {
  /** Its words. */
  label: string;
  /** What choosing it does, after the box has closed (none = it only closes the box). */
  run?: () => void;
}

/**
 * Opens a box: a title, a text, its answers one under the other. Back
 * closes it as its LAST answer does.
 * @param title the title.
 * @param text what it says.
 * @param choices its answers, the first chosen at the start.
 * @returns the layer.
 */
export function openBox(title: string, text: string, choices: Choice[]): Layer {
  const layer = new Layer('shade');
  layer.wrap = true;
  const box = make('div', 'box');
  const list = make('div', 'rows');
  // Closes the box, then does an answer.
  const choose = (choice: Choice): void => {
    closeLayer(layer);
    if (choice.run) {
      choice.run();
    }
  };
  const rows: Item[][] = choices.map((choice): Item[] => {
    const el = make('div', 'row', choice.label);
    list.appendChild(el);
    return [{key: choice.label, el: el, run: () => choose(choice)}];
  });
  box.appendChild(make('div', 'boxtitle', title));
  box.appendChild(make('div', 'boxtext', text));
  box.appendChild(list);
  layer.root.appendChild(box);
  layer.onBack = () => choose(choices[choices.length - 1]);
  layer.setRows(rows);
  openLayer(layer);
  return layer;
}
