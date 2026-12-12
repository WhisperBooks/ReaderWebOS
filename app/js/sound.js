// ReaderWebOS - epubunum's reader for LG TVs (webOS).
//
// The probe's sound: ONE <audio> element (LG: two media elements at once
// are not supported), given an address, and a test run on it that answers
// what the reader must know - does it play, does it seek, how long does a
// seek take, which speeds does it really play at, how often does
// timeupdate come (the lit word follows the sound by it).

var Sound = (function () {
  /** The one element (made at the first use, kept). */
  var audio = null;
  /** The test now running (a new test or a stop makes it another number). */
  var run = 0;
  /** How many timeupdates came since it was last set to 0. */
  var ticks = 0;
  /** How many lines "waiting" and "stalled" may still write. */
  var waits = 0;
  /** The events seen in this test: name -> true. */
  var seen = {};
  /** When the address was given (ms). */
  var began = 0;
  /** How long after that the first "playing" came (ms; -1 = not yet). */
  var playingMs = -1;
  /** What the test found, for the findings: lines. */
  var found = [];
  /** Called when a seek's "seeked" comes (one seek at a time). */
  var onSeeked = null;
  /** Called at each timeupdate while set. */
  var onTick = null;

  /**
   * The time now, ms.
   * @returns the time.
   */
  function now() {
    return new Date().getTime();
  }

  /**
   * A number with two decimals.
   * @param v the number.
   * @returns the text.
   */
  function two(v) {
    return (Math.round(v * 100) / 100).toString();
  }

  /**
   * Calls fn after ms unless the test has ended meanwhile.
   * @param mine the test's number.
   * @param ms how long.
   * @param fn what to call.
   */
  function after(mine, ms, fn) {
    setTimeout(function () {
      if (mine === run) {
        fn();
      }
    }, ms);
  }

  /**
   * Writes an event down the first time it comes in a test.
   * @param name the event.
   * @param more what to add.
   */
  function first(name, more) {
    if (!seen[name]) {
      seen[name] = true;
      log('sound: ' + name + ' after ' + (now() - began) + ' ms' + (more ? ' - ' + more : ''));
    }
  }

  /**
   * Makes the element and its listeners (once).
   */
  function make() {
    if (audio) {
      return;
    }
    audio = document.createElement('audio');
    audio.preload = 'auto';
    document.body.appendChild(audio);
    audio.addEventListener('loadstart', function () {
      first('loadstart', '');
    });
    audio.addEventListener('loadedmetadata', function () {
      first('loadedmetadata', 'duration ' + two(audio.duration) + ' s');
    });
    audio.addEventListener('canplay', function () {
      first('canplay', '');
    });
    audio.addEventListener('playing', function () {
      if (playingMs < 0) {
        playingMs = now() - began;
      }
      first('playing', 'the first sound');
    });
    audio.addEventListener('pause', function () {
      first('pause', 'at ' + two(audio.currentTime) + ' s');
    });
    audio.addEventListener('ended', function () {
      log('sound: ended at ' + two(audio.currentTime) + ' s');
    });
    audio.addEventListener('ratechange', function () {
      first('ratechange', 'playbackRate reads ' + audio.playbackRate);
    });
    audio.addEventListener('waiting', function () {
      if (waits > 0) {
        waits--;
        log('sound: waiting (no data to play) at ' + two(audio.currentTime) + ' s');
      }
    });
    audio.addEventListener('stalled', function () {
      if (waits > 0) {
        waits--;
        log('sound: stalled (the download stopped) at ' + two(audio.currentTime) + ' s');
      }
    });
    audio.addEventListener('seeked', function () {
      var call = onSeeked;
      onSeeked = null;
      if (call) {
        call();
      }
    });
    audio.addEventListener('timeupdate', function () {
      ticks++;
      if (onTick) {
        onTick();
      }
    });
    audio.addEventListener('error', function () {
      var e = audio.error;
      log('sound: ERROR code ' + (e ? e.code : '?') + (e && e.message ? ' - ' + e.message : '') +
        ' (1 aborted, 2 network, 3 decode, 4 source not supported)');
      found.push('ERROR code ' + (e ? e.code : '?'));
    });
  }

  /**
   * Plays, saying so when the engine refuses.
   */
  function play() {
    var p;
    try {
      p = audio.play();
      if (p && p.then) {
        p.then(null, function (e) {
          log('sound: play() refused - ' + e);
        });
      }
    } catch (e) {
      log('sound: play() raised - ' + e);
    }
  }

  /**
   * Plays at a speed for a while and says what speed the sound really
   * moved at, and how often timeupdate came.
   * @param mine the test's number.
   * @param rate the speed asked for.
   * @param next what follows.
   */
  function measure(mine, rate, next) {
    var reads;
    try {
      audio.playbackRate = rate;
    } catch (e) {
      log('sound: playbackRate = ' + rate + ' raised - ' + e);
    }
    reads = audio.playbackRate;
    // a second and a half for the change to be heard, then five seconds measured
    after(mine, 1500, function () {
      var c0 = audio.currentTime;
      var w0 = now();
      ticks = 0;
      after(mine, 5000, function () {
        var wall = (now() - w0) / 1000;
        var moved = audio.currentTime - c0;
        var line = 'speed ' + rate + ': playbackRate reads ' + reads + ', the sound moved ' + two(moved) + ' s in ' +
          two(wall) + ' s = ' + two(moved / wall) + '; timeupdate ' + ticks + ' times' +
          (ticks ? ' (every ' + Math.round(wall * 1000 / ticks) + ' ms)' : '');
        log('sound: ' + line);
        found.push(line);
        next();
      });
    });
  }

  /**
   * Reads currentTime every 20 ms for three seconds and says how finely
   * it moves: the lit word follows the sound by it, and timeupdate alone
   * comes only a few times a second.
   * @param mine the test's number.
   * @param next what follows.
   */
  function clock(mine, next) {
    var w0 = now();
    var last = audio.currentTime;
    var first = last;
    var reads = 0;
    var changes = 0;
    var largest = 0;
    var timer = setInterval(function () {
      var c, line;
      if (mine !== run) {
        clearInterval(timer);
        return;
      }
      c = audio.currentTime;
      reads++;
      if (c !== last) {
        changes++;
        if (c - last > largest) {
          largest = c - last;
        }
        last = c;
      }
      if (now() - w0 >= 3000) {
        clearInterval(timer);
        line = 'currentTime read ' + reads + ' times in ' + two((now() - w0) / 1000) + ' s: it changed ' + changes +
          ' times, its largest step ' + Math.round(largest * 1000) + ' ms (it moved ' + two(c - first) + ' s)';
        log('sound: ' + line);
        found.push(line);
        next();
      }
    }, 20);
  }

  /**
   * Seeks and says how long "seeked" took, and how long until the sound
   * moved on from there.
   * @param mine the test's number.
   * @param target where to, s.
   * @param next what follows.
   */
  function seek(mine, target, next) {
    var w0 = now();
    var from = audio.currentTime;
    var over = false;
    var seekedMs = -1;

    // Ends the seek once, with what is said of it.
    function finish(what) {
      if (over || mine !== run) {
        return;
      }
      over = true;
      onSeeked = null;
      onTick = null;
      log('sound: ' + what);
      found.push(what);
      next();
    }

    onSeeked = function () {
      seekedMs = now() - w0;
    };
    onTick = function () {
      // the sound has moved on from the new place: it plays there
      if (seekedMs >= 0 && audio.currentTime > target + 0.25 && audio.currentTime < target + 30) {
        finish('seek ' + two(from) + ' -> ' + two(target) + ' s: seeked after ' + seekedMs + ' ms, the sound moving again after ' +
          (now() - w0) + ' ms');
      }
    };
    try {
      audio.currentTime = target;
    } catch (e) {
      finish('seek to ' + two(target) + ' s raised - ' + e);
      return;
    }
    after(mine, 20000, function () {
      finish('seek ' + two(from) + ' -> ' + two(target) + ' s: NOT DONE in 20 s (seeked ' +
        (seekedMs >= 0 ? 'after ' + seekedMs + ' ms' : 'never came') + ', currentTime ' + two(audio.currentTime) + ')');
    });
  }

  /**
   * Gives the element an address and runs the test on it: the first
   * sound, speed 1, how finely currentTime moves, a seek forward, speeds
   * 1.25, 1.5 and 0.75, a pause, a seek back. It ends playing at speed 1.
   * @param url the address.
   * @param what its name for the log.
   * @param done called with (the findings' lines, whether the whole test ran) when it has ended.
   */
  function test(url, what, done) {
    var mine;
    make();
    run++;
    mine = run;
    seen = {};
    found = [];
    waits = 20;
    ticks = 0;
    onSeeked = null;
    onTick = null;
    began = now();
    playingMs = -1;
    log('sound: ' + what);
    log('sound: preservesPitch ' + ('preservesPitch' in audio ? 'there' : 'webkitPreservesPitch' in audio ?
      'as webkitPreservesPitch' : 'not there') + '; canPlayType audio/mp4 "' + audio.canPlayType('audio/mp4') +
      '", mp4a.40.2 "' + audio.canPlayType('audio/mp4; codecs="mp4a.40.2"') + '", audio/mpeg "' +
      audio.canPlayType('audio/mpeg') + '"');
    audio.playbackRate = 1;
    audio.src = url;
    play();

    // Ends the test: tells what was found, and whether all of it ran.
    function ended(whole) {
      if (mine === run) {
        log(audio.error ? 'sound: the test is over - THE PLAYER REFUSED THE SOUND' :
          'sound: the test is over - the sound plays on at speed 1 (Play / Pause; the speed row; Stop or Back ends it)');
        done(found, whole === true);
      }
    }

    // Waits for the first sound (half a second a try), then runs the test.
    function waitForSound(tries) {
      var duration;
      if (audio.error) {
        ended();
        return;
      }
      if (!seen.playing || audio.currentTime < 0.2) {
        if (tries > 120) {
          log('sound: NO SOUND after 60 s (readyState ' + audio.readyState + ', networkState ' + audio.networkState +
            ', currentTime ' + audio.currentTime + ')');
          found.push('no sound in 60 s');
          ended();
          return;
        }
        after(mine, 500, function () {
          waitForSound(tries + 1);
        });
        return;
      }
      duration = audio.duration;
      found.push('first sound after ' + playingMs + ' ms, duration ' +
        (isFinite(duration) ? two(duration) + ' s' : 'not known (' + duration + ')'));
      log('sound: playing - seekable ' + (audio.seekable && audio.seekable.length ?
        two(audio.seekable.start(0)) + ' - ' + two(audio.seekable.end(audio.seekable.length - 1)) + ' s' : 'nothing'));
      if (isFinite(duration) && duration < 90) {
        log('sound: ' + two(duration) + ' s of sound is too short for the seeks and speeds - choose a longer book');
        found.push('too short for the rest of the test');
        ended();
        return;
      }
      log('sound: THE TEST BEGINS - about 40 s of speeds, two seeks and a pause: the gaps and jumps heard are the test\'s');
      measure(mine, 1, function () {
        var middle = isFinite(duration) && duration > 120 ? duration / 2 : audio.currentTime + 30;
        clock(mine, function () {
          log('sound: now a seek to the middle ...');
          seekForward(middle);
        });
      });
    }

    /**
     * The rest of the test, from the seek to the middle on.
     * @param middle where the first seek goes, s.
     */
    function seekForward(middle) {
      seek(mine, middle, function () {
        measure(mine, 1.25, function () {
          measure(mine, 1.5, function () {
            measure(mine, 0.75, function () {
              var at;
              audio.playbackRate = 1;
              audio.pause();
              at = audio.currentTime;
              after(mine, 2000, function () {
                var line = 'paused 2 s: currentTime ' + two(at) + ' -> ' + two(audio.currentTime);
                log('sound: ' + line);
                found.push(line);
                play();
                after(mine, 1500, function () {
                  log('sound: now a seek back to 10 s ...');
                  seek(mine, 10, function () {
                    ended(true);
                  });
                });
              });
            });
          });
        });
      });
    }

    after(mine, 500, function () {
      waitForSound(0);
    });
  }

  /**
   * Play / Pause.
   */
  function toggle() {
    if (!audio || !audio.src) {
      return;
    }
    if (audio.paused) {
      play();
      log('sound: play at ' + two(audio.currentTime) + ' s');
    } else {
      audio.pause();
      log('sound: paused at ' + two(audio.currentTime) + ' s');
    }
  }

  /**
   * The next speed of 1, 1.25, 1.5, 0.75 - to hear whether the voice
   * keeps its pitch (a test still running is left to end by itself: its
   * own speeds would be heard instead).
   */
  function speed() {
    var rates = [1, 1.25, 1.5, 0.75];
    var at = 0;
    var i;
    if (!audio || !audio.getAttribute('src')) {
      log('sound: nothing is playing - choose a book first');
      return;
    }
    for (i = 0; i < rates.length; i++) {
      if (Math.abs(audio.playbackRate - rates[i]) < 0.01) {
        at = (i + 1) % rates.length;
      }
    }
    audio.playbackRate = rates[at];
    log('sound: speed ' + rates[at] + ' now (playbackRate reads ' + audio.playbackRate + ') at ' + two(audio.currentTime) + ' s');
  }

  /**
   * Ends the test and the sound.
   * @returns true when there was sound to end.
   */
  function stop() {
    var had = !!(audio && audio.getAttribute('src'));
    run++;
    onSeeked = null;
    onTick = null;
    if (had) {
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
      log('sound: stopped');
    }
    return had;
  }

  return {test: test, toggle: toggle, speed: speed, stop: stop};
})();
