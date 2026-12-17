// Cờ Cá Ngựa Tết 2D Assets + 8 Tam Quốc Skins + 8 Greek Mythology Horse Skins (WebP Ultra-Light)
window.ChibiArt = (() => {
  const AVATARS = [
    // 4 Nhân vật Tết chủ đạo
    { key: 'avatar_1_boy_red',            src: '/assets/tet/avatars/avatar_1_boy_red.webp',          bg: '#FDE0E0' },
    { key: 'avatar_2_girl_yellow',        src: '/assets/tet/avatars/avatar_2_girl_yellow.webp',      bg: '#FFF5CC' },
    { key: 'avatar_3_boy_blue',           src: '/assets/tet/avatars/avatar_3_boy_blue.webp',         bg: '#DCEEFF' },
    { key: 'avatar_4_girl_green',         src: '/assets/tet/avatars/avatar_4_girl_green.webp',       bg: '#DCF5DF' },
    // 8 Nhân vật mở rộng cho chế độ 6–8 người
    { key: 'avatar_01_girl_flower',       src: '/assets/avatars/avatar_01_girl_flower.webp',         bg: '#FDE8EF' },
    { key: 'avatar_02_boy_shirt',         src: '/assets/avatars/avatar_02_boy_shirt.webp',           bg: '#E6F2FF' },
    { key: 'avatar_03_boy_cap',           src: '/assets/avatars/avatar_03_boy_cap.webp',             bg: '#DCEEFF' },
    { key: 'avatar_05_girl_twintails',    src: '/assets/avatars/avatar_05_girl_twintails.webp',      bg: '#FDE0E0' },
    { key: 'avatar_06_boy_bandana',       src: '/assets/avatars/avatar_06_boy_bandana.webp',         bg: '#DCF5DF' },
    { key: 'avatar_08_boy_purple_beanie', src: '/assets/avatars/avatar_08_boy_purple_beanie.webp',   bg: '#EDE9FE' },
    { key: 'avatar_09_girl_orange_buns',  src: '/assets/avatars/avatar_09_girl_orange_buns.webp',    bg: '#FFEDD5' },
    { key: 'avatar_11_girl_pink_bob',     src: '/assets/avatars/avatar_11_girl_pink_bob.webp',       bg: '#FCE7F3' },
  ];

  const SKIN_CATEGORIES = [
    { id: 'all',     name: 'Tất Cả',             shortLabel: 'Tất cả',   icon: '✨' },
    { id: 'tamquoc', name: 'Danh Mã Tam Quốc',   shortLabel: 'Tam Quốc', icon: '🐉' },
    { id: 'greek',   name: 'Thần Thoại Hy Lạp',  shortLabel: 'Hy Lạp',   icon: '⚡' },
    { id: 'tet',     name: 'Tết Cổ Truyền',      shortLabel: 'Tết',      icon: '🧧' },
  ];

  const STABLE_SKINS = [
    {
      id: 'default',
      category: 'tet',
      name: 'Đình Cổ Ngày Tết',
      shortName: 'Đình Tết',
      title: 'Mái Đình Làng Việt & Sân Hoa Mai',
      desc: 'Chuồng ngựa mái đình truyền thống với 4 vòng hoa mai vàng đón xuân.',
      rarity: 'Cơ bản',
      rarityTier: 'common',
      aura: 'default',
      crest: '',
      vfxOverlay: null,
    },
    {
      id: 'ho_lao_quan',
      category: 'tamquoc',
      name: 'Hổ Lao Quan Chiến Thành',
      shortName: 'Hổ Lao Quan',
      title: 'Chiến Thành Lữ Bố • Xích Thố',
      desc: 'Tường thành đá hổ phù, mũ kim quan lông trĩ Lữ Bố, trống trận, cờ chiến bay phần phật & 4 khiên Phượng Hoàng rực lửa.',
      rarity: 'Huyền thoại',
      rarityTier: 'legendary',
      aura: 'crimson',
      crest: '🔥',
      vfxOverlay: {
        src: '/assets/skins/stables/stable_ho_lao_quan_vfx_overlay.webp',
        frames: 8,
        duration: 1.0,
      },
    },
    {
      id: 'thuy_trai_xich_bich',
      category: 'tamquoc',
      name: 'Thủy Trại Xích Bích',
      shortName: 'Xích Bích',
      title: 'Chiến Thuyền Đầu Rồng & Bến Đàn Khê',
      desc: 'Chiến thuyền rồng neo bên bến gỗ, sóng nước biếc lấp lánh hoa sen trắng & 4 vòng thủy vân kim quang.',
      rarity: 'Sử thi',
      rarityTier: 'epic',
      aura: 'mist',
      crest: '🐉',
      vfxOverlay: {
        src: '/assets/skins/stables/stable_thuy_trai_xich_bich_vfx_overlay.webp',
        frames: 8,
        duration: 1.0,
      },
    },
    {
      id: 'ngoa_long',
      category: 'tamquoc',
      name: 'Đài Bát Quái Ngọa Long',
      shortName: 'Ngọa Long',
      title: 'Trúc Lâm Gia Cát Lượng • Đỉnh Hạc & Cổ Cầm',
      desc: 'Thái Cực Bát Quái tỏa kim quang, khói trầm đỉnh hạc, đom đóm khí vận bên cổ cầm & đèn Khổng Minh.',
      rarity: 'Huyền thoại',
      rarityTier: 'legendary',
      aura: 'bagua',
      crest: '☯',
      vfxOverlay: {
        src: '/assets/skins/stables/stable_ngoa_long_vfx_overlay.webp',
        frames: 8,
        duration: 1.0,
      },
    },
    {
      id: 'dong_tuoc_dai',
      category: 'tamquoc',
      name: 'Đồng Tước Đài Hoàng Kim',
      shortName: 'Đồng Tước Đài',
      title: 'Cung Điện Tào Tháo • Tuyệt Ảnh',
      desc: 'Lầu vàng mái lưu ly, trụ đá chim đồng, đỉnh lửa tử quang huyền ảo, tùng vàng bonsai & 4 ấn Kim Tước.',
      rarity: 'Huyền thoại',
      rarityTier: 'legendary',
      aura: 'shadow',
      crest: '🦅',
      vfxOverlay: {
        src: '/assets/skins/stables/stable_dong_tuoc_dai_vfx_overlay.webp',
        frames: 8,
        duration: 1.0,
      },
    },
  ];

  const HORSE_SKINS = [
    // ==================== TẾT CỔ TRUYỀN ====================
    {
      id: 'default',
      category: 'tet',
      name: 'Tết Cổ Truyền',
      shortName: 'Ngựa Tết',
      title: 'Chiến Mã Xuân Mặc Định',
      card: null,
      rarity: 'Cơ bản',
      rarityTier: 'common',
      visualScale: 0.82,
      footOffsetPct: -2,
      goalVfx: null,
    },

    // ==================== DANH MÃ TAM QUỐC (8 SKINS) ====================
    {
      id: 'xichtho',
      category: 'tamquoc',
      name: 'Xích Thố',
      shortName: 'Xích Thố',
      title: 'Thần Mã Lữ Bố • Quan Vũ',
      card: null,
      aura: 'crimson',
      rarity: 'Huyền thoại',
      rarityTier: 'legendary',
      visualScale: 1.22,
      footOffsetPct: 2,
      goalVfx: '/assets/skins/goal_vfx/vfx_goal_ares.webp',
    },
    {
      id: 'khongminh',
      category: 'tamquoc',
      name: 'Khổng Minh Bát Quái',
      shortName: 'Khổng Minh',
      title: 'Thiên Mã Gia Cát Lượng',
      card: null,
      aura: 'bagua',
      rarity: 'Huyền thoại',
      rarityTier: 'legendary',
      visualScale: 1.18,
      footOffsetPct: 2,
      goalVfx: '/assets/skins/goal_vfx/vfx_goal_apollo.webp',
    },
    {
      id: 'dichlo',
      category: 'tamquoc',
      name: 'Đích Lô',
      shortName: 'Đích Lô',
      title: 'Thần Mã Lưu Bị Vượt Đàn Khê',
      card: null,
      aura: 'mist',
      rarity: 'Sử thi',
      rarityTier: 'epic',
      visualScale: 1.20,
      footOffsetPct: 2,
      goalVfx: '/assets/skins/goal_vfx/vfx_goal_poseidon.webp',
    },
    {
      id: 'tuyetanh',
      category: 'tamquoc',
      name: 'Tuyệt Ảnh',
      shortName: 'Tuyệt Ảnh',
      title: 'Hắc Mã Tào Tháo Phi Vô Ảnh',
      card: null,
      aura: 'shadow',
      rarity: 'Sử thi',
      rarityTier: 'epic',
      visualScale: 1.20,
      footOffsetPct: 2,
      goalVfx: '/assets/skins/goal_vfx/vfx_goal_hades.webp',
    },
    {
      id: 'quancong',
      category: 'tamquoc',
      name: 'Quan Công Chiến Mã',
      shortName: 'Quan Công',
      title: 'Thanh Long Yển Nguyệt',
      card: null,
      aura: 'jade',
      rarity: 'Sử thi',
      rarityTier: 'epic',
      visualScale: 1.18,
      footOffsetPct: 2,
      goalVfx: '/assets/tet/board/vfx_firework_red.webp',
    },
    {
      id: 'trieuvan',
      category: 'tamquoc',
      name: 'Triệu Vân Bạch Long',
      shortName: 'Triệu Vân',
      title: 'Bạch Long Mã Thường Sơn',
      card: null,
      aura: 'silver',
      rarity: 'Hiếm',
      rarityTier: 'rare',
      visualScale: 1.22,
      footOffsetPct: 2,
      goalVfx: '/assets/skins/goal_vfx/vfx_goal_pegasus.webp',
    },
    {
      id: 'traohoang',
      category: 'tamquoc',
      name: 'Trảo Hoàng Phi Điện',
      shortName: 'Trảo Hoàng',
      title: 'Hoàng Kim Mã Phi Như Chớp',
      card: null,
      aura: 'lightning',
      rarity: 'Hiếm',
      rarityTier: 'rare',
      visualScale: 1.20,
      footOffsetPct: 2,
      goalVfx: '/assets/skins/goal_vfx/vfx_goal_zeus.webp',
    },
    {
      id: 'nguachien',
      category: 'tamquoc',
      name: 'Ngựa Chiến Nâu',
      shortName: 'Ngựa Chiến',
      title: 'Thiết Kỵ Chiến Trường',
      card: null,
      aura: 'bronze',
      rarity: 'Thường',
      rarityTier: 'common',
      visualScale: 1.22,
      footOffsetPct: 2,
      goalVfx: '/assets/skins/goal_vfx/vfx_goal_troy.webp',
    },

    // ==================== THẦN THOẠI HY LẠP (8 SKINS) ====================
    {
      id: 'zeus',
      category: 'greek',
      name: 'Zeus',
      shortName: 'Zeus',
      title: 'Thần Sấm Sét',
      card: '/assets/skins/cards/card_zeus.webp',
      rarity: 'Huyền thoại',
      rarityTier: 'legendary',
      visualScale: 1.04,
      footOffsetPct: 4,
      goalVfx: '/assets/skins/goal_vfx/vfx_goal_zeus.webp',
    },
    {
      id: 'poseidon',
      category: 'greek',
      name: 'Poseidon',
      shortName: 'Poseidon',
      title: 'Thần Biển Cả',
      card: '/assets/skins/cards/card_poseidon.webp',
      rarity: 'Huyền thoại',
      rarityTier: 'legendary',
      visualScale: 1.02,
      footOffsetPct: 2,
      goalVfx: '/assets/skins/goal_vfx/vfx_goal_poseidon.webp',
    },
    {
      id: 'hades',
      category: 'greek',
      name: 'Hades',
      shortName: 'Hades',
      title: 'Thần Địa Ngục',
      card: '/assets/skins/cards/card_hades.webp',
      rarity: 'Huyền thoại',
      rarityTier: 'legendary',
      visualScale: 0.98,
      footOffsetPct: 1,
      goalVfx: '/assets/skins/goal_vfx/vfx_goal_hades.webp',
    },
    {
      id: 'ares',
      category: 'greek',
      name: 'Ares',
      shortName: 'Ares',
      title: 'Thần Chiến Tranh',
      card: '/assets/skins/cards/card_ares.webp',
      rarity: 'Sử thi',
      rarityTier: 'epic',
      visualScale: 1.08,
      footOffsetPct: 5,
      goalVfx: '/assets/skins/goal_vfx/vfx_goal_ares.webp',
    },
    {
      id: 'athena',
      category: 'greek',
      name: 'Athena',
      shortName: 'Athena',
      title: 'Nữ Thần Trí Tuệ',
      card: '/assets/skins/cards/card_athena.webp',
      rarity: 'Sử thi',
      rarityTier: 'epic',
      visualScale: 0.98,
      footOffsetPct: 1,
      goalVfx: '/assets/skins/goal_vfx/vfx_goal_athena.webp',
    },
    {
      id: 'apollo',
      category: 'greek',
      name: 'Apollo',
      shortName: 'Apollo',
      title: 'Thần Mặt Trời',
      card: '/assets/skins/cards/card_apollo.webp',
      rarity: 'Sử thi',
      rarityTier: 'epic',
      visualScale: 0.98,
      footOffsetPct: 1,
      goalVfx: '/assets/skins/goal_vfx/vfx_goal_apollo.webp',
    },
    {
      id: 'pegasus',
      category: 'greek',
      name: 'Pegasus',
      shortName: 'Pegasus',
      title: 'Thiên Mã Có Cánh',
      card: '/assets/skins/cards/card_pegasus.webp',
      rarity: 'Huyền thoại',
      rarityTier: 'legendary',
      visualScale: 0.95,
      footOffsetPct: 1,
      goalVfx: '/assets/skins/goal_vfx/vfx_goal_pegasus.webp',
    },
    {
      id: 'troy',
      category: 'greek',
      name: 'Troy',
      shortName: 'Troy',
      title: 'Chiến Mã Thành Troy',
      card: '/assets/skins/cards/card_troy.webp',
      rarity: 'Sử thi',
      rarityTier: 'epic',
      visualScale: 0.97,
      footOffsetPct: 1,
      goalVfx: '/assets/skins/goal_vfx/vfx_goal_troy.webp',
    },
  ];

  const GREEK_SKIN_IDS = new Set(HORSE_SKINS.filter((s) => s.category === 'greek').map((s) => s.id));
  const TAMQUOC_SKIN_IDS = new Set(HORSE_SKINS.filter((s) => s.category === 'tamquoc').map((s) => s.id));
  const CUSTOM_SKIN_IDS = new Set(HORSE_SKINS.filter((s) => s.id !== 'default').map((s) => s.id));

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
    '/assets/tet/pieces/horse_red_idle.webp',
    '/assets/horses/horse_orange.webp',
    '/assets/tet/pieces/horse_yellow_idle.webp',
    '/assets/tet/pieces/horse_green_idle.webp',
    '/assets/horses/horse_teal.webp',
    '/assets/tet/pieces/horse_blue_idle.webp',
    '/assets/horses/horse_purple.webp',
    '/assets/horses/horse_pink.webp',
  ];

  const TET_COLORS = ['red', 'blue', 'yellow', 'green'];
  const TET_STATES = ['idle', 'move_1', 'move_2', 'move_3', 'kicked'];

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
    return `<img src="${info.src}" alt="${alt}" style="width:100%;height:100%;object-fit:cover;display:block;background:${info.bg};" loading="lazy" decoding="async" />`;
  }

  function getSkinPreviewSrc(skinId, color = 'red') {
    const safeColor = TET_COLORS.includes(color) ? color : 'red';
    if (CUSTOM_SKIN_IDS.has(skinId)) {
      return `/assets/skins/horses/horse_${skinId}_${safeColor}_idle.webp`;
    }
    return `/assets/tet/pieces/horse_${safeColor}_idle.webp`;
  }

  function getHorseImgSrc(player, state = 'idle', skinId = 'default') {
    const color = player?.meta?.tetColor || TET_COLORS[(player?.slot || 0) % 4];
    if (skinId && CUSTOM_SKIN_IDS.has(skinId)) {
      let customState = 'idle';
      if (state === 'kicked' || state === 'dizzy') customState = 'dizzy';
      else if (state === 'hopping' || state === 'move_1' || state === 'move_2' || state === 'move_3') customState = 'hopping';
      return `/assets/skins/horses/horse_${skinId}_${color}_${customState}.webp`;
    }
    const tetColor = player?.meta?.tetColor;
    if (tetColor && TET_STATES.includes(state)) {
      return `/assets/tet/pieces/horse_${tetColor}_${state}.webp`;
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

    // 8 Skin Danh Mã Tam Quốc (đầy đủ cả 5 trạng thái: idle, idle_wait, idle_selected, hop, dizzy)
    if (skinId && TAMQUOC_SKIN_IDS.has(skinId)) {
      return {
        src: `/assets/skins/anim/horse_${skinId}_${color}_${spec.suffix}.webp`,
        frames: spec.frames,
        duration: spec.duration,
      };
    }

    // 8 Skin Thần Thoại Hy Lạp (idle, idle_wait, idle_selected, hop; dizzy dùng ảnh tĩnh)
    if (skinId && GREEK_SKIN_IDS.has(skinId)) {
      if (animType === 'dizzy') return null;
      return {
        src: `/assets/skins/anim/horse_${skinId}_${color}_${spec.suffix}.webp`,
        frames: spec.frames,
        duration: spec.duration,
      };
    }

    // Ngựa Tết Cổ Truyền mặc định (đủ 4 màu × 5 trạng thái: idle, idle_wait, idle_selected, hop, dizzy)
    if (player?.meta?.tetColor) {
      return {
        src: `/assets/tet/anim/horse_${color}_${spec.suffix}.webp`,
        frames: spec.frames,
        duration: spec.duration,
      };
    }

    return null;
  }

  function getSkinMeta(skinId) {
    return HORSE_SKINS.find((s) => s.id === skinId) || HORSE_SKINS[0];
  }

  function getCategoryMeta(catId) {
    return SKIN_CATEGORIES.find((c) => c.id === catId) || SKIN_CATEGORIES[0];
  }

  const CUSTOM_STABLE_IDS = new Set(STABLE_SKINS.filter((s) => s.id !== 'default').map((s) => s.id));

  function getStableMeta(stableId) {
    return STABLE_SKINS.find((s) => s.id === stableId) || STABLE_SKINS[0];
  }

  function getStableBaseSrc(stableId, color = 'red') {
    const safeColor = TET_COLORS.includes(color) ? color : 'red';
    if (CUSTOM_STABLE_IDS.has(stableId)) {
      return `/assets/skins/stables/stable_${stableId}_${safeColor}.webp`;
    }
    return `/assets/tet/board/stable_${safeColor}.webp`;
  }

  return {
    AVATARS,
    SKIN_CATEGORIES,
    STABLE_SKINS,
    HORSE_SKINS,
    getAvatarInfo,
    getAvatarImgHTML,
    getSkinPreviewSrc,
    getHorseImgSrc,
    getGreekAnimSheet,
    getSkinMeta,
    getCategoryMeta,
    getStableMeta,
    getStableBaseSrc,
  };
})();
