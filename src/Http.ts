// ReaderWebOS - epubunum's reader for LG TVs (webOS).
//
// One HTTP call by XMLHttpRequest (what the probe used on the TV: plain
// http to the home network, the link's own headers, an answer's headers
// read - no cross-origin rule bit there). It never throws and never
// rejects: status 0 = no answer, and `why` says how it failed.

/** A call. */
export interface Call {
  /** GET or POST. */
  method: string;
  /** The whole address. */
  url: string;
  /** Headers to send. */
  headers?: Record<string, string>;
  /** True = the answer's bytes are wanted, not its text. */
  binary?: boolean;
  /** Gives up after this long (10 s when not said). */
  timeoutMs?: number;
  /** A body to send. */
  body?: string;
}

/** A call's answer. */
export interface Answer {
  /** The HTTP status; 0 = no answer. */
  status: number;
  /** The answer as text ('' when bytes were asked for). */
  text: string;
  /** The answer's bytes (empty when text was asked for). */
  bytes: Uint8Array;
  /** How long it took, ms. */
  ms: number;
  /** '' or how it failed: 'error', 'timeout', 'abort', or the engine's refusal. */
  why: string;
  /** One of the answer's headers ('' = not there). */
  header(name: string): string;
}

/**
 * Makes a call.
 * @param call the call.
 * @returns its answer - always.
 */
export function http(call: Call): Promise<Answer> {
  return new Promise<Answer>((resolve) => {
    const started = Date.now();
    const xhr = new XMLHttpRequest();
    let finished = false;
    // Answers once.
    const answer = (status: number, why: string): void => {
      if (finished) {
        return;
      }
      finished = true;
      let text = '';
      let bytes = new Uint8Array(0);
      if (status) {
        if (call.binary) {
          if (xhr.response instanceof ArrayBuffer) {
            bytes = new Uint8Array(xhr.response);
          }
        } else {
          text = xhr.responseText || '';
        }
      }
      resolve({
        status: status,
        text: text,
        bytes: bytes,
        ms: Date.now() - started,
        why: why,
        header: (name: string): string => {
          try {
            return xhr.getResponseHeader(name) || '';
          } catch (e) {
            return '';
          }
        }
      });
    };
    try {
      xhr.open(call.method, call.url, true);
      xhr.timeout = call.timeoutMs || 10000;
      if (call.binary) {
        xhr.responseType = 'arraybuffer';
      }
      const headers = call.headers || {};
      for (const name of Object.keys(headers)) {
        xhr.setRequestHeader(name, headers[name]);
      }
      xhr.onload = () => answer(xhr.status, '');
      xhr.onerror = () => answer(0, 'error');
      xhr.ontimeout = () => answer(0, 'timeout');
      xhr.onabort = () => answer(0, 'abort');
      xhr.send(call.body === undefined ? null : call.body);
    } catch (e) {
      answer(0, 'refused by the engine: ' + e);
    }
  });
}

/**
 * An answer's JSON object ({} when it is none).
 * @param answer the answer.
 * @returns the object.
 */
export function jsonOf(answer: Answer): Record<string, unknown> {
  try {
    const o: unknown = JSON.parse(answer.text);
    return o && typeof o === 'object' && !(o instanceof Array) ? (o as Record<string, unknown>) : {};
  } catch (e) {
    return {};
  }
}

/**
 * Bytes as text, one character a byte (an error's JSON is ASCII).
 * @param bytes the bytes.
 * @returns the text (the first 2000 bytes of it).
 */
export function bytesText(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length && i < 2000; i++) {
    out += String.fromCharCode(bytes[i]);
  }
  return out;
}
