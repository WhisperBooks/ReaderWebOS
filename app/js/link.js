// ReaderWebOS - epubunum's reader for LG TVs (webOS).
//
// The link as a reader speaks it (Epubunum's notes/Link-protocol.md): a
// BookManager found by GET /info, paired by the 6-digit code it shows
// (section 6a: a web app cannot listen, so the reader asks), and then
// LINK 2 (section 12): the server proves the pairing before anything is
// sent to it, every call is signed with a session, the token is never
// sent. Written for a browser: no UDP, no Bonjour, XMLHttpRequest only.

/** BookManager's first HTTP port (LINK_HTTP_PORT); it takes the first free of ten. */
var LINK_HTTP_PORT = 47821;
/** The reader's name as BookManager shows it (X-Link-Client, /pair's client). */
var READER_NAME = 'LG TV (webOS)';
/** The block a streamed book is read by (STREAM_BLOCK). */
var STREAM_BLOCK = 512 * 1024;

var Store = (function () {
  /** What is kept when localStorage will not keep it. */
  var memory = {};
  /** Whether localStorage works here ('' until tried). */
  var works = '';

  /**
   * Whether localStorage keeps a value (tried once).
   * @returns the answer.
   */
  function ok() {
    if (works === '') {
      try {
        window.localStorage.setItem('probe', '1');
        works = window.localStorage.getItem('probe') === '1' ? 'yes' : 'no';
      } catch (e) {
        works = 'no';
      }
    }
    return works === 'yes';
  }

  /**
   * A value kept.
   * @param name its name.
   * @returns the value, '' when there is none.
   */
  function get(name) {
    var v = null;
    if (ok()) {
      try {
        v = window.localStorage.getItem(name);
      } catch (e) {
        v = null;
      }
    } else if (memory.hasOwnProperty(name)) {
      v = memory[name];
    }
    return v === null || v === undefined ? '' : String(v);
  }

  /**
   * Keeps a value.
   * @param name its name.
   * @param value the value ('' forgets it).
   */
  function set(name, value) {
    if (ok()) {
      try {
        if (value === '') {
          window.localStorage.removeItem(name);
        } else {
          window.localStorage.setItem(name, value);
        }
        return;
      } catch (e) {
        works = 'no';
      }
    }
    memory[name] = value;
  }

  /**
   * An object kept as JSON.
   * @param name its name.
   * @returns the object ({} when there is none or it is not JSON).
   */
  function getObject(name) {
    var o = null;
    try {
      o = JSON.parse(get(name) || '{}');
    } catch (e) {
      o = null;
    }
    return o && typeof o === 'object' ? o : {};
  }

  return {ok: ok, get: get, set: set, getObject: getObject};
})();

