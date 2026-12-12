// ReaderWebOS - epubunum's reader for LG TVs (webOS).
//
// An EPUB is a ZIP: its directory is at its end, so a streamed book is
// opened by reading its tail, then the entries asked for (as ReaderVega's
// Zip.ts and ReaderTVOS's ZipArchive). The probe needs the directory and
// where a stored entry's own bytes lie - what /slice is given.
//
// readAt(offset, length, done) reads bytes anywhere in the book and calls
// done(bytes or null, why).

var Zip = (function () {
  /**
   * A little-endian 16-bit value.
   * @param data the bytes.
   * @param at where.
   * @returns the value.
   */
  function u16(data, at) {
    return data[at] | (data[at + 1] << 8);
  }

  /**
   * A little-endian 32-bit value (unsigned).
   * @param data the bytes.
   * @param at where.
   * @returns the value.
   */
  function u32(data, at) {
    return (data[at] | (data[at + 1] << 8) | (data[at + 2] << 16)) + data[at + 3] * 0x1000000;
  }

  /**
   * Bytes as UTF-8 text (names in the ZIP - short). A bad sequence gives '?'.
   * @param data the bytes.
   * @param from the first byte.
   * @param to the byte after the last.
   * @returns the text.
   */
  function utf8(data, from, to) {
    var out = '';
    var i = from;
    var c, cp;
    while (i < to) {
      c = data[i++];
      if (c < 0x80) {
        out += String.fromCharCode(c);
      } else if (c >= 0xc0 && c < 0xe0 && i < to) {
        out += String.fromCharCode(((c & 0x1f) << 6) | (data[i++] & 0x3f));
      } else if (c >= 0xe0 && c < 0xf0 && i + 1 < to) {
        out += String.fromCharCode(((c & 0x0f) << 12) | ((data[i] & 0x3f) << 6) | (data[i + 1] & 0x3f));
        i += 2;
      } else if (c >= 0xf0 && c < 0xf8 && i + 2 < to) {
        cp = (((c & 0x07) << 18) | ((data[i] & 0x3f) << 12) | ((data[i + 1] & 0x3f) << 6) | (data[i + 2] & 0x3f)) -
          0x10000;
        i += 3;
        out += String.fromCharCode(0xd800 + (cp >> 10), 0xdc00 + (cp & 0x3ff));
      } else {
        out += '?';
      }
    }
    return out;
  }

  /**
   * The directory's entries out of its bytes.
   * @param dir the directory's bytes.
   * @param count how many entries the end record says.
   * @returns the entries: {name, flags, method, compressedSize, size, headerOffset}.
   */
  function entriesOf(dir, count) {
    var found = [];
    var p = 0;
    var i, nameLength, extraLength, commentLength;
    for (i = 0; i < count; i++) {
      if (p + 46 > dir.length || u32(dir, p) !== 0x02014b50) {
        break;
      }
      nameLength = u16(dir, p + 28);
      extraLength = u16(dir, p + 30);
      commentLength = u16(dir, p + 32);
      // (lengths of the file are checked before they are added up)
      if (nameLength > dir.length - p - 46) {
        break;
      }
      found.push({
        name: utf8(dir, p + 46, p + 46 + nameLength),
        flags: u16(dir, p + 8),
        method: u16(dir, p + 10),
        compressedSize: u32(dir, p + 20),
        size: u32(dir, p + 24),
        headerOffset: u32(dir, p + 42)
      });
      p += 46 + nameLength + extraLength + commentLength;
    }
    return found;
  }

  /**
   * A book's ZIP directory, read from its end (the last 64 KiB + 22
   * bytes). No ZIP64 (a book of 4 GB or more) - said, not read.
   * @param size the book's size.
   * @param readAt reads its bytes.
   * @param done called with (the entries or null, why not, how many reads it took).
   */
  function readDirectory(size, readAt, done) {
    var tailLength = Math.min(size, 65557);
    var tailStart = size - tailLength;
    readAt(tailStart, tailLength, function (tail, why) {
      var end = -1;
      var at, count, dirSize, dirOffset, from;
      if (!tail) {
        done(null, why, 1);
        return;
      }
      if (tail.length !== tailLength) {
        done(null, 'asked for ' + tailLength + ' bytes, got ' + tail.length, 1);
        return;
      }
      for (at = tail.length - 22; at >= 0; at--) {
        if (u32(tail, at) === 0x06054b50) {
          end = at;
          break;
        }
      }
      if (end < 0) {
        done(null, 'not a ZIP (no end record)', 1);
        return;
      }
      count = u16(tail, end + 10);
      dirSize = u32(tail, end + 12);
      dirOffset = u32(tail, end + 16);
      if (dirOffset === 0xffffffff || dirSize === 0xffffffff || count === 0xffff) {
        done(null, 'a ZIP64 book (4 GB or more) - the probe does not read those', 1);
        return;
      }
      if (dirOffset > size || dirSize > size - dirOffset) {
        done(null, 'not a ZIP (its directory lies outside it)', 1);
        return;
      }
      if (dirOffset >= tailStart) {
        from = dirOffset - tailStart;
        done(entriesOf(tail.subarray(from, from + dirSize), count), '', 1);
        return;
      }
      readAt(dirOffset, dirSize, function (dir, whyDir) {
        if (!dir || dir.length !== dirSize) {
          done(null, whyDir || 'the directory came short', 2);
          return;
        }
        done(entriesOf(dir, count), '', 2);
      });
    });
  }

  /**
   * Where an entry's own bytes lie in the book: after its local header
   * (30 bytes + the name's length + the extra field's).
   * @param entry the entry.
   * @param readAt reads the book's bytes.
   * @param done called with (the offset or -1, why not).
   */
  function dataOffset(entry, readAt, done) {
    readAt(entry.headerOffset, 30, function (header, why) {
      if (!header || header.length !== 30 || u32(header, 0) !== 0x04034b50) {
        done(-1, why || (entry.name + ': no local header'));
        return;
      }
      done(entry.headerOffset + 30 + u16(header, 26) + u16(header, 28), '');
    });
  }

  /**
   * The media type of a sound file in a book, by its name ('' = no sound).
   * @param name the entry's name.
   * @returns the type.
   */
  function audioType(name) {
    var n = name.toLowerCase();
    if (/\.(m4a|mp4|m4b|aac)$/.test(n)) {
      return 'audio/mp4';
    }
    if (/\.mp3$/.test(n)) {
      return 'audio/mpeg';
    }
    return '';
  }

  return {readDirectory: readDirectory, dataOffset: dataOffset, audioType: audioType};
})();
