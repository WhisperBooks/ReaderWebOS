// ReaderWebOS - epubunum's reader for LG TVs (webOS).
//
// SHA-256 (FIPS 180-4) and HMAC-SHA256 (RFC 2104), written out: link 2
// (Epubunum's notes/Link-protocol.md 12) signs with them, and the engine's
// own (crypto.subtle) is not there on every TV. Checked at each start
// against the standards' test vectors and the protocol note's (selfTest).

var Sha = (function () {
  /** The round constants. */
  var K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ];

  /**
   * A text's bytes as UTF-8.
   * @param text the text.
   * @returns an array of bytes.
   */
  function utf8(text) {
    var out = [];
    var i, c, d;
    for (i = 0; i < text.length; i++) {
      c = text.charCodeAt(i);
      if (c >= 0xd800 && c < 0xdc00 && i + 1 < text.length) {
        d = text.charCodeAt(i + 1);
        if (d >= 0xdc00 && d < 0xe000) {
          c = 0x10000 + ((c - 0xd800) << 10) + (d - 0xdc00);
          i++;
        }
      }
      if (c < 0x80) {
        out.push(c);
      } else if (c < 0x800) {
        out.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f));
      } else if (c < 0x10000) {
        out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
      } else {
        out.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 0x3f), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
      }
    }
    return out;
  }

  /**
   * SHA-256 of bytes.
   * @param bytes an array of bytes.
   * @returns the 32 bytes of the hash.
   */
  function sha256(bytes) {
    var h = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
    var length = bytes.length;
    var data = bytes.slice(0);
    var w = new Array(64);
    var out = [];
    var i, t, at, a, b, c, d, e, f, g, hh, s0, s1, t1, t2;
    // the padding: 0x80, zeros, the length in bits as 64 bits, big-endian
    data.push(0x80);
    while (data.length % 64 !== 56) {
      data.push(0);
    }
    // (the high 32 bits of the length: by division, the shifts are 32-bit)
    t = Math.floor(length / 0x20000000);
    data.push((t >>> 24) & 255, (t >>> 16) & 255, (t >>> 8) & 255, t & 255);
    t = (length << 3) >>> 0;
    data.push((t >>> 24) & 255, (t >>> 16) & 255, (t >>> 8) & 255, t & 255);
    for (at = 0; at < data.length; at += 64) {
      for (i = 0; i < 16; i++) {
        w[i] = ((data[at + i * 4] << 24) | (data[at + i * 4 + 1] << 16) | (data[at + i * 4 + 2] << 8) |
          data[at + i * 4 + 3]) | 0;
      }
      for (i = 16; i < 64; i++) {
        s0 = ((w[i - 15] >>> 7) | (w[i - 15] << 25)) ^ ((w[i - 15] >>> 18) | (w[i - 15] << 14)) ^ (w[i - 15] >>> 3);
        s1 = ((w[i - 2] >>> 17) | (w[i - 2] << 15)) ^ ((w[i - 2] >>> 19) | (w[i - 2] << 13)) ^ (w[i - 2] >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
      }
      a = h[0]; b = h[1]; c = h[2]; d = h[3]; e = h[4]; f = h[5]; g = h[6]; hh = h[7];
      for (i = 0; i < 64; i++) {
        s1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
        t1 = (hh + s1 + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0;
        s0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
        t2 = (s0 + ((a & b) ^ (a & c) ^ (b & c))) | 0;
        hh = g; g = f; f = e; e = (d + t1) | 0;
        d = c; c = b; b = a; a = (t1 + t2) | 0;
      }
      h[0] = (h[0] + a) | 0; h[1] = (h[1] + b) | 0; h[2] = (h[2] + c) | 0; h[3] = (h[3] + d) | 0;
      h[4] = (h[4] + e) | 0; h[5] = (h[5] + f) | 0; h[6] = (h[6] + g) | 0; h[7] = (h[7] + hh) | 0;
    }
    for (i = 0; i < 8; i++) {
      out.push((h[i] >>> 24) & 255, (h[i] >>> 16) & 255, (h[i] >>> 8) & 255, h[i] & 255);
    }
    return out;
  }

  /**
   * Bytes as lower-case hex.
   * @param bytes an array of bytes.
   * @returns the text.
   */
  function hex(bytes) {
    var out = '';
    var i;
    for (i = 0; i < bytes.length; i++) {
      out += (bytes[i] < 16 ? '0' : '') + bytes[i].toString(16);
    }
    return out;
  }

  /**
   * HMAC-SHA256 of bytes.
   * @param key the key's bytes.
   * @param message the message's bytes.
   * @returns the 32 bytes.
   */
  function hmac(key, message) {
    var inner = [];
    var outer = [];
    var i;
    if (key.length > 64) {
      key = sha256(key);
    }
    for (i = 0; i < 64; i++) {
      inner.push((i < key.length ? key[i] : 0) ^ 0x36);
      outer.push((i < key.length ? key[i] : 0) ^ 0x5c);
    }
    return sha256(outer.concat(sha256(inner.concat(message))));
  }

  /**
   * HMAC-SHA256 as the link writes it: 64 lower-case hex digits, the key
   * the bytes of the text it is given as (a hex text's ASCII, not what the
   * hex stands for).
   * @param keyText the key's text.
   * @param text what is signed.
   * @returns the HMAC.
   */
  function hmacHex(keyText, text) {
    return hex(hmac(utf8(keyText), utf8(text)));
  }

  /**
   * The check every start makes: FIPS 180-4's vectors, RFC 4231's case 2,
   * and the protocol note's 12a and 12c vectors.
   * @returns '' when all is right, else what failed.
   */
  function selfTest() {
    var longText = 'abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq';
    var k = '0123456789abcdef0123456789abcdef';
    var server = '6f1d2c3b-aaaa-4bbb-8ccc-0123456789ab';
    var client = '9e8d7c6b-1111-4222-8333-444455556666';
    var nonce = '00112233445566778899aabbccddeeff';
    var secret = '00112233445566778899aabbccddeeff00112233445566778899aabbccddeeff';
    var token;
    if (hex(sha256([])) !== 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855') {
      return 'SHA-256 of nothing';
    }
    if (hex(sha256(utf8('abc'))) !== 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad') {
      return 'SHA-256 of "abc"';
    }
    if (hex(sha256(utf8(longText))) !== '248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1') {
      return 'SHA-256 of two blocks';
    }
    if (hmacHex('Jefe', 'what do ya want for nothing?') !==
        '5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843') {
      return 'HMAC (RFC 4231 case 2)';
    }
    if (hmacHex(k, 'link2 server ' + server + ' ' + client + ' ' + nonce + ' 192.168.1.20:47821') !==
        '7915ec905401e944dcb83a1d635d4e8951dd68c0920099a72f935adbe37e1099') {
      return 'the link\'s 12a vector';
    }
    token = hmacHex(secret, 'link2 token ' + server + ' ' + client).substring(0, 32);
    if (token !== 'd84d1dbd54a5a108ed1afd1f24a88a6e') {
      return 'the link\'s 12c token';
    }
    if (hmacHex(token, 'link2 paired ' + nonce) !==
        '7a3591828e83e390705c261ccb03383deac9cbced6f1044789b8ab12915b8ccf') {
      return 'the link\'s 12c proof';
    }
    return '';
  }

  return {utf8: utf8, sha256: sha256, hex: hex, hmacHex: hmacHex, selfTest: selfTest};
})();
