// ReaderWebOS - epubunum's reader for LG TVs (webOS).
//
// What only the TV knows, asked of its own services (Luna) through the
// bridge object every webOS web app has - called directly, as the probe
// did on the owner's TV (notes/webOS.md 4, 9): its model and version, and
// its address on the network, which a web page cannot otherwise learn and
// "Look on this network" starts from.

import {log, tidy} from './Log';
import {isAddress} from './Store';

/** The bridge's shape (LG's; not in the DOM's types). */
interface ServiceBridge {
  /** Called with the service's answer, a JSON text. */
  onservicecallback: ((message: string) => void) | null;
  /** Calls a service's method with its parameters as JSON. */
  call(uri: string, params: string): void;
}

/** What the TV said of itself. */
export interface TvInfo {
  /** Its model ('' = not told). */
  model: string;
  /** Its `sdkVersion` ('' = not told). */
  sdk: string;
  /** Its address on the network ('' = not told): the cable's when both are connected. */
  address: string;
}

/**
 * One call of a Luna service, answered once.
 * @param uri the service and method.
 * @param params its parameters.
 * @returns the answer's object, or null when there is none (not a webOS TV, no answer in 4 s).
 */
function luna(uri: string, params: Record<string, unknown>): Promise<Record<string, unknown> | null> {
  return new Promise((resolve) => {
    const w = window as unknown as Record<string, new () => ServiceBridge>;
    const Bridge = w.WebOSServiceBridge || w.PalmServiceBridge;
    if (!Bridge) {
      resolve(null);
      return;
    }
    let finished = false;
    // Answers once.
    const say = (o: Record<string, unknown> | null): void => {
      if (!finished) {
        finished = true;
        resolve(o);
      }
    };
    try {
      const bridge = new Bridge();
      bridge.onservicecallback = (message: string) => {
        try {
          const o: unknown = JSON.parse(message);
          say(o && typeof o === 'object' ? (o as Record<string, unknown>) : null);
        } catch (e) {
          say(null);
        }
      };
      bridge.call(uri, JSON.stringify(params));
    } catch (e) {
      log('tv: ' + uri + ' raised - ' + e);
      say(null);
      return;
    }
    setTimeout(() => say(null), 4000);
  });
}

/**
 * A connection's address when it is connected.
 * @param o "wired" or "wifi" of getStatus.
 * @returns the address, or ''.
 */
function addressOf(o: unknown): string {
  if (!o || typeof o !== 'object') {
    return '';
  }
  const c = o as Record<string, unknown>;
  return c.state === 'connected' && typeof c.ipAddress === 'string' && isAddress(c.ipAddress) ? c.ipAddress : '';
}

/** Words in a setting's name that may have to do with the screen saver: those are logged with their values. */
const SAVER_WORDS = /saver|screen|timeout|standby|sleep|idle|oled|dim|energy|power/i;

/**
 * Asks the TV's settings service for whole categories of settings (zip
 * 20: whether the screen saver's timeout can be read - LG's page has a
 * category asked for without keys; not one of its keys is written down):
 * the keys' names logged, and the values of those whose names have to do
 * with the screen.
 */
export async function askScreenSettings(): Promise<void> {
  const w = window as unknown as Record<string, unknown>;
  if (!w.WebOSServiceBridge && !w.PalmServiceBridge) {
    return;
  }
  for (const category of ['general', 'option', 'picture']) {
    const o = await luna('luna://com.webos.settingsservice/getSystemSettings', {category: category});
    if (!o) {
      log('tv: settings "' + category + '" - no answer in 4 s');
      continue;
    }
    if (o.returnValue === false) {
      log('tv: settings "' + category + '" - refused: ' + tidy(o.errorText || o.errorCode || '?'));
      continue;
    }
    const settings = o.settings && typeof o.settings === 'object' ? (o.settings as Record<string, unknown>) : {};
    const keys = Object.keys(settings);
    const near = keys.filter((k) => SAVER_WORDS.test(k)).map((k) => k + ' = ' +
      String(JSON.stringify(settings[k])).substring(0, 80));
    log('tv: settings "' + category + '" - ' + keys.length + ' keys' + (near.length ? '; ' + near.join('; ') : ''));
    // every key's name, a line at a time
    let line = '';
    for (const k of keys) {
      if (line && line.length + k.length > 240) {
        log('tv: settings "' + category + '" keys: ' + line);
        line = '';
      }
      line += (line ? ', ' : '') + k;
    }
    if (line) {
      log('tv: settings "' + category + '" keys: ' + line);
    }
  }
}

/**
 * Asks the TV what it is and where it is on the network.
 * @returns what it said (empty fields where it said nothing).
 */
export async function askTv(): Promise<TvInfo> {
  const info: TvInfo = {model: '', sdk: '', address: ''};
  const system = await luna('luna://com.webos.service.tv.systemproperty/getSystemInfo',
    {keys: ['modelName', 'firmwareVersion', 'sdkVersion']});
  if (system && system.returnValue !== false) {
    info.model = tidy(system.modelName);
    info.sdk = tidy(system.sdkVersion);
    log('tv: model ' + info.model + ', webOS (sdkVersion) ' + info.sdk + ', firmware ' + tidy(system.firmwareVersion));
  } else {
    log('tv: not a webOS TV, or it did not say what it is');
  }
  const status = await luna('luna://com.palm.connectionmanager/getStatus', {});
  if (status && status.returnValue !== false) {
    info.address = addressOf(status.wired) || addressOf(status.wifi);
    log('tv: on the network at ' + (info.address || 'no address (not connected?)'));
  }
  return info;
}
