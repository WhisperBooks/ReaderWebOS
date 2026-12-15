// ReaderWebOS - what is checked before a delivery (CLAUDE.md, "Checked
// before a delivery"), in one command:  npm run check
//
//   1. the reader's TypeScript (src/) is right by the compiler;
//   2. the reader builds (app/js/reader.js);
//   3. the built script parses as the oldest engine's JavaScript (Chromium
//      68 = ES2018) - and the PROBE's scripts as ES5, which they stay;
//   4. src/ and app/css/reader.css use nothing an engine of 2018 lacks
//      that the build cannot write down for it (a list, below);
//   5. every source is ASCII;
//   6. the versions agree: app/appinfo.json, app/js/version.js, CLAUDE.md's
//      "Last number used".

'use strict';

const fs = require('fs');
const path = require('path');
const {spawnSync} = require('child_process');
const acorn = require('acorn');
const {build} = require('./build.js');

/** The repository's root. */
const ROOT = path.join(__dirname, '..');
/** The probe's scripts: ES5, classic. */
const PROBE = ['version.js', 'sha256.js', 'ui.js', 'link.js', 'zip.js', 'sound.js', 'probe.js'];
/** What the script of a reader for Chromium 68 must not call: newer than it, and no build writes it down. */
const NEWER_JS = [
  [/\.flat\(|\.flatMap\(/, 'Array.flat / flatMap (Chromium 69)'],
  [/Promise\.allSettled|Promise\.any\b/, 'Promise.allSettled / any (76 / 85)'],
  [/\bglobalThis\b/, 'globalThis (71)'],
  [/\.matchAll\(|\.replaceAll\(/, 'matchAll / replaceAll (73 / 85)'],
  [/\.at\(/, '.at() (92)'],
  [/\bstructuredClone\b/, 'structuredClone (98)'],
  [/Object\.fromEntries/, 'Object.fromEntries (73)'],
  [/\.trimStart\(|\.trimEnd\(/, 'trimStart / trimEnd (66 - but not everywhere)'],
  [/\bAbortSignal\.timeout\b/, 'AbortSignal.timeout (103)'],
  [/\bqueueMicrotask\b/, 'queueMicrotask (71)'],
  [/\bBigInt\b|\d+n\b/, 'BigInt (67 - kept out)'],
  [/\bResizeObserver\b/, 'ResizeObserver (64 - kept out until a TV says)'],
  [/\.replaceChildren\(/, 'replaceChildren (86)'],
  [/\bcrypto\.randomUUID\b/, 'crypto.randomUUID (92)'],
  [/\bDecompressionStream\b/, 'DecompressionStream (80; raw DEFLATE only since 103 - src/Inflate.ts is ours)'],
  [/Object\.hasOwn\b|\.findLast\(/, 'Object.hasOwn / findLast (93 / 97)'],
  [/\bOffscreenCanvas\b|\bcreateImageBitmap\b/, 'OffscreenCanvas / createImageBitmap (69 / its options later - src/Covers.ts uses a canvas)'],
  [/\.arrayBuffer\(\)/, 'Blob.arrayBuffer() (76 - a FileReader reads a blob)'],
  [/scrollIntoView\(\{|scroll-behavior|\.scrollTo\(\{/, 'smooth scrolling by options (61 - kept out: the page moves by a transform)']
];
/** What the reader's CSS must not use. */
const NEWER_CSS = [
  [/(^|[\s;{])gap\s*:/m, 'gap (on a flex box: 84)'],
  [/(^|[\s;{])inset\s*:/m, 'inset (87)'],
  [/aspect-ratio/, 'aspect-ratio (88)'],
  [/\b(clamp|min|max)\(/, 'clamp() / min() / max() (79)'],
  [/:focus-visible|:is\(|:where\(|:has\(/, ':focus-visible / :is / :where / :has (86 - 105)']
];

/** What went wrong, a line each. */
const wrong = [];

/**
 * A file's text.
 * @param {string} name its path from the root.
 * @returns {string} the text.
 */
function text(name) {
  return fs.readFileSync(path.join(ROOT, name), 'utf8');
}

/**
 * The files of a folder (not its sub folders) with one of some endings.
 * @param {string} dir the folder, from the root.
 * @param {string[]} endings the endings wanted.
 * @returns {string[]} their paths from the root.
 */
function files(dir, endings) {
  return fs.readdirSync(path.join(ROOT, dir))
    .filter((name) => endings.some((e) => name.endsWith(e)))
    .map((name) => dir + '/' + name);
}

/**
 * A source without its comments (so a comment may NAME what the code must not use).
 * @param {string} source the text.
 * @returns {string} the text, comments blanked.
 */
function bare(source) {
  return source.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/(^|[^:'"\\])\/\/.*$/gm, '$1');
}

// 1. the compiler
const tsc = spawnSync(process.execPath, [path.join(ROOT, 'node_modules', 'typescript', 'bin', 'tsc'), '-p', ROOT],
  {encoding: 'utf8'});
if (tsc.status !== 0) {
  wrong.push('TypeScript:\n' + (tsc.stdout || '') + (tsc.stderr || ''));
}

// 2. the build
let version = '';
try {
  version = build();
} catch (e) {
  wrong.push('the build: ' + e.message);
}

// 3. what the engines are given
try {
  acorn.parse(text('app/js/reader.js'), {ecmaVersion: 2018, sourceType: 'script'});
} catch (e) {
  wrong.push('app/js/reader.js is not ES2018: ' + e.message);
}
for (const name of PROBE) {
  try {
    acorn.parse(text('app/js/' + name), {ecmaVersion: 5, sourceType: 'script'});
  } catch (e) {
    wrong.push('app/js/' + name + ' (the probe) is not ES5: ' + e.message);
  }
}

// 4. nothing newer than the oldest engine
for (const name of files('src', ['.ts'])) {
  const source = bare(text(name));
  for (const [what, words] of NEWER_JS) {
    if (what.test(source)) {
      wrong.push(name + ' uses ' + words);
    }
  }
}
for (const [what, words] of NEWER_CSS) {
  if (what.test(bare(text('app/css/reader.css')))) {
    wrong.push('app/css/reader.css uses ' + words);
  }
}

// 5. ASCII
const sources = [].concat(files('src', ['.ts']), files('tools', ['.js', '.py']), files('app', ['.html', '.json']),
  files('app/css', ['.css']), PROBE.map((n) => 'app/js/' + n), files('notes', ['.md']),
  ['README.md', 'CLAUDE.md', 'package.json', 'tsconfig.json', '.gitignore']);
for (const name of sources) {
  const at = text(name).search(/[^\x09\x0a\x20-\x7e]/);
  if (at >= 0) {
    wrong.push(name + ' is not ASCII (line ' + text(name).substring(0, at).split('\n').length + ')');
  }
}

// 6. the versions
const number = (/VERSION_BUILD = (\d+);/.exec(text('app/js/version.js')) || [])[1];
// (major and minor from version.js too - 1.0.N since zip 48: LG takes no file version below 1.0.0)
const major = (/VERSION_MAJOR = (\d+);/.exec(text('app/js/version.js')) || [])[1];
const minor = (/VERSION_MINOR = (\d+);/.exec(text('app/js/version.js')) || [])[1];
const wanted = major + '.' + minor + '.' + number;
const last = (/Last number used: (\d+)/.exec(text('CLAUDE.md')) || [])[1];
if (version !== wanted || number !== last) {
  wrong.push('the versions differ: appinfo.json ' + version + ', version.js ' + wanted + ', CLAUDE.md\'s last number ' + last);
}

if (wrong.length) {
  console.error(wrong.join('\n'));
  console.error('\nNOT right: ' + wrong.length + ' thing(s).');
  process.exit(1);
}
console.log('all right: ' + version + ' - TypeScript, the build (' + fs.statSync(path.join(ROOT, 'app/js/reader.js')).size +
  ' bytes, ES2018), the probe (ES5), nothing newer than Chromium 68 in src/ or the CSS, ASCII, the versions.');
