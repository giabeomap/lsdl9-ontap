/**
 * Interactive Sound Effects, Internet/Procedural Study Soundtracks & Mobile Haptics.
 * Combines Web Audio API synthesis (100% offline-safe), verified Google Sound Library
 * ambient tracks over HTTPS, and navigator.vibrate() tactile feedback for phones.
 */

let audioCtx = null;
let sfxGlobalEnabled = true;
let hapticGlobalEnabled = true;

// Soundtrack state (module singleton so music persists smoothly across views)
let bgPlaying = false;
let bgTrackId = 'lofi_synth';
let bgVolume = 0.35;
let bgAudioEl = null;
let bgSynthTimer = null;
let bgChordStep = 0;
let bgListeners = new Set();

export const SOUNDTRACK_PRESETS = [
  {
    id: 'lofi_synth',
    label: 'Lo-Fi Piano Tập Trung',
    sourceLabel: 'Tích hợp Web Audio (100% ổn định)',
    url: null,
  },
  {
    id: 'coffee_shop',
    label: 'Không gian Quán Cà Phê',
    sourceLabel: 'Internet CDN (Google Sound Library)',
    url: 'https://actions.google.com/sounds/v1/ambiences/coffee_shop.ogg',
  },
  {
    id: 'warm_evening',
    label: 'Đêm Yên Tĩnh Ôn Bài',
    sourceLabel: 'Internet CDN (Google Sound Library)',
    url: 'https://actions.google.com/sounds/v1/ambiences/warm_evening_outdoors.ogg',
  },
  {
    id: 'forest_bonfire',
    label: 'Tiếng Lửa Trại Thư Giãn',
    sourceLabel: 'Internet CDN (Google Sound Library)',
    url: 'https://actions.google.com/sounds/v1/ambiences/daytime_forrest_bonfire.ogg',
  },
];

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

export function setFeedbackConfig({ sfxEnabled, hapticEnabled, soundtrackVolume } = {}) {
  if (typeof sfxEnabled === 'boolean') sfxGlobalEnabled = sfxEnabled;
  if (typeof hapticEnabled === 'boolean') hapticGlobalEnabled = hapticEnabled;
  if (typeof soundtrackVolume === 'number') {
    bgVolume = Math.max(0.05, Math.min(1, soundtrackVolume));
    if (bgAudioEl) bgAudioEl.volume = bgVolume;
  }
}

export function isHapticSupported() {
  return typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
}

function vibrate(pattern) {
  try {
    if (!hapticGlobalEnabled || !isHapticSupported()) return;
    navigator.vibrate(pattern);
  } catch {
    // Ignore on devices blocking vibration
  }
}

export function hapticTap() {
  vibrate(10);
}

export function hapticSelect() {
  vibrate(14);
}

export function hapticSuccess() {
  vibrate([18, 42, 30]);
}

export function hapticError() {
  vibrate([38, 30, 38]);
}

export function hapticWarning() {
  vibrate([24, 30, 55]);
}

export function hapticCelebrate() {
  vibrate([22, 35, 22, 35, 65]);
}

function playTone(freq, durationSec, type = 'sine', gainPeak = 0.08, delaySec = 0) {
  try {
    const ctx = getCtx();
    if (!ctx) return;
    const t0 = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);

    gain.gain.setValueAtTime(0.0008, t0);
    gain.gain.exponentialRampToValueAtTime(gainPeak, t0 + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + durationSec + 0.02);
  } catch {
    // Ignore restricted audio context errors
  }
}

export function playTapSfx(forceEnabled) {
  hapticTap();
  const ok = typeof forceEnabled === 'boolean' ? forceEnabled : sfxGlobalEnabled;
  if (!ok) return;
  playTone(620, 0.045, 'sine', 0.035);
}

export function playSelectSfx(forceEnabled) {
  hapticSelect();
  const ok = typeof forceEnabled === 'boolean' ? forceEnabled : sfxGlobalEnabled;
  if (!ok) return;
  playTone(740, 0.055, 'triangle', 0.045);
}

export function playUrgentTick(enabled) {
  hapticWarning();
  if (!enabled) return;
  playTone(880, 0.07, 'sine', 0.065);
}

export function playCorrectCue(enabled = sfxGlobalEnabled) {
  hapticSuccess();
  if (!enabled) return;
  playTone(587.33, 0.09, 'triangle', 0.07, 0);
  playTone(783.99, 0.14, 'triangle', 0.075, 0.07);
}

export function playTimeoutOrWrongCue(enabled = sfxGlobalEnabled) {
  hapticError();
  if (!enabled) return;
  playTone(270, 0.12, 'sine', 0.07, 0);
  playTone(215, 0.16, 'sine', 0.065, 0.09);
}

export function playWarningCue(forceEnabled) {
  hapticWarning();
  const ok = typeof forceEnabled === 'boolean' ? forceEnabled : sfxGlobalEnabled;
  if (!ok) return;
  playTone(523.25, 0.09, 'triangle', 0.06, 0);
  playTone(440, 0.12, 'triangle', 0.06, 0.09);
}

