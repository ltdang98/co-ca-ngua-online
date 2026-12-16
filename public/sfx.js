// Cờ Cá Ngựa Tết Audio Manager (3 BGM + 16 SFX MP3s, browser-autoplay-safe)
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

  const BGM_VOLUME = 0.28;
  let muted = localStorage.getItem('ccn_muted') === '1';
  let currentBgmKey = null;
  let currentBgmAudio = null;
  let unlocked = false;

  // Preload SFX templates so playback is instant
  const sfxCache = {};
  Object.entries(SFX_FILES).forEach(([key, src]) => {
    const a = new Audio(src);
    a.preload = 'auto';
    sfxCache[key] = a;
  });

  function tryStartBgm() {
    if (muted || !currentBgmAudio) return;
    const p = currentBgmAudio.play();
    if (p && typeof p.catch === 'function') {
      p.catch(() => {});
    }
  }

  function unlockAudio() {
    if (unlocked) return;
    unlocked = true;
    tryStartBgm();
    window.removeEventListener('pointerdown', unlockAudio);
    window.removeEventListener('keydown', unlockAudio);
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

  function playSfx(key, volume = 0.72) {
    if (muted) return;
    const src = SFX_FILES[key];
    if (!src) return;
    try {
      const base = sfxCache[key];
      const inst = base ? base.cloneNode() : new Audio(src);
      inst.volume = volume;
      const p = inst.play();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    } catch {
      // Ignore autoplay errors before first interaction
    }
  }

  const GREEK_SKINS = new Set(['zeus', 'poseidon', 'hades', 'ares', 'athena', 'apollo', 'pegasus', 'troy']);
  const skinSfxCache = new Map();

  function playSkinSfx(skinId, action, fallbackKey, volume = 0.78) {
    if (muted) return;
    if (skinId && GREEK_SKINS.has(skinId)) {
      const src = `/assets/skins/sfx/horse_${skinId}_${action}.mp3`;
      try {
        let base = skinSfxCache.get(src);
        if (!base) {
          base = new Audio(src);
          base.preload = 'auto';
          skinSfxCache.set(src, base);
        }
        const inst = base.cloneNode();
        inst.volume = volume;
        const p = inst.play();
        if (p && typeof p.catch === 'function') p.catch(() => {});
        return;
      } catch {
        // Fallback below
      }
    }
    playSfx(fallbackKey, volume);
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
    click: () => playSfx('click', 0.45),
    popup: () => playSfx('popup', 0.55),
    dice: () => playSfx('dice', 0.75),
    diceLand: () => playSfx('diceLand', 0.72),
    diceSix: () => playSfx('diceSix', 0.8),
    exitYard: (skinId = 'default') => playSkinSfx(skinId, 'exit', 'exitYard', 0.78),
    hop: (_step = 0, skinId = 'default') => playSkinSfx(skinId, 'hop', 'hop', 0.68),
    kick: (skinId = 'default') => playSkinSfx(skinId, 'kick', 'kick', 0.88),
    safe: () => playSfx('safe', 0.65),
    finish: (skinId = 'default') => playSkinSfx(skinId, 'goal', 'finish', 0.85),
    turnStart: () => playSfx('turnStart', 0.6),
    timerTick: () => playSfx('timerTick', 0.45),
    chat: () => playSfx('chat', 0.55),
    win: () => playSfx('win', 0.88),
    defeat: () => playSfx('defeat', 0.82),
  };
})();
