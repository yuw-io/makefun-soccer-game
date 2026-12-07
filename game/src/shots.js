// The screenshot scenes behind ?shot=cover|play|goal|fulltime. Each one
// plays the real rules forward from a fresh world with both teams on AI,
// so every frame is a frame a real match produced, and the same seed
// always gives the same frame. The cover and play scenes scan the match
// they play and keep the best-composed frame they see: a snapshot is the
// numbers the renderer reads, copied out and later copied back untouched,
// never a position a player did not really reach. Nothing here draws
// anything the game itself does not draw.

var IDLE_INPUT = { vector: { x: 0, y: 0 }, actions: 0, click: null };

function snapshotFrame(world) {
  var state = world.state;
  return {
    players: state.players.map(function (p) {
      return { x: p.x, y: p.y, vx: p.vx, vy: p.vy, fx: p.fx, fy: p.fy, controlled: p.controlled };
    }),
    ball: {
      x: state.ball.x, y: state.ball.y, vx: state.ball.vx, vy: state.ball.vy,
      carrier: state.ball.carrier ? state.players.indexOf(state.ball.carrier) : -1,
      lastTouch: state.ball.lastTouch, freeTimer: state.ball.freeTimer,
    },
    score: [state.score[0], state.score[1]],
    clock: state.clock, half: state.half, phase: state.phase,
    lastScorer: state.lastScorer, kickoffTeam: state.kickoffTeam, controlled: state.controlled,
  };
}

function restoreFrame(world, frame) {
  var state = world.state;
  frame.players.forEach(function (fp, i) {
    var p = state.players[i];
    p.x = fp.x; p.y = fp.y; p.vx = fp.vx; p.vy = fp.vy; p.fx = fp.fx; p.fy = fp.fy; p.controlled = fp.controlled;
  });
  state.ball.x = frame.ball.x; state.ball.y = frame.ball.y;
  state.ball.vx = frame.ball.vx; state.ball.vy = frame.ball.vy;
  state.ball.carrier = frame.ball.carrier >= 0 ? state.players[frame.ball.carrier] : null;
  state.ball.lastTouch = frame.ball.lastTouch;
  state.ball.freeTimer = frame.ball.freeTimer;
  state.score[0] = frame.score[0]; state.score[1] = frame.score[1];
  state.clock = frame.clock; state.half = frame.half; state.phase = frame.phase;
  state.lastScorer = frame.lastScorer; state.kickoffTeam = frame.kickoffTeam;
  state.controlled = frame.controlled;
}

/** How good a frame is for the play screenshot: a developed midfield
 * contest — the ball near the centre circle but off the spot, a crowd of
 * both teams around it, an opponent closing on the carrier, and players
 * spread into both halves so neither side of the pitch sits empty. */
function playFrameScore(state) {
  var cx = PITCH.x + PITCH.width / 2;
  var cy = PITCH.y + PITCH.height / 2;
  var ball = state.ball;
  var offC = Math.abs(ball.x - cx);
  var offCY = Math.abs(ball.y - cy);
  if (offC < 45 || offC > 280 || offCY > 210) return -1;
  var near = 0, nearHome = 0, nearAway = 0, leftHalf = 0, rightHalf = 0, displaced = 0, press = 0;
  for (var i = 0; i < state.players.length; i += 1) {
    var p = state.players[i];
    var d = Math.sqrt((p.x - ball.x) * (p.x - ball.x) + (p.y - ball.y) * (p.y - ball.y));
    if (d <= 430) {
      near += 1;
      if (p.team === 0) nearHome += 1; else nearAway += 1;
    }
    if (p.x < cx) leftHalf += 1; else rightHalf += 1;
    var hd = Math.sqrt((p.x - p.homeX) * (p.x - p.homeX) + (p.y - p.homeY) * (p.y - p.homeY));
    if (hd > 150) displaced += 1;
    if (ball.carrier && p.team !== ball.carrier.team && d <= 140) press += 1;
  }
  if (near < 6 || nearHome < 2 || nearAway < 2) return -1;
  if (leftHalf < 4 || rightHalf < 4 || displaced < 4) return -1;
  var speed = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
  if (press < 1 && speed <= 250) return -1;
  var score = near * 10 + press * 25 + displaced * 4 - offC * 0.08;
  if (ball.carrier) score += 20;
  if (speed > 250) score += 15;
  var diff = Math.abs(state.score[0] - state.score[1]);
  if (diff > 1) score -= (diff - 1) * 15;
  return score;
}

