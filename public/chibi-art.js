// Chibi Picnic Real PNG Assets (12 Avatars + 8 Colored Horses + Mini Wooden Barn SVG)
window.ChibiArt = (() => {
  const AVATARS = [
    { key: 'avatar_01_girl_flower',       src: '/assets/avatars/avatar_01_girl_flower.png',       bg: '#FDE8EF' },
    { key: 'avatar_02_boy_shirt',         src: '/assets/avatars/avatar_02_boy_shirt.png',         bg: '#E6F2FF' },
    { key: 'avatar_03_boy_cap',           src: '/assets/avatars/avatar_03_boy_cap.png',           bg: '#DCEEFF' },
    { key: 'avatar_04_girl_blonde',       src: '/assets/avatars/avatar_04_girl_blonde.png',       bg: '#FFF6D6' },
    { key: 'avatar_05_girl_twintails',    src: '/assets/avatars/avatar_05_girl_twintails.png',    bg: '#FDE0E0' },
    { key: 'avatar_06_boy_bandana',       src: '/assets/avatars/avatar_06_boy_bandana.png',       bg: '#DCF5DF' },
    { key: 'avatar_07_girl_yellow_bow',   src: '/assets/avatars/avatar_07_girl_yellow_bow.png',   bg: '#FFF5CC' },
    { key: 'avatar_08_boy_purple_beanie', src: '/assets/avatars/avatar_08_boy_purple_beanie.png', bg: '#EDE9FE' },
    { key: 'avatar_09_girl_orange_buns',  src: '/assets/avatars/avatar_09_girl_orange_buns.png',  bg: '#FFEDD5' },
    { key: 'avatar_10_girl_teal_beanie',  src: '/assets/avatars/avatar_10_girl_teal_beanie.png',  bg: '#CFFAFE' },
    { key: 'avatar_11_girl_pink_bob',     src: '/assets/avatars/avatar_11_girl_pink_bob.png',     bg: '#FCE7F3' },
    { key: 'avatar_12_boy_glasses',       src: '/assets/avatars/avatar_12_boy_glasses.png',       bg: '#E8F0FE' },
  ];

  const DEFAULT_SLOT_AVATARS = [
    'avatar_05_girl_twintails',
    'avatar_09_girl_orange_buns',
    'avatar_07_girl_yellow_bow',
    'avatar_06_boy_bandana',
    'avatar_10_girl_teal_beanie',
    'avatar_03_boy_cap',
    'avatar_08_boy_purple_beanie',
    'avatar_11_girl_pink_bob',
  ];

  const HORSE_BY_SLOT = [
    '/assets/horses/horse_red.png',
    '/assets/horses/horse_orange.png',
    '/assets/horses/horse_yellow.png',
    '/assets/horses/horse_green.png',
    '/assets/horses/horse_teal.png',
    '/assets/horses/horse_blue.png',
    '/assets/horses/horse_purple.png',
    '/assets/horses/horse_pink.png',
  ];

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

  function getHorseImgSrc(player) {
    if (player?.meta?.horseImg) return player.meta.horseImg;
    return HORSE_BY_SLOT[(player?.slot || 0) % HORSE_BY_SLOT.length];
  }

  function getMiniBarnSVG(roofColor, roofDark) {
    return `
      <svg viewBox="0 0 64 64" style="width:100%;height:100%;display:block;">
        <polygon points="32,26 56,22 56,50 32,56" fill="#C98D50" stroke="#522E14" stroke-width="2.8" stroke-linejoin="round"/>
        <polygon points="10,24 32,26 32,56 10,50" fill="#E3AD6E" stroke="#522E14" stroke-width="2.8" stroke-linejoin="round"/>
        <path d="M16 52 L16 37 Q21 31 26 37 L26 54 Z" fill="#5E3518" stroke="#522E14" stroke-width="2.2"/>
        <polygon points="6,26 21,10 47,8 60,22 33,27" fill="${roofColor}" stroke="#522E14" stroke-width="2.8" stroke-linejoin="round"/>
        <polygon points="21,10 47,8 60,22 33,27" fill="${roofDark}" opacity="0.28"/>
      </svg>
    `;
  }

  return {
    AVATARS,
    getAvatarInfo,
    getAvatarImgHTML,
    getHorseImgSrc,
    getMiniBarnSVG,
  };
})();
