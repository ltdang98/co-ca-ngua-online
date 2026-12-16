// Cờ Cá Ngựa Tết 2D Assets + 8 Greek Mythology Horse Skins
window.ChibiArt = (() => {
  const AVATARS = [
    // 4 Nhân vật Tết chủ đạo
    { key: 'avatar_1_boy_red',            src: '/assets/tet/avatars/avatar_1_boy_red.png',          bg: '#FDE0E0' },
    { key: 'avatar_2_girl_yellow',        src: '/assets/tet/avatars/avatar_2_girl_yellow.png',      bg: '#FFF5CC' },
    { key: 'avatar_3_boy_blue',           src: '/assets/tet/avatars/avatar_3_boy_blue.png',         bg: '#DCEEFF' },
    { key: 'avatar_4_girl_green',         src: '/assets/tet/avatars/avatar_4_girl_green.png',       bg: '#DCF5DF' },
    // 8 Nhân vật mở rộng cho chế độ 6–8 người
    { key: 'avatar_01_girl_flower',       src: '/assets/avatars/avatar_01_girl_flower.png',         bg: '#FDE8EF' },
    { key: 'avatar_02_boy_shirt',         src: '/assets/avatars/avatar_02_boy_shirt.png',           bg: '#E6F2FF' },
    { key: 'avatar_03_boy_cap',           src: '/assets/avatars/avatar_03_boy_cap.png',             bg: '#DCEEFF' },
    { key: 'avatar_05_girl_twintails',    src: '/assets/avatars/avatar_05_girl_twintails.png',      bg: '#FDE0E0' },
    { key: 'avatar_06_boy_bandana',       src: '/assets/avatars/avatar_06_boy_bandana.png',         bg: '#DCF5DF' },
    { key: 'avatar_08_boy_purple_beanie', src: '/assets/avatars/avatar_08_boy_purple_beanie.png',   bg: '#EDE9FE' },
    { key: 'avatar_09_girl_orange_buns',  src: '/assets/avatars/avatar_09_girl_orange_buns.png',    bg: '#FFEDD5' },
    { key: 'avatar_11_girl_pink_bob',     src: '/assets/avatars/avatar_11_girl_pink_bob.png',       bg: '#FCE7F3' },
  ];

  const HORSE_SKINS = [
    { id: 'default',  name: 'Tết Cổ Truyền', title: 'Mặc định',          card: null,                                    rarity: 'Cơ bản' },
    { id: 'zeus',     name: 'Zeus',          title: 'Thần Sấm Sét',      card: '/assets/skins/cards/card_zeus.png',     rarity: 'Huyền thoại' },
    { id: 'poseidon', name: 'Poseidon',      title: 'Thần Biển Cả',      card: '/assets/skins/cards/card_poseidon.png', rarity: 'Huyền thoại' },
    { id: 'hades',    name: 'Hades',         title: 'Thần Địa Ngục',     card: '/assets/skins/cards/card_hades.png',    rarity: 'Huyền thoại' },
    { id: 'ares',     name: 'Ares',          title: 'Thần Chiến Tranh',  card: '/assets/skins/cards/card_ares.png',     rarity: 'Sử thi' },
    { id: 'athena',   name: 'Athena',        title: 'Nữ Thần Trí Tuệ',   card: '/assets/skins/cards/card_athena.png',   rarity: 'Sử thi' },
    { id: 'apollo',   name: 'Apollo',        title: 'Thần Mặt Trời',     card: '/assets/skins/cards/card_apollo.png',   rarity: 'Sử thi' },
    { id: 'pegasus',  name: 'Pegasus',       title: 'Thiên Mã Có Cánh',  card: '/assets/skins/cards/card_pegasus.png',  rarity: 'Huyền thoại' },
    { id: 'troy',     name: 'Troy',          title: 'Chiến Mã Thành Troy', card: '/assets/skins/cards/card_troy.png',   rarity: 'Sử thi' },
  ];

  const GREEK_SKIN_IDS = new Set(HORSE_SKINS.filter((s) => s.id !== 'default').map((s) => s.id));

  const DEFAULT_SLOT_AVATARS = [
    'avatar_1_boy_red',
    'avatar_09_girl_orange_buns',
    'avatar_2_girl_yellow',
    'avatar_4_girl_green',
    'avatar_02_boy_shirt',
    'avatar_3_boy_blue',
    'avatar_08_boy_purple_beanie',
    'avatar_11_girl_pink_bob',
  ];

  const HORSE_BY_SLOT = [
    '/assets/tet/pieces/horse_red_idle.png',
    '/assets/horses/horse_orange.png',
    '/assets/tet/pieces/horse_yellow_idle.png',
    '/assets/tet/pieces/horse_green_idle.png',
    '/assets/horses/horse_teal.png',
    '/assets/tet/pieces/horse_blue_idle.png',
    '/assets/horses/horse_purple.png',
    '/assets/horses/horse_pink.png',
  ];

  const TET_COLORS = ['red', 'blue', 'yellow', 'green'];
  const TET_STATES = ['idle', 'move_1', 'move_2', 'move_3', 'kicked'];
  TET_COLORS.forEach((c) => {
    TET_STATES.forEach((st) => {
      const img = new Image();
      img.src = `/assets/tet/pieces/horse_${c}_${st}.png`;
    });
  });

  function getAvatarInfo(keyOrSlot) {
    if (typeof keyOrSlot === 'string') {
      const found = AVATARS.find((a) => a.key === keyOrSlot);
      if (found) return found;
    }
    const idx = typeof keyOrSlot === 'number' ? Math.abs(keyOrSlot) % DEFAULT_SLOT_AVATARS.length : 0;
    const defKey = DEFAULT_SLOT_AVATARS[idx];
    return AVATARS.find((a) => a.key === defKey) || AVATARS[0];
  }

  function getAvatarImgHTML(keyOrSlot, alt = 'Avatar') {
    const info = getAvatarInfo(keyOrSlot);
    return `<img src="${info.src}" alt="${alt}" style="width:100%;height:100%;object-fit:cover;display:block;background:${info.bg};" loading="eager" />`;
  }

  function getSkinPreviewSrc(skinId, color = 'red') {
    const safeColor = TET_COLORS.includes(color) ? color : 'red';
    if (GREEK_SKIN_IDS.has(skinId)) {
      return `/assets/skins/horses/horse_${skinId}_${safeColor}_idle.png`;
    }
    return `/assets/tet/pieces/horse_${safeColor}_idle.png`;
  }

  function getHorseImgSrc(player, state = 'idle', skinId = 'default') {
    const color = player?.meta?.tetColor || TET_COLORS[(player?.slot || 0) % 4];
    if (skinId && GREEK_SKIN_IDS.has(skinId)) {
      let greekState = 'idle';
      if (state === 'kicked' || state === 'dizzy') greekState = 'dizzy';
      else if (state === 'hopping' || state === 'move_1' || state === 'move_2' || state === 'move_3') greekState = 'hopping';
      return `/assets/skins/horses/horse_${skinId}_${color}_${greekState}.png`;
    }
    const tetColor = player?.meta?.tetColor;
    if (tetColor && TET_STATES.includes(state)) {
      return `/assets/tet/pieces/horse_${tetColor}_${state}.png`;
    }
    if (player?.meta?.horseImg) return player.meta.horseImg;
    return HORSE_BY_SLOT[(player?.slot || 0) % HORSE_BY_SLOT.length];
  }

  function getGreekAnimSheet(player, skinId, animType = 'idle') {
    const color = player?.meta?.tetColor || TET_COLORS[(player?.slot || 0) % 4];
    const spec = animType === 'hop'
      ? { suffix: 'hop', frames: 6, duration: 0.2 }
      : animType === 'dizzy'
        ? { suffix: 'dizzy', frames: 6, duration: 0.6 }
        : animType === 'idle_selected'
          ? { suffix: 'idle_selected', frames: 6, duration: 0.6 }
          : animType === 'idle_wait'
            ? { suffix: 'idle_wait', frames: 3, duration: 0.5 }
            : { suffix: 'idle', frames: 8, duration: 1.0 };

    // 8 Skin Thần Thoại Hy Lạp (idle, idle_wait, idle_selected, hop)
    if (skinId && GREEK_SKIN_IDS.has(skinId)) {
      if (animType === 'dizzy') return null; // Greek dizzy uses single-frame PNG
      return {
        src: `/assets/skins/anim/horse_${skinId}_${color}_${spec.suffix}.png`,
        frames: spec.frames,
        duration: spec.duration,
      };
    }

    // Ngựa Tết Cổ Truyền mặc định (đủ 4 màu × 5 trạng thái: idle, idle_wait, idle_selected, hop, dizzy)
    if (player?.meta?.tetColor) {
      return {
        src: `/assets/tet/anim/horse_${color}_${spec.suffix}.png`,
        frames: spec.frames,
        duration: spec.duration,
      };
    }

    return null;
  }

  function getSkinMeta(skinId) {
    return HORSE_SKINS.find((s) => s.id === skinId) || HORSE_SKINS[0];
  }

  return {
    AVATARS,
    HORSE_SKINS,
    getAvatarInfo,
    getAvatarImgHTML,
    getSkinPreviewSrc,
    getHorseImgSrc,
    getGreekAnimSheet,
    getSkinMeta,
  };
})();
