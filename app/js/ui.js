// ReaderWebOS - epubunum's reader for LG TVs (webOS).
//
// The probe's screen: a log, a list of rows that are chosen with the
// remote's 5-way keys or its pointer, and a pad to type digits with.
// Every key that arrives is written down - which keys a TV's remote
// sends is one of the questions.

/** The time this page began (ms). */
var STARTED = new Date().getTime();

/**
 * Milliseconds since the page began.
 * @returns the time.
 */
function sinceStart() {
  return new Date().getTime() - STARTED;
}

/**
 * An element by its id.
 * @param id the id.
 * @returns the element.
 */
function el(id) {
  return document.getElementById(id);
}

var Log = (function () {
  /** Every line so far (the oldest dropped past LINES_MOST). */
  var lines = [];
  /** The most lines kept. */
  var LINES_MOST = 3000;
  /** The lines the screen holds. */
  var SHOWN = 300;
  /** How far the log is scrolled back, px (0 = the newest line at the foot). */
  var back = 0;
  /** Whether a drawing is waiting. */
  var due = false;

  /**
   * Draws the last lines (once per turn, however many were added).
   */
  function draw() {
    var box = el('log');
    var most;
    due = false;
    box.textContent = lines.slice(Math.max(0, lines.length - SHOWN)).join('\n');
    most = Math.max(0, box.offsetHeight - el('logbox').offsetHeight + 16);
    if (back > most) {
      back = most;
    }
    box.style.bottom = (8 - back) + 'px';
  }

  /**
   * Adds a line: the seconds since the start, then the text. Also to the
   * console (ares-inspect shows it).
   * @param text the line.
   */
  function add(text) {
    var t = sinceStart();
    var stamp = Math.floor(t / 1000) + '.' + ('00' + (t % 1000)).slice(-3);
    var line = ('       ' + stamp).slice(-9) + '  ' + text;
    lines.push(line);
    if (lines.length > LINES_MOST) {
      lines.shift();
    }
    if (window.console && console.log) {
      console.log(line);
    }
    if (!due) {
      due = true;
      setTimeout(draw, 0);
    }
  }

  /**
   * Scrolls the log.
   * @param older true = towards the older lines.
   */
  function scroll(older) {
    back = Math.max(0, back + (older ? 400 : -400));
    draw();
  }

  /**
   * The whole log as one text (the inspector's console: copy(Log.text())).
   * @returns the text.
   */
  function text() {
    return lines.join('\n') + '\n';
  }

  return {add: add, scroll: scroll, text: text};
})();

/**
 * Writes a line to the log.
 * @param text the line.
 */
function log(text) {
  Log.add(text);
}

