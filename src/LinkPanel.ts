// ReaderWebOS - epubunum's reader for LG TVs (webOS).
//
// THE LINK PANEL, "Private library" (Epubunum's notes/ui-design-3.md 5): a
// row per BookManager, its state the row's value; "Look on this network";
// Done. No body text. A BookManager not paired, chosen: "Pair with <name>"
// - a web page cannot be asked by BookManager, so the reader asks it for a
// code (Link-protocol 6a) and the code it shows is typed here. Paired, the
// panel closes by itself and its books are the library.

import {openBox} from './Box';
import {log} from './Log';
import {openPad} from './PadBox';
import {askAgain, canLook, onServersChanged, pairAsk, pairConfirm, Server, shownName, startLook, stateWords,
  stopLook, theLook, theServers} from './Servers';
import {closeLayer, Item, Layer, make, onTop, openLayer} from './Ui';

/** The panel while it is open. */
let panel: Layer | null = null;
/** Closes every box over the library (the library's to say: it knows its layer). */
let closeBoxes: () => void = () => undefined;

/**
 * Names what closes every box over the library.
 * @param fn it.
 */
export function onCloseBoxes(fn: () => void): void {
  closeBoxes = fn;
}

/**
 * Closes every box over the library (a library chosen in Select library).
 */
export function closeOverLibrary(): void {
  closeBoxes();
}

/**
 * A row: its label left, its value right.
 * @param label the label.
 * @param value the value ('' = none).
 * @returns the row's element.
 */
function row(label: string, value: string): HTMLElement {
  const el = make('div', 'row');
  if (value) {
    el.appendChild(make('span', 'value', value));
  }
  el.appendChild(document.createTextNode(label));
  return el;
}

/**
 * "Pair with <name>": asks the server to show a code, then takes it.
 * @param server the server.
 */
function pair(server: Server): void {
  const name = shownName(server);
  void pairAsk(server).then((why) => {
    if (why) {
      log('pair: "' + name + '" shows no code - ' + why);
      // (bookmanagerd's 403 when its pairing by code is switched off - its words, "has no screen and pairs
      // through link.epubunum.com only", are not so of a Pi with a panel, and this reader has no link site yet:
      // said plainly, with where to turn it on - zip 41)
      const off = /pairs through link\.epubunum\.com only/i.test(why);
      openBox('Pair with ' + name, off ? name + ' has pairing by code switched off.\nTurn on "Pairing by the code" on ' +
        'its panel, or "Offer a 6-digit code" in its admin program, then try again.' :
        name + ' did not give a code: ' + why + '.', [
        {label: 'Try again now', run: () => pair(server)},
        {label: 'Cancel'}
      ]);
      return;
    }
    openPad({
      title: 'Pair with ' + name,
      name: 'pair',
      // (the owner, 21:36: "<just Server> is showing a code. <br /> Type it here")
      hint: name + ' is showing a code.\nType it here.',
      address: false,
      most: 6,
      start: '',
      submit: (code: string): Promise<string> => {
        if (!/^\d{6}$/.test(code)) {
          return Promise.resolve('Six digits, please.');
        }
        return pairConfirm(server, code).then((refused) => (refused ? 'Not paired: ' + refused : ''));
      },
      closed: (done: boolean): void => {
        // a reader that pairs closes the panel by itself and shows the library
        if (done) {
          closeLinkPanel();
        }
      }
    });
  });
}

/**
 * Draws the panel's rows from the servers and the look as they stand.
 */
function draw(): void {
  if (!panel) {
    return;
  }
  const list = panel.root.querySelector('.rows') as HTMLElement;
  const look = theLook();
  const rows: Item[][] = [];
  list.innerHTML = '';
  for (const server of theServers()) {
    const el = row(shownName(server), stateWords(server));
    list.appendChild(el);
    rows.push([{
      key: 'server ' + server.id,
      el: el,
      run: () => {
        if (server.token) {
          askAgain(server);
        } else if (server.host) {
          pair(server);
        }
      }
    }]);
  }
  const looking = row(look.running ? 'Stop looking' : 'Look on this network',
    look.running ? look.asked + ' of ' + look.total : !canLook() ? 'this TV\'s address is not known' :
    look.done ? (look.found ? 'found ' + look.found + ' new' : 'none new') : '');
  list.appendChild(looking);
  rows.push([{
    key: 'look',
    el: looking,
    run: canLook() ? () => {
      if (theLook().running) {
        stopLook();
      } else {
        startLook();
      }
    } : undefined
  }]);
  const done = row('Done', '');
  list.appendChild(done);
  rows.push([{key: 'done', el: done, run: closeLinkPanel}]);
  panel.setRows(rows);
}

/**
 * Opens the link panel. Done closes every box (the library again); Back
 * closes the panel alone - whatever opened it shows again.
 */
export function openLinkPanel(): void {
  if (panel) {
    return;
  }
  log('panel: Private library opened');
  panel = new Layer('shade');
  panel.wrap = true;
  const box = make('div', 'box');
  box.appendChild(make('div', 'boxtitle', 'Private library'));
  box.appendChild(make('div', 'rows'));
  panel.root.appendChild(box);
  const mine = panel;
  panel.onBack = () => closeLayer(mine);
  panel.onClosed = () => {
    panel = null;
  };
  openLayer(panel);
  draw();
  // the first row to choose from: a BookManager when there is one, else the look
  if (!panel.chooseKey('server ' + (theServers()[0] || {id: ''}).id)) {
    panel.chooseKey('look');
  }
}

/**
 * Closes the link panel and every box it was opened from: the library
 * again (Done; a pairing made).
 */
export function closeLinkPanel(): void {
  if (panel) {
    closeBoxes();
  }
}

/**
 * Whether the link panel is open and on top.
 * @returns the answer.
 */
export function linkPanelOnTop(): boolean {
  return !!panel && onTop(panel);
}

onServersChanged(draw);
