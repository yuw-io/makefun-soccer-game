// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between six screens: title,
// play, goal, half-time, full-time and paused.
//
// ?seed=N fixes the AI's luck. ?shot=cover|play|goal|fulltime (with
// &seed=N) stages that scene instead of running the loop, paints it twice
// and sets window.__shotReady for a screenshot.

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
var MAX_FRAME = 0.25;

var params = new URLSearchParams(window.location.search);
var shot = params.get('shot');
var seedParam = Number.parseInt(params.get('seed') || '', 10);
var seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

var canvas = document.getElementById('game');
var statusEl = document.getElementById('status');
var world = createWorld(createRandom(seed));
var renderer = createRenderer(canvas);
var audio = createAudio();
var input = createInput(canvas, function (x, y) {
  return renderer.toField(x, y);
});

function announce(message) {
  statusEl.textContent = message;
}

function runShot(name) {
  var scene = stageShot(name, world);
  var painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  var screen = SCREEN_TITLE;
  var accumulator = 0;
  var last = performance.now();

  function startGame() {
    audio.unlock();
    world.setAuto(false);
    world.startMatch();
    screen = SCREEN_PLAY;
    announce('比赛开始：滨城闪电对阵北门雄狮。');
  }

  function endMatch() {
    screen = SCREEN_FULLTIME;
    audio.whistle(3);
    var s = world.state.score;
    announce('全场比赛结束，比分 ' + s[0] + ' 比 ' + s[1] + '。');
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    // One take of the press queue per frame: screen transitions consume
    // what they use, the rest (shoot / pass / switch) reaches the world.
    var actions = input.takeActions();
    var clicks = input.takeClick();
    if (actions & ACTION_CONFIRM) audio.unlock();
    if (screen === SCREEN_TITLE || screen === SCREEN_FULLTIME) {
      if (actions & ACTION_CONFIRM) {
        startGame();
        actions = 0;
        clicks = null;
      }
    } else if (screen === SCREEN_PLAY) {
      if (actions & ACTION_PAUSE) {
        screen = SCREEN_PAUSED;
        actions &= ~ACTION_PAUSE;
        announce('已暂停。');
      }
    } else if (screen === SCREEN_PAUSED) {
      if (actions & (ACTION_PAUSE | ACTION_CONFIRM)) {
        screen = SCREEN_PLAY;
        actions = 0;
        clicks = null;
        announce('比赛继续。');
      }
    }
    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        var events = world.step(STEP, {
          vector: input.vector(),
          actions: actions,
          click: clicks,
        });
        actions = 0;
        clicks = null;
        accumulator -= STEP;
        if (events & EVENT_GOAL) {
          screen = SCREEN_GOAL;
          audio.goal();
          var sc = world.state.score;
          announce('进球！比分 ' + sc[0] + ' 比 ' + sc[1] + '。');
        } else if (events & EVENT_FULLTIME) {
          endMatch();
        } else if (events & EVENT_HALF) {
          screen = SCREEN_HALFTIME;
          audio.whistle(2);
          announce('中场休息。');
        } else if (events & EVENT_KICK) {
          audio.kick();
        } else if (events & EVENT_SAVE) {
          audio.tackle();
        } else if (events & EVENT_TACKLE) {
          audio.tackle();
        }
      }
    }
    if (screen === SCREEN_GOAL || screen === SCREEN_HALFTIME) {
      // The world counts its own celebration / break timers; when it
      // kicks off again the phase is back to play.
      while (accumulator >= STEP) {
        var ev2 = world.step(STEP, { vector: { x: 0, y: 0 }, actions: 0, click: null });
        accumulator -= STEP;
        if (world.state.phase === 'play') {
          screen = SCREEN_PLAY;
          break;
        }
        if (ev2 & EVENT_HALF) break;
      }
    }
    if (screen === SCREEN_TITLE) {
      // The title screen idles on the kickoff formation.
      world.state.phase = 'title';
    }
    renderer.draw(world.state, screen);
  }

  // Leaving the tab pauses a running game rather than letting it play on unseen.
  document.addEventListener('visibilitychange', function () {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('已暂停。');
    }
  });

  announce('绿茵快攻：滨城闪电对阵北门雄狮。按空格或点击开始。');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
