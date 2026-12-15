// ReaderWebOS - epubunum's reader for LG TVs (webOS).
//
// The link as a reader speaks it (Epubunum's notes/Link-protocol.md): a
// BookManager is asked GET /info, paired by the 6-digit code it shows
// (section 6a: a web app cannot listen, so the reader asks), and then
// LINK 2 (section 12): the server proves the pairing before anything is
// sent to it, every call is signed with a session, the token is never
// sent. No UDP, no Bonjour in a web page. (The probe's link.js, typed.)

import {Answer, bytesText, http, jsonOf} from './Http';
import {tidy} from './Log';
import {hmacHex} from './Sha256';
import {isId, randomHex} from './Store';

/** BookManager's first HTTP port (LINK_HTTP_PORT); it takes the first free of ten. */
export const LINK_HTTP_PORT = 47821;
/** The reader's name as BookManager shows it (X-Link-Client, /pair's client). */
export const READER_NAME = 'LG TV (webOS)';

/** What a BookManager's /info said, checked. */
export interface Info {
  /** The link's version it speaks (1 when it does not say). */
  link: number;
  /** Its id, lower case. */
  id: string;
  /** Its name, one line. */
  name: string;
  /** Its nickname, one line ('' = none). */
  nick: string;
  /** Its program's version ('' = not said). */
  version: string;
  /** Whether it holds a pairing with the id asked for. */
  paired: boolean;
  /** Its proof of that pairing ('' = none). */
  proof: string;
  /** The session it gave ('' = none). */
  session: string;
}

/** A BookManager to call: where, who, and the pairing. */
export interface Target {
  /** Its address. */
  host: string;
  /** Its port. */
  port: number;
  /** Its id. */
  id: string;
  /** The pairing's token ('' = not paired). */
  token: string;
  /** The session it gave at its last proof ('' = none). */
  session: string;
}

/** A book as /books lists it. */
export interface Listed {
  /** Its path on the server - sent back as it came. */
  path: string;
  /** Its file name. */
  name: string;
  /** Its size. */
  size: number;
  /** When it was last changed, as the server writes it. */
  modified: string;
}

/**
 * A value made safe for a query (as the other readers' encode: letters,
 * digits and -._~ kept).
 * @param text the value.
 * @returns it URL-encoded.
 */
