// Every tuning number and colour in one place. The playfield is a fixed
// 1600x900 logical area; the renderer scales it to the window, so no rule
// below depends on the screen size. Classic scripts, no modules: the page
// loads each file with a plain <script src>, so it also opens from file://.

var FIELD = { width: 1600, height: 900 };

// The pitch sits inside the field with room around it for the stands and
// the scoreboard. Goals sit on the left and right goal lines.
var PITCH = { x: 80, y: 96, width: 1440, height: 708 };
var GOAL = { mouth: 190, depth: 42 };
var BALL_R = 13;
var PLAYER_R = 21;

/** The simulation's fixed step, in seconds: 60 updates a second. */
var STEP = 1 / 60;

/** A match is two halves of this many seconds. */
var HALF_SECONDS = 90;

/** How long the goal celebration and the half-time break last, in seconds. */
var GOAL_PAUSE = 2.6;
var HALF_TIME_PAUSE = 3.0;

var PLAYER = {
  speed: 305,
  carrySpeed: 262,
  accel: 2600,
  kickCooldown: 0.45,
  tackleCooldown: 0.35,
};

var BALL = {
  friction: 0.55, // velocity kept per second while rolling free
  maxSpeed: 980,
  shootSpeed: 820,
  passSpeed: 560,
  dribbleGap: 26,
  controlRadius: 30,
  controlMaxSpeed: 430,
};

var AI = {
  shootRange: 430,
  shootChance: 0.9, // per second while in range with a lane
  passPressure: 70, // pass when an opponent gets this close
  passChance: 1.1, // per second while pressured
  stealChance: 0.42, // per tackle attempt
  tackleInterval: 0.34,
  gkRushRange: 300,
};

/** Team definitions: name, short tag, jersey and trim colours. */
var TEAMS = [
  {
    name: '滨城闪电',
    latin: 'BINGCHENG',
    color: '#2563eb',
    dark: '#1e40af',
    trim: '#dbeafe',
    gkColor: '#f59e0b',
    attackDir: 1, // attacks the right-hand goal
  },
  {
    name: '北门雄狮',
    latin: 'BEIMEN',
    color: '#dc2626',
    dark: '#991b1b',
    trim: '#fee2e2',
    gkColor: '#16a34a',
    attackDir: -1, // attacks the left-hand goal
  },
];

/** Formation spots as fractions of the pitch: GK, DF, DF, FW, FW. */
var FORMATION = [
  { role: 'GK', x: 0.045, y: 0.5, num: 1 },
  { role: 'DF', x: 0.27, y: 0.26, num: 4 },
  { role: 'DF', x: 0.27, y: 0.74, num: 5 },
  { role: 'FW', x: 0.46, y: 0.36, num: 9 },
  { role: 'FW', x: 0.46, y: 0.64, num: 10 },
];

var PALETTE = {
  surround: '#0c2b16',
  stand: '#123a20',
  stripeA: '#2f9e44',
  stripeB: '#2a8f3d',
  line: 'rgba(255,255,255,0.92)',
  lineSoft: 'rgba(255,255,255,0.55)',
  panel: 'rgba(10, 18, 12, 0.88)',
  panelEdge: 'rgba(255,255,255,0.16)',
  text: '#f4f7f2',
  muted: '#b9c6b4',
  gold: '#f2c94c',
  ball: '#f8fafc',
  ballSeam: '#1f2937',
  shadow: 'rgba(0,0,0,0.30)',
};

var FONT = 'system-ui, -apple-system, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif';