var Menu = (function () {
  /** The lists open, the one shown last: {title, items, at, top}. */
  var stack = [];
  /** The rows the screen has room for. */
  var ROOM = 13;

  /**
   * The list shown.
   * @returns it, or null.
   */
  function current() {
    return stack.length ? stack[stack.length - 1] : null;
  }

  /**
   * Draws the list shown.
   */
  function draw() {
    var m = current();
    var rows = el('rows');
    var i, item, row, note;
    rows.innerHTML = '';
    if (!m) {
      return;
    }
    if (m.at >= m.items.length) {
      m.at = Math.max(0, m.items.length - 1);
    }
    if (m.at < m.top) {
      m.top = m.at;
    }
    if (m.at >= m.top + ROOM) {
      m.top = m.at - ROOM + 1;
    }
    el('menutitle').textContent = m.title;
    for (i = m.top; i < m.items.length && i < m.top + ROOM; i++) {
      item = m.items[i];
      row = document.createElement('div');
      row.className = 'row' + (i === m.at ? ' focus' : '') + (item.run ? '' : ' dim');
      if (item.note) {
        note = document.createElement('span');
        note.className = 'note';
        note.textContent = item.note;
        row.appendChild(note);
      }
      row.appendChild(document.createTextNode(item.label));
      row.onmouseover = (function (index) {
        return function () {
          if (m.at !== index) {
            m.at = index;
            draw();
          }
        };
      })(i);
      row.onclick = (function (index) {
        return function () {
          m.at = index;
          draw();
          choose();
        };
      })(i);
      rows.appendChild(row);
    }
    el('more').textContent = m.items.length > ROOM ?
      (m.at + 1) + ' of ' + m.items.length : '';
  }

  /**
   * Shows a list over the one shown.
   * @param title its title.
   * @param items its rows: {label, note, run} (no run = a row that only says something).
   */
  function show(title, items) {
    stack.push({title: title, items: items, at: 0, top: 0});
    draw();
  }

  /**
   * Gives the list shown other rows (the choice kept where it can be).
   * @param title its title.
   * @param items its rows.
   */
  function update(title, items) {
    var m = current();
    if (!m) {
      show(title, items);
      return;
    }
    m.title = title;
    m.items = items;
    draw();
  }

  /**
   * Leaves the list shown for the one under it.
   * @returns false when it is the first list (nothing under it).
   */
  function back() {
    if (stack.length < 2) {
      return false;
    }
    stack.pop();
    draw();
    return true;
  }

  /**
   * Moves the choice.
   * @param by rows, down positive.
   */
  function move(by) {
    var m = current();
    if (!m || !m.items.length) {
      return;
    }
    m.at = Math.max(0, Math.min(m.items.length - 1, m.at + by));
    draw();
  }

  /**
   * Does the row chosen.
   */
  function choose() {
    var m = current();
    var item = m && m.items[m.at];
    if (item && item.run) {
      item.run();
    }
  }

  /**
   * How many lists are open.
   * @returns the count.
   */
  function depth() {
    return stack.length;
  }

  return {show: show, update: update, back: back, move: move, choose: choose, depth: depth};
})();

var Pad = (function () {
  /** The keys, three a row. */
  var KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', ':', 'Del', 'OK', 'Cancel'];
  /** Whether it is shown. */
  var open = false;
  /** What was typed. */
  var text = '';
  /** The key chosen. */
  var at = 0;
  /** The most characters taken. */
  var most = 0;
  /** Whether '.' and ':' are taken (an address) or digits only (a code). */
  var address = false;
  /** Called with the text at OK, with null at Cancel. */
  var done = null;

  /**
   * Draws the pad.
   */
  function draw() {
    var keys = el('padkeys');
    var i, key;
    el('padtext').textContent = text + '_';
    keys.innerHTML = '';
    for (i = 0; i < KEYS.length; i++) {
      key = document.createElement('div');
      key.className = 'padkey' + (i === at ? ' focus' : '');
      key.textContent = KEYS[i];
      key.onmouseover = (function (index) {
        return function () {
          if (at !== index) {
            at = index;
            draw();
          }
        };
      })(i);
      key.onclick = (function (index) {
        return function () {
          at = index;
          press(KEYS[index]);
        };
      })(i);
      keys.appendChild(key);
    }
  }

  /**
   * Closes the pad and tells what was typed.
   * @param result the text, or null.
   */
  function close(result) {
    var call = done;
    open = false;
    done = null;
    el('pad').className = 'hidden';
    if (call) {
      call(result);
    }
  }

  /**
   * One of the pad's keys pressed.
   * @param key its text.
   */
  function press(key) {
    if (key === 'OK') {
      close(text);
      return;
    }
    if (key === 'Cancel') {
      close(null);
      return;
    }
    if (key === 'Del') {
      text = text.substring(0, text.length - 1);
    } else if ((address || (key !== '.' && key !== ':')) && text.length < most) {
      text += key;
      // (all its characters typed: OK is the next press)
      if (text.length === most) {
        at = 13;
      }
    }
    draw();
  }

  /**
   * Shows the pad.
   * @param title what is asked for.
   * @param start the text it begins with.
   * @param isAddress true = an address (digits, '.', ':'), false = digits only.
   * @param length the most characters.
   * @param onDone called with the text, or null when cancelled.
   */
  function ask(title, start, isAddress, length, onDone) {
    open = true;
    text = start || '';
    address = isAddress;
    most = length;
    done = onDone;
    at = text ? 13 : 0;
    el('padtitle').textContent = title;
    el('padhint').textContent = 'arrows and OK, the pointer, or number keys - Back: cancel';
    el('pad').className = '';
    draw();
  }

  /**
   * A key of the remote while the pad is shown.
   * @param code its key code.
   * @returns true when the pad took it.
   */
  function key(code) {
    if (!open) {
      return false;
    }
    if (code === 37) {
      at = at % 3 === 0 ? at + 2 : at - 1;
    } else if (code === 39) {
      at = at % 3 === 2 ? at - 2 : at + 1;
    } else if (code === 38) {
      at = at < 3 ? at + 12 : at - 3;
    } else if (code === 40) {
      at = at >= 12 ? at - 12 : at + 3;
    } else if (code === 13) {
      press(KEYS[at]);
      return true;
    } else if (code >= 48 && code <= 57) {
      press(String(code - 48));
      return true;
    } else if (code >= 96 && code <= 105) {
      press(String(code - 96));
      return true;
    } else if (code === 190 || code === 110) {
      press('.');
      return true;
    } else if (code === 186) {
      press(':');
      return true;
    } else if (code === 8) {
      press('Del');
      return true;
    } else if (code === 461 || code === 27 || code === 10009) {
      close(null);
      return true;
    } else {
      return true;
    }
    draw();
    return true;
  }

  /**
   * Whether the pad is shown.
   * @returns the answer.
   */
  function isOpen() {
    return open;
  }

  return {ask: ask, key: key, isOpen: isOpen};
})();

