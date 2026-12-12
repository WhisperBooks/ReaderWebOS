// ReaderWebOS - epubunum's reader for LG TVs (webOS).
//
// The library's menu - what there is of it so far: the log sent to a
// computer (LogSend.ts), the probe, Exit. (Back never leaves
// the reader; this menu's Exit does - the readers' rule.)

import {log} from './Log';
import {logGoesTo, sendLogTo} from './LogSend';
import {openPad} from './PadBox';
import {load} from './Store';
import {closeLayer, Item, Layer, make, openLayer} from './Ui';
import {VERSION} from './Version';

/**
 * Asks for the computer's address (the last one is there to take) and
 * begins sending it the log.
 */
function sendLog(): void {
  const start = load().logHost;
  const pad = openPad({
    title: 'Send the log to a computer',
    hint: 'On the computer, in the repository:  npm run log  - it prints the address to type here.  The log then ' +
      'goes there by itself, now and at every start.',
    address: true,
    most: 21,
    start: start,
    submit: (text: string): Promise<string> => sendLogTo(text, true),
    closed: () => undefined
  });
  if (start) {
    pad.chooseKey('OK');
  }
}

/**
 * Opens the menu.
 */
export function openMenu(): void {
  const menu = new Layer('shade');
  const box = make('div', 'box');
  const list = make('div', 'rows');
  const rows: Item[][] = [];
  // A row of the menu: its label, its value, what it does (none = it only says something).
  const add = (label: string, value: string, run?: () => void): void => {
    const el = make('div', 'row' + (run ? '' : ' dim'));
    if (value) {
      el.appendChild(make('span', 'value', value));
    }
    el.appendChild(document.createTextNode(label));
    list.appendChild(el);
    rows.push([{key: label, el: el, run: run}]);
  };
  add('Send the log to a computer', logGoesTo() ? 'going to ' + logGoesTo() : '', () => {
    closeLayer(menu);
    sendLog();
  });
  add('The probe', 'what this TV is and does', () => {
    log('menu: to the probe');
    window.location.href = 'probe.html';
  });
  add('epubunum', 'version ' + VERSION);
  add('Exit', '', () => {
    log('menu: Exit');
    window.close();
  });
  box.appendChild(make('div', 'boxtitle', 'Menu'));
  box.appendChild(list);
  menu.root.appendChild(box);
  menu.onBack = () => closeLayer(menu);
  menu.setRows(rows);
  openLayer(menu);
}
