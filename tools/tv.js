// ReaderWebOS - from the sources to the TV in one command.
//
//   npm run pack    builds the reader and packages app/ into build/ (LG's ares-package)
//   npm run tv      the same, then installs the package on the TV, starts it,
//                   and shows the TV's log here as it is written (tools/logcatch.js)
//                   - until the reader is left by its menu's Exit, or Ctrl+C
//
// The TV is the device LG's tools know as "tv" (README: "Once: the TV");
// another name:  npm run tv -- living-room

'use strict';

const fs = require('fs');
const path = require('path');
const {spawn} = require('child_process');
const {build} = require('./build.js');
const logcatch = require('./logcatch.js');

/** The repository's root. */
const ROOT = path.join(__dirname, '..');

/**
 * Runs one of LG's tools, its output shown as it comes; ends this program when it fails.
 * @param {string} tool its name.
 * @param {string[]} args its arguments.
 * @returns {Promise<void>} done when the tool has ended well.
 */
function run(tool, args) {
  console.log('> ' + tool + ' ' + args.join(' '));
  return new Promise((resolve) => {
    // (through the shell: on Windows the tools are .cmd files; not waited for
    // in a blocking way - the log's listener must answer meanwhile)
    const child = spawn(tool, args.map((a) => (/[\s"]/.test(a) ? '"' + a + '"' : a)), {cwd: ROOT, stdio: 'inherit', shell: true});
    // Ends this program: the tool failed.
    const fail = (why) => {
      console.error(tool + ' failed' + why);
      process.exit(1);
    };
    child.on('error', (e) => fail(': ' + e.message));
    child.on('exit', (code) => (code === 0 ? resolve() : fail(' (exit ' + code + ')')));
  });
}

/**
 * Begins listening for the TV's log.
 * @returns {Promise<boolean>} whether it listens.
 */
function listen() {
  return new Promise((resolve) => {
    logcatch.listen(logcatch.PORT, (why) => {
      if (why) {
        console.log('(the TV\'s log is not shown here: ' + why + ')');
      }
      resolve(!why);
    }, () => process.exit(0));
  });
}

/**
 * Does what was asked.
 */
async function main() {
  const what = process.argv[2] || 'pack';
  const device = process.argv[3] || 'tv';
  if (what !== 'pack' && what !== 'tv') {
    console.error('usage: node tools/tv.js pack | tv [device]');
    process.exit(2);
  }
  const version = build();
  const info = JSON.parse(fs.readFileSync(path.join(ROOT, 'app', 'appinfo.json'), 'utf8'));
  console.log('built ' + info.id + ' ' + version);
  await run('ares-package', ['--no-minify', 'app', '-o', 'build']);
  if (what === 'tv') {
    // listening BEFORE the reader starts: its first lines come by themselves
    const listening = await listen();
    await run('ares-install', ['--device', device, path.join('build', info.id + '_' + version + '_all.ipk')]);
    await run('ares-launch', ['--device', device, info.id]);
    if (listening) {
      logcatch.sayWhere(logcatch.PORT);
      console.log('This ends when the reader is left by its menu\'s Exit.');
    }
  }
}

main();