var Link = (function () {
  /** Whether random numbers came from the engine's secure source. */
  var secure = true;

  /**
   * Hex digits from the system's random source (Math.random only where
   * the engine has none - said once in the log).
   * @param count how many digits.
   * @returns the digits.
   */
  function randomHex(count) {
    var out = '';
    var bytes, i;
    if (window.crypto && window.crypto.getRandomValues) {
      bytes = new Uint8Array(Math.ceil(count / 2));
      window.crypto.getRandomValues(bytes);
      for (i = 0; i < bytes.length; i++) {
        out += (bytes[i] < 16 ? '0' : '') + bytes[i].toString(16);
      }
      return out.substring(0, count);
    }
    if (secure) {
      secure = false;
      log('link: NO crypto.getRandomValues here - ids and nonces from Math.random');
    }
    for (i = 0; i < count; i++) {
      out += Math.floor(Math.random() * 16).toString(16);
    }
    return out;
  }

  /**
   * A nonce: 32 hex digits, never used twice.
   * @returns the nonce.
   */
  function nonce() {
    return randomHex(32);
  }

  /**
   * This reader's id: a UUID made once and kept (lower case, with its
   * four '-': what both servers take as an id).
   * @returns the id.
   */
  function readerId() {
    var id = Store.get('readerId');
    var h;
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(id)) {
      h = randomHex(32);
      id = h.substring(0, 8) + '-' + h.substring(8, 12) + '-4' + h.substring(13, 16) + '-' +
        '89ab'.charAt(parseInt(h.charAt(16), 16) & 3) + h.substring(17, 20) + '-' + h.substring(20, 32);
      Store.set('readerId', id);
    }
    return id;
  }

  /**
   * A value made safe for a query (as the other readers' encode:
   * letters, digits and -._~ kept).
   * @param text the value.
   * @returns it URL-encoded.
   */
  function encode(text) {
    return encodeURIComponent(text).replace(/[!'()*]/g, function (c) {
      return '%' + c.charCodeAt(0).toString(16).toUpperCase();
    });
  }

  /**
   * One HTTP call by XMLHttpRequest. Never throws: status 0 = no answer
   * the page may read (nobody there, a timeout, or the engine's
   * cross-origin rules - "why" says which of the first two it looked like).
   * @param call {method, url, headers, binary, timeoutMs}.
   * @param done called with {status, text, bytes, header(name), ms, why}.
   */
  function http(call, done) {
    var started = new Date().getTime();
    var xhr = new XMLHttpRequest();
    var headers = call.headers || {};
    var finished = false;
    var name;

    // Answers the call once.
    function answer(status, why) {
      var text = '';
      var bytes = new Uint8Array(0);
      if (finished) {
        return;
      }
      finished = true;
      if (status) {
        if (call.binary) {
          if (xhr.response) {
            bytes = new Uint8Array(xhr.response);
          }
        } else {
          text = xhr.responseText || '';
        }
      }
      done({
        status: status,
        text: text,
        bytes: bytes,
        header: function (which) {
          var v = null;
          try {
            v = xhr.getResponseHeader(which);
          } catch (e) {
            v = null;
          }
          return v === null || v === undefined ? '' : v;
        },
        ms: new Date().getTime() - started,
        why: why
      });
    }

    try {
      xhr.open(call.method, call.url, true);
      xhr.timeout = call.timeoutMs || 10000;
      if (call.binary) {
        xhr.responseType = 'arraybuffer';
      }
      for (name in headers) {
        if (headers.hasOwnProperty(name)) {
          xhr.setRequestHeader(name, headers[name]);
        }
      }
      xhr.onload = function () {
        answer(xhr.status, '');
      };
      xhr.onerror = function () {
        answer(0, 'error');
      };
      xhr.ontimeout = function () {
        answer(0, 'timeout');
      };
      xhr.onabort = function () {
        answer(0, 'abort');
      };
      xhr.send(call.body === undefined ? null : call.body);
    } catch (e) {
      answer(0, 'refused by the engine: ' + e);
    }
  }

  /**
   * Whether anything answers at an address at all - asked in a way the
   * engine's cross-origin rules do not stop (fetch, mode no-cors: the
   * answer cannot be read, only that it came). Tells "the server answered
   * but this page may not read it" from "nobody there".
   * @param url the address.
   * @param timeoutMs gives up after this long.
   * @param done called with 'yes', 'no' or 'unknown' (no fetch here).
   */
  function answers(url, timeoutMs, done) {
    var finished = false;
    var timer;

    // Answers once.
    function say(what) {
      if (!finished) {
        finished = true;
        clearTimeout(timer);
        done(what);
      }
    }

    if (!window.fetch) {
      done('unknown');
      return;
    }
    timer = setTimeout(function () {
      say('no');
    }, timeoutMs);
    try {
      window.fetch(url, {mode: 'no-cors', cache: 'no-store'}).then(function () {
        say('yes');
      }, function () {
        say('no');
      });
    } catch (e) {
      say('unknown');
    }
  }

  /**
   * An answer's JSON ({} when it is none).
   * @param answer the answer.
   * @returns the object.
   */
  function json(answer) {
    var o = null;
    try {
      o = JSON.parse(answer.text);
    } catch (e) {
      o = null;
    }
    return o && typeof o === 'object' ? o : {};
  }

  /**
   * Why a call did not work, in words.
   * @param answer the answer.
   * @returns the words.
   */
  function failure(answer) {
    var o = json(answer);
    if (answer.status === 0) {
      return 'no answer the page may read (' + answer.why + ', ' + answer.ms + ' ms)';
    }
    return (o.error ? o.error + ' ' : '') + '(HTTP ' + answer.status + ')';
  }

  /**
   * A server's address as it is called: http://host:port.
   * @param server {host, port}.
   * @returns the address.
   */
  function base(server) {
    return 'http://' + server.host + ':' + server.port;
  }

  /**
   * GET /info with nothing of ours in it (no token, no id): who is there.
   * @param host the address.
   * @param port the port.
   * @param timeoutMs gives up after this long.
   * @param done called with (info or null, the answer).
   */
  function getInfo(host, port, timeoutMs, done) {
    http({method: 'GET', url: 'http://' + host + ':' + port + '/info', timeoutMs: timeoutMs}, function (answer) {
      var info = json(answer);
      done(answer.status === 200 && info.app ? info : null, answer);
    });
  }

  /**
   * The token kept for a server ('' = not paired). Kept under the server's
   * ID, never its name.
   * @param serverId the server's id.
   * @returns the token.
   */
  function tokenFor(serverId) {
    var tokens = Store.getObject('linkTokens');
    return typeof tokens[serverId] === 'string' ? tokens[serverId] : '';
  }

  /**
   * Keeps (or, with '', forgets) the token of a server.
   * @param serverId the server's id.
   * @param token the token.
   */
  function keepToken(serverId, token) {
    var tokens = Store.getObject('linkTokens');
    if (token) {
      tokens[serverId] = token;
    } else {
      delete tokens[serverId];
    }
    Store.set('linkTokens', JSON.stringify(tokens));
  }

  /**
   * POST /pair: the server shows a 6-digit code (6a). The reader's name in
   * client, its id in id - what both servers keep the pairing under.
   * @param server {host, port}.
   * @param done called with (the server's message or '', the answer).
   */
  function askPair(server, done) {
    http({
      method: 'POST',
      url: base(server) + '/pair?client=' + encode(READER_NAME) + '&id=' + readerId()
    }, function (answer) {
      done(answer.status === 200 ? String(json(answer).message || 'ok') : '', answer);
    });
  }

  /**
   * POST /pair/confirm with the code typed: the token (the one moment a
   * token crosses the network - Link-protocol 12b's last point).
   * @param server {host, port}.
   * @param code the 6 digits.
   * @param done called with (the token or '', the answer).
   */
  function confirmPair(server, code, done) {
    http({
      method: 'POST',
      url: base(server) + '/pair/confirm?client=' + encode(READER_NAME) + '&id=' + readerId() +
        '&code=' + encode(code)
    }, function (answer) {
      var token = answer.status === 200 ? String(json(answer).token || '') : '';
      done(/^[0-9a-fA-F]{16,64}$/.test(token) ? token.toLowerCase() : '', answer);
    });
  }

  /**
   * Link 2, 12a: has the server prove it holds our pairing, before
   * anything else is sent to it. GET /info?client=ID&nonce=N; the proof
   * is HMAC(K, "link2 server <its id> <our id> N <address:port called>").
   * A session comes with it (12b).
   * @param server {host, port, id}: gets .info, .session when proved.
   * @param done called with ('' when proved, else why not; the answer).
   */
  function prove(server, done) {
    var n = nonce();
    var id = readerId();
    http({
      method: 'GET',
      url: base(server) + '/info?client=' + id + '&nonce=' + n,
      timeoutMs: 5000
    }, function (answer) {
      var info = json(answer);
      var token, want;
      server.session = '';
      if (answer.status !== 200 || !info.app) {
        done(failure(answer), answer);
        return;
      }
      server.info = info;
      token = tokenFor(String(info.id || ''));
      if (Number(info.link || 1) < 2) {
        done('it speaks link ' + Number(info.link || 1) + ' - it needs updating (a reader of link 2 sends it nothing)', answer);
        return;
      }
      if (!token) {
        done('not paired with it', answer);
        return;
      }
      if (!info.paired || !info.proof) {
        done('it holds no pairing with this reader any more', answer);
        return;
      }
      want = Sha.hmacHex(token, 'link2 server ' + String(info.id).toLowerCase() + ' ' + id + ' ' + n + ' ' +
        server.host + ':' + server.port);
      if (String(info.proof).toLowerCase() !== want) {
        done('its proof is wrong: whoever answers at ' + server.host + ':' + server.port +
          ' did not prove our pairing', answer);
        return;
      }
      if (!info.session) {
        done('it gave no session with its proof', answer);
        return;
      }
      server.id = String(info.id);
      server.session = String(info.session).toLowerCase();
      done('', answer);
    });
  }

  /**
   * A signed call (12b): X-Link-Id, -Session, -Nonce and -Proof =
   * HMAC(K, "link2 call S nonce METHOD target"), the target signed
   * un-escaped. "session gone" proves again and repeats the call once.
   * @param server a proved server.
   * @param method GET or POST.
   * @param path the path ("/book").
   * @param query its query as [name, value] pairs, in order.
   * @param options {binary, timeoutMs}.
   * @param done called with the answer.
   */
  function call(server, method, path, query, options, done) {
    var raw = path;
    var sent = path;
    var i;
    for (i = 0; i < query.length; i++) {
      raw += (i ? '&' : '?') + query[i][0] + '=' + query[i][1];
      sent += (i ? '&' : '?') + query[i][0] + '=' + encode(String(query[i][1]));
    }

    // Makes the call; "session gone" proves again and makes it once more.
    function go(again) {
      var n = nonce();
      var token = tokenFor(server.id);
      http({
        method: method,
        url: base(server) + sent,
        headers: {
          'X-Link-Id': readerId(),
          'X-Link-Session': server.session,
          'X-Link-Nonce': n,
          'X-Link-Proof': Sha.hmacHex(token, 'link2 call ' + server.session + ' ' + n + ' ' + method + ' ' + raw),
          'X-Link-Client': encode(READER_NAME)
        },
        binary: options.binary,
        timeoutMs: options.timeoutMs
      }, function (answer) {
        var why = '';
        if (answer.status === 401 && again) {
          // (the error is JSON even when bytes were asked for: read it from them)
          why = options.binary ? bytesText(answer.bytes) : answer.text;
          if (why.indexOf('session gone') >= 0) {
            prove(server, function (notProved) {
              if (notProved) {
                done(answer);
              } else {
                go(false);
              }
            });
            return;
          }
        }
        done(answer);
      });
    }

    go(true);
  }

  /**
   * Bytes as text, one character a byte (an error's JSON is ASCII).
   * @param bytes the bytes.
   * @returns the text.
   */
  function bytesText(bytes) {
    var out = '';
    var i;
    for (i = 0; i < bytes.length && i < 2000; i++) {
      out += String.fromCharCode(bytes[i]);
    }
    return out;
  }

  /**
   * GET /books.
   * @param server a proved server.
   * @param done called with (the books or null, the answer).
   */
  function books(server, done) {
    call(server, 'GET', '/books', [], {timeoutMs: 20000}, function (answer) {
      var list = json(answer).books;
      var out = [];
      var i, b;
      if (answer.status !== 200 || !(list instanceof Array)) {
        done(null, answer);
        return;
      }
      for (i = 0; i < list.length; i++) {
        b = list[i] || {};
        // "streamable": false = the reader does not show the book at all
        if (b.streamable !== false) {
          out.push({path: String(b.path), name: String(b.name), size: Number(b.size)});
        }
      }
      done(out, answer);
    });
  }

  /**
   * Bytes of a book: GET /book with offset and length.
   * @param server a proved server.
   * @param path the book's path there (sent back as it came).
   * @param offset the first byte.
   * @param length how many.
   * @param done called with (the bytes or null, the answer).
   */
  function readBook(server, path, offset, length, done) {
    call(server, 'GET', '/book', [['path', path], ['offset', offset], ['length', length]],
      {binary: true, timeoutMs: 30000}, function (answer) {
        done(answer.status === 200 ? answer.bytes : null, answer);
      });
  }

  /**
   * The address a player streams part of a book from: /slice, signed in
   * the address (12b: a player sets no headers) - id, session and
   * proof = HMAC(K, "link2 slice S path offset length"). Good for that
   * slice while the session lasts.
   * @param server a proved server.
   * @param path the book's path there.
   * @param offset the part's first byte.
   * @param length its length.
   * @param type its media type.
   * @returns the address.
   */
  function sliceUrl(server, path, offset, length, type) {
    var proof = Sha.hmacHex(tokenFor(server.id), 'link2 slice ' + server.session + ' ' + path + ' ' + offset +
      ' ' + length);
    return base(server) + '/slice?path=' + encode(path) + '&offset=' + offset + '&length=' + length +
      '&type=' + encode(type) + '&id=' + readerId() + '&session=' + server.session + '&proof=' + proof;
  }

  return {
    nonce: nonce, readerId: readerId, encode: encode, http: http, answers: answers, json: json,
    failure: failure, base: base, getInfo: getInfo, tokenFor: tokenFor, keepToken: keepToken,
    askPair: askPair, confirmPair: confirmPair, prove: prove, call: call, books: books,
    readBook: readBook, sliceUrl: sliceUrl, bytesText: bytesText
  };
})();
