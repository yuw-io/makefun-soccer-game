// Keyboard and pointer input. Held keys give a steering vector; one-shot
// presses (shoot, pass, switch, start, pause) are queued as bit flags and
// taken once by the loop, so a press between two frames is never lost and
// never counted twice. A mouse click is kept as a field point the loop can
// read once, for click-to-pass.

var ACTION_CONFIRM = 1;
var ACTION_PAUSE = 2;
var ACTION_SHOOT = 4;
var ACTION_PASS = 8;
var ACTION_SWITCH = 16;

var KEY_UP = { KeyW: 1, ArrowUp: 1 };
var KEY_DOWN = { KeyS: 1, ArrowDown: 1 };
var KEY_LEFT = { KeyA: 1, ArrowLeft: 1 };
var KEY_RIGHT = { KeyD: 1, ArrowRight: 1 };
var KEY_CONFIRM = { Space: 1, Enter: 1 };
var KEY_PAUSE = { KeyP: 1, Escape: 1 };
var KEY_SHOOT = { Space: 1 };
var KEY_PASS = { KeyX: 1, KeyK: 1 };
var KEY_SWITCH = { Tab: 1, KeyQ: 1 };

function createInput(canvas, toField) {
  var up = false;
  var down = false;
  var left = false;
  var right = false;
  var actions = 0;
  var click = null;

  function releaseAll() {
    up = false;
    down = false;
    left = false;
    right = false;
  }

  window.addEventListener('keydown', function (event) {
    var code = event.code;
    if (KEY_UP[code]) up = true;
    else if (KEY_DOWN[code]) down = true;
    else if (KEY_LEFT[code]) left = true;
    else if (KEY_RIGHT[code]) right = true;
    else if (KEY_SHOOT[code]) {
      if (!event.repeat) actions |= ACTION_SHOOT | ACTION_CONFIRM;
    } else if (KEY_PASS[code]) {
      if (!event.repeat) actions |= ACTION_PASS;
    } else if (KEY_SWITCH[code]) {
      if (!event.repeat) actions |= ACTION_SWITCH;
      event.preventDefault();
      return;
    } else if (KEY_CONFIRM[code]) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (KEY_PAUSE[code]) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', function (event) {
    var code = event.code;
    if (KEY_UP[code]) up = false;
    else if (KEY_DOWN[code]) down = false;
    else if (KEY_LEFT[code]) left = false;
    else if (KEY_RIGHT[code]) right = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of
  // everything on blur.
  window.addEventListener('blur', releaseAll);

  canvas.addEventListener('pointerdown', function (event) {
    actions |= ACTION_CONFIRM;
    var point = toField(event.clientX, event.clientY);
    if (point) click = point;
  });

  return {
    /** Normalised steering vector {x, y}, each of -1, 0 or 1. */
    vector: function () {
      var x = (right ? 1 : 0) - (left ? 1 : 0);
      var y = (down ? 1 : 0) - (up ? 1 : 0);
      if (x !== 0 && y !== 0) {
        var inv = 1 / Math.sqrt(2);
        return { x: x * inv, y: y * inv };
      }
      return { x: x, y: y };
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions: function () {
      var taken = actions;
      actions = 0;
      return taken;
    },
    /** The last click point in field coordinates, taken once. */
    takeClick: function () {
      var taken = click;
      click = null;
      return taken;
    },
  };
}
