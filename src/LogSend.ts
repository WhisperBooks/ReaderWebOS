// ReaderWebOS - epubunum's reader for LG TVs (webOS).
//
// THE LOG ON A COMPUTER, AS IT IS WRITTEN - while the reader is being
// made, the owner reads what the TV does on his computer: `npm run tv`
// (or `npm run log`) listens there (tools/logcatch.js) and prints each
// line as it comes.
//
// THE COMPUTER'S ADDRESS COMES WITH THE LAUNCH (zip 36 - the menu's
// "Send the log to a computer" is gone: the owner, 20:37, "But I never
// have to press it any more"): `npm run tv` starts the reader with
// launch parameters {"logTo": "<its addresses, a comma between>"}; the
// first that takes the log is kept. From then on every start asks the
// kept address once; when the computer listens, the lines go to it as
// they are added, and when it does not, nothing more is sent. A reader
// from the store is never given one: it sends nothing, ever. The log holds no secret (a
// token is never logged, a proof is cut): it goes in the clear, on the
// home network, to the address the owner typed.
//
// POST http://<computer>:8099/reader-log?at=<lines sent before>, the body
// the new lines; at=0 begins a new log there; "&end=1" with the last of
// them when the reader ends by its menu's Exit.

import {http} from './Http';
import {lineCount, linesFrom, log, onLogLine} from './Log';
import {load, save} from './Store';

/** The port a computer takes the log on unless the address typed names one. */
const LOG_PORT = 8099;
/** New lines wait this long for more before they are sent, ms. */
const GATHER_MS = 700;

/** Where the log goes ('' = nowhere). */
let target = '';
/** Whether the lines are being sent as they come. */
let live = false;
/** How many lines the computer has. */
let sent = 0;
/** Whether a call is under way. */
let busy = false;
/** Whether a send is due. */
let due = false;
/** Told when the sending begins or ends (the menu's row). */
let listener: (() => void) | null = null;

/**
 * The address of a computer out of what was typed.
 * @param text "a.b.c.d" or "a.b.c.d:port".
 * @returns "a.b.c.d:port", or '' when it is no address.
 */
function targetOf(text: string): string {
  const m = /^(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})(?::(\d{1,5}))?$/.exec(text);
  return m ? m[1] + ':' + (m[2] || LOG_PORT) : '';
}

/**
 * Sends the lines the computer has not had yet.
 * @param timeoutMs how long the computer is given.
 * @returns '' when they went, else why not.
 */
async function send(timeoutMs: number): Promise<string> {
  if (busy) {
    return 'busy';
  }
  busy = true;
  const upTo = lineCount();
  const answer = await http({
    method: 'POST', url: 'http://' + target + '/reader-log?at=' + sent, body: linesFrom(sent).join('\n') + '\n',
    timeoutMs: timeoutMs
  });
  busy = false;
  if (answer.status !== 200) {
    return answer.status ? 'HTTP ' + answer.status : answer.why;
  }
  sent = upTo;
  // (lines added meanwhile)
  if (live && lineCount() > sent) {
    later();
  }
  return '';
}

/**
 * Has the new lines sent a moment from now (more may come with them).
 */
function later(): void {
  if (!live || due) {
    return;
  }
  due = true;
  setTimeout(() => {
    due = false;
    if (!live || lineCount() <= sent) {
      return;
    }
    void send(4000).then((why) => {
      if (why && why !== 'busy' && live) {
        live = false;
        log('log: the computer no longer takes it (' + why + ') - nothing more is sent until it is asked again');
        if (listener) {
          listener();
        }
      }
    });
  }, GATHER_MS);
}

/**
 * Begins sending to an address: the whole log so far, then each line as it comes.
 * @param text the address typed.
 * @param keep true = kept for the next starts when the computer answers.
 * @returns '' when the computer took it, else why not.
 */
export async function sendLogTo(text: string, keep: boolean): Promise<string> {
  const to = targetOf(text);
  if (!to) {
    return 'That is not an address: four numbers with dots between.';
  }
  live = false;
  target = to;
  sent = 0;
  const why = await send(4000);
  if (why) {
    log('log: NOT sent to ' + to + ' (' + why + ')');
    return 'Not sent (' + why + '): is it listening there?';
  }
  live = true;
  if (keep) {
    load().logHost = text;
    save();
  }
  log('log: the computer at ' + to + ' has it, and gets each line from now on');
  if (listener) {
    listener();
  }
  return '';
}

/**
 * The addresses the launch gave (launch parameters' "logTo"), tried in turn:
 * the first that takes the log is kept.
 * @param params the launch parameters (a JSON text, or already an object).
 * @returns done when one took it, or none did (false then); false at once when none was given.
 */
async function fromLaunch(params: unknown): Promise<boolean> {
  let given: unknown = params;
  if (typeof given === 'string') {
    try {
      given = JSON.parse(given);
    } catch (e) {
      return false;
    }
  }
  const logTo = given && typeof given === 'object' ? (given as {logTo?: unknown}).logTo : undefined;
  if (typeof logTo !== 'string' || !logTo) {
    return false;
  }
  for (const one of logTo.split(',')) {
    if (targetOf(one.trim()) && !(await sendLogTo(one.trim(), true))) {
      return true;
    }
  }
  return false;
}

/**
 * At the start: the computers the launch named (`npm run tv`), else the one
 * the log last went to - asked once (and once more a little later: `npm
 * run tv` may still be starting). A relaunch with new ones (the reader
 * already running) is heard too.
 */
export function startLogSending(): void {
  onLogLine(later);
  const w = window as unknown as Record<string, {launchParams?: unknown} | undefined>;
  const system = w.webOSSystem || w.PalmSystem;
  document.addEventListener('webOSRelaunch', (e) => {
    void fromLaunch((e as CustomEvent).detail);
  });
  void fromLaunch(system ? system.launchParams : undefined).then((took) => {
    if (!took) {
      fromKept();
    }
  });
}

/**
 * The computer the log last went to, asked once (and once more after 8 s).
 */
function fromKept(): void {
  const kept = load().logHost;
  if (!targetOf(kept)) {
    return;
  }
  void sendLogTo(kept, false).then((why) => {
    if (why) {
      setTimeout(() => {
        if (!live) {
          void sendLogTo(kept, false);
        }
      }, 8000);
    }
  });
}

/**
 * The reader is about to end (the menu's Exit): the lines not yet sent go
 * with the word that it ends - `npm run tv` on the computer ends with it.
 * @returns done when the computer has it, or after a second at most.
 */
export function sayEnd(): Promise<void> {
  if (!live) {
    return Promise.resolve();
  }
  live = false;
  return http({
    method: 'POST', url: 'http://' + target + '/reader-log?at=' + sent + '&end=1',
    body: linesFrom(sent).join('\n') + '\n', timeoutMs: 1000
  }).then(() => undefined);
}

/**
 * Where the log is going now.
 * @returns "a.b.c.d:port", or '' when it is not being sent.
 */
export function logGoesTo(): string {
  return live ? target : '';
}

/**
 * Names who is told when the sending begins or ends.
 * @param fn called then (null = nobody).
 */
export function onLogSending(fn: (() => void) | null): void {
  listener = fn;
}
