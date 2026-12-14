// ReaderWebOS - takes the TV's log on a computer.
//
//   npm run log        (or: node tools/logcatch.js [port])
//
// It prints this computer's addresses; ONCE, on the TV: Menu > "Send the
// log to a computer" and one of them. From then on the reader sends its
// log here by itself at every start, line by line as it is written: the
// lines are printed here and written to reader.txt. `npm run tv` listens
// the same way after it has started the reader (tools/tv.js), so nothing
// has to be waiting before the TV is started - and ends when the reader
// is left by its menu's Exit (this one goes on listening).
//
// A NEW START KEEPS THE LAST LOG (zip 22 - the owner, 2026-12-14: "it
// created a new log when I switched on TV this morning - bye,bye
// overnight log as no rotation"): the reader.txt there is moved into
// logs/ as reader-<its start, YYYY-MM-DD_hh-mm-ss>.txt before the new
// one is written; the newest 50 are kept there.
//
// The PROBE's log (its own "Send the log to a computer") comes whole, in
// one piece: it is written to probe.txt and only said here.
//
// None of these files is tracked. It answers anybody on the network who calls it
// and keeps nothing else: run it while a log is wanted. Ctrl+C ends it.

'use strict';

const http = require('http');
const fs = require('fs');
const os = require('os');

/** The port listened on unless one is given (the reader's and the probe's LOG_PORT). */
const PORT = 8099;
/** The file the reader's log is written to, in the folder this is run from. */
const READER_FILE = 'reader.txt';
/** The file the probe's log is written to. */
const PROBE_FILE = 'probe.txt';
/** The most of a body kept. */
const MOST = 4 * 1024 * 1024;
/** The folder the reader's earlier logs are kept in. */
const OLD_DIR = 'logs';
/** How many earlier logs are kept there (the oldest go). */
const OLD_MOST = 50;

/**
 * Two digits.
 * @param {number} n a number below 100.
 * @returns {string} it, with a 0 before one digit.
 */
function two(n) {
  return (n < 10 ? '0' : '') + n;
}

/**
 * Moves the reader's last log into logs/ (a new start is about to
 * write over it), named by the start its "started:" line gives - or the
 * file's own time - and lets the oldest go past OLD_MOST.
 * @returns {string} where it went ('' when there was none).
 */
