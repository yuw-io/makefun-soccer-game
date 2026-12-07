// Drawing only: the world's state and the current screen in, pixels out.
// The 1600x900 playfield is scaled to fit the window and centred. The pitch
// itself is painted once to an offscreen canvas (mowing stripes, speckle,
// lines, goals with nets, vignette) so every frame only repaints the moving
// parts: players, ball, scoreboard and the screen panels.

var SCREEN_TITLE = 'title';
var SCREEN_PLAY = 'play';
var SCREEN_GOAL = 'goal';
var SCREEN_HALFTIME = 'halftime';
var SCREEN_FULLTIME = 'fulltime';
var SCREEN_PAUSED = 'paused';

function createRenderer(canvas) {
  var context = canvas.getContext('2d');
  var view = { scale: 1, x: 0, y: 0 };
  var pitch = document.createElement('canvas');
  pitch.width = FIELD.width;
  pitch.height = FIELD.height;
  paintPitch(pitch.getContext('2d'));

  var fonts = {};
  function font(size, bold) {
    var key = (bold ? 'b' : '') + size;
    if (!fonts[key]) fonts[key] = (bold ? '700 ' : '') + size + 'px ' + FONT;
    return fonts[key];
  }

  function text(value, x, y, size, color, align, bold) {
    context.font = font(size, bold);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function roundRect(x, y, w, h, r) {
    context.beginPath();
    context.moveTo(x + r, y);
    context.arcTo(x + w, y, x + w, y + h, r);
    context.arcTo(x + w, y + h, x, y + h, r);
    context.arcTo(x, y + h, x, y, r);
    context.arcTo(x, y, x + w, y, r);
    context.closePath();
  }

  function resize() {
    var ratio = Math.min(window.devicePixelRatio || 1, 2);
    var width = Math.round(window.innerWidth * ratio);
    var height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  // ---- the pitch, painted once -------------------------------------------

  function paintPitch(c) {
    var rng = createRandom(20261208);
    c.fillStyle = PALETTE.surround;
    c.fillRect(0, 0, FIELD.width, FIELD.height);
    // Stands: a lighter ring with a crowd speckle around the pitch.
    c.fillStyle = PALETTE.stand;
    c.fillRect(PITCH.x - 34, PITCH.y - 34, PITCH.width + 68, PITCH.height + 68);
    var i;
    for (i = 0; i < 5200; i += 1) {
      var sx = rng() * FIELD.width;
      var sy = rng() * FIELD.height;
      if (sx > PITCH.x - 34 && sx < PITCH.x + PITCH.width + 34 && sy > PITCH.y - 34 && sy < PITCH.y + PITCH.height + 34) continue;
      c.fillStyle = 'rgba(255,255,255,' + (0.04 + rng() * 0.1).toFixed(3) + ')';
      c.fillRect(sx, sy, 3, 3);
    }
    // Crowd on the stand ring itself: small heads in muted colours packed
    // between the pitch line and the surround, so the band reads as seats
    // full of people instead of a flat green frame.
    var crowdInks = ['255,255,255', '242,201,76', '224,96,96', '140,170,255', '20,28,20'];
    for (i = 0; i < 3400; i += 1) {
      var hx = PITCH.x - 32 + rng() * (PITCH.width + 64);
      var hy = PITCH.y - 32 + rng() * (PITCH.height + 64);
      if (hx > PITCH.x - 3 && hx < PITCH.x + PITCH.width + 3 && hy > PITCH.y - 3 && hy < PITCH.y + PITCH.height + 3) continue;
      c.fillStyle = 'rgba(' + crowdInks[(rng() * crowdInks.length) | 0] + ',' + (0.14 + rng() * 0.26).toFixed(3) + ')';
      c.fillRect(hx, hy, 4, 4);
    }
    // Mowing stripes.
    var stripes = 12;
    var sw = PITCH.width / stripes;
    for (i = 0; i < stripes; i += 1) {
      c.fillStyle = i % 2 === 0 ? PALETTE.stripeA : PALETTE.stripeB;
      c.fillRect(PITCH.x + i * sw, PITCH.y, sw + 1, PITCH.height);
    }
    // Grass speckle.
    for (i = 0; i < 2600; i += 1) {
      var gx = PITCH.x + rng() * PITCH.width;
      var gy = PITCH.y + rng() * PITCH.height;
      c.fillStyle = rng() < 0.5 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.05)';
      c.fillRect(gx, gy, 2, 2);
    }
    // Floodlight glow: a soft warm pool of light over the centre of the
    // pitch, under the lines so they stay crisp.
    var glowCx = PITCH.x + PITCH.width / 2;
    var glowCy = PITCH.y + PITCH.height / 2;
    var glow = c.createRadialGradient(glowCx, glowCy, 60, glowCx, glowCy, FIELD.width * 0.52);
    glow.addColorStop(0, 'rgba(255,255,214,0.08)');
    glow.addColorStop(1, 'rgba(255,255,214,0)');
    c.fillStyle = glow;
    c.fillRect(0, 0, FIELD.width, FIELD.height);
    // Field lines.
    c.strokeStyle = PALETTE.line;
    c.lineWidth = 4;
    c.strokeRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);
    var cx = PITCH.x + PITCH.width / 2;
    var cy = PITCH.y + PITCH.height / 2;
    c.beginPath();
    c.moveTo(cx, PITCH.y);
    c.lineTo(cx, PITCH.y + PITCH.height);
    c.stroke();
    c.beginPath();
    c.arc(cx, cy, 110, 0, Math.PI * 2);
    c.stroke();
    c.fillStyle = PALETTE.line;
    c.beginPath();
    c.arc(cx, cy, 6, 0, Math.PI * 2);
    c.fill();
    // Penalty and goal boxes, both ends.
    c.lineWidth = 4;
    var boxH = 440;
    var boxW = 250;
    var goalBoxH = 250;
    var goalBoxW = 120;
    c.strokeRect(PITCH.x, cy - boxH / 2, boxW, boxH);
    c.strokeRect(PITCH.x + PITCH.width - boxW, cy - boxH / 2, boxW, boxH);
    c.strokeRect(PITCH.x, cy - goalBoxH / 2, goalBoxW, goalBoxH);
    c.strokeRect(PITCH.x + PITCH.width - goalBoxW, cy - goalBoxH / 2, goalBoxW, goalBoxH);
    // Penalty spots and arcs.
    c.beginPath();
    c.arc(PITCH.x + 175, cy, 6, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    c.arc(PITCH.x + PITCH.width - 175, cy, 6, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    c.arc(PITCH.x + 175, cy, 120, -Math.PI / 3.1, Math.PI / 3.1);
    c.stroke();
    c.beginPath();
    c.arc(PITCH.x + PITCH.width - 175, cy, 120, Math.PI - Math.PI / 3.1, Math.PI + Math.PI / 3.1);
    c.stroke();
    // Corner arcs.
    c.lineWidth = 3;
    var corners = [
      [PITCH.x, PITCH.y, 0],
      [PITCH.x + PITCH.width, PITCH.y, Math.PI / 2],
      [PITCH.x + PITCH.width, PITCH.y + PITCH.height, Math.PI],
      [PITCH.x, PITCH.y + PITCH.height, -Math.PI / 2],
    ];
    for (i = 0; i < corners.length; i += 1) {
      c.beginPath();
      c.arc(corners[i][0], corners[i][1], 26, corners[i][2], corners[i][2] + Math.PI / 2);
      c.stroke();
    }
    // Goals with nets, drawn outside the goal lines.
    drawGoal(c, PITCH.x, cy, -1);
    drawGoal(c, PITCH.x + PITCH.width, cy, 1);
    // Vignette.
    var grad = c.createRadialGradient(cx, cy, FIELD.height * 0.42, cx, cy, FIELD.width * 0.62);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, 'rgba(0,0,0,0.20)');
    c.fillStyle = grad;
    c.fillRect(0, 0, FIELD.width, FIELD.height);
  }

  function drawGoal(c, lineX, cy, dir) {
    var mouth = GOAL.mouth;
    var depth = GOAL.depth;
    var top = cy - mouth / 2;
    var x0 = dir < 0 ? lineX - depth : lineX;
    // Net: a pale mesh inside the frame.
    c.fillStyle = 'rgba(255,255,255,0.10)';
    c.fillRect(x0, top, depth, mouth);
    c.strokeStyle = 'rgba(255,255,255,0.45)';
    c.lineWidth = 1;
    var i;
    for (i = 0; i <= depth; i += 12) {
      c.beginPath();
      c.moveTo(x0 + i, top);
      c.lineTo(x0 + i, top + mouth);
      c.stroke();
    }
    for (i = 0; i <= mouth; i += 12) {
      c.beginPath();
      c.moveTo(x0, top + i);
      c.lineTo(x0 + depth, top + i);
      c.stroke();
    }
    // Frame: two posts and the crossbar, bright white.
    c.strokeStyle = '#ffffff';
    c.lineWidth = 6;
    c.beginPath();
    c.moveTo(lineX, top);
    c.lineTo(x0 + (dir < 0 ? 0 : depth), top);
    c.lineTo(x0 + (dir < 0 ? 0 : depth), top + mouth);
    c.lineTo(lineX, top + mouth);
    c.stroke();
  }

  // ---- moving parts ------------------------------------------------------

  function drawShadow(x, y, rx, ry, color) {
    context.fillStyle = color || PALETTE.shadow;
    context.beginPath();
    context.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    context.fill();
  }

  function drawBall(ball) {
    drawShadow(ball.x, ball.y + 8, 14, 5);
    context.fillStyle = PALETTE.ball;
    context.beginPath();
    context.arc(ball.x, ball.y, BALL_R, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = PALETTE.ballSeam;
    context.lineWidth = 1.5;
    context.beginPath();
    context.arc(ball.x, ball.y, BALL_R, 0, Math.PI * 2);
    context.stroke();
    context.fillStyle = PALETTE.ballSeam;
    var spots = [[-4, -4], [5, -2], [-1, 5], [4, 5], [-5, 2]];
    for (var i = 0; i < spots.length; i += 1) {
      context.beginPath();
      context.arc(ball.x + spots[i][0], ball.y + spots[i][1], 2.2, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawPlayer(p) {
    var team = TEAMS[p.team];
    var color = p.role === 'GK' ? team.gkColor : team.color;
    // Grounding shadow: a wide soft ellipse plus a darker core, so the
    // disc reads as standing on the grass instead of floating over it.
    drawShadow(p.x, p.y + PLAYER_R * 0.85, PLAYER_R * 1.2, PLAYER_R * 0.52);
    drawShadow(p.x, p.y + PLAYER_R * 0.78, PLAYER_R * 0.82, PLAYER_R * 0.36, 'rgba(0,0,0,0.42)');
    if (p.controlled) {
      context.strokeStyle = '#ffffff';
      context.lineWidth = 3;
      context.beginPath();
      context.arc(p.x, p.y, PLAYER_R + 6, 0, Math.PI * 2);
      context.stroke();
      context.fillStyle = '#ffffff';
      context.beginPath();
      context.moveTo(p.x, p.y - PLAYER_R - 16);
      context.lineTo(p.x - 8, p.y - PLAYER_R - 28);
      context.lineTo(p.x + 8, p.y - PLAYER_R - 28);
      context.closePath();
      context.fill();
    }
    context.fillStyle = color;
    context.beginPath();
    context.arc(p.x, p.y, PLAYER_R, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = team.dark;
    context.lineWidth = 3;
    context.beginPath();
    context.arc(p.x, p.y, PLAYER_R - 2, 0, Math.PI * 2);
    context.stroke();
    // Facing tick.
    context.strokeStyle = 'rgba(255,255,255,0.85)';
    context.lineWidth = 4;
    context.beginPath();
    context.moveTo(p.x + p.fx * (PLAYER_R - 4), p.y + p.fy * (PLAYER_R - 4));
    context.lineTo(p.x + p.fx * (PLAYER_R + 6), p.y + p.fy * (PLAYER_R + 6));
    context.stroke();
    text(String(p.num), p.x, p.y + 8, 21, '#ffffff', 'center', true);
  }

  function clockText(seconds) {
    var s = Math.max(0, Math.ceil(seconds));
    var m = Math.floor(s / 60);
    var r = s % 60;
    return (m < 10 ? '0' + m : '' + m) + ':' + (r < 10 ? '0' + r : '' + r);
  }

  function drawScoreboard(state) {
    var bw = 660;
    var bh = 58;
    var bx = (FIELD.width - bw) / 2;
    var by = 16;
    context.fillStyle = PALETTE.panel;
    roundRect(bx, by, bw, bh, 12);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 1.5;
    roundRect(bx, by, bw, bh, 12);
    context.stroke();
    // Home chip, score, away chip.
    var cy = by + 38;
    context.fillStyle = TEAMS[0].color;
    roundRect(bx + 16, by + 13, 30, 32, 6);
    context.fill();
    text(TEAMS[0].name, bx + 56, cy, 27, PALETTE.text, 'left', true);
    var score = state.score[0] + ' : ' + state.score[1];
    text(score, FIELD.width / 2 - 8, cy, 32, PALETTE.gold, 'center', true);
    text(TEAMS[1].name, bx + bw - 56, cy, 27, PALETTE.text, 'right', true);
    context.fillStyle = TEAMS[1].color;
    roundRect(bx + bw - 46, by + 13, 30, 32, 6);
    context.fill();
    // Clock and half, tucked between the banner and the pitch line.
    var halfLabel = state.phase === 'halftime' ? '中场休息' : state.half === 1 ? '上半场' : '下半场';
    text(clockText(state.clock) + '  ' + halfLabel, FIELD.width / 2, by + bh + 18, 24, PALETTE.text, 'center', true);
  }

  function drawPanel(title, lines, prompt, titleSize) {
    var width = 760;
    var lineH = 36;
    var height = 150 + lines.length * lineH + 66;
    var x = (FIELD.width - width) / 2;
    var y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    roundRect(x, y, width, height, 18);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 1.5;
    roundRect(x, y, width, height, 18);
    context.stroke();
    text(title, FIELD.width / 2, y + (titleSize || 64), titleSize || 64, PALETTE.text, 'center', true);
    for (var i = 0; i < lines.length; i += 1) {
      text(lines[i], FIELD.width / 2, y + 150 + i * lineH, 25, PALETTE.muted, 'center');
    }
    if (prompt) text(prompt, FIELD.width / 2, y + height - 30, 26, PALETTE.gold, 'center', true);
  }

  function drawHint() {
    text('WASD / 方向键 移动    空格 射门    X 传球    点击地面 传球    Tab 换人    P 暂停', FIELD.width / 2, FIELD.height - 18, 21, 'rgba(255,255,255,0.75)', 'center');
  }

  /** Paint one frame: the pitch, the players and ball, the scoreboard, then
   * the panel for the screen the game is on. */
  function draw(state, screen) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.surround;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    context.drawImage(pitch, 0, 0);
    var i;
    for (i = 0; i < state.players.length; i += 1) drawPlayer(state.players[i]);
    drawBall(state.ball);
    drawScoreboard(state);
    if (screen === SCREEN_TITLE) {
      drawPanel('绿茵快攻', [
        '滨城闪电  vs  北门雄狮',
        '上下半场各 90 秒，先进更多球的球队获胜',
        'WASD / 方向键 移动球员    空格 射门    X 传球',
        '点击地面向该处传球    Tab 切换球员    P 暂停',
      ], '按 空格 或点击开始比赛', 84);
    } else if (screen === SCREEN_GOAL) {
      var scorer = TEAMS[state.lastScorer];
      context.fillStyle = 'rgba(10,18,12,0.45)';
      context.fillRect(0, 0, FIELD.width, FIELD.height);
      text('GOAL!', FIELD.width / 2, 330, 120, PALETTE.gold, 'center', true);
      text(scorer.name + ' 进球！   ' + state.score[0] + ' : ' + state.score[1], FIELD.width / 2, 420, 44, PALETTE.text, 'center', true);
    } else if (screen === SCREEN_HALFTIME) {
      drawPanel('中场休息', [
        '滨城闪电  ' + state.score[0] + ' : ' + state.score[1] + '  北门雄狮',
        '下半场即将开始，双方交换开球权',
      ], '', 72);
    } else if (screen === SCREEN_FULLTIME) {
      var winner = state.score[0] === state.score[1] ? '平局！双方握手言和' : TEAMS[state.score[0] > state.score[1] ? 0 : 1].name + ' 获胜！';
      drawPanel('全场比赛结束', [
        '滨城闪电  ' + state.score[0] + ' : ' + state.score[1] + '  北门雄狮',
        winner,
        '进球、扑救与配合，都在这一场里了',
      ], '按 空格 再来一局', 72);
    } else if (screen === SCREEN_PAUSED) {
      drawPanel('已暂停', ['比赛暂停，球员们在等你回来'], '按 P 继续', 72);
    } else {
      drawHint();
    }
  }

  resize();
  window.addEventListener('resize', resize);

  return {
    draw: draw,
    /** Convert a client point to field coordinates. */
    toField: function (clientX, clientY) {
      var rect = canvas.getBoundingClientRect();
      var ratio = canvas.width / rect.width;
      var bx = (clientX - rect.left) * ratio;
      var by = (clientY - rect.top) * ratio;
      return { x: (bx - view.x) / view.scale, y: (by - view.y) / view.scale };
    },
  };
}
