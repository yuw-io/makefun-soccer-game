// The game's rules and state, with no drawing and no browser in it: two
// teams of five, the ball, goals, the clock and the halves, plus the AI that
// plays the other side (and both sides when the game stages a screenshot).
// step() advances one fixed step and returns what happened as bit flags, so
// the caller can react without the world knowing about screens or sound.
// Every decision that needs luck uses the seeded random, never Math.random,
// so a staged scene always plays out the same way.

var EVENT_GOAL = 1;
var EVENT_HALF = 2;
var EVENT_FULLTIME = 4;
var EVENT_KICK = 8;
var EVENT_TACKLE = 16;
var EVENT_SAVE = 32;

function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

function dist(ax, ay, bx, by) {
  var dx = ax - bx;
  var dy = ay - by;
  return Math.sqrt(dx * dx + dy * dy);
}

function createWorld(random) {
  var players = [];
  var ball = { x: 0, y: 0, vx: 0, vy: 0, carrier: null, lastTouch: 0, freeTimer: 0 };
  var state = {
    players: players,
    ball: ball,
    score: [0, 0],
    clock: HALF_SECONDS,
    half: 1,
    phase: 'title',
    goalTimer: 0,
    halfTimer: 0,
    lastScorer: -1,
    kickoffTeam: 0,
    controlled: -1,
    autoMode: false,
    switchTimer: 0,
  };

  function goalCenterY() {
    return PITCH.y + PITCH.height / 2;
  }

  function ownGoalX(team) {
    // The goal a team defends: home defends the left line, away the right.
    return team === 0 ? PITCH.x : PITCH.x + PITCH.width;
  }

  function attackGoalX(team) {
    return team === 0 ? PITCH.x + PITCH.width : PITCH.x;
  }

  function formationSpot(team, slot) {
    var f = FORMATION[slot];
    var fx = team === 0 ? f.x : 1 - f.x;
    return {
      x: PITCH.x + fx * PITCH.width,
      y: PITCH.y + f.y * PITCH.height,
    };
  }

  function makePlayers() {
    players.length = 0;
    for (var team = 0; team < 2; team += 1) {
      for (var slot = 0; slot < 5; slot += 1) {
        var spot = formationSpot(team, slot);
        players.push({
          team: team,
          role: FORMATION[slot].role,
          num: FORMATION[slot].num,
          x: spot.x,
          y: spot.y,
          vx: 0,
          vy: 0,
          fx: TEAMS[team].attackDir,
          fy: 0,
          homeX: spot.x,
          homeY: spot.y,
          kickCd: 0,
          tackleCd: 0,
          tackleHold: 0,
          guardErr: 0,
          errTimer: 0,
          controlled: false,
        });
      }
    }
  }

  function resetPositions(kickingTeam) {
    for (var i = 0; i < players.length; i += 1) {
      var p = players[i];
      var spot = formationSpot(p.team, i % 5);
      // The kicking team's forwards start at the centre spot.
      if (p.team === kickingTeam && p.role === 'FW') {
        p.x = PITCH.x + PITCH.width / 2 + (p.num === 9 ? -26 : 26);
        p.y = goalCenterY() + (p.num === 9 ? -16 : 16);
      } else {
        p.x = spot.x;
        p.y = spot.y;
      }
      p.vx = 0;
      p.vy = 0;
      p.fx = TEAMS[p.team].attackDir;
      p.fy = 0;
      p.kickCd = 0;
      p.tackleCd = 0;
      p.tackleHold = 0;
    }
    ball.x = PITCH.x + PITCH.width / 2;
    ball.y = goalCenterY();
    ball.vx = 0;
    ball.vy = 0;
    ball.freeTimer = 0;
    ball.carrier = players[kickingTeam * 5 + 3];
    ball.lastTouch = kickingTeam;
  }

  function kickoff(half, kickingTeam, resetClock) {
    state.half = half;
    // The clock only resets when a half starts: a kickoff after a goal
    // resumes the same half with the time that is left.
    if (resetClock) state.clock = HALF_SECONDS;
    state.kickoffTeam = kickingTeam;
    state.phase = 'play';
    state.goalTimer = 0;
    state.halfTimer = 0;
    resetPositions(kickingTeam);
    autoSwitch();
  }

  function startMatch() {
    state.score[0] = 0;
    state.score[1] = 0;
    state.lastScorer = -1;
    kickoff(1, 0, true);
  }

  /** Pick who the human steers: the carrier when we have the ball, else the
   * nearest outfielder to the ball. */
  function autoSwitch() {
    if (state.autoMode) {
      state.controlled = -1;
      return;
    }
    var carrier = ball.carrier;
    var pick = -1;
    if (carrier && carrier.team === 0) {
      pick = players.indexOf(carrier);
    } else {
      var best = Infinity;
      for (var i = 0; i < 5; i += 1) {
        var p = players[i];
        if (p.role === 'GK') continue;
        var d = dist(p.x, p.y, ball.x, ball.y);
        if (d < best) {
          best = d;
          pick = i;
        }
      }
    }
    if (pick !== state.controlled) {
      state.controlled = pick;
      state.switchTimer = 0.4;
    }
    for (var j = 0; j < players.length; j += 1) players[j].controlled = j === state.controlled;
  }

  function switchControl() {
    if (state.autoMode || ball.carrier && ball.carrier.team === 0) return;
    var order = [];
    for (var i = 0; i < 5; i += 1) {
      var p = players[i];
      if (p.role !== 'GK') order.push(i);
    }
    order.sort(function (a, b) {
      return dist(players[a].x, players[a].y, ball.x, ball.y) - dist(players[b].x, players[b].y, ball.x, ball.y);
    });
    var at = order.indexOf(state.controlled);
    state.controlled = order[(at + 1) % order.length];
    for (var j = 0; j < players.length; j += 1) players[j].controlled = j === state.controlled;
  }

  function nearestOpponentTo(point, team) {
    var best = null;
    var bestD = Infinity;
    for (var i = 0; i < players.length; i += 1) {
      var p = players[i];
      if (p.team === team) continue;
      var d = dist(p.x, p.y, point.x, point.y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return { player: best, dist: bestD };
  }

  function bestPassTarget(carrier) {
    var best = null;
    var bestScore = -Infinity;
    for (var i = 0; i < players.length; i += 1) {
      var p = players[i];
      if (p.team !== carrier.team || p === carrier) continue;
      var forward = (p.x - carrier.x) * TEAMS[carrier.team].attackDir;
      var near = nearestOpponentTo(p, carrier.team);
      var score = forward * 0.9 + near.dist * 1.4 - dist(p.x, p.y, carrier.x, carrier.y) * 0.4;
      if (p.role === 'GK') score -= 500;
      if (score > bestScore) {
        bestScore = score;
        best = p;
      }
    }
    return best;
  }

  function kickBall(from, tx, ty, speed) {
    var dx = tx - ball.x;
    var dy = ty - ball.y;
    var len = Math.sqrt(dx * dx + dy * dy) || 1;
    ball.vx = (dx / len) * speed;
    ball.vy = (dy / len) * speed;
    ball.carrier = null;
    ball.lastTouch = from.team;
    ball.freeTimer = 0.32;
    from.kickCd = PLAYER.kickCooldown;
    return EVENT_KICK;
  }

  function shoot(player) {
    var gx = attackGoalX(player.team);
    var gy = goalCenterY() + (random() - 0.5) * GOAL.mouth * 0.72;
    return kickBall(player, gx, gy, BALL.shootSpeed);
  }

  function passBall(player, target) {
    var tx, ty;
    if (target && target.x !== undefined) {
      tx = target.x + target.vx * 0.25;
      ty = target.y + target.vy * 0.25;
    } else {
      var mate = bestPassTarget(player);
      if (!mate) return 0;
      tx = mate.x + mate.vx * 0.25;
      ty = mate.y + mate.vy * 0.25;
    }
    return kickBall(player, tx, ty, BALL.passSpeed);
  }

  function steer(player, tx, ty, dt, maxSpeed) {
    var dx = tx - player.x;
    var dy = ty - player.y;
    var len = Math.sqrt(dx * dx + dy * dy);
    var ax = 0;
    var ay = 0;
    if (len > 6) {
      ax = (dx / len) * PLAYER.accel;
      ay = (dy / len) * PLAYER.accel;
    }
    // Strong damping: no input means a quick stop, and accel against the
    // damping settles near the top speed on its own.
    var damp = Math.exp(-8 * dt);
    player.vx = player.vx * damp + ax * dt;
    player.vy = player.vy * damp + ay * dt;
    var sp = Math.sqrt(player.vx * player.vx + player.vy * player.vy);
    if (sp > maxSpeed) {
      player.vx = (player.vx / sp) * maxSpeed;
      player.vy = (player.vy / sp) * maxSpeed;
    }
    player.x += player.vx * dt;
    player.y += player.vy * dt;
    if (sp > 20) {
      player.fx = player.vx / sp;
      player.fy = player.vy / sp;
    }
    player.x = clamp(player.x, PITCH.x - 30, PITCH.x + PITCH.width + 30);
    player.y = clamp(player.y, PITCH.y - 30, PITCH.y + PITCH.height + 30);
  }

  function aiThink(player, dt) {
    var carrier = ball.carrier;
    var events = 0;
    if (carrier === player) {
      // Dribble upfield, shoot in range, pass when crowded.
      var gx = attackGoalX(player.team);
      var gy = goalCenterY();
      var goalDist = dist(ball.x, ball.y, gx, gy);
      var press = nearestOpponentTo(player, player.team);
      if (goalDist < AI.shootRange && random() < AI.shootChance * dt) {
        return shoot(player);
      }
      if (press.dist < AI.passPressure && random() < AI.passChance * dt) {
        return passBall(player, null);
      }
      var dodge = 0;
      if (press.player && press.dist < 90) {
        dodge = press.player.y > player.y ? -70 : 70;
      }
      var speed = PLAYER.carrySpeed;
      steer(player, player.x + TEAMS[player.team].attackDir * 220, clamp(gy + dodge, PITCH.y + 40, PITCH.y + PITCH.height - 40), dt, speed);
      return events;
    }
    if (carrier && carrier.team === player.team) {
      // Support: hold a shifted formation spot.
      var sx = player.homeX + (ball.x - player.homeX) * 0.3;
      var sy = player.homeY + (ball.y - player.homeY) * 0.25;
      steer(player, sx, sy, dt, PLAYER.speed);
      return events;
    }
    if (player.role === 'GK') {
      var gkX = ownGoalX(player.team) + (player.team === 0 ? 52 : -52);
      // The keeper shadows the ball but guesses a side: a fresh error every
      // couple of seconds, so a well-placed shot beats them.
      player.errTimer -= dt;
      if (player.errTimer <= 0) {
        player.guardErr = (random() - 0.5) * 180;
        player.errTimer = 2.5 + random();
      }
      var gkY = clamp(ball.y + player.guardErr, goalCenterY() - GOAL.mouth * 0.8, goalCenterY() + GOAL.mouth * 0.8);
      var ballToGoal = dist(ball.x, ball.y, ownGoalX(player.team), goalCenterY());
      if (!carrier && ballToGoal < AI.gkRushRange) {
        steer(player, ball.x, ball.y, dt, PLAYER.speed);
      } else {
        steer(player, gkX, gkY, dt, PLAYER.speed * 0.9);
      }
      return events;
    }
    // Defending or chasing a loose ball: the nearest outfielder presses.
    var nearest = null;
    var nearestD = Infinity;
    for (var i = 0; i < players.length; i += 1) {
      var mate = players[i];
      if (mate.team !== player.team || mate.role === 'GK') continue;
      var d = dist(mate.x, mate.y, ball.x, ball.y);
      if (d < nearestD) {
        nearestD = d;
        nearest = mate;
      }
    }
    if (nearest === player) {
      var tx = ball.x;
      var ty = ball.y;
      if (carrier) {
        tx = carrier.x + carrier.vx * 0.12;
        ty = carrier.y + carrier.vy * 0.12;
      }
      steer(player, tx, ty, dt, PLAYER.speed);
    } else {
      var ax = player.homeX + (ball.x - player.homeX) * 0.35;
      var ay = player.homeY + (ball.y - player.homeY) * 0.35;
      // Stay goal-side of the ball.
      if (player.team === 0) ax = Math.min(ax, ball.x - 30);
      else ax = Math.max(ax, ball.x + 30);
      steer(player, ax, ay, dt, PLAYER.speed);
    }
    return events;
  }

  function tryTrap() {
    if (ball.carrier || ball.freeTimer > 0) return;
    var best = null;
    var bestD = Infinity;
    for (var i = 0; i < players.length; i += 1) {
      var p = players[i];
      var d = dist(p.x, p.y, ball.x, ball.y);
      if (d < BALL.controlRadius && d < bestD) {
        bestD = d;
        best = p;
      }
    }
    if (best && Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy) < BALL.controlMaxSpeed) {
      ball.carrier = best;
      ball.lastTouch = best.team;
      ball.vx = 0;
      ball.vy = 0;
    }
  }

  function tryTackles(dt) {
    var carrier = ball.carrier;
    if (!carrier) return 0;
    var events = 0;
    for (var i = 0; i < players.length; i += 1) {
      var p = players[i];
      if (p.team === carrier.team || p.tackleCd > 0) continue;
      if (dist(p.x, p.y, carrier.x, carrier.y) < PLAYER_R + 8) {
        p.tackleHold += dt;
        if (p.tackleHold >= AI.tackleInterval) {
          p.tackleHold = 0;
          p.tackleCd = PLAYER.tackleCooldown;
          if (random() < AI.stealChance) {
            ball.carrier = p;
            ball.lastTouch = p.team;
            events |= EVENT_TACKLE;
          }
        }
      } else {
        p.tackleHold = 0;
      }
    }
    return events;
  }

  /** A fast ball heading for a goal can be parried by the keeper standing
   * in its way: the shot is deflected back into play instead of scored. */
  function trySave() {
    if (ball.carrier) return 0;
    var speed = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
    if (speed < BALL.controlMaxSpeed) return 0;
    for (var team = 0; team < 2; team += 1) {
      var gx = ownGoalX(team);
      var towards = team === 0 ? ball.vx < 0 : ball.vx > 0;
      if (!towards) continue;
      if (Math.abs(ball.x - gx) > 160) continue;
      var gk = players[team * 5];
      if (dist(gk.x, gk.y, ball.x, ball.y) < 48) {
        ball.vx = -ball.vx * 0.45 + (random() - 0.5) * 220;
        ball.vy = (random() - 0.5) * 420;
        ball.freeTimer = 0.2;
        return EVENT_SAVE;
      }
    }
    return 0;
  }

  function moveBall(dt) {
    if (ball.carrier) {
      var c = ball.carrier;
      ball.x = c.x + c.fx * BALL.dribbleGap;
      ball.y = c.y + c.fy * BALL.dribbleGap;
      ball.vx = c.vx;
      ball.vy = c.vy;
      return 0;
    }
    var keep = Math.pow(BALL.friction, dt);
    ball.vx *= keep;
    ball.vy *= keep;
    var sp = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
    if (sp > BALL.maxSpeed) {
      ball.vx = (ball.vx / sp) * BALL.maxSpeed;
      ball.vy = (ball.vy / sp) * BALL.maxSpeed;
    }
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    var saved = trySave();
    if (saved) return saved;
    var top = PITCH.y;
    var bottom = PITCH.y + PITCH.height;
    var left = PITCH.x;
    var right = PITCH.x + PITCH.width;
    var cy = goalCenterY();
    var inMouth = Math.abs(ball.y - cy) < GOAL.mouth / 2;
    if (ball.y - BALL_R < top) {
      ball.y = top + BALL_R;
      ball.vy = Math.abs(ball.vy) * 0.55;
    } else if (ball.y + BALL_R > bottom) {
      ball.y = bottom - BALL_R;
      ball.vy = -Math.abs(ball.vy) * 0.55;
    }
    if (ball.x - BALL_R < left) {
      if (inMouth) return goalScored(1);
      ball.x = left + BALL_R;
      ball.vx = Math.abs(ball.vx) * 0.55;
    } else if (ball.x + BALL_R > right) {
      if (inMouth) return goalScored(0);
      ball.x = right - BALL_R;
      ball.vx = -Math.abs(ball.vx) * 0.55;
    }
    return 0;
  }

  function goalScored(team) {
    state.score[team] += 1;
    state.lastScorer = team;
    state.phase = 'goal';
    state.goalTimer = GOAL_PAUSE;
    // Park the ball just inside the net so the frame reads as a goal.
    ball.x = team === 0 ? PITCH.x + PITCH.width - 14 : PITCH.x + 14;
    ball.y = clamp(ball.y, goalCenterY() - GOAL.mouth / 2 + 20, goalCenterY() + GOAL.mouth / 2 - 20);
    ball.vx = 0;
    ball.vy = 0;
    ball.carrier = null;
    return EVENT_GOAL;
  }

  function afterGoal(dt) {
    state.goalTimer -= dt;
    if (state.goalTimer <= 0) {
      // The team that conceded kicks off.
      kickoff(state.half, 1 - state.lastScorer, false);
    }
  }

  function afterHalfTime(dt) {
    state.halfTimer -= dt;
    if (state.halfTimer <= 0) {
      kickoff(2, 1 - state.kickoffTeam, true);
      return EVENT_HALF;
    }
    return 0;
  }

  /** One fixed step. `input` is {vector, actions, click} from main.js. */
  function step(dt, input) {
    var events = 0;
    if (state.phase === 'goal') {
      afterGoal(dt);
      return events;
    }
    if (state.phase === 'halftime') {
      return afterHalfTime(dt);
    }
    if (state.phase !== 'play') return events;

    state.clock -= dt;
    if (state.clock <= 0) {
      state.clock = 0;
      if (state.half === 1) {
        state.phase = 'halftime';
        state.halfTimer = HALF_TIME_PAUSE;
        return EVENT_HALF;
      }
      state.phase = 'fulltime';
      ball.carrier = null;
      return EVENT_FULLTIME;
    }

    if (ball.freeTimer > 0) ball.freeTimer -= dt;
    for (var i = 0; i < players.length; i += 1) {
      var p = players[i];
      if (p.kickCd > 0) p.kickCd -= dt;
      if (p.tackleCd > 0) p.tackleCd -= dt;
    }
    if (state.switchTimer > 0) {
      state.switchTimer -= dt;
      if (state.switchTimer <= 0) autoSwitch();
    }

    // Human input on the controlled player.
    var controlled = state.controlled >= 0 ? players[state.controlled] : null;
    if (controlled && !state.autoMode) {
      var vec = input.vector;
      var maxSpeed = ball.carrier === controlled ? PLAYER.carrySpeed : PLAYER.speed;
      steer(controlled, controlled.x + vec.x * 100, controlled.y + vec.y * 100, dt, maxSpeed);
      if (input.actions & ACTION_SWITCH) switchControl();
      if (ball.carrier === controlled && controlled.kickCd <= 0) {
        if (input.actions & ACTION_SHOOT) events |= shoot(controlled);
        else if (input.actions & ACTION_PASS) events |= passBall(controlled, null);
        else if (input.click) events |= passBall(controlled, input.click);
      }
    }

    // Everyone else thinks for themselves.
    for (var j = 0; j < players.length; j += 1) {
      var pl = players[j];
      if (pl === controlled && !state.autoMode) continue;
      events |= aiThink(pl, dt);
    }

    events |= tryTackles(dt);
    var goalEvent = moveBall(dt);
    events |= goalEvent;
    if (!(events & EVENT_GOAL)) tryTrap();
    // Possession changed hands: re-pick who the human steers at once.
    var ct = ball.carrier ? ball.carrier.team : -1;
    if (ct !== prevCarrierTeam) {
      prevCarrierTeam = ct;
      if (!state.autoMode) autoSwitch();
    }
    return events;
  }

  var prevCarrierTeam = -1;

  makePlayers();
  resetPositions(0);
  state.phase = 'title';

  return {
    state: state,
    startMatch: startMatch,
    kickoff: kickoff,
    step: step,
    shoot: shoot,
    passBall: passBall,
    switchControl: switchControl,
    setAuto: function (value) {
      state.autoMode = value;
      autoSwitch();
    },
    goalCenterY: goalCenterY,
    ownGoalX: ownGoalX,
    attackGoalX: attackGoalX,
  };
}