function keepLast() {
  let text;
  let stat;
  try {
    stat = fs.statSync(READER_FILE);
    if (!stat.size) {
      return '';
    }
    text = fs.readFileSync(READER_FILE, 'utf8').slice(0, 2000);
  } catch (e) {
    return '';
  }
  const m = /started: ([^\n(]+)/.exec(text);
  let when = m ? new Date(m[1].trim()) : new Date(NaN);
  if (isNaN(when.getTime())) {
    when = stat.mtime;
  }
  const name = 'reader-' + when.getFullYear() + '-' + two(when.getMonth() + 1) + '-' + two(when.getDate()) + '_' +
    two(when.getHours()) + '-' + two(when.getMinutes()) + '-' + two(when.getSeconds());
  try {
    fs.mkdirSync(OLD_DIR, {recursive: true});
    let to = OLD_DIR + '/' + name + '.txt';
    for (let n = 2; fs.existsSync(to); n++) {
      to = OLD_DIR + '/' + name + '-' + n + '.txt';
    }
    fs.renameSync(READER_FILE, to);
    const old = fs.readdirSync(OLD_DIR).filter((f) => /^reader-.*\.txt$/.test(f)).sort();
    old.slice(0, Math.max(0, old.length - OLD_MOST)).forEach((f) => fs.unlinkSync(OLD_DIR + '/' + f));
    return to;
  } catch (e) {
    console.log(clock() + '  (the last log could not be kept: ' + e.message + ')');
    return '';
  }
}

/**
 * This computer's IPv4 addresses on its networks.
 * @returns {string[]} the addresses.
 */
function addresses() {
  const found = [];
  const all = os.networkInterfaces();
  Object.keys(all).forEach((name) => {
    (all[name] || []).forEach((a) => {
      if ((a.family === 'IPv4' || a.family === 4) && !a.internal) {
        found.push(a.address);
      }
    });
  });
  return found;
}

/**
 * The time now, for a line said here.
 * @returns {string} "hh:mm:ss".
 */
function clock() {
  return new Date().toTimeString().slice(0, 8);
}

/**
 * Takes one POSTed body.
 * @param {http.IncomingMessage} request the call.
 * @param {Buffer} body what it sent.
 * @param {number} size how much it sent (the body holds MOST of it at most).
 * @returns {boolean} true when the reader says it ends with this (its menu's Exit).
 */
function take(request, body, size) {
  const at = /^\/reader-log\?at=(\d+)(&end=1)?$/.exec(request.url || '');
  if (!at) {
    // the probe's: whole, each time
    fs.writeFileSync(PROBE_FILE, body);
    console.log(clock() + '  a log of ' + size + ' bytes from ' + request.socket.remoteAddress + ' (Origin: ' +
      (request.headers.origin || 'none') + ') -> ' + PROBE_FILE);
    return false;
  }
  // the reader's: the lines after those it sent before; at=0 is a new log
  if (at[1] === '0') {
    const kept = keepLast();
    fs.writeFileSync(READER_FILE, body);
    console.log(clock() + '  ---- the reader at ' + request.socket.remoteAddress + ' begins its log -> ' + READER_FILE +
      (kept ? ' (the last one kept as ' + kept + ')' : ''));
  } else {
    fs.appendFileSync(READER_FILE, body);
  }
  // (printed as they came, but for control characters)
  process.stdout.write(body.toString('utf8').replace(/[\x00-\x08\x0b-\x1f\x7f-\x9f]/g, '?'));
  if (at[2]) {
    console.log(clock() + '  ---- the reader has ended (its menu\'s Exit)');
  }
  return !!at[2];
}

/**
 * Listens for logs.
 * @param {number} port the port.
 * @param {(why: string) => void} ready called once: '' when it listens, else why it does not.
 * @param {() => void} [ended] called when the reader has said it ends (and has been answered).
 */
function listen(port, ready, ended) {
  const server = http.createServer((request, response) => {
    const parts = [];
    let size = 0;
    request.on('data', (part) => {
      // (never more kept than MOST, whatever is sent)
      if (size < MOST) {
        parts.push(part);
      }
      size += part.length;
    });
    request.on('end', () => {
      // the page may read the answer wherever it runs (a browser holds it to CORS)
      response.setHeader('Access-Control-Allow-Origin', '*');
      response.setHeader('Content-Type', 'text/plain; charset=utf-8');
      if (request.method !== 'POST' || size === 0) {
        response.end('ReaderWebOS logcatch: POST the log here\n');
        return;
      }
      const end = take(request, Buffer.concat(parts).slice(0, MOST), size);
      response.end('ok\n', () => {
        if (end && ended) {
          ended();
        }
      });
    });
  });
  server.on('error', (e) => ready(e.code === 'EADDRINUSE' ? 'port ' + port + ' is taken - is another one listening already?' :
    e.message));
  server.listen(port, () => ready(''));
}

/**
 * Says where the TV is to send its log.
 * @param {number} port the port listened on.
 */
function sayWhere(port) {
  console.log('Listening for the TV\'s log on port ' + port + ' -> ' + READER_FILE + ' (the probe\'s -> ' + PROBE_FILE +
    '). Ctrl+C ends this.');
  console.log('Once, on the TV: Menu > "Send the log to a computer", then one of');
  addresses().forEach((a) => console.log('  ' + a + (port === PORT ? '' : ':' + port)));
  console.log('After that the reader sends it by itself at every start.');
}

module.exports = {listen, sayWhere, PORT};

if (require.main === module) {
  const port = Number(process.argv[2]) || PORT;
  listen(port, (why) => {
    if (why) {
      console.error('Not listening: ' + why);
      process.exit(1);
    }
    sayWhere(port);
  });
}
