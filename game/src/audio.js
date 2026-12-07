// Tiny synthesised sound effects: no audio files, everything is built with
// the Web Audio API on first use. Silent when the browser has no audio or
// the page has had no user gesture yet.

function createAudio() {
  var ctx = null;
  var muted = false;

  function ensure() {
    if (ctx || muted) return ctx;
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) {
        muted = true;
        return null;
      }
      ctx = new AC();
    } catch (e) {
      muted = true;
      return null;
    }
    return ctx;
  }

  function tone(freq, dur, type, gain, when) {
    var c = ensure();
    if (!c) return;
    var t = c.currentTime + (when || 0);
    var osc = c.createOscillator();
    var g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(c.destination);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  function noise(dur, gain, when, lowpass) {
    var c = ensure();
    if (!c) return;
    var t = c.currentTime + (when || 0);
    var len = Math.floor(c.sampleRate * dur);
    var buffer = c.createBuffer(1, len, c.sampleRate);
    var data = buffer.getChannelData(0);
    for (var i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
    var src = c.createBufferSource();
    src.buffer = buffer;
    var g = c.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    var node = src;
    if (lowpass) {
      var f = c.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = lowpass;
      src.connect(f);
      node = f;
    }
    node.connect(g);
    g.connect(c.destination);
    src.start(t);
  }

  return {
    /** Call from a user gesture so the context is allowed to start. */
    unlock: function () {
      var c = ensure();
      if (c && c.state === 'suspended') c.resume();
    },
    kick: function () {
      tone(150, 0.09, 'sine', 0.25);
      noise(0.06, 0.12, 0, 900);
    },
    tackle: function () {
      noise(0.08, 0.1, 0, 700);
    },
    whistle: function (blasts) {
      for (var i = 0; i < blasts; i += 1) {
        tone(2350, 0.28, 'square', 0.06, i * 0.38);
        tone(2480, 0.28, 'square', 0.04, i * 0.38);
      }
    },
    goal: function () {
      tone(523, 0.14, 'triangle', 0.16);
      tone(659, 0.14, 'triangle', 0.16, 0.12);
      tone(784, 0.3, 'triangle', 0.18, 0.24);
      noise(0.9, 0.1, 0, 2400);
    },
  };
}