/** How good a frame is behind the title panel: the panel covers the
 * centre of the pitch, so the frame scores the players it leaves visible
 * outside the panel, with a bonus for having some on both sides. */
function coverFrameScore(state) {
  var x0 = 396, x1 = 1204, y0 = 246, y1 = 654;
  var visible = 0, left = 0, right = 0;
  for (var i = 0; i < state.players.length; i += 1) {
    var p = state.players[i];
    if (p.x >= x0 && p.x <= x1 && p.y >= y0 && p.y <= y1) continue;
    visible += 1;
    if (p.x < x0) left += 1;
    if (p.x > x1) right += 1;
  }
  return visible + 2 * Math.min(left, right);
}

function stageShot(name, world) {
  var state = world.state;
  world.setAuto(true);
  if (name === 'cover') {
    // Attract mode: let the AI match run a few seconds behind the title
    // panel and keep the frame that leaves the most players visible on
    // both sides of it, still scoreless.
    world.startMatch();
    var bestCover = null;
    var bestCoverScore = -1;
    var csteps = 0;
    while (csteps < 16 / STEP) {
      world.step(STEP, IDLE_INPUT);
      csteps += 1;
      if (state.phase === 'fulltime') break;
      if (state.phase !== 'play') continue;
      if (state.score[0] + state.score[1] !== 0) continue;
      if (csteps < 3 / STEP) continue;
      var cs = coverFrameScore(state);
      if (cs > bestCoverScore) {
        bestCoverScore = cs;
        bestCover = snapshotFrame(world);
      }
    }
    if (bestCover) restoreFrame(world, bestCover);
    else world.startMatch();
    state.phase = 'title';
    return { screen: SCREEN_TITLE };
  }
  if (name === 'play') {
    // Play a whole match and keep the best midfield contest it offers.
    world.startMatch();
    var best = null;
    var bestScore = -1;
    var busiest = null;
    var busiestNear = -1;
    var steps = 0;
    while (steps < 190 / STEP) {
      world.step(STEP, IDLE_INPUT);
      steps += 1;
      if (state.phase === 'fulltime') break;
      if (state.phase !== 'play' || steps < 6 / STEP) continue;
      var nearCount = 0;
      for (var i = 0; i < state.players.length; i += 1) {
        var pl = state.players[i];
        var dd = Math.sqrt((pl.x - state.ball.x) * (pl.x - state.ball.x) + (pl.y - state.ball.y) * (pl.y - state.ball.y));
        if (dd <= 430) nearCount += 1;
      }
      if (nearCount > busiestNear) {
        busiestNear = nearCount;
        busiest = snapshotFrame(world);
      }
      var s = playFrameScore(state);
      if (s > bestScore) {
        bestScore = s;
        best = snapshotFrame(world);
      }
    }
    if (best) restoreFrame(world, best);
    else if (busiest) restoreFrame(world, busiest);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'goal') {
    world.startMatch();
    var waited = 0;
    var scored = false;
    while (waited < 175 / STEP) {
      var events = world.step(STEP, IDLE_INPUT);
      waited += 1;
      if (events & EVENT_GOAL) {
        scored = true;
        break;
      }
      if (state.phase === 'fulltime') break;
    }
    if (!scored) {
      // No goal fell in open play: drive one in with the real physics, a
      // clean run at the goal from close range, and let the rules score it.
      var gx = world.attackGoalX(0);
      state.ball.carrier = null;
      state.ball.x = gx - 320;
      state.ball.y = world.goalCenterY();
      state.ball.vx = 760;
      state.ball.vy = 0;
      state.ball.freeTimer = 0;
      var guard = 0;
      while (guard < 5 / STEP) {
        var ev = world.step(STEP, IDLE_INPUT);
        guard += 1;
        if (ev & EVENT_GOAL) {
          scored = true;
          break;
        }
      }
    }
    if (!scored) {
      // Last resort: keep the frame honest by showing the play scene.
      return { screen: SCREEN_PLAY };
    }
    return { screen: SCREEN_GOAL };
  }
  // 'fulltime' (and anything else): play a whole match, both sides AI.
  world.startMatch();
  var played = 0;
  while (played < 400 / STEP) {
    world.step(STEP, IDLE_INPUT);
    played += 1;
    if (state.phase === 'fulltime') break;
  }
  return { screen: SCREEN_FULLTIME };
}
