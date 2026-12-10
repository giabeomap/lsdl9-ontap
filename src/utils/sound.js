/**
 * Lightweight Web Audio synthesizer for optional Extreme Mode sound cues.
 * Strictly silent unless explicitly enabled by the user (default OFF).
 */
let audioCtx = null;

function getCtx() {
  if (typeof window === 'undefined') return null;
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return null;
  if (!audioCtx) {
    audioCtx = new AudioContextClass();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(freq, durationSec, type = 'sine', gainPeak = 0.08) {
  try {
    const ctx = getCtx();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);

    gain.gain.setValueAtTime(0.001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(gainPeak, ctx.currentTime + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + durationSec + 0.02);
  } catch {
    // Ignore audio errors on restricted devices
  }
}

export function playUrgentTick(enabled) {
  if (!enabled) return;
  playTone(880, 0.07, 'sine', 0.06);
}

export function playCorrectCue(enabled) {
  if (!enabled) return;
  playTone(587.33, 0.09, 'triangle', 0.07);
  setTimeout(() => playTone(783.99, 0.13, 'triangle', 0.07), 70);
}

export function playTimeoutOrWrongCue(enabled) {
  if (!enabled) return;
  playTone(260, 0.15, 'sine', 0.07);
}