export function encode(text: string): string {
  return encodeURIComponent(text).replace(/[!'()*]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase());
}

/**
 * Why a call did not work, in words (the server's own, made one line).
 * @param answer the answer.
 * @returns the words.
 */
export function failure(answer: Answer): string {
  if (answer.status === 0) {
    return 'no answer (' + answer.why + ')';
  }
  const said = tidy(jsonOf(answer).error);
  return (said ? said + ' ' : '') + '(HTTP ' + answer.status + ')';
}

/**
 * An /info answer, checked: a BookManager with an id, or nothing.
 * @param answer the answer.
 * @returns what it said, or null when it is no BookManager's.
 */
function infoOf(answer: Answer): Info | null {
  const o = jsonOf(answer);
  const id = typeof o.id === 'string' ? o.id.toLowerCase() : '';
  // only "app":"BookManager" with an id is a library (4.3): Creator and
  // the readers answer /info on the same ports
  if (answer.status !== 200 || o.app !== 'BookManager' || !isId(id)) {
    return null;
  }
  return {
    link: typeof o.link === 'number' ? o.link : 1,
    id: id,
    name: tidy(o.name),
    nick: tidy(o.nick),
    version: tidy(o.version).substring(0, 20),
    paired: o.paired === true,
    proof: typeof o.proof === 'string' ? o.proof.toLowerCase() : '',
    session: typeof o.session === 'string' && /^[0-9a-f]{16,64}$/i.test(o.session) ? o.session.toLowerCase() : ''
  };
}

/**
 * GET /info with nothing of ours in it: who is there.
 * @param host the address.
 * @param port the port.
 * @param timeoutMs gives up after this long.
 * @returns the BookManager's word, or null (nobody, or not a BookManager).
 */
export async function askInfo(host: string, port: number, timeoutMs: number): Promise<Info | null> {
  return infoOf(await http({method: 'GET', url: 'http://' + host + ':' + port + '/info', timeoutMs: timeoutMs}));
}

/** How a proof went. */
export interface Proved {
  /** '' = proved; else one of: 'no answer', 'link 1', 'not paired', 'wrong', 'other'. */
  why: '' | 'no answer' | 'link 1' | 'not paired' | 'wrong' | 'other';
  /** What the server said of itself (null = no answer, or not a BookManager). */
  info: Info | null;
  /** In words, for the log. */
  words: string;
}

/**
 * Link 2, 12a: has the server prove it holds our pairing, BEFORE anything
 * else is sent to it. GET /info?client=ID&nonce=N; its proof must be
 * HMAC(K, "link2 server <its id> <our id> N <the address:port called>").
 * A session comes with it (12b) and is put into the target.
 * @param target the server; its session is set when proved, emptied when not.
 * @param readerId this reader's id.
 * @returns how it went.
 */
export async function prove(target: Target, readerId: string): Promise<Proved> {
  const nonce = randomHex(32);
  target.session = '';
  const answer = await http({
    method: 'GET',
    url: 'http://' + target.host + ':' + target.port + '/info?client=' + readerId + '&nonce=' + nonce,
    timeoutMs: 5000
  });
  const info = infoOf(answer);
  if (!info) {
    return {why: 'no answer', info: null, words: failure(answer)};
  }
  if (info.id !== target.id) {
    return {why: 'other', info: info, words: 'another Private Server answers there (id ' + info.id + ')'};
  }
  if (info.link < 2) {
    return {why: 'link 1', info: info, words: 'it speaks link ' + info.link + ': it needs updating'};
  }
  if (!info.paired || !info.proof) {
    return {why: 'not paired', info: info, words: 'it holds no pairing with this reader'};
  }
  const want = hmacHex(target.token, 'link2 server ' + info.id + ' ' + readerId + ' ' + nonce + ' ' + target.host + ':' +
    target.port);
  if (info.proof !== want || !info.session) {
    return {why: 'wrong', info: info, words: 'it did not prove our pairing'};
  }
  target.session = info.session;
  return {why: '', info: info, words: 'proved'};
}

/**
 * A signed call (12b): X-Link-Id, -Session, -Nonce and -Proof =
 * HMAC(K, "link2 call S nonce METHOD target"), the target signed
 * un-escaped. "session gone" proves again and makes the call once more.
 * @param target a proved server.
 * @param readerId this reader's id.
 * @param method GET or POST.
 * @param path the path ("/book").
 * @param query its query as [name, value] pairs, in order.
 * @param options whether bytes are wanted, and the time allowed.
 * @returns the answer.
 */
export async function call(target: Target, readerId: string, method: string, path: string,
  query: [string, string | number][], options: {binary?: boolean; timeoutMs?: number}): Promise<Answer> {
  let raw = path;
  let sent = path;
  query.forEach((pair, i) => {
    raw += (i ? '&' : '?') + pair[0] + '=' + pair[1];
    sent += (i ? '&' : '?') + pair[0] + '=' + encode(String(pair[1]));
  });
  for (let attempt = 0; ; attempt++) {
    const nonce = randomHex(32);
    const answer = await http({
      method: method,
      url: 'http://' + target.host + ':' + target.port + sent,
      headers: {
        'X-Link-Id': readerId,
        'X-Link-Session': target.session,
        'X-Link-Nonce': nonce,
        'X-Link-Proof': hmacHex(target.token, 'link2 call ' + target.session + ' ' + nonce + ' ' + method + ' ' + raw),
        'X-Link-Client': encode(READER_NAME)
      },
      binary: options.binary,
      timeoutMs: options.timeoutMs
    });
    if (answer.status !== 401 || attempt > 0) {
      return answer;
    }
    // (the error is JSON even when bytes were asked for)
    const said = options.binary ? bytesText(answer.bytes) : answer.text;
    if (said.indexOf('session gone') < 0 || (await prove(target, readerId)).why !== '') {
      return answer;
    }
  }
}

/**
 * The address a player streams part of a book from: /slice, signed IN the
 * address (12b: a player sets no headers) - id, session and proof =
 * HMAC(K, "link2 slice S path offset length"). Good for that slice while
 * the session lasts - and a playing book keeps the session in use. IT
 * HOLDS A PROOF: never logged, never shown.
 * @param target a proved server.
 * @param readerId this reader's id.
 * @param path the book's path there.
 * @param offset the part's first byte.
 * @param length its length.
 * @param type its media type.
 * @returns the address ('' when the server has given no session).
 */
export function sliceUrl(target: Target, readerId: string, path: string, offset: number, length: number,
  type: string): string {
  if (!target.token || !target.session) {
    return '';
  }
  const proof = hmacHex(target.token, 'link2 slice ' + target.session + ' ' + path + ' ' + offset + ' ' + length);
  return 'http://' + target.host + ':' + target.port + '/slice?path=' + encode(path) + '&offset=' + offset +
    '&length=' + length + '&type=' + encode(type) + '&id=' + readerId + '&session=' + target.session + '&proof=' +
    proof;
}

/**
 * GET /books: the books a reader may show ("streamable": false ones are
 * not for a reader that only streams).
 * @param target a proved server.
 * @param readerId this reader's id.
 * @returns the books, or null with the answer's failure in `why`.
 */
export async function askBooks(target: Target, readerId: string): Promise<{books: Listed[] | null; why: string}> {
  const answer = await call(target, readerId, 'GET', '/books', [], {timeoutMs: 20000});
  const list = jsonOf(answer).books;
  if (answer.status !== 200 || !(list instanceof Array)) {
    return {books: null, why: failure(answer)};
  }
  const books: Listed[] = [];
  for (const item of list) {
    if (!item || typeof item !== 'object') {
      continue;
    }
    const b = item as Record<string, unknown>;
    if (typeof b.path !== 'string' || typeof b.name !== 'string' || typeof b.size !== 'number' ||
        !(b.size >= 0) || b.streamable === false || books.length >= 20000) {
      continue;
    }
    books.push({path: b.path, name: b.name, size: b.size, modified: typeof b.modified === 'string' ? b.modified : ''});
  }
  return {books: books, why: ''};
}

/**
 * POST /pair: the server shows a 6-digit code (6a). The reader's name in
 * client, its id in id - what both servers keep the pairing under.
 * @param host the server's address.
 * @param port its port.
 * @param readerId this reader's id.
 * @returns '' when it shows a code now, else why not.
 */
export async function askPair(host: string, port: number, readerId: string): Promise<string> {
  const answer = await http({
    method: 'POST',
    url: 'http://' + host + ':' + port + '/pair?client=' + encode(READER_NAME) + '&id=' + readerId
  });
  return answer.status === 200 ? '' : failure(answer);
}

/**
 * POST /pair/confirm with the code typed: the token (the one moment a
 * token crosses the network - 12b's last point).
 * @param host the server's address.
 * @param port its port.
 * @param readerId this reader's id.
 * @param code the 6 digits.
 * @returns the token, or '' with why not.
 */
export async function confirmPair(host: string, port: number, readerId: string, code: string):
  Promise<{token: string; why: string}> {
  const answer = await http({
    method: 'POST',
    url: 'http://' + host + ':' + port + '/pair/confirm?client=' + encode(READER_NAME) + '&id=' + readerId +
      '&code=' + encode(code)
  });
  const token = jsonOf(answer).token;
  if (answer.status === 200 && typeof token === 'string' && /^[0-9a-f]{16,64}$/i.test(token)) {
    return {token: token.toLowerCase(), why: ''};
  }
  return {token: '', why: failure(answer)};
}