export function playCompleteCue(forceEnabled) {
  hapticCelebrate();
  const ok = typeof forceEnabled === 'boolean' ? forceEnabled : sfxGlobalEnabled;
  if (!ok) return;
  playTone(523.25, 0.11, 'triangle', 0.065, 0);
  playTone(659.25, 0.11, 'triangle', 0.065, 0.08);
  playTone(783.99, 0.12, 'triangle', 0.07, 0.16);
  playTone(1046.5, 0.24, 'triangle', 0.075, 0.24);
}

// =============================================================================
// Study Soundtrack Player (Internet CDN OGG + Built-in Lo-Fi Web Audio Synth)
// =============================================================================
const LOFI_CHORDS = [
  [174.61, 220.0, 261.63, 329.63], // Fmaj7
  [164.81, 196.0, 246.94, 293.66], // Em7
  [146.83, 220.0, 261.63, 329.63], // Dm9
  [130.81, 196.0, 246.94, 329.63], // Cmaj7
];

function notifyBgListeners() {
  const snap = { playing: bgPlaying, trackId: bgTrackId, volume: bgVolume };
  bgListeners.forEach((fn) => {
    try {
      fn(snap);
    } catch {
      // ignore
    }
  });
}

export function subscribeSoundtrack(fn) {
  bgListeners.add(fn);
  fn({ playing: bgPlaying, trackId: bgTrackId, volume: bgVolume });
  return () => bgListeners.delete(fn);
}

function stopInternalEngines() {
  if (bgAudioEl) {
    try {
      bgAudioEl.pause();
      bgAudioEl.currentTime = 0;
    } catch {
      // ignore
    }
    bgAudioEl = null;
  }
  if (bgSynthTimer) {
    clearInterval(bgSynthTimer);
    bgSynthTimer = null;
  }
}

function playLofiChordBar() {
  const ctx = getCtx();
  if (!ctx || !bgPlaying) return;
  const chord = LOFI_CHORDS[bgChordStep % LOFI_CHORDS.length];
  bgChordStep += 1;

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(660, ctx.currentTime);
  filter.connect(ctx.destination);

  chord.forEach((freq, idx) => {
    const t0 = ctx.currentTime + idx * 0.06;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = idx === 0 ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(freq, t0);

    const peak = (idx === 0 ? 0.055 : 0.028) * bgVolume;
    g.gain.setValueAtTime(0.0005, t0);
    g.gain.linearRampToValueAtTime(peak, t0 + 0.35);
    g.gain.exponentialRampToValueAtTime(0.0005, t0 + 2.35);

    osc.connect(g);
    g.connect(filter);
    osc.start(t0);
    osc.stop(t0 + 2.45);
  });
}

export function stopSoundtrack() {
  bgPlaying = false;
  stopInternalEngines();
  notifyBgListeners();
}

export async function startSoundtrack(trackId = bgTrackId, onFallback = null) {
  stopInternalEngines();
  bgTrackId = trackId || 'lofi_synth';
  bgPlaying = true;
  notifyBgListeners();

  const preset = SOUNDTRACK_PRESETS.find((t) => t.id === bgTrackId) || SOUNDTRACK_PRESETS[0];

  if (!preset.url) {
    bgChordStep = 0;
    playLofiChordBar();
    bgSynthTimer = setInterval(playLofiChordBar, 2400);
    return { ok: true, mode: 'lofi_synth' };
  }

  try {
    const audio = new Audio();
    audio.crossOrigin = 'anonymous';
    audio.loop = true;
    audio.volume = bgVolume;
    audio.src = preset.url;
    bgAudioEl = audio;

    audio.addEventListener('error', () => {
      if (!bgPlaying || bgAudioEl !== audio) return;
      stopInternalEngines();
      bgTrackId = 'lofi_synth';
      bgChordStep = 0;
      playLofiChordBar();
      bgSynthTimer = setInterval(playLofiChordBar, 2400);
      notifyBgListeners();
      if (onFallback) onFallback('Thiết bị chưa phát được stream OGG trực tuyến, đã chuyển sang Lo-Fi Piano tích hợp.');
    });

    await audio.play();
    return { ok: true, mode: bgTrackId };
  } catch {
    if (!bgPlaying) return { ok: false };
    stopInternalEngines();
    bgTrackId = 'lofi_synth';
    bgChordStep = 0;
    playLofiChordBar();
    bgSynthTimer = setInterval(playLofiChordBar, 2400);
    notifyBgListeners();
    if (onFallback) onFallback('Đã chuyển sang nhạc nền Lo-Fi Piano tích hợp để đảm bảo ổn định.');
    return { ok: true, mode: 'lofi_synth' };
  }
}

export async function toggleSoundtrack(trackId = bgTrackId, onFallback = null) {
  hapticTap();
  if (bgPlaying && trackId === bgTrackId) {
    stopSoundtrack();
    return false;
  }
  await startSoundtrack(trackId, onFallback);
  return true;
}