var Keys = (function () {
  /** What LG's pages (and Samsung's, for the same reader later) call the codes. */
  var NAMES = {
    8: 'Backspace', 13: 'OK', 19: 'Pause', 27: 'Esc', 32: 'Space', 33: 'PageUp', 34: 'PageDown',
    37: 'Left', 38: 'Up', 39: 'Right', 40: 'Down',
    403: 'Red', 404: 'Green', 405: 'Yellow', 406: 'Blue',
    412: 'Rewind', 413: 'Stop', 415: 'Play', 417: 'FastForward', 457: 'Info', 461: 'Back',
    1536: 'cursor_show', 1537: 'cursor_hide', 10009: 'Back (Tizen)', 10252: 'PlayPause (Tizen)'
  };
  /** The codes seen: code -> presses. */
  var seen = {};
  /** The codes whose held repeats were said. */
  var held = {};
  /** When the last key came (ms since the start). */
  var last = 0;
  /** The other things said once. */
  var once = {};

  /**
   * A code's name.
   * @param code the key code.
   * @returns the name, or ''.
   */
  function name(code) {
    return NAMES[code] || '';
  }

  /**
   * Writes a key down: each code the first time, and its first held repeat.
   * @param e the keydown event.
   */
  function note(e) {
    var code = e.keyCode;
    var what = code + (name(code) ? ' ' + name(code) : '');
    last = sinceStart();
    el('lastkey').textContent = 'key ' + what + (e.repeat ? ' (held)' : '');
    if (!seen[code]) {
      seen[code] = 0;
      log('key: ' + what + ' - first seen (key="' + e.key + '" code="' + e.code + '" which=' + e.which + ')');
    }
    seen[code]++;
    if (e.repeat && !held[code]) {
      held[code] = true;
      log('key: ' + what + ' held - it repeats (event.repeat)');
    }
  }

  /**
   * Says something once.
   * @param name what it is about (said once per name).
   * @param what the line.
   */
  function sayOnce(name, what) {
    if (!once[name]) {
      once[name] = true;
      log(what);
    }
  }

  /**
   * The codes seen, as a line for the findings.
   * @returns the text.
   */
  function summary() {
    var parts = [];
    var code;
    for (code in seen) {
      if (seen.hasOwnProperty(code)) {
        parts.push(code + (name(code) ? ' ' + name(code) : '') + ' x' + seen[code]);
      }
    }
    return parts.length ? parts.join(', ') : 'none';
  }

  /**
   * When the last key came.
   * @returns ms since the start.
   */
  function lastAt() {
    return last;
  }

  return {note: note, name: name, sayOnce: sayOnce, summary: summary, lastAt: lastAt};
})();
