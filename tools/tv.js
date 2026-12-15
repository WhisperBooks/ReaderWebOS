// ReaderWebOS - from the sources to the TV in one command.
//
//   npm run pack    builds the reader and packages app/ into build/ (LG's ares-package) -
//                   WITHOUT the source map (reader.js.map, 0.6 MB of the sources): the
//                   package for the store and for testers (zip 35)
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
  return attempt(tool, args).then((why) => {
    if (why) {
      console.error(tool + ' failed' + why);
      process.exit(1);
    }
  });
}

/**
 * Runs one of LG's tools, its output shown as it comes.
 * @param {string} tool its name.
 * @param {string[]} args its arguments.
 * @returns {Promise<string>} '' when it ended well, else why not.
 */
function attempt(tool, args) {
  console.log('> ' + tool + ' ' + args.join(' '));
  return new Promise((resolve) => {
    // (through the shell: on Windows the tools are .cmd files; not waited for
    // in a blocking way - the log's listener must answer meanwhile)
    const child = spawn(tool, args.map((a) => (/[\s"{},']/.test(a) ? '"' + a + '"' : a)), {cwd: ROOT, stdio: 'inherit', shell: true});
    child.on('error', (e) => resolve(': ' + e.message));
    child.on('exit', (code) => resolve(code === 0 ? '' : ' (exit ' + code + ')'));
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
  if (what === 'pack') {
    // (the store's / testers' package carries no source map: npm run build or tv makes it again)
    const map = path.join(ROOT, 'app', 'js', 'reader.js.map');
    if (fs.existsSync(map)) {
      fs.unlinkSync(map);
      console.log('the source map left out of the package');
    }
  }
  await run('ares-package', ['--no-minify', 'app', '-o', 'build']);
  if (what === 'tv') {
    // listening BEFORE the reader starts: its first lines come by themselves
    const listening = await listen();
    await run('ares-install', ['--device', device, path.join('build', info.id + '_' + version + '_all.ipk')]);
    // (this computer's addresses as the launch's parameters: the reader keeps the one that answers - zip 36;
    // the JSON in single quotes, as LG's ares-launch takes it)
    const logTo = logcatch.addresses().map((a) => a + ':' + logcatch.PORT).join(',');
    // (should this CLI refuse the parameters, the reader is started without them: the address kept on the TV,
    // if any, still takes the log)
    if (!listening || !logTo || await attempt('ares-launch', ['--device', device, info.id, '--params', "{'logTo':'" + logTo + "'}"])) {
      await run('ares-launch', ['--device', device, info.id]);
    }
    if (listening) {
      logcatch.sayWhere(logcatch.PORT);
      console.log('This ends when the reader is left by its menu\'s Exit.');
    }
  }
}

main();
