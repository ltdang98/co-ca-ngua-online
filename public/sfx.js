// Cờ Cá Ngựa Tết & Greek Skins Audio Engine
// Uses Web Audio API (AudioBuffer) for ALL SFX so rapid hops & socket-triggered sounds
// NEVER get blocked by Safari/Chrome autoplay policies and play with 0ms latency!
window.SFX = (() => {
  const BGM_TRACKS = {
    menu: '/assets/tet/audio/bgm/bgm_menu.mp3',
    lobby: '/assets/tet/audio/bgm/bgm_lobby.mp3',
    game: '/assets/tet/audio/bgm/bgm_game.mp3',
  };

  const SFX_FILES = {
    click: '/assets/tet/audio/sfx/btn_click.mp3',
    hover: '/assets/tet/audio/sfx/btn_hover.mp3',
    popup: '/assets/tet/audio/sfx/popup_open.mp3',
    dice: '/assets/tet/audio/sfx/dice_roll.mp3',
    diceLand: '/assets/tet/audio/sfx/dice_land.mp3',
    diceSix: '/assets/tet/audio/sfx/dice_six.mp3',
    exitYard: '/assets/tet/audio/sfx/pawn_exit_yard.mp3',
    hop: '/assets/tet/audio/sfx/pawn_hop.mp3',
    kick: '/assets/tet/audio/sfx/pawn_kick.mp3',
    safe: '/assets/tet/audio/sfx/pawn_safe.mp3',
    finish: '/assets/tet/audio/sfx/pawn_goal.mp3',
    turnStart: '/assets/tet/audio/sfx/turn_start.mp3',
    timerTick: '/assets/tet/audio/sfx/timer_tick.mp3',
    chat: '/assets/tet/audio/sfx/chat_pop.mp3',
    win: '/assets/tet/audio/sfx/victory.mp3',
    defeat: '/assets/tet/audio/sfx/defeat.mp3',
  };

  const GREEK_SKINS = new Set(['zeus', 'poseidon', 'hades', 'ares', 'athena', 'apollo', 'pegasus', 'troy']);
  const BGM_VOLUME = 0.22;

  let muted = localStorage.getItem('ccn_muted') === '1';
  let currentBgmKey = null;
  let currentBgmAudio = null;
  let audioCtx = null;

  // Decoded AudioBuffer cache + in-flight promise cache
  const bufferCache = new Map();
  const loadingCache = new Map();

  function getCtx() {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function loadBuffer(url) {
    if (bufferCache.has(url)) return Promise.resolve(bufferCache.get(url));
    if (loadingCache.has(url)) return loadingCache.get(url);

    const ctx = getCtx();
    if (!ctx) return Promise.resolve(null);

    const promise = fetch(url)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.arrayBuffer();
      })
      .then((ab) => new Promise((resolve, reject) => {
        // Support both callback and promise forms of decodeAudioData (Safari compatibility)
        const p = ctx.decodeAudioData(ab, resolve, reject);
        if (p && typeof p.then === 'function') p.then(resolve, reject);
      }))
      .then((buf) => {
        bufferCache.set(url, buf);
        loadingCache.delete(url);
        return buf;
      })
      .catch(() => {
        loadingCache.delete(url);
        return null;
      });

    loadingCache.set(url, promise);
    return promise;
  }

  function playUrl(url, volume = 0.9, playbackRate = 1.0) {
    if (muted || !url) return;
    const ctx = getCtx();
    if (!ctx) return;

    const trigger = (buf) => {
      if (!buf || muted) return;
      try {
        const src = ctx.createBufferSource();
        const gain = ctx.createGain();
        src.buffer = buf;
        src.playbackRate.value = playbackRate;
        gain.gain.value = Math.min(1.2, volume);
        src.connect(gain);
        gain.connect(ctx.destination);
        src.start(0);
      } catch {
        // Ignore playback errors
      }
    };

    const cached = bufferCache.get(url);
    if (cached) {
      trigger(cached);
    } else {
      loadBuffer(url).then((buf) => trigger(buf));
    }
  }

  function preloadSkin(skinId) {
    if (!skinId || !GREEK_SKINS.has(skinId)) return;
    ['exit', 'hop', 'kick', 'goal'].forEach((act) => {
      loadBuffer(`/assets/skins/sfx/horse_${skinId}_${act}.mp3`);
    });
  }

  function preloadCoreSfx() {
    Object.values(SFX_FILES).forEach((url) => loadBuffer(url));
  }

  function tryStartBgm() {
    if (muted || !currentBgmAudio) return;
    const p = currentBgmAudio.play();
    if (p && typeof p.catch === 'function') p.catch(() => {});
  }

  function unlockAudio() {
    getCtx();
    preloadCoreSfx();
    tryStartBgm();
  }
  window.addEventListener('pointerdown', unlockAudio, { passive: true });
  window.addEventListener('keydown', unlockAudio, { passive: true });

  function playBGM(key) {
    const src = BGM_TRACKS[key];
    if (!src) return;
    if (currentBgmKey === key && currentBgmAudio) {
      if (!muted && currentBgmAudio.paused) tryStartBgm();
      return;
    }
    if (currentBgmAudio) {
      currentBgmAudio.pause();
      currentBgmAudio.currentTime = 0;
    }
    currentBgmKey = key;
    const audio = new Audio(src);
    audio.loop = true;
    audio.volume = BGM_VOLUME;
    currentBgmAudio = audio;
    tryStartBgm();
  }

  function playSfx(key, volume = 0.85, rate = 1.0) {
    const url = SFX_FILES[key];
    if (url) playUrl(url, volume, rate);
  }

  function playSkinSfx(skinId, action, fallbackKey, volume = 1.0, rate = 1.0) {
    if (skinId && GREEK_SKINS.has(skinId)) {
      playUrl(`/assets/skins/sfx/horse_${skinId}_${action}.mp3`, volume, rate);
      return;
    }
    playSfx(fallbackKey, volume, rate);
  }

  function setMuted(nextMuted) {
    muted = Boolean(nextMuted);
    localStorage.setItem('ccn_muted', muted ? '1' : '0');
    if (currentBgmAudio) {
      if (muted) {
        currentBgmAudio.pause();
      } else {
        tryStartBgm();
      }
    }
    return muted;
  }

  return {
    isMuted: () => muted,
    toggleMute: () => setMuted(!muted),
    playBGM,
    preloadSkin,
    click: () => playSfx('click', 0.45),
    popup: () => playSfx('popup', 0.55),
    dice: () => playSfx('dice', 0.8),
    diceLand: () => playSfx('diceLand', 0.78),
    diceSix: () => playSfx('diceSix', 0.88),
    exitYard: (skinId = 'default') => playSkinSfx(skinId, 'exit', 'exitYard', 1.0),
    hop: (step = 0, skinId = 'default') => playSkinSfx(skinId, 'hop', 'hop', 0.95, 1 + Math.min(step, 8) * 0.025),
    kick: (skinId = 'default') => playSkinSfx(skinId, 'kick', 'kick', 1.05),
    safe: () => playSfx('safe', 0.78),
    finish: (skinId = 'default') => playSkinSfx(skinId, 'goal', 'finish', 1.05),
    turnStart: () => playSfx('turnStart', 0.65),
    timerTick: () => playSfx('timerTick', 0.5),
    chat: () => playSfx('chat', 0.6),
    win: () => playSfx('win', 0.92),
    defeat: () => playSfx('defeat', 0.85),
  };
})();
