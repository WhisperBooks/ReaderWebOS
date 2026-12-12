// ReaderWebOS - builds the reader: src/main.ts and all it imports become ONE
// classic script, app/js/reader.js (a packaged webOS app cannot load module
// scripts - notes/webOS.md 1), written for Chromium 68 (webOS TV 5.x, 2020)
// and later. Run by `npm run build`; tools/tv.js and tools/check.js call it.
//
// The version comes from app/appinfo.json ("version") - one place for the
// reader; the probe's own is app/js/version.js (tools/check.js compares).

'use strict';

const fs = require('fs');
const path = require('path');
const esbuild = require('esbuild');

/** The repository's root. */
const ROOT = path.join(__dirname, '..');
/** The engines the bundle is written for. */
const TARGET = ['chrome68'];

/**
 * Builds app/js/reader.js (and its source map, for the inspector).
 * @returns {string} the version built.
 */
function build() {
  const version = JSON.parse(fs.readFileSync(path.join(ROOT, 'app', 'appinfo.json'), 'utf8')).version;
  esbuild.buildSync({
    entryPoints: [path.join(ROOT, 'src', 'main.ts')],
    outfile: path.join(ROOT, 'app', 'js', 'reader.js'),
    bundle: true,
    format: 'iife',
    target: TARGET,
    charset: 'ascii',
    sourcemap: true,
    legalComments: 'none',
    define: {__VERSION__: JSON.stringify(version)},
    logLevel: 'warning'
  });
  return version;
}

module.exports = {build, TARGET};

if (require.main === module) {
  const version = build();
  const size = fs.statSync(path.join(ROOT, 'app', 'js', 'reader.js')).size;
  console.log('built app/js/reader.js - ' + version + ', ' + size + ' bytes, for ' + TARGET.join(', '));
}
