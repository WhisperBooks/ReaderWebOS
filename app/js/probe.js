// ReaderWebOS - epubunum's reader for LG TVs (webOS).
//
// THE PROBE (zip 01): not the reader - the questions a reader for an LG TV
// hangs on, asked of the TV itself and written to a log (README.md has the
// list and how the log gets off the TV):
//   - which engine, which webOS, what the page's origin is;
//   - which keys the remote sends, the pointer, Back;
//   - whether a packaged app may read BookManager's answers at all (the
//     engine's cross-origin rules), with and without the link's own headers;
//   - pairing by the 6-digit code, link 2's proof and signed calls;
//   - a book's blocks, its ZIP directory, its sound by /slice in ONE
//     <audio> element: plays, seeks, speeds, how often timeupdate comes;
//   - the Public library the same way.

var Probe = (function () {
  /** The BookManagers found: {host, port, info, id, session, books}. */
  var servers = [];
  /** Addresses where something answers on the link's port but may not be read. */
  var unreadable = [];
  /** This TV's address ('' = not known). */
  var tvAddress = '';
  /** The findings, in the order they were made: [name, text]. */
  var findings = [];
  /** Whether a look round the network is running. */
  var looking = false;
  /** How far the look is: addresses asked. */
  var looked = 0;
  /** The Public library's list (Epubunum's notes/Web-libraries.md). */
  var PUBLIC_LIST = 'https://public.libunum.com/library.json';
  /** The Public library's /slice: a Cloudflare Worker on the library's own address (its
      workers.dev address is off since it got this route - notes/webOS.md 9). */
  var PUBLIC_SLICE = 'https://public.libunum.com/slice';
  /** The port a computer takes the log on. */
  var LOG_PORT = 8099;
  /** The least sound (bytes) a book the probe picks by itself has: minutes, for the seeks and speeds. */
  var SOUND_LEAST = 2 * 1024 * 1024;

  /**
   * Keeps a finding (a later one of the same name takes its place).
   * @param name what was asked.
   * @param text what was found.
   */
  function find(name, text) {
    var i;
    for (i = 0; i < findings.length; i++) {
      if (findings[i][0] === name) {
        findings[i][1] = text;
        return;
      }
    }
    findings.push([name, text]);
  }

  /**
   * Whether a finding of a name was made.
   * @param name what was asked.
   * @returns the answer.
   */
  function found(name) {
    var i;
    for (i = 0; i < findings.length; i++) {
      if (findings[i][0] === name) {
        return true;
      }
    }
    return false;
  }

  /**
   * Writes the findings so far, and the keys seen, as one block.
   */
  function showFindings() {
    var i;
    log('==== FINDINGS so far (ReaderWebOS ' + VERSION_TEXT + ') ====');
    for (i = 0; i < findings.length; i++) {
      log('  ' + findings[i][0] + ': ' + findings[i][1]);
    }
    log('  keys seen: ' + Keys.summary());
    log('====');
  }

  /**
   * A size in MB.
   * @param bytes the size.
   * @returns the text.
   */
  function mb(bytes) {
    return (Math.round(bytes / 104857.6) / 10) + ' MB';
  }

  /**
   * A server's name as a reader shows it: its nick, else its name.
   * @param server the server.
   * @returns the name.
   */
  function shown(server) {
    return String(server.info.nick || server.info.name || server.host);
  }

  /**
   * Whether the engine takes a piece of newer JavaScript.
   * @param code the code.
   * @returns yes or no.
   */
  function takes(code) {
    try {
      /* jshint evil: true */
      return new Function(code) ? 'yes' : 'no';
    } catch (e) {
      return 'no';
    }
  }

  /**
   * What this engine is and has.
   */
  function platform() {
    var agent = navigator.userAgent;
    var chrome = /Chrom(?:e|ium)\/(\d+)/.exec(agent);
    var launches = Number(Store.get('launches') || '0') + 1;
    var palm = window.PalmSystem || window.webOSSystem;
    var css = window.CSS && window.CSS.supports;
    log('engine: ' + agent);
    log('page: ' + location.href);
    log('origin: location.origin "' + location.origin + '", document.domain "' + document.domain + '"');
    log('screen: ' + screen.width + ' x ' + screen.height + ', window ' + window.innerWidth + ' x ' +
      window.innerHeight + ', devicePixelRatio ' + window.devicePixelRatio);
    log('has: Promise ' + (window.Promise ? 'yes' : 'no') + ', fetch ' + (window.fetch ? 'yes' : 'no') +
      ', crypto.getRandomValues ' + (window.crypto && window.crypto.getRandomValues ? 'yes' : 'no') +
      ', crypto.subtle ' + (window.crypto && window.crypto.subtle ? 'yes' : 'no') +
      ', TextDecoder ' + (window.TextDecoder ? 'yes' : 'no') +
      ', MediaSource ' + (window.MediaSource ? 'yes' : 'no') +
      ', WebAssembly ' + (window.WebAssembly ? 'yes' : 'no'));
    log('JavaScript: let / arrow functions ' + takes('let a = () => 1; return a();') +
      ', async / await ' + takes('return (async function () { await 1; });') +
      ', a?.b and ?? ' + takes('var a = null; return a?.b ?? 1;') +
      ', class fields ' + takes('class A { b = 1; } return A;'));
    log('CSS: flex ' + (css && CSS.supports('display', 'flex') ? 'yes' : css ? 'no' : '?') +
      ', grid ' + (css && CSS.supports('display', 'grid') ? 'yes' : css ? 'no' : '?') +
      ', variables ' + (css && CSS.supports('--a', '0') ? 'yes' : css ? 'no' : '?'));
    Store.set('launches', String(launches));
    log('storage: localStorage ' + (Store.ok() ? 'keeps values' : 'DOES NOT WORK') + '; this is launch ' + launches +
      ' (1 after an install means an install forgets what was kept)');
    log('webOS: PalmSystem ' + (window.PalmSystem ? 'yes' : 'no') + ', webOSSystem ' + (window.webOSSystem ? 'yes' : 'no') +
      ', PalmServiceBridge ' + (window.PalmServiceBridge ? 'yes' : 'no') + ', WebOSServiceBridge ' +
      (window.WebOSServiceBridge ? 'yes' : 'no'));
    if (palm) {
      try {
        log('webOS: identifier "' + palm.identifier + '", country "' + palm.country + '", locale "' + palm.locale + '"');
        log('webOS: deviceInfo ' + String(palm.deviceInfo).substring(0, 700));
        log('webOS: launchParams ' + String(palm.launchParams).substring(0, 200));
      } catch (e) {
        log('webOS: its system object could not be read - ' + e);
      }
    }
    find('engine', (chrome ? 'Chromium ' + chrome[1] : 'not Chromium by its name') + '; origin "' + location.origin + '"');
    find('reader id', Link.readerId() + ' (kept: ' + (Store.ok() ? 'yes' : 'NO') + ')');
  }

  /**
   * One call of a Luna service through the bridge every webOS web app has
   * (what LG's webOSTV.js wraps), answered once.
   * @param uri the service and method ("luna://com.palm.connectionmanager/getStatus").
   * @param params its parameters.
   * @param done called with (the answer's object or null, why not).
   */
  function luna(uri, params, done) {
    var Bridge = window.WebOSServiceBridge || window.PalmServiceBridge;
    var finished = false;
    var bridge;

    // Answers once: the service's word, or why there is none.
    function say(o, why) {
      if (!finished) {
        finished = true;
        done(o, why);
      }
    }

    if (!Bridge) {
      done(null, 'no service bridge here (not a webOS TV)');
      return;
    }
    try {
      bridge = new Bridge();
      bridge.onservicecallback = function (message) {
        var o = null;
        try {
          o = JSON.parse(message);
        } catch (e) {
          o = null;
        }
        say(o, o ? '' : 'its answer was not JSON');
      };
      bridge.call(uri, JSON.stringify(params));
    } catch (e) {
      say(null, 'the call raised - ' + e);
      return;
    }
    setTimeout(function () {
      say(null, 'no answer in 4 s');
    }, 4000);
  }

  /**
   * The TV's model, webOS version and network address, by Luna.
   * @param done called when both were asked.
   */
  function television(done) {
    luna('luna://com.webos.service.tv.systemproperty/getSystemInfo',
      {keys: ['modelName', 'firmwareVersion', 'sdkVersion', 'UHD']}, function (o, why) {
        if (o && o.returnValue !== false) {
          log('tv: model ' + o.modelName + ', webOS (sdkVersion) ' + o.sdkVersion + ', firmware ' + o.firmwareVersion +
            ', UHD ' + o.UHD);
          find('tv', 'model ' + o.modelName + ', webOS ' + o.sdkVersion + ', firmware ' + o.firmwareVersion);
        } else {
          log('tv: getSystemInfo - ' + (why || JSON.stringify(o)));
          find('tv', 'not told (' + (why || 'refused') + ')');
        }
        luna('luna://com.palm.connectionmanager/getStatus', {}, function (s, whyNot) {
          var wired = s && s.wired;
          var wifi = s && s.wifi;
          if (s && s.returnValue !== false) {
            log('tv: network - wired ' + (wired ? wired.state + ' ' + (wired.ipAddress || '') : '?') + ', wifi ' +
              (wifi ? wifi.state + ' ' + (wifi.ipAddress || '') : '?') + ', internet ' + s.isInternetConnectionAvailable);
            if (wired && wired.state === 'connected' && wired.ipAddress) {
              tvAddress = String(wired.ipAddress);
            } else if (wifi && wifi.state === 'connected' && wifi.ipAddress) {
              tvAddress = String(wifi.ipAddress);
            }
          } else {
            log('tv: getStatus - ' + (whyNot || JSON.stringify(s)));
          }
          find('tv address', tvAddress || 'not told');
          done();
        });
      });
  }

  /**
   * Takes a BookManager into the list (once per address).
   * @param host its address.
   * @param port its port.
   * @param info what its /info said.
   * @returns the server.
   */
  function addServer(host, port, info) {
    var i, server;
    for (i = 0; i < servers.length; i++) {
      if (servers[i].host === host && servers[i].port === port) {
        servers[i].info = info;
        servers[i].id = String(info.id || '');
        return servers[i];
      }
      // one server heard at two of its addresses: its first address is kept
      if (info.id && servers[i].id === String(info.id)) {
        if (!servers[i].also) {
          servers[i].also = true;
          log('found: "' + shown(servers[i]) + '" answers at ' + host + ':' + port + ' too - asked at ' +
            servers[i].host + ':' + servers[i].port + ', where it was found first');
        }
        return servers[i];
      }
    }
    server = {host: host, port: port, info: info, id: String(info.id || ''), session: '', books: null};
    servers.push(server);
    log('found: ' + info.app + ' "' + shown(server) + '" at ' + host + ':' + port + ' - link ' + info.link +
      ', id ' + info.id + (info.version ? ', version ' + info.version : '') + ', takes tickets ' + info.ticket +
      (Link.tokenFor(server.id) ? ' - PAIRED with this reader' : ''));
    Store.set('lastAddress', host + ':' + port);
    mainMenu(false);
    return server;
  }

  /**
   * Asks one address for /info; when the page may not read the answer,
   * asks whether anything answered at all.
   * @param host the address.
   * @param port the port.
   * @param timeoutMs gives up after this long.
   * @param done called with 'found', 'unreadable' or 'nobody', and the server when found.
   */
  function ask(host, port, timeoutMs, done) {
    Link.getInfo(host, port, timeoutMs, function (info, answer) {
      if (info) {
        find('GET /info (no headers of ours)', 'read: status ' + answer.status + ' in ' + answer.ms + ' ms');
        // only "app":"BookManager" with an id is a library (Link-protocol 4.3): Creator
        // (EpubBuilder) and the readers answer /info on the same ports
        if (info.app !== 'BookManager' || !info.id) {
          log('look: ' + String(info.app).substring(0, 40) + ' "' + String(info.nick || info.name || '').substring(0, 60) +
            '" answers at ' + host + ':' + port + ' - not a BookManager: not listed');
          done('nobody');
          return;
        }
        done('found', addServer(host, port, info));
        return;
      }
      if (answer.status !== 0) {
        log('look: ' + host + ':' + port + ' answered HTTP ' + answer.status + ' - not a BookManager');
        done('nobody');
        return;
      }
      if (answer.why !== 'error') {
        done('nobody');
        return;
      }
      // refused at once: nobody on that port - or an answer the engine
      // would not let the page read. Asked again in a way it does not stop
      Link.answers('http://' + host + ':' + port + '/info', timeoutMs, function (came) {
        if (came === 'yes') {
          unreadable.push(host + ':' + port);
          // (a line each for the first few)
          if (unreadable.length <= 6) {
            log('look: SOMETHING ANSWERS at ' + host + ':' + port + ' BUT THE PAGE MAY NOT READ IT - the engine\'s ' +
              'cross-origin rules (CORS): the server must answer with Access-Control-Allow-Origin');
          }
          find('GET /info (no headers of ours)', 'NOT READABLE - the server answered, the engine kept it from the ' +
            'page (CORS); seen at ' + unreadable.slice(0, 6).join(', ') + (unreadable.length > 6 ? ' and ' +
            (unreadable.length - 6) + ' more' : ''));
          done('unreadable');
        } else {
          done('nobody');
        }
      });
    });
  }

  /**
   * "Look on this network" (Link-protocol 4.5): every address of the
   * TV's network asked for /info on the link's first port, 32 at a time.
   */
  function look() {
    var parts = tvAddress.split('.');
    var next = 1;
    var busy = 0;
    var before = servers.length;
    var began = sinceStart();

    // Asks the next addresses, 32 at a time; says the outcome when all were asked.
    function more() {
      var host;
      while (busy < 32 && next <= 254) {
        host = parts[0] + '.' + parts[1] + '.' + parts[2] + '.' + next;
        next++;
        if (host === tvAddress) {
          looked++;
          continue;
        }
        busy++;
        ask(host, LINK_HTTP_PORT, 1500, function () {
          busy--;
          looked++;
          more();
        });
      }
      if (busy === 0 && next > 254 && looking) {
        looking = false;
        log('look: asked ' + parts[0] + '.' + parts[1] + '.' + parts[2] + '.1 - 254 on port ' + LINK_HTTP_PORT + ' in ' +
          Math.round((sinceStart() - began) / 100) / 10 + ' s - ' + (servers.length - before) + ' BookManager(s) found' +
          (unreadable.length ? ', ' + unreadable.length + ' answer(s) the page may not read' : ''));
        find('look on this network', servers.length + ' found' + (unreadable.length ? ', ' + unreadable.length +
          ' answer(s) the page may not read' : ''));
        mainMenu(false);
        if (servers.length === 0 && unreadable.length) {
          log('look: answers came, none the page may read - BookManager must answer with CORS headers before a ' +
            'reader in a web page can go on; the keys, the Public library and "Send the log" can still be tried');
        } else if (servers.length === 0) {
          log('look: none found - "Type BookManager\'s address" asks one address (its log\'s first lines show it)');
        }
      }
    }

    if (looking) {
      return;
    }
    if (parts.length !== 4) {
      log('look: this TV\'s address is not known - type BookManager\'s address instead');
      return;
    }
    looking = true;
    looked = 0;
    log('look: asking ' + parts[0] + '.' + parts[1] + '.' + parts[2] + '.1 - 254 for /info on port ' + LINK_HTTP_PORT + ' ...');
    mainMenu(false);
    more();
  }

  /**
   * An address typed on the pad: "a.b.c.d" (the link's ten ports tried)
   * or "a.b.c.d:port".
   */
  function typeAddress() {
    Pad.ask('BookManager\'s address (its log\'s first lines show it): 192.168.1.20 or 192.168.1.20:47821',
      Store.get('lastAddress'), true, 21, function (text) {
        var m = text === null ? null : /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})(?::(\d{1,5}))?$/.exec(text);
        var host, port, tried;
        if (text === null) {
          return;
        }
        if (!m || Number(m[1]) > 223 || Number(m[1]) === 0 || Number(m[2]) > 255 || Number(m[3]) > 255 ||
            Number(m[4]) > 255 || (m[5] && (Number(m[5]) < 1 || Number(m[5]) > 65535))) {
          log('address: "' + text + '" is not an address (four numbers 0 - 255, then perhaps :port)');
          return;
        }
        host = Number(m[1]) + '.' + Number(m[2]) + '.' + Number(m[3]) + '.' + Number(m[4]);
        port = m[5] ? Number(m[5]) : LINK_HTTP_PORT;
        tried = 0;

        // Asks the address on one port; a refused port goes on to the next of the ten.
        function tryPort() {
          log('address: asking ' + host + ':' + port + ' for /info ...');
          ask(host, port, 3000, function (what, server) {
            tried++;
            if (what === 'found') {
              serverMenu(server, false);
            } else if (what === 'nobody' && !m[5] && tried < 10) {
              // (a refused port goes on to the next of the ten)
              port++;
              tryPort();
            } else if (what === 'nobody') {
              log('address: no BookManager answered at ' + host);
            }
          });
        }

        tryPort();
      });
  }

  /**
   * Says why a call that got no readable answer failed: nobody there, or
   * an answer the engine kept from the page.
   * @param what the call's name for the log and the findings.
   * @param url an address of the same server that is safe to ask again (a server's /info).
   * @param answer its answer.
   * @param done called when it was said.
   */
  function explain(what, url, answer, done) {
    if (answer.status !== 0) {
      log(what + ': ' + Link.failure(answer));
      find(what, 'refused: ' + Link.failure(answer));
      done();
      return;
    }
    Link.answers(url, 3000, function (came) {
      if (came === 'yes') {
        log(what + ': THE SERVER ANSWERS BUT THE PAGE MAY NOT READ IT (' + answer.why + ' after ' + answer.ms +
          ' ms) - the engine\'s cross-origin rules; with headers of the link\'s own the engine first asks OPTIONS ' +
          '(the preflight), which the server must answer too');
        find(what, 'NOT READABLE - the engine\'s cross-origin rules (CORS / its preflight)');
      } else {
        log(what + ': no answer (' + answer.why + ' after ' + answer.ms + ' ms' + (came === 'unknown' ?
          '; whether the server answered cannot be told here' : '; nothing answers there') + ')');
        find(what, 'no answer (' + answer.why + ')');
      }
      done();
    });
  }

  /**
   * Pairs with a server by the 6-digit code it shows (Link-protocol 6a).
   * @param server the server.
   */
  function pair(server) {
    log('pair: asking "' + shown(server) + '" for a code (POST /pair) ...');
    Link.askPair(server, function (message, answer) {
      if (!message) {
        explain('POST /pair', Link.base(server) + '/info', answer, function () {});
        return;
      }
      log('pair: it says "' + message + '" (' + answer.ms + ' ms)');
      find('POST /pair', 'read: ' + answer.status);
      Pad.ask('The 6-digit code "' + shown(server) + '" shows (its admin program\'s Devices tab, or its panel)',
        '', false, 6, function (code) {
          if (code === null || code.length !== 6) {
            log('pair: no code typed - not paired');
            return;
          }
          Link.confirmPair(server, code, function (token, confirmed) {
            if (!token) {
              log('pair: not paired - ' + Link.failure(confirmed));
              return;
            }
            Link.keepToken(server.id, token);
            log('pair: PAIRED with "' + shown(server) + '" (' + confirmed.ms + ' ms) - the token kept under its id');
            find('pairing by the code', 'paired with "' + shown(server) + '"');
            check(server);
          });
        });
    });
  }

  /**
   * A server chosen: has it prove the pairing (link 2), lists its books
   * with a signed call, and goes on to a book and its sound.
   * @param server the server.
   */
  function check(server) {
    if (!Link.tokenFor(server.id)) {
      log('check: not paired with "' + shown(server) + '" yet');
      pair(server);
      return;
    }
    log('check: asking "' + shown(server) + '" to prove our pairing (GET /info?client=..&nonce=..) ...');
    Link.prove(server, function (why, answer) {
      if (why) {
        log('check: NOT PROVED - ' + why);
        find('link 2: the server proves the pairing', 'NO - ' + why);
        if (why.indexOf('no pairing') >= 0) {
          // (the server's word that the pairing is gone: forgotten here too, and asked for again)
          Link.keepToken(server.id, '');
          pair(server);
        }
        return;
      }
      log('check: PROVED (link 2) in ' + answer.ms + ' ms - a session for ' + server.info.lasts + ' s');
      find('link 2: the server proves the pairing', 'yes, at ' + server.host + ':' + server.port);
      log('check: GET /books, signed (X-Link-Id, -Session, -Nonce, -Proof) ...');
      Link.books(server, function (books, listed) {
        var i, bySize;
        if (!books) {
          explain('signed call (the link\'s own headers)', Link.base(server) + '/info', listed, function () {});
          return;
        }
        books.sort(function (a, b) {
          return a.name < b.name ? -1 : a.name > b.name ? 1 : 0;
        });
        server.books = books;
        log('check: ' + books.length + ' book(s) in ' + listed.ms + ' ms');
        find('signed call (the link\'s own headers)', 'read: /books, ' + books.length + ' book(s), ' + listed.ms + ' ms');
        for (i = 0; i < books.length && i < 5; i++) {
          log('check:   ' + books[i].name + ' (' + mb(books[i].size) + ')');
        }
        serverMenu(server, true);
        // on with a book that has sound: the smallest first, a few tried
        bySize = books.slice(0).sort(function (a, b) {
          return a.size - b.size;
        });
        log('check: going on with the smallest book that has sound ("Its books" chooses another)');
        tryBook(server, bySize, 0);
      });
    });
  }

  /**
   * Where an MP4 sound's index (its "moov" box) lies, told from the
   * sound's first bytes: before the sound itself ("mdat") a player can
   * begin at once; after it, a player must fetch the file's END before
   * the first sound.
   * @param bytes the sound's first bytes (a few KiB).
   * @returns 'start', 'end', or 'unknown'.
   */
  function mp4Index(bytes) {
    var at = 0;
    var size, type;
    while (at + 8 <= bytes.length) {
      size = bytes[at] * 0x1000000 + ((bytes[at + 1] << 16) | (bytes[at + 2] << 8) | bytes[at + 3]);
      type = String.fromCharCode(bytes[at + 4], bytes[at + 5], bytes[at + 6], bytes[at + 7]);
      if (type === 'moov') {
        return 'start';
      }
      if (type === 'mdat') {
        return 'end';
      }
      // (a box's size is the file's word: never followed backwards or on the spot)
      if (size < 8) {
        return 'unknown';
      }
      at += size;
    }
    return 'unknown';
  }

  /**
   * Opens the books of a list one after the other until one has sound.
   * @param server the server.
   * @param books the books, in the order to try them.
   * @param at the one to try now.
   */
  function tryBook(server, books, at) {
    if (at >= books.length || at >= 12) {
      log('check: no book with minutes of sound among the ' + at + ' smallest - "Its books" chooses one');
      return;
    }
    openBook(server, books[at], function () {
      tryBook(server, books, at + 1);
    });
  }

  /**
   * Finds a book's sound in its ZIP directory and plays it.
   * @param what the log's first word.
   * @param name the book's name.
   * @param size its size.
   * @param readAt reads its bytes.
   * @param addressOf gives the player's address for (offset, length, type).
   * @param onNone called when the book has no sound that can be played (may be null).
   */
  function soundOf(what, name, size, readAt, addressOf, onNone) {
    var began = sinceStart();
    Zip.readDirectory(size, readAt, function (entries, why, reads) {
      var best = null;
      var packed = 0;
      var i, type;
      if (!entries) {
        log(what + ': "' + name + '" - ' + why + (why.indexOf('no end record') >= 0 ?
          ' - a book still being copied onto the server looks so' : ''));
        // (looking for a book by itself: on to the next one)
        if (onNone) {
          onNone();
        } else {
          find(what + ': a book\'s directory', 'NO - ' + why);
        }
        return;
      }
      log(what + ': "' + name + '" - its directory: ' + entries.length + ' file(s), read in ' + reads + ' call(s), ' +
        (sinceStart() - began) + ' ms');
      find(what + ': a book\'s directory', entries.length + ' files in ' + (sinceStart() - began) + ' ms');
      for (i = 0; i < entries.length; i++) {
        type = Zip.audioType(entries[i].name);
        if (type && entries[i].method === 0) {
          if (!best || entries[i].size > best.size) {
            best = entries[i];
          }
        } else if (type) {
          packed++;
        }
      }
      if (best && onNone && best.size < SOUND_LEAST) {
        // (looking for a book by itself: one whose sound is long enough for the test)
        log(what + ': its sound is short (' + mb(best.size) + ') - not this one for the test');
        onNone();
        return;
      }
      if (!best) {
        log(what + ': no sound stored in it' + (packed ? ' (' + packed + ' sound file(s) are compressed: they cannot be sliced)' :
          ' (a book without narration)'));
        if (onNone) {
          onNone();
        } else {
          find(what + ': sound', 'none in "' + name + '"');
        }
        return;
      }
      Zip.dataOffset(best, readAt, function (offset, whyNot) {
        var url;
        if (offset < 0) {
          log(what + ': ' + whyNot);
          return;
        }
        type = Zip.audioType(best.name);
        url = addressOf(offset, best.size, type);
        log(what + ': its longest sound is ' + best.name + ' (' + mb(best.size) + ', ' + type + ') at byte ' + offset);

        // Plays the sound and runs the test on it.
        function play() {
          Sound.test(url, what + ' - ' + url.replace(/proof=[0-9a-f]+/, 'proof=...'), function (lines, whole) {
            // (a sound too short for the whole test does not take a whole test's place)
            if (whole || !found(what + ': sound')) {
              find(what + ': sound', lines.join(' | '));
            }
            if (lines.join(' ').indexOf('ERROR') < 0) {
              showFindings();
              return;
            }
            // the player refused it: what the same address answers the page
            Link.http({method: 'GET', url: url, headers: {'Range': 'bytes=0-15'}, binary: true, timeoutMs: 10000},
              function (answer) {
                var line = answer.status === 0 ? 'no answer the page may read (' + answer.why + ')' :
                  'HTTP ' + answer.status + ', Content-Type "' + answer.header('Content-Type') + '", Content-Range "' +
                  answer.header('Content-Range') + '", its first bytes "' +
                  Link.bytesText(answer.bytes).substring(0, 16).replace(/[^ -~]/g, '.') + '"';
                log(what + ': the sound\'s address, asked by the page for its first 16 bytes: ' + line +
                  ' (a sound answers 206, audio/..., and an MP4 begins "....ftyp")');
                find(what + ': the refused sound\'s address', line);
                showFindings();
              });
          });
        }

        if (type !== 'audio/mp4') {
          play();
          return;
        }
        // an MP4's first bytes say where its index is - what the first sound waits for
        readAt(offset, Math.min(4096, best.size), function (head) {
          var where = head ? mp4Index(head) : 'unknown';
          log(what + ': the sound\'s index (moov) is ' + (where === 'start' ? 'at its START - a player can begin at once' :
            where === 'end' ? 'at its END - a player fetches the end of the ' + mb(best.size) + ' before the first sound' :
            'not told by its first bytes'));
          find(what + ': the sound\'s index', where === 'unknown' ? 'not told' : 'at its ' + where);
          play();
        });
      });
    });
  }

  /**
   * Opens a BookManager's book: its blocks by signed /book calls, its
   * sound by a signed /slice address.
   * @param server the server.
   * @param book {path, name, size}.
   * @param onNone called when it has no sound that can be played (may be null).
   */
  function openBook(server, book, onNone) {
    var block = Math.min(STREAM_BLOCK, book.size);

    // Reads the book's bytes by a signed /book call.
    function readAt(offset, length, done) {
      Link.readBook(server, book.path, offset, length, function (bytes, answer) {
        done(bytes, bytes ? '' : Link.failure(answer));
      });
    }

    Sound.stop();
    log('book: "' + book.name + '" (' + mb(book.size) + ') of "' + shown(server) + '"');
    // one block as the reader reads them, timed
    Link.readBook(server, book.path, 0, block, function (bytes, answer) {
      if (!bytes) {
        log('book: its first block - ' + Link.failure(answer));
        find('/book block', 'NO - ' + Link.failure(answer));
        return;
      }
      log('book: a block of ' + bytes.length + ' bytes in ' + answer.ms + ' ms (' +
        Math.round(bytes.length / 1024 / Math.max(answer.ms, 1) * 1000) + ' KiB/s); X-Link-Size reads "' +
        answer.header('X-Link-Size') + '", X-Link-Offset "' + answer.header('X-Link-Offset') +
        '" (empty = the engine hides the headers: Access-Control-Expose-Headers)');
      find('/book block', bytes.length + ' bytes in ' + answer.ms + ' ms; X-Link-Size reads "' +
        answer.header('X-Link-Size') + '"');
      soundOf('book', book.name, book.size, readAt, function (offset, length, type) {
        return Link.sliceUrl(server, book.path, offset, length, type);
      }, onNone || null);
    });
  }

  /**
   * The books of a server, to choose one.
   * @param server the server.
   */
  function chooseBook(server) {
    var items = [];
    var i;
    if (!server.books) {
      log('books: not listed yet - "Check it" first');
      return;
    }
    for (i = 0; i < server.books.length; i++) {
      items.push({
        label: server.books[i].name,
        note: mb(server.books[i].size),
        run: (function (book) {
          return function () {
            Menu.back();
            openBook(server, book, null);
          };
        })(server.books[i])
      });
    }
    Menu.show('Books of ' + shown(server) + ' - OK plays one', items);
  }

  /**
   * The Public library (Epubunum's notes/Web-libraries.md): its list, a
   * book's bytes by HTTPS ranges, its sound by the web's own /slice.
   */
  function publicLibrary() {
    log('public: GET ' + PUBLIC_LIST + ' ...');
    Link.http({method: 'GET', url: PUBLIC_LIST, timeoutMs: 15000}, function (answer) {
      var list = Link.json(answer).books;
      var path, url;
      if (answer.status !== 200 || !(list instanceof Array) || !list.length) {
        explain('public library: its list', PUBLIC_LIST, answer, function () {});
        return;
      }
      log('public: ' + list.length + ' book(s) in ' + answer.ms + ' ms');
      find('public library: its list', 'read: ' + list.length + ' book(s), ' + answer.ms + ' ms');
      path = String(list[0].path);
      url = /^https:/.test(path) ? path : PUBLIC_LIST.replace(/[^\/]*$/, '') + path;
      // its size: one byte asked for, the size read from Content-Range
      Link.http({method: 'GET', url: url, headers: {'Range': 'bytes=0-0'}, binary: true, timeoutMs: 15000},
        function (first) {
          var range = first.header('Content-Range');
          var m = /\/(\d+)\s*$/.exec(range);
          if (first.status !== 206 || !m) {
            if (first.status === 0) {
              explain('public library: a Range read', url, first, function () {});
            } else {
              log('public: Range bytes=0-0 of ' + path + ' - HTTP ' + first.status + ', Content-Range reads "' + range +
                '" (empty = the bucket\'s CORS policy must expose it)');
              find('public library: a Range read', 'HTTP ' + first.status + ', Content-Range "' + range + '"');
            }
            return;
          }
          log('public: ' + path + ' is ' + mb(Number(m[1])) + ' (Content-Range read, ' + first.ms + ' ms)');
          find('public library: a Range read', 'read: 206, Content-Range "' + range + '"');
          soundOf('public', path, Number(m[1]), function (offset, length, done) {
            Link.http({
              method: 'GET', url: url, headers: {'Range': 'bytes=' + offset + '-' + (offset + length - 1)},
              binary: true, timeoutMs: 30000
            }, function (got) {
              done(got.status === 206 ? got.bytes : null, got.status === 206 ? '' : Link.failure(got));
            });
          }, function (offset, length, type) {
            return PUBLIC_SLICE + '?path=' + Link.encode(path) + '&offset=' + offset + '&length=' + length +
              '&type=' + Link.encode(type);
          }, null);
        });
    });
  }

  /**
   * Sends the whole log to a computer that listens for it (README.md:
   * nc -l 8099 > probe.txt). The call's own lines there show the Origin
   * header this TV sends.
   */
  function sendLog() {
    Pad.ask('The address of the computer that listens for the log (nc -l ' + LOG_PORT + ' > probe.txt)',
      Store.get('logHost'), true, 21, function (text) {
        var m = text === null ? null : /^(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})(?::(\d{1,5}))?$/.exec(text);
        var body;
        if (text === null) {
          return;
        }
        if (!m) {
          log('log: "' + text + '" is not an address');
          return;
        }
        Store.set('logHost', text);
        showFindings();
        body = Log.text();
        log('log: sending ' + body.length + ' characters to ' + m[1] + ':' + (m[2] || LOG_PORT) + ' ...');
        Link.http({
          method: 'POST', url: 'http://' + m[1] + ':' + (m[2] || LOG_PORT) + '/probe-log', body: body, timeoutMs: 4000
        }, function (answer) {
          // (nc answers nothing: a timeout is what a log that arrived looks like)
          log('log: ' + (answer.why === 'timeout' ? 'sent - no answer, as nc gives none: look at probe.txt' :
            answer.status ? 'sent - HTTP ' + answer.status : 'NOT sent (' + answer.why + ' after ' + answer.ms +
            ' ms): is it listening, and the address right?'));
        });
      });
  }

  /**
   * A server's own list of rows.
   * @param server the server.
   * @param again true = the list is shown already: only its rows change.
   */
  function serverMenu(server, again) {
    var items = [
      {label: 'Check it (pair, prove, list, play)', run: function () {
        check(server);
      }},
      {label: 'Its books', note: server.books ? String(server.books.length) : 'not listed', run: function () {
        chooseBook(server);
      }},
      {label: 'Sound: play / pause', run: Sound.toggle},
      {label: 'Sound: speed 1 > 1.25 > 1.5 > 0.75', run: Sound.speed},
      {label: 'Sound: stop', run: Sound.stop},
      {label: 'Pair again by its code', run: function () {
        pair(server);
      }},
      {label: 'Forget its pairing', run: function () {
        Link.keepToken(server.id, '');
        server.session = '';
        log('pair: the pairing with "' + shown(server) + '" is forgotten here (the server still lists it)');
      }}
    ];
    var title = shown(server) + ' - ' + server.host + ':' + server.port;
    if (again) {
      if (Menu.depth() === 2) {
        Menu.update(title, items);
      }
      return;
    }
    Menu.show(title, items);
    check(server);
  }

  /**
   * The first list.
   * @param first true = shown for the first time.
   */
  function mainMenu(first) {
    var items = [];
    var i;
    for (i = 0; i < servers.length; i++) {
      items.push({
        label: shown(servers[i]),
        note: servers[i].host + (Link.tokenFor(servers[i].id) ? ' - paired' : ''),
        run: (function (server) {
          return function () {
            serverMenu(server, false);
          };
        })(servers[i])
      });
    }
    items.push({label: 'Look on this network', note: looking ? 'looking ...' : tvAddress, run: look});
    items.push({label: 'Type BookManager\'s address', run: typeAddress});
    items.push({label: 'Public library', run: publicLibrary});
    items.push({label: 'Sound: play / pause', run: Sound.toggle});
    items.push({label: 'Sound: speed 1 > 1.25 > 1.5 > 0.75', run: Sound.speed});
    items.push({label: 'Sound: stop', run: Sound.stop});
    items.push({label: 'Findings so far', run: showFindings});
    items.push({label: 'Send the log to a computer', run: sendLog});
    items.push({label: 'Forget everything kept', run: function () {
      Store.set('linkTokens', '');
      Store.set('readerId', '');
      Store.set('lastAddress', '');
      Store.set('logHost', '');
      Store.set('launches', '');
      Store.set('reader', '');
      Store.set('readerBooks', '');
      Store.set('readerPlaces', '');
      Store.set('readerOpened', '');
      Store.set('readerTextSize', '');
      Store.set('readerHighlight', '');
      Store.set('readerBedMarks', '');
      Store.set('readerAwakeTest', '');
      Store.set('readerKeepScreen', '');
      Store.set('readerSpeed', '');
      Store.set('readerFollow', '');
      Store.set('readerLibraryOrder', '');
      Store.set('readerColumns', '');
      Store.set('readerBigBook', '');
      Store.set('readerShowUnavailable', '');
      Store.set('readerTheme', '');
      Store.set('readerDebug', '');
      Store.set('readerLibrary', '');
      Store.set('readerPublic', '');
      Store.set('readerAdded', '');
      Store.set('readerRefreshVideo', '');
      Store.set('readerRefreshLength', '');
      try {
        window.indexedDB.deleteDatabase('reader');
      } catch (e) {
        // (no database here: nothing of the covers was kept)
      }
      log('kept: forgotten - the pairings, this reader\'s id, the addresses, the reader\'s own too (the servers still list the pairings)');
    }});
    items.push({label: 'Back to the reader', run: function () {
      log('to the reader');
      Sound.stop();
      window.location.href = 'index.html';
    }});
    items.push({label: 'Exit', run: function () {
      log('exit: window.close()');
      window.close();
    }});
    if (first) {
      Menu.show('ReaderWebOS ' + VERSION_TEXT, items);
    } else if (Menu.depth() === 1) {
      Menu.update('ReaderWebOS ' + VERSION_TEXT, items);
    }
  }

  /**
   * A key of the remote.
   * @param e the keydown event.
   */
  function onKey(e) {
    var code = e.keyCode;
    var taken = true;
    Keys.note(e);
    if (Pad.isOpen()) {
      Pad.key(code);
    } else if (code === 38) {
      Menu.move(-1);
    } else if (code === 40) {
      Menu.move(1);
    } else if (code === 33) {
      Menu.move(-10);
    } else if (code === 34) {
      Menu.move(10);
    } else if (code === 13) {
      // (a held OK is one press)
      if (!e.repeat) {
        Menu.choose();
      }
    } else if (code === 37) {
      Log.scroll(true);
    } else if (code === 39) {
      Log.scroll(false);
    } else if (code === 461 || code === 27 || code === 8 || code === 10009) {
      if (!e.repeat && !Menu.back()) {
        // Back at the first list: sound stopped, else the probe stays (the list's Exit leaves)
        if (!Sound.stop()) {
          Keys.sayOnce('back', 'key: Back at the first list - the probe stays; its last row, Exit, leaves');
        }
      } else if (Menu.depth() === 1) {
        mainMenu(false);
      }
    } else if (code === 415 || code === 19 || code === 10252 || code === 32) {
      if (!e.repeat) {
        Sound.toggle();
      }
    } else if (code === 413) {
      Sound.stop();
    } else {
      taken = false;
    }
    if (taken && e.preventDefault) {
      e.preventDefault();
    }
  }

  /**
   * Listens for what the TV tells a page beyond keys: the pointer, the
   * page hidden and shown, webOS's own events.
   */
  function listen() {
    var names = ['webOSLaunch', 'webOSRelaunch', 'webOSLocaleChange', 'keyboardStateChange'];
    var i;
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousemove', function (e) {
      Keys.sayOnce('move', 'pointer: it moves (first at ' + e.clientX + ', ' + e.clientY + ')');
    });
    document.addEventListener('mousedown', function (e) {
      Keys.sayOnce('mousedown', 'pointer: its button goes down (first at ' + e.clientX + ', ' + e.clientY + ')');
    });
    document.addEventListener('mouseup', function (e) {
      Keys.sayOnce('mouseup', 'pointer: its button comes up (first at ' + e.clientX + ', ' + e.clientY + ')');
    });
    document.addEventListener('click', function (e) {
      Keys.sayOnce('click', 'pointer: a click (first at ' + e.clientX + ', ' + e.clientY + ', button ' + e.button + ')');
    });
    document.addEventListener('wheel', function (e) {
      Keys.sayOnce('wheel', 'pointer: its wheel turns (first deltaY ' + e.deltaY + ')');
      Log.scroll(e.deltaY < 0);
    });
    document.addEventListener('cursorStateChange', function (e) {
      log('pointer: cursorStateChange - ' + (e.detail && e.detail.visibility ? 'shown' : 'hidden'));
    });
    document.addEventListener('visibilitychange', function () {
      log('page: ' + (document.hidden ? 'HIDDEN' : 'shown again') + ' (visibilitychange)');
    });
    document.addEventListener('webkitvisibilitychange', function () {
      Keys.sayOnce('webkitvisibility', 'page: webkitvisibilitychange comes too (webkitHidden ' + document.webkitHidden + ')');
    });
    for (i = 0; i < names.length; i++) {
      document.addEventListener(names[i], (function (name) {
        return function (e) {
          var detail = '';
          try {
            detail = JSON.stringify(e.detail);
          } catch (err) {
            detail = '?';
          }
          log('webOS: event ' + name + ' ' + String(detail).substring(0, 300));
        };
      })(names[i]));
    }
    window.addEventListener('error', function (e) {
      log('SCRIPT ERROR: ' + e.message + ' at ' + String(e.filename).replace(/^.*\//, '') + ':' + e.lineno);
    });
    // a line a minute while no key comes: beside it, when the screen saver came is seen
    setInterval(function () {
      var idle = Math.floor((sinceStart() - Keys.lastAt()) / 60000);
      if (idle >= 1 && idle <= 45) {
        log('idle: ' + idle + ' min without a key');
      }
    }, 60000);
  }

  /**
   * The probe's start.
   */
  function start() {
    var wrong = Sha.selfTest();
    var kept = Store.get('lastAddress');
    el('version').textContent = VERSION_TEXT;
    log('ReaderWebOS ' + VERSION_TEXT + ' - the probe');
    log('started: ' + new Date().toString());
    listen();
    platform();
    log('hashes: ' + (wrong ? 'WRONG - ' + wrong + ': link 2 cannot be spoken here' :
      'SHA-256 and HMAC give the standards\' and the link\'s test vectors'));
    find('hashes', wrong ? 'WRONG - ' + wrong : 'right');
    mainMenu(true);
    television(function () {
      var m = /^(\d+\.\d+\.\d+\.\d+)(?::(\d+))?$/.exec(kept);
      mainMenu(false);
      if (tvAddress) {
        look();
      } else if (m) {
        // (no address of the TV's: the BookManager of last time is asked)
        ask(m[1], Number(m[2] || LINK_HTTP_PORT), 3000, function () {});
      } else {
        log('look: this TV\'s address was not told - "Type BookManager\'s address"');
      }
    });
  }

  return {start: start, findings: showFindings};
})();

Probe.start();
