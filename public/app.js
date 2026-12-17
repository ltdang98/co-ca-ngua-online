(() => {
  const socket = io();
  const svgNS = 'http://www.w3.org/2000/svg';
  const Art = window.ChibiArt;

  // ==================== STANDARD 15×15 VIETNAMESE CỜ CÁ NGỰA BOARD (56 OUTER TILES + 6 STAIRS) ====================
  // Exact [row, col] in 15×15 grid (r = 0..14, c = 0..14). Clockwise: Red(TL) -> Blue(TR) -> Yellow(BR) -> Green(BL)
  const CLASSIC_56_TRACK = [
    // Q0: Red Start (0) -> Blue Door (13) [14 tiles]
    [6, 0], [6, 1], [6, 2], [6, 3], [6, 4], [6, 5], [6, 6],
    [5, 6], [4, 6], [3, 6], [2, 6], [1, 6], [0, 6], [0, 7],
    // Q1: Blue Start (14) -> Yellow Door (27) [14 tiles]
    [0, 8], [1, 8], [2, 8], [3, 8], [4, 8], [5, 8], [6, 8],
    [6, 9], [6, 10], [6, 11], [6, 12], [6, 13], [6, 14], [7, 14],
    // Q2: Yellow Start (28) -> Green Door (41) [14 tiles]
    [8, 14], [8, 13], [8, 12], [8, 11], [8, 10], [8, 9], [8, 8],
    [9, 8], [10, 8], [11, 8], [12, 8], [13, 8], [14, 8], [14, 7],
    // Q3: Green Start (42) -> Red Door (55) [14 tiles]
    [14, 6], [13, 6], [12, 6], [11, 6], [10, 6], [9, 6], [8, 6],
    [8, 5], [8, 4], [8, 3], [8, 2], [8, 1], [8, 0], [7, 0],
  ];

  // 4 colored numbered home stairs (1, 2, 3, 4, 5, 6) in [row, col]
  const CLASSIC_6_STAIRS = [
    [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5], [7, 6]],       // Slot 0: Red (TL -> right)
    [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7], [6, 7]],       // Slot 1: Blue (TR -> down)
    [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9], [7, 8]],   // Slot 2: Yellow (BR -> left)
    [[13, 7], [12, 7], [11, 7], [10, 7], [9, 7], [8, 7]],   // Slot 3: Green (BL -> up)
  ];

  // Exact dead-center % of the 4 hoa mai medallions inside each 6×6 corner stable (40%×40% of 15×15 grid)
  const TET_STABLE_ORIGINS = [
    { left: 0, top: 0, color: 'red' },      // Slot 0: Top-Left
    { left: 60, top: 0, color: 'blue' },    // Slot 1: Top-Right
    { left: 60, top: 60, color: 'yellow' }, // Slot 2: Bottom-Right
    { left: 0, top: 60, color: 'green' },   // Slot 3: Bottom-Left
  ];
  const STABLE_MEDALLION_REL = [
    [0.275, 0.51],
    [0.725, 0.51],
    [0.275, 0.75],
    [0.725, 0.75],
  ];

  function cellToPct(row, col) {
    return {
      left: ((col + 0.5) / 15) * 100,
      top: ((row + 0.5) / 15) * 100,
    };
  }

  let lastTetGridSig = '';

  // Persistent Player Identity
  let playerId = localStorage.getItem('ccn_playerId');
  if (!playerId) {
    playerId = 'p_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
    localStorage.setItem('ccn_playerId', playerId);
  }
  const avatarKeys = Art.AVATARS.map((a) => a.key);
  let selectedAvatar = localStorage.getItem('ccn_tet_avatar_v1');
  if (!avatarKeys.includes(selectedAvatar)) selectedAvatar = avatarKeys[0];

  const validSkinIds = Art.HORSE_SKINS.map((s) => s.id);
  const validStableIds = (Art.STABLE_SKINS || [{ id: 'default' }]).map((s) => s.id);
  let selectedHorseSkins = ['default', 'default', 'default', 'default'];
  try {
    const savedSkins = JSON.parse(localStorage.getItem('ccn_horse_skins_v1') || 'null');
    if (Array.isArray(savedSkins)) {
      selectedHorseSkins = [0, 1, 2, 3].map((i) => (validSkinIds.includes(savedSkins[i]) ? savedSkins[i] : 'default'));
    }
  } catch {
    selectedHorseSkins = ['default', 'default', 'default', 'default'];
  }
  let selectedStableSkin = localStorage.getItem('ccn_stable_skin_v1') || 'default';
  if (!validStableIds.includes(selectedStableSkin)) selectedStableSkin = 'default';

  const STABLE_COLOR_OPTIONS = [
    { key: 'yellow', name: 'Vàng',       corner: 'Dưới Phải', hex: '#F4B942', slot4: 2 },
    { key: 'red',    name: 'Đỏ',         corner: 'Trên Trái', hex: '#D62828', slot4: 0 },
    { key: 'blue',   name: 'Xanh Dương', corner: 'Trên Phải', hex: '#2E74B5', slot4: 1 },
    { key: 'green',  name: 'Xanh Lá',    corner: 'Dưới Trái', hex: '#1B6B45', slot4: 3 },
  ];
  const validColorKeys = STABLE_COLOR_OPTIONS.map((c) => c.key);
  let selectedPreferredColor = localStorage.getItem('ccn_pref_color_v1') || 'yellow';
  if (!validColorKeys.includes(selectedPreferredColor)) selectedPreferredColor = 'yellow';

  const CLASSIC4_SLOT_INFO = [
    { label: 'Chuồng Đỏ',         corner: 'Trên Trái', hex: '#D62828', tetColor: 'red' },
    { label: 'Chuồng Xanh Dương', corner: 'Trên Phải', hex: '#2E74B5', tetColor: 'blue' },
    { label: 'Chuồng Vàng',       corner: 'Dưới Phải', hex: '#F4B942', tetColor: 'yellow' },
    { label: 'Chuồng Xanh Lá',    corner: 'Dưới Trái', hex: '#1B6B45', tetColor: 'green' },
  ];
  const OCTAGON8_SLOT_INFO = [
    { label: 'Chuồng Đỏ',      corner: 'Góc #1', hex: '#D62828', tetColor: 'red' },
    { label: 'Chuồng Cam',     corner: 'Góc #2', hex: '#F97316', tetColor: null },
    { label: 'Chuồng Vàng',    corner: 'Góc #3', hex: '#F4B942', tetColor: 'yellow' },
    { label: 'Chuồng Xanh Lá', corner: 'Góc #4', hex: '#1B6B45', tetColor: 'green' },
    { label: 'Chuồng Ngọc',    corner: 'Góc #5', hex: '#06B6D4', tetColor: null },
    { label: 'Chuồng Dương',   corner: 'Góc #6', hex: '#2E74B5', tetColor: 'blue' },
    { label: 'Chuồng Tím',     corner: 'Góc #7', hex: '#8B5CF6', tetColor: null },
    { label: 'Chuồng Hồng',    corner: 'Góc #8', hex: '#EC4899', tetColor: null },
  ];

  let activeSkinHorseIdx = 0;
  let activeSkinCategory = 'all';
  let activeSkinModalMode = 'horses'; // 'horses' | 'stables'

  let currentRoom = null; // Latest authoritative state from server
  let displayRoom = null; // Visual state currently shown on the board (held steady during animations!)
  let toastTimer = null;
  let victoryShownForWinner = null;
  const playerBubbles = new Map(); // playerId -> { text, timer }

  // Animation Queue: strictly sequential (Dice Roll -> Fade -> Horse Hop -> Kick -> Next Popup)
  let activeHopAnim = null; // { playerId, horseId, currentProgress, isMidHop }
  let hoveredHorseKey = null; // "${playerId}_${horseId}" when pointer hovers any horse on the board
  const animQueue = [];
  let isAnimBusy = false;

  function cloneRoom(r) {
    return r ? JSON.parse(JSON.stringify(r)) : null;
  }

  function enqueueAnim(taskFn) {
    animQueue.push(taskFn);
    if (!isAnimBusy) processAnimQueue();
  }

  async function processAnimQueue() {
    if (isAnimBusy) return;
    isAnimBusy = true;
    while (animQueue.length > 0) {
      const fn = animQueue.shift();
      try {
        await fn();
      } catch (err) {
        console.error('Anim error:', err);
      }
    }
    isAnimBusy = false;
    if (currentRoom && currentRoom.status !== 'lobby') {
      displayRoom = cloneRoom(currentRoom);
      renderGameUI(displayRoom);
    }
  }

  function getEffectiveProgress(player, horse) {
    if (activeHopAnim && activeHopAnim.playerId === player.id && activeHopAnim.horseId === horse.id) {
      return activeHopAnim.currentProgress;
    }
    return horse.progress;
  }

  function isHorseMidHop(player, horse) {
    return Boolean(
      activeHopAnim &&
      activeHopAnim.playerId === player.id &&
      activeHopAnim.horseId === horse.id &&
      activeHopAnim.isMidHop
    );
  }

  const screenHome = document.getElementById('screen-home');
  const screenLobby = document.getElementById('screen-lobby');
  const screenGame = document.getElementById('screen-game');
  const btnLeave = document.getElementById('btn-leave');
  const btnMute = document.getElementById('btn-mute');
  const inputName = document.getElementById('input-name');
  const inputRoomCode = document.getElementById('input-room-code');
  inputName.value = localStorage.getItem('ccn_name') || '';

  const urlParams = new URLSearchParams(window.location.search);
  const invitedCode = urlParams.get('room');
  if (invitedCode) inputRoomCode.value = invitedCode.toUpperCase();

  // ==================== HELPERS ====================
  function showToast(msg) {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add('hidden'), 2600);
  }

  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, (m) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    }[m]));
  }

  function formatTime(ts) {
    const d = new Date(ts || Date.now());
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }

  function svgEl(tag, attrs = {}, parent = null) {
    const node = document.createElementNS(svgNS, tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
    if (parent) parent.appendChild(node);
    return node;
  }

  function resolveAvatarSVG(avatarVal, fallbackSlot = 0) {
    if (avatarVal && avatarKeys.includes(avatarVal)) {
      return Art.getAvatarImgHTML(avatarVal);
    }
    return Art.getAvatarImgHTML(fallbackSlot);
  }

  function isMobileBoardView() {
    return window.innerWidth <= 960 || window.innerHeight <= 540;
  }

  let isBoardZoomed = false;
  const boardViewport = document.getElementById('board-viewport');
  const btnZoomBoard = document.getElementById('btn-zoom-board');
  const zoomResetPill = document.getElementById('zoom-reset-pill');
  const btnFullscreenIg = document.getElementById('btn-fullscreen-ig');

  function centerZoomedBoardOnFocus() {
    if (!boardViewport || !isBoardZoomed) return;
    requestAnimationFrame(() => {
      let targetRatioX = 0.5;
      let targetRatioY = 0.5;
      const room = displayRoom || currentRoom;
      if (room && room.boardConfig?.mode === 'classic4') {
        const focusP = room.players.find((p) => p.id === playerId && room.currentTurnPlayerId === playerId)
          || room.players.find((p) => p.id === room.currentTurnPlayerId)
          || room.players.find((p) => p.id === playerId);
        const focusHorse = focusP?.horses?.find((h) => h.progress >= 0) || focusP?.horses?.[0];
        if (focusP && focusHorse) {
          const c = getHorse3D4PCoords(room, focusP, focusHorse);
          targetRatioX = c.left / 100;
          targetRatioY = c.top / 100;
        }
      }
      const maxX = Math.max(0, boardViewport.scrollWidth - boardViewport.clientWidth);
      const maxY = Math.max(0, boardViewport.scrollHeight - boardViewport.clientHeight);
      boardViewport.scrollLeft = Math.max(0, Math.min(maxX, boardViewport.scrollWidth * targetRatioX - boardViewport.clientWidth / 2));
      boardViewport.scrollTop = Math.max(0, Math.min(maxY, boardViewport.scrollHeight * targetRatioY - boardViewport.clientHeight / 2));
    });
  }

  function setBoardZoom(nextZoom) {
    isBoardZoomed = Boolean(nextZoom);
    boardViewport?.classList.toggle('is-zoomed', isBoardZoomed);
    btnZoomBoard?.classList.toggle('active-toggle', isBoardZoomed);
    zoomResetPill?.classList.toggle('hidden', !isBoardZoomed);
    if (isBoardZoomed) {
      centerZoomedBoardOnFocus();
    }
  }

  btnZoomBoard?.addEventListener('click', () => setBoardZoom(!isBoardZoomed));
  zoomResetPill?.addEventListener('click', () => setBoardZoom(false));

  // Fullscreen toggle (auto-hidden on browsers like iPhone Safari that don't expose Element.requestFullscreen)
  const canFullscreen = Boolean(document.fullscreenEnabled || document.webkitFullscreenEnabled);
  if (!canFullscreen && btnFullscreenIg) {
    btnFullscreenIg.classList.add('hidden');
  }
  btnFullscreenIg?.addEventListener('click', async () => {
    try {
      const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
      if (!fsEl) {
        if (document.documentElement.requestFullscreen) {
          await document.documentElement.requestFullscreen();
        } else if (document.documentElement.webkitRequestFullscreen) {
          document.documentElement.webkitRequestFullscreen();
        }
      } else if (document.exitFullscreen) {
        await document.exitFullscreen();
      } else if (document.webkitExitFullscreen) {
        document.webkitExitFullscreen();
      }
    } catch {
      showToast('Trình duyệt không hỗ trợ mở toàn màn hình tự động');
    }
  });
  document.addEventListener('fullscreenchange', () => {
    btnFullscreenIg?.classList.toggle('active-toggle', Boolean(document.fullscreenElement));
  });

  let resizeTimer = null;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (displayRoom && currentRoom && currentRoom.status !== 'lobby') {
        renderBoard(displayRoom);
        if (isBoardZoomed) centerZoomedBoardOnFocus();
      }
    }, 80);
  });

  let dicePreloaded = false;
  function ensureDicePreloaded() {
    if (dicePreloaded) return;
    dicePreloaded = true;
    [1, 2, 3, 4, 5, 6].forEach((n) => {
      const a = new Image();
      a.src = `/assets/tet/dice/dice_${n}.webp`;
      const b = new Image();
      b.src = `/assets/tet/dice/dice_roll_${n}.webp`;
    });
  }

  function switchScreen(name) {
    screenHome.classList.toggle('hidden', name !== 'home');
    screenLobby.classList.toggle('hidden', name !== 'lobby');
    screenGame.classList.toggle('hidden', name !== 'game');
    btnLeave.classList.toggle('hidden', name === 'home');
    document.getElementById('main-topbar').classList.toggle('hidden', name === 'game');
    document.body.classList.toggle('in-room', name !== 'home');
    document.body.classList.toggle('in-game', name === 'game');
    if (name === 'game') {
      ensureDicePreloaded();
    } else if (isBoardZoomed) {
      setBoardZoom(false);
    }
    if (window.SFX?.playBGM) {
      window.SFX.playBGM(name === 'home' ? 'menu' : name);
    }
  }

  // Sync mute icon & start menu BGM (starts automatically on first tap/click)
  function syncMuteButtons() {
    const icon = window.SFX.isMuted() ? '🔇' : '🔊';
    btnMute.textContent = icon;
    const igMute = document.getElementById('btn-mute-ig');
    if (igMute) igMute.textContent = icon;
  }
  syncMuteButtons();
  window.SFX.playBGM('menu');

  // Subtle click SFX on all UI buttons (skip skin cards so skin preview sound plays cleanly)
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('button');
    if (btn && !btn.disabled && btn.id !== 'btn-mute' && btn.id !== 'btn-mute-ig' && !btn.classList.contains('skin-card-btn')) {
      window.SFX.click();
    }
  });

  // ==================== TẾT DICE WITH REAL WEBP FACES & ROLL FRAMES ====================
  function renderDice3D(el, val, isRollingFrame = false) {
    const face = Math.max(1, Math.min(6, Number(val) || 1));
    const src = isRollingFrame
      ? `/assets/tet/dice/dice_roll_${face}.webp`
      : `/assets/tet/dice/dice_${face}.webp`;
    el.innerHTML = `<img src="${src}" alt="Xúc xắc ${face}" decoding="async" />`;
  }
  renderDice3D(document.getElementById('die-1'), 6);
  renderDice3D(document.getElementById('die-2'), 1);

  // ==================== AVATAR PICKER ====================
  function renderAvatarPicker() {
    const wrap = document.getElementById('avatar-picker');
    wrap.innerHTML = avatarKeys.map((key) => `
      <button type="button" class="avatar-opt ${key === selectedAvatar ? 'selected' : ''}" data-av="${key}" title="Chọn nhân vật">
        ${Art.getAvatarImgHTML(key)}
      </button>
    `).join('');
    wrap.querySelectorAll('.avatar-opt').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedAvatar = btn.dataset.av;
        localStorage.setItem('ccn_tet_avatar_v1', selectedAvatar);
        renderAvatarPicker();
      });
    });
  }
  renderAvatarPicker();

  function renderHomeColorPicker() {
    const wrap = document.getElementById('home-color-picker');
    if (!wrap) return;
    wrap.innerHTML = STABLE_COLOR_OPTIONS.map((opt) => `
      <button type="button" class="color-pos-opt ${opt.key === selectedPreferredColor ? 'selected' : ''}" data-pref-color="${opt.key}" title="Chọn chuồng ${opt.name} (${opt.corner})">
        <span class="color-pos-dot" style="background:${opt.hex};"></span>
        <span class="color-pos-name">${opt.name}</span>
        <span class="color-pos-corner">${opt.corner}</span>
      </button>
    `).join('');
    wrap.querySelectorAll('.color-pos-opt').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedPreferredColor = btn.dataset.prefColor || 'yellow';
        localStorage.setItem('ccn_pref_color_v1', selectedPreferredColor);
        renderHomeColorPicker();
        renderSkinMiniStrips();
        renderStableMiniBars();
      });
    });
  }
  renderHomeColorPicker();

  // ==================== PER-HORSE SKIN PICKER (HOME & LOBBY ONLY — LOCKED IN-GAME) ====================
  const skinModal = document.getElementById('skin-modal');

  function getMyPreviewColor() {
    if (currentRoom) {
      const me = currentRoom.players.find((p) => p.id === playerId);
      if (me?.meta?.tetColor) return me.meta.tetColor;
    }
    return selectedPreferredColor || 'yellow';
  }

  function saveAndSyncSkins() {
    localStorage.setItem('ccn_horse_skins_v1', JSON.stringify(selectedHorseSkins));
    localStorage.setItem('ccn_stable_skin_v1', selectedStableSkin);
    selectedHorseSkins.forEach((s) => window.SFX?.preloadSkin?.(s));
    document.getElementById('btn-stable-random')?.addEventListener('click', () => {
    const tqStables = (Art.STABLE_SKINS || []).filter((s) => s.category === 'tamquoc').map((s) => s.id);
    if (!tqStables.length) return;
    const others = tqStables.filter((id) => id !== selectedStableSkin);
    const pool = others.length ? others : tqStables;
    selectedStableSkin = pool[Math.floor(Math.random() * pool.length)];
    saveAndSyncSkins();
    showToast(`🏯 Đã chọn chuồng ${Art.getStableMeta(selectedStableSkin).name}!`);
  });

  renderSkinMiniStrips();
    renderStableMiniBars();
    renderSkinModal();
    if (currentRoom && currentRoom.status === 'lobby') {
      socket.emit('room:updateSkins', {
        roomCode: currentRoom.code,
        playerId,
        horseSkins: selectedHorseSkins,
        stableSkin: selectedStableSkin,
      }, (res) => {
        if (res && !res.ok && res.error) showToast(res.error);
      });
    }
  }

  function setSkinModalMode(mode) {
    activeSkinModalMode = mode === 'stables' ? 'stables' : 'horses';
    document.getElementById('skin-horses-pane')?.classList.toggle('hidden', activeSkinModalMode !== 'horses');
    document.getElementById('skin-stables-pane')?.classList.toggle('hidden', activeSkinModalMode !== 'stables');
    document.querySelectorAll('#skin-mode-tabs .skin-mode-tab').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.skinMode === activeSkinModalMode);
    });
  }

  function openSkinModal(horseIdx = 0, mode = 'horses') {
    if (currentRoom && currentRoom.status !== 'lobby') {
      showToast('🔒 Đang trong ván đấu, không thể đổi trang bị!');
      return;
    }
    activeSkinHorseIdx = Math.max(0, Math.min(3, horseIdx));
    setSkinModalMode(mode);
    renderSkinModal();
    skinModal.classList.remove('hidden');
    window.SFX.popup();
  }

  function renderSkinAnimThumbHTML(skinId, color, sizeClass = 'skin-mini-anim') {
    const meta = Art.getSkinMeta(skinId);
    const vScale = meta.visualScale || 1;
    const footShift = meta.footOffsetPct || 0;
    const scaleStyle = (vScale !== 1 || footShift !== 0)
      ? `style="transform:translateY(${footShift}%) scale(${vScale});transform-origin:50% 88%;"`
      : '';
    const sheet = Art.getGreekAnimSheet({ meta: { tetColor: color } }, skinId, 'idle');
    if (sheet) {
      return `
        <div class="horse-sprite-clip ${sizeClass}" ${scaleStyle}>
          <img class="horse-sprite-sheet" src="${sheet.src}" alt="${escapeHtml(meta.name)}"
            style="width:${sheet.frames * 100}%;animation:sheetPlay ${sheet.duration}s steps(${sheet.frames}, end) infinite;" />
        </div>
      `;
    }
    return `<img src="${Art.getSkinPreviewSrc(skinId, color)}" alt="${escapeHtml(meta.name)}" ${scaleStyle} />`;
  }

  function bindHoverSelectedAnim(btn, skinId, color) {
    const idleSheet = Art.getGreekAnimSheet({ meta: { tetColor: color } }, skinId, 'idle');
    const selSheet = Art.getGreekAnimSheet({ meta: { tetColor: color } }, skinId, 'idle_selected');
    if (!idleSheet || !selSheet) return;
    const applySheet = (sheet) => {
      const img = btn.querySelector('.horse-sprite-sheet');
      if (!img) return;
      img.src = sheet.src;
      img.style.width = `${sheet.frames * 100}%`;
      img.style.animation = `sheetPlay ${sheet.duration}s steps(${sheet.frames}, end) infinite`;
    };
    btn.addEventListener('mouseenter', () => applySheet(selSheet));
    btn.addEventListener('mouseleave', () => applySheet(idleSheet));
  }

  function getSkinLineageIcon(meta) {
    if (meta?.category === 'tamquoc') return '🐉';
    if (meta?.category === 'greek') return '⚡';
    return '🧧';
  }

  function renderStableMiniBars() {
    const color = getMyPreviewColor();
    const stMeta = Art.getStableMeta(selectedStableSkin);
    const icon = getSkinLineageIcon(stMeta);
    const thumbSrc = Art.getStableBaseSrc(selectedStableSkin, color);
    ['home-stable-bar', 'lobby-stable-bar'].forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.innerHTML = `
        <div class="stable-mini-info" data-open-stables="1" title="Đổi Chuồng Ngựa">
          <img class="stable-mini-thumb" src="${thumbSrc}" alt="${escapeHtml(stMeta.name)}" loading="lazy" decoding="async" />
          <div class="stable-mini-text">
            <span class="stable-mini-label">🏯 Chuồng ngựa của bạn</span>
            <span class="stable-mini-name">${icon} ${escapeHtml(stMeta.name)}</span>
          </div>
        </div>
        <button type="button" class="wood-btn wood-btn-sm" data-open-stables="1">🏯 Đổi Chuồng</button>
      `;
      el.querySelectorAll('[data-open-stables]').forEach((node) => {
        node.addEventListener('click', () => openSkinModal(activeSkinHorseIdx, 'stables'));
      });
    });
  }

  function renderStableModalPane(color) {
    const grid = document.getElementById('stable-cards-grid');
    if (!grid || !Art.STABLE_SKINS) return;

    const sections = [
      { id: 'tamquoc', title: '🐉 Doanh Trại Tam Quốc', badge: '4 Trại • Hiệu Ứng Động 8 Frame' },
      { id: 'tet',     title: '🧧 Tết Cổ Truyền',       badge: 'Đình Cổ Việt Nam' },
    ];

    const buildStableCard = (st) => {
      const isSelected = st.id === selectedStableSkin;
      const tier = st.rarityTier || 'common';
      const aura = st.aura || 'default';
      const icon = getSkinLineageIcon(st);
      const lineageLabel = st.category === 'tamquoc' ? 'TAM QUỐC' : 'TẾT CỔ TRUYỀN';
      const baseSrc = Art.getStableBaseSrc(st.id, color);
      const vfx = st.vfxOverlay;
      return `
        <button type="button" class="stable-card-btn ${isSelected ? 'selected' : ''}" data-stable-id="${st.id}">
          <div class="stable-preview-stage aura-${aura}">
            <div class="stable-preview-inner">
              <img src="${baseSrc}" alt="${escapeHtml(st.name)}" loading="lazy" decoding="async" />
              ${vfx ? `
                <div class="tet-stable-vfx-clip">
                  <img class="tet-stable-vfx-sheet" src="${vfx.src}" alt=""
                    style="width:${vfx.frames * 100}%;animation:sheetPlay ${vfx.duration}s steps(${vfx.frames}, end) infinite;" />
                </div>
              ` : ''}
            </div>
          </div>
          <div class="stable-card-badges">
            <span class="tq-rarity-ribbon tier-${tier}">${escapeHtml(st.rarity)}</span>
            <span class="tq-lineage-foot">${icon} ${lineageLabel}</span>
          </div>
          <span class="stable-card-title">${escapeHtml(st.name)}</span>
          <span class="stable-card-desc">${escapeHtml(st.desc || st.title)}</span>
        </button>
      `;
    };

    grid.innerHTML = sections.map((sec) => {
      const items = Art.STABLE_SKINS.filter((s) => s.category === sec.id);
      if (!items.length) return '';
      return `
        <div class="skin-section-header">
          <span>${sec.title}</span>
          <span class="skin-section-badge">${sec.badge}</span>
        </div>
        ${items.map(buildStableCard).join('')}
      `;
    }).join('');

    grid.querySelectorAll('.stable-card-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedStableSkin = btn.dataset.stableId || 'default';
        saveAndSyncSkins();
        window.SFX.popup();
      });
    });
  }
  // Lightweight static WebP thumbnail (~8KB) for catalog cards & home mini-strip (saves ~95% bandwidth vs loading 17 full spritesheets!)
  function renderSkinStaticThumbHTML(skinId, color, sizeClass = 'skin-mini-anim') {
    const meta = Art.getSkinMeta(skinId);
    const vScale = meta.visualScale || 1;
    const footShift = meta.footOffsetPct || 0;
    const scaleStyle = (vScale !== 1 || footShift !== 0)
      ? `style="object-fit:contain;transform:translateY(${footShift}%) scale(${vScale});transform-origin:50% 88%;"`
      : 'style="object-fit:contain;"';
    return `<img class="${sizeClass}" src="${Art.getSkinPreviewSrc(skinId, color)}" alt="${escapeHtml(meta.name)}" loading="lazy" decoding="async" ${scaleStyle} />`;
  }

  function renderSkinMiniStrips() {
    const color = getMyPreviewColor();
    const count = currentRoom?.settings?.horsesPerPlayer || 4;
    ['home-skin-strip', 'lobby-skin-strip'].forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      const limit = id === 'lobby-skin-strip' ? count : 4;
      el.style.gridTemplateColumns = `repeat(${limit}, 1fr)`;
      el.innerHTML = Array.from({ length: limit }, (_, idx) => {
        const skinId = selectedHorseSkins[idx] || 'default';
        const meta = Art.getSkinMeta(skinId);
        const icon = getSkinLineageIcon(meta);
        return `
          <button type="button" class="skin-mini-chip" data-horse-idx="${idx}" title="Đổi skin Ngựa #${idx + 1} (${meta.name})">
            ${renderSkinStaticThumbHTML(skinId, color, 'skin-mini-anim')}
            <span>#${idx + 1} ${icon}${meta.shortName || meta.name}</span>
          </button>
        `;
      }).join('');
      el.querySelectorAll('.skin-mini-chip').forEach((btn) => {
        const idx = Number(btn.dataset.horseIdx);
        btn.addEventListener('click', () => openSkinModal(idx));
      });
    });
  }

  function buildSkinCardHTML(s, currentSkin, color) {
    const isSelected = s.id === currentSkin;
    let artHTML = '';
    if (s.card) {
      artHTML = `<img class="skin-card-art" src="${s.card}" alt="${escapeHtml(s.name)}" loading="lazy" decoding="async" />`;
    } else if (s.category === 'tamquoc') {
      const tier = s.rarityTier || 'epic';
      const aura = s.aura || 'crimson';
      artHTML = `
        <div class="skin-card-tamquoc aura-${aura}">
          <span class="tq-rarity-ribbon tier-${tier}">${escapeHtml(s.rarity)}</span>
          ${renderSkinStaticThumbHTML(s.id, color, 'skin-card-tq-anim')}
          <span class="tq-lineage-foot">🐉 TAM QUỐC</span>
        </div>
      `;
    } else {
      artHTML = `
        <div class="skin-card-default-wrap">
          <span class="tq-rarity-ribbon tier-common">CƠ BẢN</span>
          ${renderSkinStaticThumbHTML('default', color, 'skin-card-tet-anim')}
          <span style="font-size:9px;font-weight:900;color:#B81D24;">🧧 TẾT CỔ TRUYỀN</span>
        </div>
      `;
    }
    return `
      <button type="button" class="skin-card-btn ${isSelected ? 'selected' : ''}" data-skin-id="${s.id}">
        ${artHTML}
        <span class="skin-card-title">${escapeHtml(s.name)}</span>
        <span class="skin-card-sub">${escapeHtml(s.title)}</span>
      </button>
    `;
  }

  function renderSkinModal() {
    const color = getMyPreviewColor();
    const tabsEl = document.getElementById('skin-horse-tabs');
    const catTabsEl = document.getElementById('skin-category-tabs');
    const gridEl = document.getElementById('skin-cards-grid');
    const btnRandom = document.getElementById('btn-skin-random');
    if (!tabsEl || !gridEl) return;

    tabsEl.innerHTML = [0, 1, 2, 3].map((idx) => {
      const skinId = selectedHorseSkins[idx] || 'default';
      const meta = Art.getSkinMeta(skinId);
      const icon = getSkinLineageIcon(meta);
      return `
        <button type="button" class="skin-horse-tab ${idx === activeSkinHorseIdx ? 'active' : ''}" data-tab-idx="${idx}">
          <span class="skin-horse-tab-num">Ngựa #${idx + 1}</span>
          ${renderSkinAnimThumbHTML(skinId, color, 'skin-tab-anim')}
          <span class="skin-horse-tab-name">${icon} ${escapeHtml(meta.shortName || meta.name)}</span>
        </button>
      `;
    }).join('');

    tabsEl.querySelectorAll('.skin-horse-tab').forEach((btn) => {
      const idx = Number(btn.dataset.tabIdx);
      btn.addEventListener('click', () => {
        activeSkinHorseIdx = idx;
        renderSkinModal();
      });
      bindHoverSelectedAnim(btn, selectedHorseSkins[idx] || 'default', color);
    });

    if (catTabsEl && Art.SKIN_CATEGORIES) {
      catTabsEl.innerHTML = Art.SKIN_CATEGORIES.map((cat) => {
        const count = cat.id === 'all'
          ? Art.HORSE_SKINS.length
          : Art.HORSE_SKINS.filter((s) => s.category === cat.id).length;
        return `
          <button type="button" class="skin-cat-pill ${cat.id === activeSkinCategory ? 'active' : ''}" data-cat-id="${cat.id}">
            <span>${cat.icon} ${escapeHtml(cat.shortLabel || cat.name)}</span>
            <span class="skin-cat-count">${count}</span>
          </button>
        `;
      }).join('');
      catTabsEl.querySelectorAll('.skin-cat-pill').forEach((btn) => {
        btn.addEventListener('click', () => {
          activeSkinCategory = btn.dataset.catId || 'all';
          renderSkinModal();
        });
      });
    }

    if (btnRandom) {
      btnRandom.textContent = activeSkinCategory === 'tamquoc'
        ? '🎲 Ngẫu nhiên Tam Quốc'
        : activeSkinCategory === 'greek'
          ? '🎲 Ngẫu nhiên Hy Lạp'
          : '🎲 Ngẫu nhiên';
    }

    const currentSkin = selectedHorseSkins[activeSkinHorseIdx] || 'default';
    if (activeSkinCategory === 'all') {
      const sections = [
        { id: 'tamquoc', title: '🐉 Danh Mã Tam Quốc', badge: '8 Danh Mã • Đủ 5 Động Tác' },
        { id: 'greek',   title: '⚡ Thần Thoại Hy Lạp', badge: '8 Thần Mã • Thẻ Minh Họa' },
        { id: 'tet',     title: '🧧 Tết Cổ Truyền',     badge: 'Cổ Điển Việt Nam' },
      ];
      gridEl.innerHTML = sections.map((sec) => {
        const items = Art.HORSE_SKINS.filter((s) => s.category === sec.id);
        if (!items.length) return '';
        return `
          <div class="skin-section-header">
            <span>${sec.title}</span>
            <span class="skin-section-badge">${sec.badge}</span>
          </div>
          ${items.map((s) => buildSkinCardHTML(s, currentSkin, color)).join('')}
        `;
      }).join('');
    } else {
      const filtered = Art.HORSE_SKINS.filter((s) => s.category === activeSkinCategory);
      gridEl.innerHTML = filtered.map((s) => buildSkinCardHTML(s, currentSkin, color)).join('');
    }

    gridEl.querySelectorAll('.skin-card-btn').forEach((btn) => {
      const skinId = btn.dataset.skinId;
      btn.addEventListener('click', () => {
        selectedHorseSkins[activeSkinHorseIdx] = skinId;
        saveAndSyncSkins();
        if (skinId !== 'default') window.SFX.exitYard(skinId);
      });
    });

    renderStableModalPane(color);
  }

  document.querySelectorAll('#skin-mode-tabs .skin-mode-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      setSkinModalMode(btn.dataset.skinMode);
      renderSkinModal();
    });
  });

  document.getElementById('btn-open-skins-home')?.addEventListener('click', () => openSkinModal(0, 'horses'));
  document.getElementById('btn-open-skins-lobby')?.addEventListener('click', () => openSkinModal(0, 'horses'));
  document.getElementById('btn-close-skins')?.addEventListener('click', () => skinModal.classList.add('hidden'));
  document.getElementById('btn-save-skins')?.addEventListener('click', () => {
    skinModal.classList.add('hidden');
    showToast('✅ Đã lưu đội hình skin chiến mã!');
  });
  skinModal?.addEventListener('click', (e) => {
    if (e.target === skinModal) skinModal.classList.add('hidden');
  });
  document.getElementById('btn-skin-apply-all')?.addEventListener('click', () => {
    const pick = selectedHorseSkins[activeSkinHorseIdx] || 'default';
    selectedHorseSkins = [pick, pick, pick, pick];
    saveAndSyncSkins();
    showToast(`✨ Đã áp dụng skin ${Art.getSkinMeta(pick).name} cho cả 4 ngựa!`);
  });
  document.getElementById('btn-skin-random')?.addEventListener('click', () => {
    let pool;
    if (activeSkinCategory === 'tamquoc') {
      pool = Art.HORSE_SKINS.filter((s) => s.category === 'tamquoc').map((s) => s.id);
    } else if (activeSkinCategory === 'greek') {
      pool = Art.HORSE_SKINS.filter((s) => s.category === 'greek').map((s) => s.id);
    } else if (activeSkinCategory === 'tet') {
      pool = ['default'];
    } else {
      pool = validSkinIds.filter((id) => id !== 'default');
    }
    selectedHorseSkins = [0, 1, 2, 3].map(() => pool[Math.floor(Math.random() * pool.length)]);
    saveAndSyncSkins();
    const label = activeSkinCategory === 'tamquoc'
      ? 'Tam Quốc'
      : activeSkinCategory === 'greek'
        ? 'Thần Thoại Hy Lạp'
        : 'Chiến Mã';
    showToast(`🎲 Đã chọn ngẫu nhiên đội hình ${label}!`);
  });

  document.getElementById('btn-stable-random')?.addEventListener('click', () => {
    const tqStables = (Art.STABLE_SKINS || []).filter((s) => s.category === 'tamquoc').map((s) => s.id);
    if (!tqStables.length) return;
    const others = tqStables.filter((id) => id !== selectedStableSkin);
    const pool = others.length ? others : tqStables;
    selectedStableSkin = pool[Math.floor(Math.random() * pool.length)];
    saveAndSyncSkins();
    showToast(`🏯 Đã chọn chuồng ${Art.getStableMeta(selectedStableSkin).name}!`);
  });

  renderSkinMiniStrips();
  renderStableMiniBars();

  // ==================== ROOM ACTIONS ====================
  function getPlayerProfile() {
    const name = inputName.value.trim() || 'Người chơi';
    localStorage.setItem('ccn_name', name);
    return {
      playerId,
      name,
      avatar: selectedAvatar,
      horseSkins: selectedHorseSkins,
      stableSkin: selectedStableSkin,
      preferredColor: selectedPreferredColor,
    };
  }

  document.getElementById('btn-create-room').addEventListener('click', () => {
    socket.emit('room:create', getPlayerProfile(), (res) => {
      if (!res?.ok) return showToast(res?.error || 'Lỗi tạo phòng');
      applyRoomState(res.room);
      updateUrlRoom(res.room.code);
    });
  });

  document.getElementById('btn-join-room').addEventListener('click', () => {
    const code = inputRoomCode.value.trim().toUpperCase();
    if (!code) return showToast('Vui lòng nhập mã phòng!');
    socket.emit('room:join', { ...getPlayerProfile(), roomCode: code }, (res) => {
      if (!res?.ok) return showToast(res?.error || 'Không thể vào phòng');
      applyRoomState(res.room);
      updateUrlRoom(res.room.code);
    });
  });

  function doLeaveRoom() {
    const leavingCode = currentRoom?.code;
    currentRoom = null;
    displayRoom = null;
    animQueue.length = 0;
    activeHopAnim = null;
    isAnimBusy = false;
    victoryShownForWinner = null;
    lastTetGridSig = '';
    playerBubbles.forEach((v) => clearTimeout(v.timer));
    playerBubbles.clear();

    if (leavingCode) {
      socket.emit('room:leave', { roomCode: leavingCode, playerId });
    }

    document.getElementById('victory-modal')?.classList.add('hidden');
    document.getElementById('chat-popover')?.classList.add('hidden');
    document.getElementById('log-popover')?.classList.add('hidden');
    document.getElementById('dice-center-overlay')?.classList.add('hidden');
    document.getElementById('signboard-title').textContent = 'CỜ CÁ NGỰA • TẾT CỔ TRUYỀN';
    inputRoomCode.value = '';
    window.history.replaceState({}, '', window.location.pathname);
    switchScreen('home');
    document.getElementById('btn-stable-random')?.addEventListener('click', () => {
    const tqStables = (Art.STABLE_SKINS || []).filter((s) => s.category === 'tamquoc').map((s) => s.id);
    if (!tqStables.length) return;
    const others = tqStables.filter((id) => id !== selectedStableSkin);
    const pool = others.length ? others : tqStables;
    selectedStableSkin = pool[Math.floor(Math.random() * pool.length)];
    saveAndSyncSkins();
    showToast(`🏯 Đã chọn chuồng ${Art.getStableMeta(selectedStableSkin).name}!`);
  });

  renderSkinMiniStrips();
    renderStableMiniBars();
  }

  function doToggleMute() {
    const muted = window.SFX.toggleMute();
    const icon = muted ? '🔇' : '🔊';
    btnMute.textContent = icon;
    const igMute = document.getElementById('btn-mute-ig');
    if (igMute) igMute.textContent = icon;
  }

  btnLeave.addEventListener('click', doLeaveRoom);
  document.getElementById('btn-leave-ig')?.addEventListener('click', doLeaveRoom);

  btnMute.addEventListener('click', doToggleMute);
  document.getElementById('btn-mute-ig')?.addEventListener('click', doToggleMute);

  // Rules Modal
  const rulesModal = document.getElementById('rules-modal');
  document.getElementById('btn-rules').addEventListener('click', () => {
    rulesModal.classList.remove('hidden');
    window.SFX.popup();
  });
  document.getElementById('btn-rules-ig')?.addEventListener('click', () => {
    rulesModal.classList.remove('hidden');
    window.SFX.popup();
  });
  document.getElementById('btn-close-rules').addEventListener('click', () => rulesModal.classList.add('hidden'));
  rulesModal.addEventListener('click', (e) => {
    if (e.target === rulesModal) rulesModal.classList.add('hidden');
  });

  function updateUrlRoom(code) {
    const url = new URL(window.location.href);
    url.searchParams.set('room', code);
    window.history.replaceState({}, '', url.toString());
  }

  // ==================== LOBBY ====================
  document.getElementById('btn-copy-link').addEventListener('click', async () => {
    if (!currentRoom) return;
    const inviteUrl = `${window.location.origin}/?room=${currentRoom.code}`;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      showToast(`✅ Đã copy link mời phòng ${currentRoom.code}!`);
    } catch {
      showToast(`Link mời: ${inviteUrl}`);
    }
  });

  document.getElementById('btn-add-bot').addEventListener('click', () => {
    if (!currentRoom) return;
    socket.emit('room:addBot', { roomCode: currentRoom.code, playerId }, (res) => {
      if (!res?.ok) showToast(res?.error || 'Không thêm được Bot');
    });
  });

  document.getElementById('btn-fill-bots').addEventListener('click', () => {
    if (!currentRoom) return;
    socket.emit('room:fillBots', { roomCode: currentRoom.code, playerId }, (res) => {
      if (!res?.ok) showToast(res?.error || 'Lỗi thêm Bot');
    });
  });

  document.getElementById('btn-start-game').addEventListener('click', () => {
    if (!currentRoom) return;
    socket.emit('room:start', { roomCode: currentRoom.code, playerId }, (res) => {
      if (!res?.ok) showToast(res?.error || 'Chưa thể bắt đầu');
    });
  });

  function emitSettings(patch) {
    if (!currentRoom) return;
    socket.emit('room:settings', { roomCode: currentRoom.code, playerId, patch }, (res) => {
      if (!res?.ok) {
        showToast(res?.error || 'Không đổi được luật');
        renderLobby(currentRoom);
      }
    });
  }

  document.getElementById('set-max-players').addEventListener('change', (e) => emitSettings({ maxPlayers: Number(e.target.value) }));
  document.getElementById('set-horses').addEventListener('change', (e) => emitSettings({ horsesPerPlayer: Number(e.target.value) }));
  document.getElementById('set-dice').addEventListener('change', (e) => emitSettings({ diceCount: Number(e.target.value) }));
  document.getElementById('set-timer').addEventListener('change', (e) => emitSettings({ turnSeconds: Number(e.target.value) }));
  document.getElementById('set-safe').addEventListener('change', (e) => emitSettings({ safeZones: e.target.checked }));
  document.getElementById('set-climb-rule').addEventListener('change', (e) => emitSettings({ climbRule: e.target.value }));
  document.getElementById('set-force-six').addEventListener('change', (e) => emitSettings({ forceSix: e.target.checked }));

  function renderLobby(room) {
    const isHost = room.hostId === playerId;
    document.getElementById('signboard-title').textContent = `CỜ CÁ NGỰA • ${room.settings.maxPlayers} NGƯỜI`;
    document.getElementById('lobby-code').textContent = room.code;
    document.getElementById('lobby-player-count').textContent = `${room.players.length} / ${room.settings.maxPlayers} người`;

    document.getElementById('set-max-players').value = String(room.settings.maxPlayers);
    document.getElementById('set-horses').value = String(room.settings.horsesPerPlayer);
    document.getElementById('set-dice').value = String(room.settings.diceCount);
    document.getElementById('set-timer').value = String(room.settings.turnSeconds);
    document.getElementById('set-safe').checked = Boolean(room.settings.safeZones);
    document.getElementById('set-climb-rule').value = room.settings.climbRule || 'step';
    document.getElementById('set-force-six').checked = Boolean(room.settings.forceSix);
    ['set-max-players', 'set-horses', 'set-dice', 'set-timer', 'set-safe', 'set-climb-rule', 'set-force-six'].forEach((id) => {
      document.getElementById(id).disabled = !isHost;
    });

    document.getElementById('host-lobby-actions').classList.toggle('hidden', !isHost);
    document.getElementById('settings-hint').textContent = isHost
      ? 'Bạn là chủ phòng — chỉnh luật hoặc thêm Bot rồi bấm Bắt đầu!'
      : 'Đang chờ chủ phòng bắt đầu ván đấu...';

    const slotsEl = document.getElementById('lobby-slots');
    const isClassic4 = room.settings.maxPlayers <= 4;
    const slotInfoList = isClassic4 ? CLASSIC4_SLOT_INFO : OCTAGON8_SLOT_INFO;
    let html = '';
    for (let s = 0; s < room.settings.maxPlayers; s++) {
      const p = room.players.find((pl) => pl.slot === s);
      const sInfo = slotInfoList[s] || { label: `Chỗ #${s + 1}`, corner: '', hex: '#8B4E1E', tetColor: null };
      if (p) {
        const canRemove = isHost && p.id !== room.hostId;
        const canSwapWithBot = p.isBot;
        html += `
          <div class="slot-card ${canSwapWithBot ? 'swappable' : ''}" ${canSwapWithBot ? `data-pick-slot="${s}" title="Bấm để đổi sang ${sInfo.label}"` : ''}>
            <div class="portrait-badge" style="background:${p.meta.color}">${s + 1}</div>
            ${canRemove ? `<button class="slot-remove" data-remove="${p.id}" title="Xóa">×</button>` : ''}
            <div class="slot-portrait">${resolveAvatarSVG(p.avatar, p.slot)}</div>
            <div style="font-size:12px;font-weight:900;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" class="text-stroke-sm">
              ${escapeHtml(p.name)} ${p.id === room.hostId ? '👑' : ''}
            </div>
            <span class="slot-color-tag" style="background:${p.meta.color};">${sInfo.label}${isClassic4 ? ` • ${sInfo.corner}` : ''}</span>
            <span class="coin-pill">${p.isBot ? '🤖 Bot (Bấm đổi chỗ)' : (p.id === playerId ? '👤 Vị trí của bạn' : '✅ Sẵn sàng')}</span>
          </div>
        `;
      } else {
        html += `
          <div class="slot-card empty" data-pick-slot="${s}" title="Bấm để chuyển sang ${sInfo.label}">
            <div class="portrait-badge" style="background:${sInfo.hex}">${s + 1}</div>
            <span class="slot-color-tag" style="background:${sInfo.hex};">${sInfo.label}</span>
            <div style="font-size:11px;font-weight:800;color:#4A2511;">${sInfo.corner}</div>
            <div style="font-size:10.5px;font-weight:900;color:#B81D24;">👆 Bấm chọn màu này</div>
          </div>
        `;
      }
    }
    slotsEl.innerHTML = html;

    slotsEl.querySelectorAll('[data-remove]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        socket.emit('room:removePlayer', { roomCode: room.code, playerId, targetId: btn.dataset.remove });
      });
    });

    slotsEl.querySelectorAll('[data-pick-slot]').forEach((card) => {
      card.addEventListener('click', () => {
        const targetSlot = Number(card.dataset.pickSlot);
        const sInfo = slotInfoList[targetSlot];
        socket.emit('room:changeSlot', { roomCode: room.code, playerId, targetSlot }, (res) => {
          if (!res?.ok) {
            if (res?.error) showToast(res.error);
            return;
          }
          if (sInfo?.tetColor && validColorKeys.includes(sInfo.tetColor)) {
            selectedPreferredColor = sInfo.tetColor;
            localStorage.setItem('ccn_pref_color_v1', selectedPreferredColor);
            renderHomeColorPicker();
          }
          showToast(`🎨 Đã chuyển sang ${sInfo?.label || `Chỗ #${targetSlot + 1}`}!`);
        });
      });
    });

    renderChatFeed('lobby-chat-feed', room);
    renderSkinMiniStrips();
    renderStableMiniBars();
  }

  // ==================== BOARD GEOMETRY ====================
  function getOctagonTrackXY(idx) {
    const cx = 320, cy = 320, r = 228;
    const angle = (idx / 56) * Math.PI * 2 - Math.PI / 2;
    return { x: cx + Math.cos(angle) * r, y: cy + Math.sin(angle) * r };
  }

  function getOctagonHomeXY(slot, stepIndex) {
    const cx = 320, cy = 320;
    const spokeAngle = ((slot * 7) / 56) * Math.PI * 2 - Math.PI / 2;
    const rStep = 190 - stepIndex * 29;
    return { x: cx + Math.cos(spokeAngle) * rStep, y: cy + Math.sin(spokeAngle) * rStep };
  }

  function getOctagonStableHorseXY(slot, horseId, totalHorses) {
    const cx = 320, cy = 320;
    const stableAngle = ((slot * 7 + 3.5) / 56) * Math.PI * 2 - Math.PI / 2;
    const stX = cx + Math.cos(stableAngle) * 282;
    const stY = cy + Math.sin(stableAngle) * 282;
    const spread = totalHorses <= 2 ? [-17, 17] : totalHorses === 3 ? [-22, 0, 22] : [-26, -9, 9, 26];
    return { x: stX + (spread[horseId] || 0), y: stY + 8 };
  }

  function gridToXY(gx, gy) {
    const pad = 4;
    const cell = (640 - pad * 2) / 15;
    return { x: pad + gx * cell + cell / 2, y: pad + gy * cell + cell / 2, cell };
  }

  function getClassicStableHorseXY(slot, horseId) {
    const c = CLASSIC_CORNERS[slot];
    const tl = gridToXY(c.gx, c.gy);
    const sz = tl.cell * 6;
    const centerX = tl.x - tl.cell / 2 + sz / 2;
    const centerY = tl.y - tl.cell / 2 + sz / 2 + 4;
    const offsets = [[-36, -24], [36, -24], [-36, 30], [36, 30]];
    const [ox, oy] = offsets[horseId % 4];
    return { x: centerX + ox, y: centerY + oy };
  }

  function getHorseXY(room, player, horse) {
    const cfg = room.boardConfig;
    const goalProgress = cfg.trackLen + cfg.homeSteps;
    const prog = getEffectiveProgress(player, horse);

    if (prog === -1) {
      if (cfg.mode === 'octagon8') {
        return getOctagonStableHorseXY(player.slot, horse.id, room.settings.horsesPerPlayer);
      }
      return getClassicStableHorseXY(player.slot, horse.id);
    }

    if (prog >= goalProgress) {
      const angle = ((player.slot * 4 + horse.id) / (room.settings.maxPlayers * 4)) * Math.PI * 2;
      return { x: 320 + Math.cos(angle) * 20, y: 320 + Math.sin(angle) * 20 };
    }

    if (prog >= cfg.trackLen) {
      const stepIdx = prog - cfg.trackLen;
      if (cfg.mode === 'octagon8') return getOctagonHomeXY(player.slot, stepIdx);
      const [gx, gy] = CLASSIC_LADDERS[player.slot][stepIdx];
      return gridToXY(gx, gy);
    }

    const globalTile = (cfg.startOffsets[player.slot] + prog) % cfg.trackLen;
    if (cfg.mode === 'octagon8') return getOctagonTrackXY(globalTile);
    const [gx, gy] = CLASSIC_PATH[globalTile];
    return gridToXY(gx, gy);
  }

  // ==================== STANDARD 15×15 TẾT BOARD RENDER (56 TILES + 6 STAIRS) ====================
  function getHorse3D4PCoords(room, player, horse, forcedProgress = null) {
    const cfg = room.boardConfig;
    const goalProgress = cfg.trackLen + cfg.homeSteps;
    const prog = forcedProgress !== null ? forcedProgress : getEffectiveProgress(player, horse);
    if (prog === -1) {
      const origin = TET_STABLE_ORIGINS[player.slot % 4];
      const [rx, ry] = STABLE_MEDALLION_REL[horse.id % 4];
      return {
        left: origin.left + rx * 40,
        top: origin.top + ry * 40,
      };
    }
    if (prog >= goalProgress) {
      const angle = ((player.slot * 4 + horse.id) / 16) * Math.PI * 2;
      return { left: 50 + Math.cos(angle) * 2.4, top: 50 + Math.sin(angle) * 2.4 };
    }
    if (prog >= cfg.trackLen) {
      const stepIdx = Math.min(prog - cfg.trackLen, 5);
      const [r, c] = CLASSIC_6_STAIRS[player.slot % 4][stepIdx];
      return cellToPct(r, c);
    }
    const globalTile = (cfg.startOffsets[player.slot] + prog) % cfg.trackLen;
    const [r, c] = CLASSIC_56_TRACK[globalTile];
    return cellToPct(r, c);
  }

  function renderTetBoardBase(room) {
    const grid = document.getElementById('tet-board-grid');
    if (!grid) return;
    const activePlayer = room.players[room.turnIndex];
    const activeSlot = activePlayer ? activePlayer.slot : -1;
    const stableSig = [0, 1, 2, 3]
      .map((s) => {
        const pl = room.players.find((p) => p.slot === s);
        if (!pl) return 'default';
        const fallback = pl.id === playerId ? selectedStableSkin : 'default';
        return pl.stableSkin || fallback;
      })
      .join(',');
    const sig = `${room.settings.safeZones ? 'S1' : 'S0'}_${stableSig}`;

    if (lastTetGridSig === sig && grid.childElementCount > 0) {
      grid.querySelectorAll('.tet-stable').forEach((el) => {
        el.classList.toggle('active-stable', Number(el.dataset.slot) === activeSlot);
      });
      return;
    }
    lastTetGridSig = sig;

    const safeSet = new Set(room.boardConfig.safeTiles || []);
    const startTileMap = {
      0: 'red',
      14: 'blue',
      28: 'yellow',
      42: 'green',
    };
    const doorTileMap = {
      55: 'red',
      13: 'blue',
      27: 'yellow',
      41: 'green',
    };

    const parts = [];

    // 1. 4 Corner Stables (each 6×6 cells = 40% × 40%, supporting custom animated Stable Skins per player!)
    TET_STABLE_ORIGINS.forEach((st, slot) => {
      const isActive = slot === activeSlot;
      const slotPlayer = room.players.find((p) => p.slot === slot);
      const localFallback = slotPlayer?.id === playerId ? selectedStableSkin : 'default';
      const slotStableId = slotPlayer?.stableSkin || localFallback || 'default';
      const stableMeta = Art.getStableMeta(slotStableId);
      const baseSrc = Art.getStableBaseSrc(slotStableId, st.color);
      const vfx = stableMeta.vfxOverlay;
      parts.push(`
        <div class="tet-stable tet-stable-${st.color} ${isActive ? 'active-stable' : ''}" data-slot="${slot}" style="left:${st.left}%;top:${st.top}%;">
          <img class="tet-stable-base" src="${baseSrc}" alt="Chuồng ${st.color}" decoding="async" />
          ${vfx ? `
            <div class="tet-stable-vfx-clip">
              <img class="tet-stable-vfx-sheet" src="${vfx.src}" alt=""
                style="width:${vfx.frames * 100}%;animation:sheetPlay ${vfx.duration}s steps(${vfx.frames}, end) infinite;" />
            </div>
          ` : ''}
        </div>
      `);
    });

    // 2. 56 Outer Track Tiles (exact 15×15 grid cells)
    const cellPct = 100 / 15;
    CLASSIC_56_TRACK.forEach(([r, c], idx) => {
      let src = '/assets/tet/board/tile_normal.webp';
      let extraClass = '';
      if (startTileMap[idx]) {
        src = `/assets/tet/board/tile_start_${startTileMap[idx]}.webp`;
        extraClass = 'tile-start';
      } else if (doorTileMap[idx]) {
        src = `/assets/tet/board/tile_goal_${doorTileMap[idx]}.webp`;
        extraClass = 'tile-door';
      } else if (room.settings.safeZones && safeSet.has(idx)) {
        src = '/assets/tet/board/tile_safe_mai.webp';
        extraClass = 'tile-safe';
      }
      parts.push(`
        <img class="tet-tile ${extraClass}" src="${src}" alt="Ô ${idx + 1}" decoding="async"
          style="left:${(c * cellPct).toFixed(4)}%;top:${(r * cellPct).toFixed(4)}%;width:${cellPct.toFixed(4)}%;height:${cellPct.toFixed(4)}%;" />
      `);
    });

    // 3. 24 Numbered Home Stair Tiles (6 per color: 1..6)
    const stairColors = ['red', 'blue', 'yellow', 'green'];
    CLASSIC_6_STAIRS.forEach((cells, slot) => {
      const color = stairColors[slot];
      cells.forEach(([r, c], sIdx) => {
        const num = sIdx + 1;
        parts.push(`
          <img class="tet-tile tile-home" src="/assets/tet/board/tile_home_${color}_${num}.webp" alt="Bậc ${num}" decoding="async"
            style="left:${(c * cellPct).toFixed(4)}%;top:${(r * cellPct).toFixed(4)}%;width:${cellPct.toFixed(4)}%;height:${cellPct.toFixed(4)}%;" />
        `);
      });
    });

    // 4. Center Trống Đồng at (7, 7)
    parts.push(`
      <img class="tet-center-drum" src="/assets/tet/board/board_center_drum.webp" alt="Trống đồng trung tâm" decoding="async" />
    `);

    grid.innerHTML = parts.join('');
  }

  function getHorseDesiredFacing(room, player, horse, prog) {
    const cfg = room.boardConfig;
    const maxProg = cfg.trackLen + cfg.homeSteps - 1;

    // Trong chuồng: chuồng bên trái (Đỏ 0, Xanh Lá 3) nhìn sang phải; chuồng bên phải (Dương 1, Vàng 2) nhìn sang trái
    if (prog === -1) {
      return (player.slot === 0 || player.slot === 3) ? 'right' : 'left';
    }

    // Nếu đang ở bậc chuồng của riêng mình
    if (prog >= cfg.trackLen) {
      if (player.slot === 0) return 'right'; // Đỏ: trái -> phải vào tâm
      if (player.slot === 2) return 'left';  // Vàng: phải -> trái vào tâm
      if (player.slot === 1) return 'left';  // Dương: đi xuống cột giữa
      return 'right';                        // Xanh Lá: đi lên cột giữa
    }

    // Đang trên đường chạy ngoài: nhìn theo ô kế tiếp (nếu đi dọc thì nhìn trước theo khúc cua sắp tới)
    const cur = getHorse3D4PCoords(room, player, horse, prog);
    for (let look = 1; look <= 7; look++) {
      const nextP = Math.min(prog + look, maxProg);
      const nxt = getHorse3D4PCoords(room, player, horse, nextP);
      if (Math.abs(nxt.left - cur.left) > 0.5) {
        return nxt.left > cur.left ? 'right' : 'left';
      }
      if (nextP >= maxProg) break;
    }
    return cur.left < 50 ? 'right' : 'left';
  }

  function renderBoard3D4P(room) {
    renderTetBoardBase(room);
    const layer = document.getElementById('pieces-layer-3d');
    if (!layer) return;

    // Chỉ xóa các chấm gợi ý ô đích cũ; GIỮ NGUYÊN DOM các quân ngựa để animation spritesheet chạy mượt liên tục không bị reset!
    layer.querySelectorAll('.move-target-dot').forEach((el) => el.remove());

    const isMyMovePhase = !isAnimBusy && !activeHopAnim && room.status === 'playing' && room.currentTurnPlayerId === playerId && room.turnPhase === 'move';
    const selectableMap = new Map();
    if (isMyMovePhase) {
      room.validMoves.forEach((m) => selectableMap.set(m.horseId, m));
    }

    // Draw Tết hoa mai target destination indicators for playable horses
    if (isMyMovePhase) {
      const me = room.players.find((p) => p.id === playerId);
      if (me) {
        room.validMoves.forEach((m) => {
          const dest = getHorse3D4PCoords(room, me, { id: m.horseId, progress: m.toProgress }, m.toProgress);
          const dot = document.createElement('div');
          dot.className = 'move-target-dot';
          dot.style.left = `${dest.left}%`;
          dot.style.top = `${dest.top}%`;
          dot.innerHTML = '<img src="/assets/tet/board/vfx_target_mai.webp" alt="Ô đích" />';
          dot.addEventListener('click', () => {
            if (isAnimBusy || activeHopAnim) return;
            socket.emit('game:move', { roomCode: room.code, playerId, horseId: m.horseId }, (res) => {
              if (!res?.ok) showToast(res?.error || 'Không đi được quân này');
            });
          });
          layer.appendChild(dot);
        });
      }
    }

    // Group overlapping horses to nudge slightly
    const posBuckets = new Map();
    const list = [];
    for (const p of room.players) {
      for (const h of p.horses) {
        const coords = getHorse3D4PCoords(room, p, h);
        const key = `${Math.round(coords.left / 2)}_${Math.round(coords.top / 2)}`;
        const stackIdx = posBuckets.get(key) || 0;
        posBuckets.set(key, stackIdx + 1);
        list.push({ player: p, horse: h, coords, stackIdx, key });
      }
    }

    const existingTokens = new Map();
    layer.querySelectorAll('.piece-token-3d[data-horse-key]').forEach((el) => {
      existingTokens.set(el.dataset.horseKey, el);
    });
    const activeKeys = new Set();

    const isMobile = isMobileBoardView();

    for (const item of list) {
      const { player, horse, coords, stackIdx, key } = item;
      const horseKey = `${player.id}_${horse.id}`;
      activeKeys.add(horseKey);

      const totalAtKey = posBuckets.get(key);
      let ox = 0, oy = 0;
      if (totalAtKey > 1) {
        const angle = (stackIdx / totalAtKey) * Math.PI * 2;
        const spread = isMobile ? 1.9 : 1.6;
        ox = Math.cos(angle) * spread;
        oy = Math.sin(angle) * spread;
      }

      let token = existingTokens.get(horseKey);
      if (!token) {
        token = document.createElement('div');
        token.className = 'piece-token-3d';
        token.dataset.horseKey = horseKey;
        token.addEventListener('click', () => {
          if (token.dataset.selectable !== '1' || isAnimBusy || activeHopAnim) return;
          socket.emit('game:move', { roomCode: currentRoom?.code || room.code, playerId, horseId: horse.id }, (res) => {
            if (!res?.ok) showToast(res?.error || 'Không đi được quân này');
          });
        });
        token.addEventListener('mouseenter', () => {
          hoveredHorseKey = horseKey;
          if (displayRoom) renderBoard3D4P(displayRoom);
        });
        token.addEventListener('mouseleave', () => {
          if (hoveredHorseKey === horseKey) {
            hoveredHorseKey = null;
            if (displayRoom) renderBoard3D4P(displayRoom);
          }
        });
        layer.appendChild(token);
      }

      const midHop = isHorseMidHop(player, horse);
      token.classList.toggle('hopping', midHop);

      const prog = getEffectiveProgress(player, horse);
      const isInStable = prog === -1;
      const baseSize = isMobile
        ? (isInStable ? 13.8 : 14.6)
        : (isInStable ? 12.6 : 13.0);
      // Trên điện thoại bàn cờ phẳng 2D nên quân cờ to rõ đồng đều cả trên lẫn dưới; trên desktop giữ phối cảnh 3D
      const depthScale = isMobile ? 1 : (0.95 + 0.12 * (coords.top / 100));
      const sizePct = +(baseSize * depthScale).toFixed(2);
      token.style.width = `${sizePct}%`;
      token.style.height = `${sizePct}%`;
      token.style.left = `${coords.left + ox}%`;
      token.style.top = `${coords.top + oy}%`;

      const isSelectable = player.id === playerId && selectableMap.has(horse.id);
      token.style.zIndex = Math.round(coords.top) + (isSelectable ? 60 : 12);
      token.classList.toggle('selectable', isSelectable);
      token.dataset.selectable = isSelectable ? '1' : '0';

      const localFallback = player.id === playerId ? selectedHorseSkins[horse.id] : 'default';
      const horseSkin = horse.skin || player.horseSkins?.[horse.id] || localFallback || 'default';
      const isThisHorseHopping = Boolean(activeHopAnim && activeHopAnim.playerId === player.id && activeHopAnim.horseId === horse.id);

      // Animated horse sprite state (both Tết default & Greek skins use 6-frame hop spritesheet!)
      const spriteState = isThisHorseHopping ? 'hop' : 'idle';

      const desiredFacing = getHorseDesiredFacing(room, player, horse, prog);
      // Hướng mặt gốc trong file PNG: default, ares, hades nhìn sang phải ('right'); các skin Hy Lạp & Tam Quốc còn lại nhìn sang trái ('left')
      const naturalFacing = (horseSkin === 'default' || horseSkin === 'ares' || horseSkin === 'hades') ? 'right' : 'left';
      const flipX = desiredFacing !== naturalFacing ? -1 : 1;
      const skinMeta = Art.getSkinMeta(horseSkin);
      const vScale = skinMeta.visualScale || 1;
      const footShift = skinMeta.footOffsetPct || 0;
      const spriteTransform = `translateY(${footShift}%) scale(${(flipX * vScale).toFixed(3)}, ${vScale.toFixed(3)})`;

      const isActiveWaitTurn = room.status === 'playing' && room.currentTurnPlayerId === player.id && room.turnPhase === 'roll';
      const isHovered = hoveredHorseKey === horseKey;
      const animType = isThisHorseHopping
        ? 'hop'
        : ((isSelectable || isHovered) ? 'idle_selected' : (isActiveWaitTurn ? 'idle_wait' : 'idle'));
      const visualSig = `${horseSkin}|${spriteState}|${animType}|${isSelectable ? 1 : 0}|${flipX}|${vScale}`;

      if (token.dataset.visualSig !== visualSig) {
        token.dataset.visualSig = visualSig;
        const greekSheet = (spriteState === 'idle' || spriteState === 'hop')
          ? Art.getGreekAnimSheet(player, horseSkin, animType)
          : null;

        let horseVisualHTML = '';
        if (greekSheet) {
          horseVisualHTML = `
            <div class="horse-sprite-clip" style="transform:${spriteTransform};">
              <img class="horse-sprite-sheet" src="${greekSheet.src}" alt="Ngựa"
                style="width:${greekSheet.frames * 100}%;animation:sheetPlay ${greekSheet.duration}s steps(${greekSheet.frames}, end) infinite;" />
            </div>
          `;
        } else {
          horseVisualHTML = `<img class="piece-horse-img" src="${Art.getHorseImgSrc(player, spriteState, horseSkin)}" alt="Ngựa" style="transform:${spriteTransform};" />`;
        }

        token.innerHTML = `
          ${isSelectable ? '<img class="piece-highlight-mai" src="/assets/tet/board/vfx_highlight_mai.webp" alt="" />' : ''}
          <span class="piece-foot-shadow"></span>
          ${horseVisualHTML}
        `;
      }
    }

    // Dọn các quân ngựa không còn thuộc phòng hiện tại (khi đổi phòng / chơi lại)
    existingTokens.forEach((el, k) => {
      if (!activeKeys.has(k)) el.remove();
    });
  }

  function renderBoard(room) {
    const frame = document.getElementById('board-frame');
    const board3d4p = document.getElementById('board-3d-4p');
    const boardStage = document.getElementById('board-stage');
    const isClassic4 = room.boardConfig.mode === 'classic4';

    frame.classList.toggle('mode-3d-4p', isClassic4);
    board3d4p.classList.toggle('hidden', !isClassic4);
    boardStage.classList.toggle('hidden', isClassic4);

    if (isClassic4) {
      renderBoard3D4P(room);
      return;
    }

    const svg = document.getElementById('board-svg');
    svg.setAttribute('viewBox', isMobileBoardView() ? '12 12 616 616' : '0 0 640 640');
    svg.innerHTML = '';

    const defs = svgEl('defs', {}, svg);
    const filter = svgEl('filter', { id: 'shadow', x: '-30%', y: '-30%', width: '160%', height: '160%' }, defs);
    svgEl('feDropShadow', { dx: '0', dy: '2.5', stdDeviation: '2', 'flood-color': '#3A1C0A', 'flood-opacity': '0.35' }, filter);

    drawOctagonPicnicBase(svg, room);
    drawAllChibiHorses(svg, room);
  }

  function drawOctagonPicnicBase(svg, room) {
    const cx = 320, cy = 320;
    const safeSet = new Set(room.boardConfig.safeTiles);

    // Warm wooden picnic table ring
    svgEl('rect', { x: 0, y: 0, width: 640, height: 640, fill: '#FFFBF0' }, svg);
    svgEl('circle', { cx, cy, r: 228, fill: 'none', stroke: '#E8D2B0', 'stroke-width': 30 }, svg);
    svgEl('circle', { cx, cy, r: 243, fill: 'none', stroke: '#864C1D', 'stroke-width': 2, opacity: '0.45' }, svg);
    svgEl('circle', { cx, cy, r: 213, fill: 'none', stroke: '#864C1D', 'stroke-width': 2, opacity: '0.45' }, svg);

    const slotColors = [
      { color: '#E44D4D', light: '#FDE0E0', dark: '#A62525' },
      { color: '#F97316', light: '#FFEDD5', dark: '#9A3412' },
      { color: '#F5C22E', light: '#FFF5CC', dark: '#B37D00' },
      { color: '#43A854', light: '#DCF5DF', dark: '#206B2E' },
      { color: '#06B6D4', light: '#CFFAFE', dark: '#155E75' },
      { color: '#4493E6', light: '#DCEEFF', dark: '#2260A8' },
      { color: '#8B5CF6', light: '#EDE9FE', dark: '#5B21B6' },
      { color: '#EC4899', light: '#FCE7F3', dark: '#9D174D' },
    ];

    for (let s = 0; s < 8; s++) {
      const pl = room.players.find((p) => p.slot === s);
      const pal = pl ? pl.meta : slotColors[s];
      const spokeAngle = ((s * 7) / 56) * Math.PI * 2 - Math.PI / 2;

      const x1 = cx + Math.cos(spokeAngle) * 188;
      const y1 = cy + Math.sin(spokeAngle) * 188;
      const x2 = cx + Math.cos(spokeAngle) * 66;
      const y2 = cy + Math.sin(spokeAngle) * 66;
      svgEl('line', { x1, y1, x2, y2, stroke: pal.light, 'stroke-width': 24, 'stroke-linecap': 'round', opacity: pl ? '1' : '0.45' }, svg);
      svgEl('line', { x1, y1, x2, y2, stroke: '#522E14', 'stroke-width': 1.5, opacity: '0.25' }, svg);

      for (let step = 0; step < 5; step++) {
        const pt = getOctagonHomeXY(s, step);
        svgEl('circle', {
          cx: pt.x, cy: pt.y, r: 12.5,
          fill: pal.color, stroke: '#522E14', 'stroke-width': 2.2,
          opacity: pl ? '1' : '0.45',
        }, svg);
        const num = svgEl('text', {
          x: pt.x, y: pt.y + 4.5, 'text-anchor': 'middle', 'font-size': '12', 'font-weight': '900',
          fill: '#FFFFFF',
        }, svg);
        num.textContent = step + 1;
      }

      // Wooden Chibi Stable Pod outside ring
      const stableAngle = ((s * 7 + 3.5) / 56) * Math.PI * 2 - Math.PI / 2;
      const stX = cx + Math.cos(stableAngle) * 282;
      const stY = cy + Math.sin(stableAngle) * 282;
      const isTurn = pl && pl.id === room.currentTurnPlayerId;

      const stG = svgEl('g', { transform: `translate(${stX}, ${stY})`, opacity: pl ? '1' : '0.4' }, svg);
      const stMeta = Art.getStableMeta(pl?.stableSkin || 'default');
      const isCustomStable = stMeta.id !== 'default';
      svgEl('rect', {
        x: -44, y: -26, width: 88, height: 52, rx: 14,
        fill: isCustomStable ? '#FFF6D6' : pal.light,
        stroke: isTurn ? '#F59E0B' : (isCustomStable ? '#D49B35' : '#522E14'),
        'stroke-width': isTurn ? 4 : (isCustomStable ? 3.4 : 2.8),
      }, stG);
      // Colored top bar
      svgEl('rect', { x: -42, y: -24, width: 84, height: 15, rx: 8, fill: pal.color }, stG);
      const nm = svgEl('text', {
        x: 0, y: -13, 'text-anchor': 'middle', 'font-size': '10.5', 'font-weight': '900', fill: '#FFFFFF',
      }, stG);
      const crest = stMeta.crest || '';
      const rawName = pl ? pl.name.slice(0, crest ? 6 : 8) : `Trống #${s + 1}`;
      nm.textContent = crest ? `${crest} ${rawName}` : rawName;
    }

    // 56 Outer Track Tiles
    for (let i = 0; i < 56; i++) {
      const pt = getOctagonTrackXY(i);
      const isStart = i % 7 === 0;
      const isSafe = room.settings.safeZones && safeSet.has(i);
      const pal = slotColors[Math.floor(i / 7)];

      svgEl('circle', {
        cx: pt.x, cy: pt.y, r: isStart ? 13 : 11.5,
        fill: isStart ? pal.color : (isSafe ? '#FFF3C4' : '#FFFDF5'),
        stroke: '#522E14', 'stroke-width': isStart ? 2.4 : 1.7,
      }, svg);

      if (isStart) {
        const st = svgEl('text', { x: pt.x, y: pt.y + 3.5, 'text-anchor': 'middle', 'font-size': '9', fill: '#FFF', 'font-weight': '900' }, svg);
        st.textContent = 'XP';
      } else if (isSafe) {
        const st = svgEl('text', { x: pt.x, y: pt.y + 4, 'text-anchor': 'middle', 'font-size': '11', fill: '#D97706', 'font-weight': '900' }, svg);
        st.textContent = '☆';
      }
    }

    // Center Picnic Trophy Hub
    svgEl('circle', { cx, cy, r: 44, fill: '#FFE77A', stroke: '#522E14', 'stroke-width': 3.5, filter: 'url(#shadow)' }, svg);
    svgEl('circle', { cx, cy, r: 34, fill: '#FFFBF0', stroke: '#D97E0A', 'stroke-width': 2 }, svg);
    const cr = svgEl('text', { x: cx, y: cy + 8, 'text-anchor': 'middle', 'font-size': '26' }, svg);
    cr.textContent = '🏆';
    const sub = svgEl('text', { x: cx, y: cy + 25, 'text-anchor': 'middle', 'font-size': '10', 'font-weight': '900', fill: '#522E14' }, svg);
    sub.textContent = 'ĐÍCH';
  }

  function drawClassicPicnicBase(svg, room) {
    const safeSet = new Set(room.boardConfig.safeTiles);
    const fallbackPal = [
      { color: '#E44D4D', light: '#FDE0E0', dark: '#A62525', arrow: '➔' },
      { color: '#43A854', light: '#DCF5DF', dark: '#206B2E', arrow: '⬇' },
      { color: '#4493E6', light: '#DCEEFF', dark: '#2260A8', arrow: '⬅' },
      { color: '#F5C22E', light: '#FFF5CC', dark: '#B37D00', arrow: '⬆' },
    ];

    svgEl('rect', { x: 0, y: 0, width: 640, height: 640, fill: '#FFFBF0' }, svg);

    // 4 Solid Colored Corner Yards + Cream Inner Square + 4 Slots + Mini Wooden Barn
    CLASSIC_CORNERS.forEach((c, slot) => {
      const pl = room.players.find((p) => p.slot === slot);
      const pal = pl ? { ...pl.meta, arrow: fallbackPal[slot].arrow } : fallbackPal[slot];
      const tl = gridToXY(c.gx, c.gy);
      const sz = tl.cell * 6;
      const bx = tl.x - tl.cell / 2;
      const by = tl.y - tl.cell / 2;
      const isTurn = pl && pl.id === room.currentTurnPlayerId;

      svgEl('rect', {
        x: bx, y: by, width: sz, height: sz, rx: 10,
        fill: pal.color, stroke: isTurn ? '#FFE77A' : '#522E14', 'stroke-width': isTurn ? 5 : 2.8,
        opacity: pl ? '1' : '0.45',
      }, svg);
      svgEl('rect', {
        x: bx + 18, y: by + 22, width: sz - 36, height: sz - 40, rx: 16,
        fill: pal.light, stroke: '#FFFFFF', 'stroke-width': 3,
      }, svg);

      // 4 yard slot circles
      const offsets = [[-36, -24], [36, -24], [-36, 30], [36, 30]];
      offsets.forEach(([ox, oy]) => {
        svgEl('circle', {
          cx: bx + sz / 2 + ox, cy: by + sz / 2 + 4 + oy, r: 18,
          fill: pal.color, opacity: '0.28', stroke: '#522E14', 'stroke-width': 2,
        }, svg);
      });

      // Mini Wooden Barn SVG embedded in corner
      const barnG = svgEl('g', {
        transform: `translate(${bx + c.barnOff[0] * tl.cell}, ${by + c.barnOff[1] * tl.cell})`,
      }, svg);
      const barnWrap = svgEl('g', {}, barnG);
      barnWrap.innerHTML = `<svg width="48" height="48" viewBox="0 0 64 64">${Art.getMiniBarnSVG(pal.color, pal.dark).replace(/<\/?svg[^>]*>/g, '')}</svg>`;

      const title = svgEl('text', {
        x: bx + sz / 2, y: by + 16, 'text-anchor': 'middle', 'font-size': '12', 'font-weight': '900', fill: '#FFFFFF',
      }, svg);
      title.textContent = pl ? pl.name : `Trống #${slot + 1}`;
    });

    // 52 Outer Track Tiles
    const startSlotByTile = { 41: 0, 2: 1, 15: 2, 28: 3 };
    CLASSIC_PATH.forEach(([gx, gy], idx) => {
      const pt = gridToXY(gx, gy);
      const startSlot = startSlotByTile[idx];
      const isSafe = room.settings.safeZones && safeSet.has(idx);
      const pal = startSlot !== undefined ? fallbackPal[startSlot] : null;

      svgEl('rect', {
        x: pt.x - pt.cell * 0.47, y: pt.y - pt.cell * 0.47,
        width: pt.cell * 0.94, height: pt.cell * 0.94, rx: 6,
        fill: pal ? pal.color : (isSafe ? '#FFF3C4' : '#FFFDF5'),
        stroke: '#522E14', 'stroke-width': pal ? 2.2 : 1.2,
      }, svg);

      if (pal) {
        const st = svgEl('text', { x: pt.x, y: pt.y + 4, 'text-anchor': 'middle', 'font-size': '11', fill: '#FFF', 'font-weight': '900' }, svg);
        st.textContent = 'XP';
      } else if (isSafe) {
        const st = svgEl('text', { x: pt.x, y: pt.y + 5, 'text-anchor': 'middle', 'font-size': '13', fill: '#D97706', 'font-weight': '900' }, svg);
        st.textContent = '☆';
      }
    });

    // 4 Numbered Home Ladders
    CLASSIC_LADDERS.forEach((cells, slot) => {
      const pal = fallbackPal[slot];
      cells.forEach(([gx, gy], sIdx) => {
        const pt = gridToXY(gx, gy);
        svgEl('rect', {
          x: pt.x - pt.cell * 0.46, y: pt.y - pt.cell * 0.46,
          width: pt.cell * 0.92, height: pt.cell * 0.92, rx: 6,
          fill: pal.color, stroke: '#522E14', 'stroke-width': 1.6,
        }, svg);
        const n = svgEl('text', { x: pt.x, y: pt.y + 5, 'text-anchor': 'middle', 'font-size': '14', 'font-weight': '900', fill: '#FFFFFF' }, svg);
        n.textContent = sIdx + 1;
      });
    });

    // Center 4-Color Trophy Square
    const cPt = gridToXY(7, 7);
    const r = cPt.cell * 0.62;
    svgEl('rect', { x: cPt.x - r, y: cPt.y - r, width: r * 2, height: r * 2, rx: 8, fill: '#FFE77A', stroke: '#522E14', 'stroke-width': 2.6 }, svg);
    const cr = svgEl('text', { x: cPt.x, y: cPt.y + 8, 'text-anchor': 'middle', 'font-size': '22' }, svg);
    cr.textContent = '🏆';
  }

  function drawAllChibiHorses(svg, room) {
    const isMyMovePhase = room.status === 'playing' && room.currentTurnPlayerId === playerId && room.turnPhase === 'move';
    const selectableIds = new Set(isMyMovePhase ? room.validMoves.map((m) => m.horseId) : []);

    const posBuckets = new Map();
    const renderList = [];

    for (const p of room.players) {
      for (const h of p.horses) {
        const pt = getHorseXY(room, p, h);
        const key = `${Math.round(pt.x / 6)}_${Math.round(pt.y / 6)}`;
        const count = posBuckets.get(key) || 0;
        posBuckets.set(key, count + 1);
        renderList.push({ player: p, horse: h, pt, stackIdx: count, key });
      }
    }

    renderList.sort((a, b) => {
      const aSel = a.player.id === playerId && selectableIds.has(a.horse.id) ? 1 : 0;
      const bSel = b.player.id === playerId && selectableIds.has(b.horse.id) ? 1 : 0;
      return aSel - bSel;
    });

    const layer = svgEl('g', { id: 'horses-layer' }, svg);

    for (const item of renderList) {
      const { player, horse, pt, stackIdx, key } = item;
      const totalAtKey = posBuckets.get(key);
      let ox = 0, oy = 0;
      if (totalAtKey > 1) {
        const angle = (stackIdx / totalAtKey) * Math.PI * 2;
        ox = Math.cos(angle) * 8;
        oy = Math.sin(angle) * 8;
      }

      const prog = getEffectiveProgress(player, horse);
      const midHop = isHorseMidHop(player, horse);
      const isSelectable = !activeHopAnim && player.id === playerId && selectableIds.has(horse.id);
      const minWinProg = room.boardConfig.trackLen + room.boardConfig.homeSteps - room.settings.horsesPerPlayer;
      const isFinished = prog >= minWinProg;
      const isOctagon = room.boardConfig.mode === 'octagon8';
      const isMobile = isMobileBoardView();
      const size = isFinished
        ? (isMobile ? 56 : 52)
        : prog === -1
          ? (isOctagon ? (isMobile ? 56 : 52) : 74)
          : (isOctagon ? (isMobile ? 78 : 72) : 82);

      // Elliptical ground contact shadow pinned to tile floor (shrinks subtly mid-hop!)
      svgEl('ellipse', {
        cx: pt.x + ox,
        cy: pt.y + oy + size * 0.11,
        rx: +(size * 0.28 * (midHop ? 0.74 : 1)).toFixed(1),
        ry: +(size * 0.10 * (midHop ? 0.74 : 1)).toFixed(1),
        fill: midHop ? 'rgba(28, 10, 2, 0.24)' : 'rgba(28, 10, 2, 0.40)',
      }, layer);

      const g = svgEl('g', {
        class: `horse-token ${isSelectable ? 'horse-selectable' : ''}`,
        transform: `translate(${pt.x + ox}, ${pt.y + oy - (midHop ? 16 : 0)}) scale(${midHop ? 1.15 : 1})`,
        filter: 'url(#shadow)',
      }, layer);

      if (isSelectable) {
        svgEl('circle', {
          cx: 0, cy: 2, r: size * 0.46,
          fill: 'rgba(255, 224, 102, 0.55)',
          stroke: '#FF8800',
          class: 'pulse-ring',
        }, g);
      }

      // Render large crisp PNG Horse sprite (with per-horse Tam Quốc/Greek/Tết skin & equalized visual scale)
      const localOctFallback = player.id === playerId ? selectedHorseSkins[horse.id] : 'default';
      const octSkin = horse.skin || player.horseSkins?.[horse.id] || localOctFallback || 'default';
      const octMeta = Art.getSkinMeta(octSkin);
      const octScale = octMeta.visualScale || 1;
      const octFoot = (octMeta.footOffsetPct || 0) / 100;
      const drawSize = +(size * octScale).toFixed(1);
      svgEl('image', {
        href: Art.getHorseImgSrc(player, midHop ? 'hopping' : 'idle', octSkin),
        x: -drawSize / 2,
        y: -drawSize * (0.64 - octFoot * 0.6),
        width: drawSize,
        height: drawSize,
        preserveAspectRatio: 'xMidYMid meet',
      }, g);

      if (isSelectable) {
        g.addEventListener('click', () => {
          if (isAnimBusy || activeHopAnim) return;
          socket.emit('game:move', { roomCode: room.code, playerId, horseId: horse.id }, (res) => {
            if (!res?.ok) showToast(res?.error || 'Không đi được quân này');
          });
        });
      }
    }
  }

  // ==================== IN-GAME HUD, PORTRAIT CARDS & CHAT ====================
  function renderGameUI(room, refreshChat = true) {
    document.getElementById('signboard-title').textContent = `CỜ CÁ NGỰA • ${room.settings.maxPlayers} NGƯỜI`;
    document.getElementById('game-room-code').textContent = room.code;

    const currentP = room.players[room.turnIndex];
    const turnPill = document.getElementById('turn-pill');
    if (currentP) {
      turnPill.style.background = currentP.meta.color;
      turnPill.textContent = currentP.id === playerId ? '⭐ LƯỢT BẠN' : `Lượt: ${currentP.name}`;
    }

    const isMyTurn = room.status === 'playing' && room.currentTurnPlayerId === playerId;
    const hintEl = document.getElementById('action-hint');
    if (!isAnimBusy && !activeHopAnim && isMyTurn && room.turnPhase === 'move') {
      hintEl.textContent = `👆 Chọn ${room.validMoves.length} ngựa đang nhún!`;
      hintEl.classList.remove('hidden');
    } else {
      hintEl.classList.add('hidden');
    }

    // Center-Screen Dice Overlay ONLY updates when no dice/hop animation is running!
    updateDiceOverlay(room);

    // Corner Wooden Chibi Portrait Cards (placed at exact board corners!)
    renderCornerPortraits(room);

    // Logs
    const logFeed = document.getElementById('game-log-feed');
    logFeed.innerHTML = room.logs.map((l) => `<div class="log-item">${l.html}</div>`).join('');

    if (refreshChat) renderChatFeed('game-chat-feed', room);
    renderBoard(room);

    // Victory Modal
    if (!isAnimBusy && !activeHopAnim && room.status === 'finished' && room.winnerId && victoryShownForWinner !== room.winnerId) {
      victoryShownForWinner = room.winnerId;
      const winner = room.players.find((p) => p.id === room.winnerId);
      document.getElementById('victory-title').textContent = `${winner?.name || 'Người chơi'} CHIẾN THẮNG!`;
      document.getElementById('victory-sub').textContent = `Cả ${room.settings.horsesPerPlayer} chiến mã Chibi đã về đích thành công!`;
      document.getElementById('btn-rematch').classList.toggle('hidden', room.hostId !== playerId);
      document.getElementById('victory-modal').classList.remove('hidden');
      if (room.winnerId === playerId) {
        window.SFX.win();
      } else {
        window.SFX.defeat();
      }
    }
  }

  // ==================== CENTER-SCREEN DICE OVERLAY (STRICT SEQUENTIAL) ====================
  let lastTurnStartKey = '';
  function updateDiceOverlay(room) {
    if (!room || isAnimBusy || activeHopAnim) return;
    const overlay = document.getElementById('dice-center-overlay');
    const titleEl = document.getElementById('dice-overlay-title');
    const btnRoll = document.getElementById('btn-roll');
    const die1 = document.getElementById('die-1');
    const die2 = document.getElementById('die-2');

    die2.classList.toggle('hidden', room.settings.diceCount === 1);

    const isMyRollPhase = room.status === 'playing' && room.currentTurnPlayerId === playerId && room.turnPhase === 'roll';
    if (isMyRollPhase) {
      const turnKey = `${room.code}_${room.turnIndex}_${room.turnDeadline || ''}`;
      if (turnKey !== lastTurnStartKey) {
        lastTurnStartKey = turnKey;
        window.SFX.turnStart();
      }
      overlay.classList.remove('hidden', 'fade-out', 'passive-mode');
      titleEl.textContent = '⭐ TỚI LƯỢT BẠN!';
      btnRoll.classList.remove('hidden');
      btnRoll.disabled = false;
      renderDice3D(die1, room.lastDice[0] || 6);
      if (room.settings.diceCount === 2) renderDice3D(die2, room.lastDice[1] || 1);
    } else {
      overlay.classList.add('hidden');
      overlay.classList.remove('fade-out');
    }
  }

  async function playCenterDiceRollAsync(rollerId, dice) {
    const overlay = document.getElementById('dice-center-overlay');
    const titleEl = document.getElementById('dice-overlay-title');
    const btnRoll = document.getElementById('btn-roll');
    const d1 = document.getElementById('die-1');
    const d2 = document.getElementById('die-2');

    const roller = currentRoom?.players?.find((p) => p.id === rollerId);
    const isMe = rollerId === playerId;
    const rollerName = isMe ? 'Bạn' : (roller?.name || 'Đối thủ');

    overlay.classList.remove('hidden', 'fade-out');
    overlay.classList.add('passive-mode');
    btnRoll.classList.add('hidden');
    btnRoll.disabled = true;
    d2.classList.toggle('hidden', dice.length < 2);

    d1.classList.remove('dice-land', 'dice-bonus-glow');
    d2.classList.remove('dice-land', 'dice-bonus-glow');
    d1.classList.add('rolling');
    if (dice.length > 1) d2.classList.add('rolling');

    titleEl.textContent = `🎲 ${rollerName} đang lắc xúc xắc...`;
    window.SFX.dice();

    const delays = [65, 70, 75, 85, 95, 110, 130, 155, 190];
    for (let i = 0; i < delays.length; i++) {
      renderDice3D(d1, (i % 6) + 1, true);
      if (dice.length > 1) renderDice3D(d2, ((i + 3) % 6) + 1, true);
      await new Promise((r) => setTimeout(r, delays[i]));
    }

    d1.classList.remove('rolling');
    d2.classList.remove('rolling');
    renderDice3D(d1, dice[0] || 6, false);
    if (dice.length > 1) renderDice3D(d2, dice[1] || 1, false);

    const isBonus = dice.length === 1
      ? (dice[0] === 1 || dice[0] === 6)
      : (dice[0] === dice[1] || (dice[0] === 1 && dice[1] === 6) || (dice[0] === 6 && dice[1] === 1));

    window.SFX.diceLand();
    if (isBonus) window.SFX.diceSix();

    void d1.offsetWidth;
    d1.classList.add('dice-land');
    if (dice.length > 1) d2.classList.add('dice-land');
    if (isBonus) {
      d1.classList.add('dice-bonus-glow');
      if (dice.length > 1) d2.classList.add('dice-bonus-glow');
    }

    const total = dice.reduce((a, b) => a + b, 0);
    titleEl.textContent = dice.length > 1
      ? `🎯 ${rollerName} ra ${dice[0]} + ${dice[1]} = ${total}${isBonus ? ' ✨' : '!'}`
      : `🎯 ${rollerName} ra ${total}${isBonus ? ' ✨' : '!'}`;

    await new Promise((r) => setTimeout(r, 850));

    overlay.classList.add('fade-out');
    await new Promise((r) => setTimeout(r, 360));
    overlay.classList.add('hidden');
    overlay.classList.remove('fade-out', 'passive-mode');
    d1.classList.remove('dice-land', 'dice-bonus-glow');
    d2.classList.remove('dice-land', 'dice-bonus-glow');
  }

  // ==================== STEP-BY-STEP HORSE HOP ANIMATION ====================
  async function runStepByStepHopAsync(res) {
    const boardRoom = displayRoom || currentRoom;
    if (!boardRoom) return;
    // Ensure dice popup is completely hidden while horse hops
    const overlay = document.getElementById('dice-center-overlay');
    if (overlay) overlay.classList.add('hidden');

    const steps = [];
    if (res.fromProgress === -1) {
      steps.push(0);
    } else {
      for (let p = res.fromProgress + 1; p <= res.toProgress; p++) {
        steps.push(p);
      }
    }

    activeHopAnim = {
      playerId: res.playerId,
      horseId: res.horseId,
      currentProgress: res.fromProgress,
      isMidHop: false,
      hopFrame: 0,
    };

    const moverPlayer = (displayRoom || currentRoom)?.players?.find((p) => p.id === res.playerId);
    const moverHorseObj = moverPlayer?.horses?.find((h) => h.id === res.horseId);
    const moverLocalFallback = res.playerId === playerId ? selectedHorseSkins[res.horseId] : 'default';
    const moverSkin = moverHorseObj?.skin || moverPlayer?.horseSkins?.[res.horseId] || moverLocalFallback || 'default';

    for (let i = 0; i < steps.length; i++) {
      if (!displayRoom) break;
      activeHopAnim.currentProgress = steps[i];
      activeHopAnim.isMidHop = true;
      activeHopAnim.hopFrame = i;
      if (res.fromProgress === -1 && i === 0) {
        window.SFX.exitYard(moverSkin);
      } else {
        window.SFX.hop(i, moverSkin);
      }
      renderBoard(displayRoom);
      await new Promise((r) => setTimeout(r, 110));

      if (!displayRoom || !activeHopAnim) break;
      activeHopAnim.isMidHop = false;
      renderBoard(displayRoom);
      await new Promise((r) => setTimeout(r, 85));
    }

    // Commit this move onto displayRoom so the horse stays cleanly at toProgress for any queued next move!
    if (displayRoom) {
      const mover = displayRoom.players.find((p) => p.id === res.playerId);
      const movedHorse = mover?.horses?.find((h) => h.id === res.horseId);
      if (movedHorse) movedHorse.progress = res.toProgress;
      if (res.kicked && res.kicked.length > 0) {
        res.kicked.forEach((k) => {
          const vp = displayRoom.players.find((p) => p.id === k.victimId);
          const vh = vp?.horses?.find((h) => h.id === k.horseId);
          if (vh) vh.progress = -1;
        });
      }
    }

    activeHopAnim = null;
    if (displayRoom) renderBoard(displayRoom);

    if (res.kicked && res.kicked.length > 0) {
      triggerKickFX(res.kicked, moverSkin);
      setPlayerBubble(res.playerId, 'Đá đẹp! 💥');
      res.kicked.forEach((k) => setPlayerBubble(k.victimId, 'Huhu! 😭'));
      // Chờ popup Ngựa bị đá + banner (1550ms) ẩn hẳn rồi mới mở action/popup tiếp theo
      await new Promise((r) => setTimeout(r, 1600));
    } else if (res.finishedHorse) {
      window.SFX.finish(moverSkin);
      triggerGoalSkinVFX(moverSkin);
      setPlayerBubble(res.playerId, 'Về đích! 🏁');
      await new Promise((r) => setTimeout(r, 900));
    } else {
      await new Promise((r) => setTimeout(r, 220));
    }
  }

  function buildPortraitCardHTML(p, room, side, isCompact) {
    const isActive = p.id === room.currentTurnPlayerId && room.status === 'playing';
    const badgeClass = side === 'left' ? 'badge-left' : 'badge-right';
    const bubbleClass = side === 'left' ? 'bubble-right' : 'bubble-left';
    const bubble = playerBubbles.get(p.id);
    const activeLabel = p.id === playerId ? '⭐ LƯỢT BẠN' : '🎲 ĐANG ĐI';

    return `
      <div class="portrait-wrap ${isActive ? 'is-active' : ''}">
        <div class="portrait-card ${isCompact ? 'compact-8p' : ''} ${isActive ? 'active-turn' : ''}">
          <div class="portrait-badge ${badgeClass}" style="background:${p.meta.color}">${p.slot + 1}</div>
          ${isActive ? `<div class="active-turn-tag">${activeLabel}</div>` : ''}
          ${bubble ? `<div class="speech-bubble ${bubbleClass}">${escapeHtml(bubble.text)}</div>` : ''}
          <div class="portrait-inner">
            ${resolveAvatarSVG(p.avatar, p.slot)}
            <div class="portrait-name-tag">${escapeHtml(p.name)} ${p.isBot ? '🤖' : ''}</div>
          </div>
          <div class="portrait-meta">
            <div class="portrait-mobile-name">${escapeHtml(p.name)}${p.isBot ? ' 🤖' : ''}</div>
            <div class="coin-pill">
              <span>🏁${p.finishedCount}/${room.settings.horsesPerPlayer}</span>
              <span style="opacity:0.85;">• 🪙${(p.coins || 1000).toLocaleString('en-US')}</span>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function renderCornerPortraits(room) {
    const qTL = document.getElementById('corner-quad-tl');
    const qTR = document.getElementById('corner-quad-tr');
    const qBL = document.getElementById('corner-quad-bl');
    const qBR = document.getElementById('corner-quad-br');
    if (!qTL || !qTR || !qBL || !qBR) return;

    const isOctagon = room.boardConfig.mode === 'octagon8';
    const isCompact = room.players.length > 4 || isOctagon;
    document.querySelector('.arena-main')?.classList.toggle('is-8p', isCompact);

    // Map each quadrant directly to its adjacent corner on the board
    const tlSlots = isOctagon ? [7, 6] : [0];
    const trSlots = isOctagon ? [0, 1] : [1];
    const blSlots = isOctagon ? [5, 4] : [3];
    const brSlots = isOctagon ? [2, 3] : [2];

    const renderQuad = (slots, side) => slots
      .map((s) => room.players.find((p) => p.slot === s))
      .filter(Boolean)
      .map((p) => buildPortraitCardHTML(p, room, side, isCompact))
      .join('');

    qTL.innerHTML = renderQuad(tlSlots, 'left');
    qTR.innerHTML = renderQuad(trSlots, 'right');
    qBL.innerHTML = renderQuad(blSlots, 'left');
    qBR.innerHTML = renderQuad(brSlots, 'right');
  }

  function setPlayerBubble(pId, text) {
    const prev = playerBubbles.get(pId);
    if (prev?.timer) clearTimeout(prev.timer);
    const timer = setTimeout(() => {
      playerBubbles.delete(pId);
      if (currentRoom && currentRoom.status !== 'lobby') {
        renderCornerPortraits(currentRoom);
      }
    }, 3800);
    playerBubbles.set(pId, { text, timer });
    if (currentRoom && currentRoom.status !== 'lobby') {
      renderCornerPortraits(currentRoom);
    }
  }

  function renderChatFeed(feedId, room) {
    const feed = document.getElementById(feedId);
    if (!feed) return;
    feed.innerHTML = (room.chat || []).map((m) => {
      const isMe = m.playerId === playerId;
      const pl = room.players.find((p) => p.id === m.playerId);
      const color = pl?.meta?.color || '#C25E00';
      return `
        <div class="chat-msg ${isMe ? 'me' : ''}">
          <div class="chat-mini-pic">${resolveAvatarSVG(m.avatar, m.slot || 0)}</div>
          <div class="chat-bubble">
            <div style="font-size:11px;margin-bottom:2px;">
              <strong style="color:${color}">${escapeHtml(m.name)}</strong>
              <span style="color:var(--muted);font-size:10px;margin-left:4px;">${formatTime(m.time)}</span>
            </div>
            <div>${escapeHtml(m.text)}</div>
          </div>
        </div>
      `;
    }).join('');
    feed.scrollTop = feed.scrollHeight;
  }

  function showFloatingBubble(name, text, color = '#522E14') {
    const layer = document.getElementById('emote-layer');
    if (!layer) return;
    const bubble = document.createElement('div');
    bubble.className = 'floating-bubble';
    bubble.style.borderColor = color;
    bubble.style.left = `${22 + Math.random() * 56}%`;
    bubble.style.top = `${26 + Math.random() * 40}%`;
    bubble.innerHTML = `<strong style="color:${color}">${escapeHtml(name)}:</strong><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(text)}</span>`;
    layer.appendChild(bubble);
    setTimeout(() => bubble.remove(), 1800);
  }

  function triggerGoalSkinVFX(skinId) {
    if (!skinId || skinId === 'default') return;
    const vfxSrc = Art.getSkinMeta(skinId)?.goalVfx;
    if (!vfxSrc) return;
    const layer = document.getElementById('emote-layer');
    if (!layer) return;
    const vfx = document.createElement('img');
    vfx.className = 'goal-skin-vfx';
    vfx.src = vfxSrc;
    vfx.alt = '';
    layer.appendChild(vfx);
    setTimeout(() => vfx.remove(), 1100);
  }

  function triggerKickFX(kickedList = [], attackerSkin = 'default') {
    const frame = document.getElementById('board-frame');
    const banner = document.getElementById('kick-banner');
    const firstVictim = kickedList[0];
    const victimPlayer = firstVictim
      ? (displayRoom || currentRoom)?.players?.find((p) => p.id === firstVictim.victimId)
      : null;
    const victimHorse = victimPlayer?.horses?.find((h) => h.id === firstVictim?.horseId);
    const localKickFallback = victimPlayer?.id === playerId ? selectedHorseSkins[firstVictim?.horseId] : 'default';
    const victimSkin = victimHorse?.skin || victimPlayer?.horseSkins?.[firstVictim?.horseId] || localKickFallback || 'default';
    const victimMeta = Art.getSkinMeta(victimSkin);
    const kickPx = Math.round(96 * (victimMeta.visualScale || 1));
    const kickSizeStyle = `width:${kickPx}px;height:${kickPx}px;`;
    const dizzySheet = victimPlayer ? Art.getGreekAnimSheet(victimPlayer, victimSkin, 'dizzy') : null;
    const kickedImgSrc = victimPlayer
      ? Art.getHorseImgSrc(victimPlayer, 'kicked', victimSkin)
      : '/assets/tet/pieces/horse_red_kicked.webp';
    const kickedVisualHTML = dizzySheet
      ? `<div class="horse-sprite-clip kick-horse-img" style="${kickSizeStyle}">
           <img class="horse-sprite-sheet" src="${dizzySheet.src}" alt="Ngựa bị đá"
             style="width:${dizzySheet.frames * 100}%;animation:sheetPlay ${dizzySheet.duration}s steps(${dizzySheet.frames}, end) infinite;" />
         </div>`
      : `<img class="kick-horse-img" src="${kickedImgSrc}" alt="Ngựa bị đá" style="${kickSizeStyle}" />`;
    const victimLabel = victimPlayer ? `${escapeHtml(victimPlayer.name)} bị đá bay về chuồng!` : 'ĐÁ BAY VỀ CHUỒNG!';

    banner.innerHTML = `
      <div class="kick-horse-stage">
        <img class="kick-impact-bg" src="/assets/tet/board/vfx_impact_burst.webp" alt="" />
        ${kickedVisualHTML}
        <img class="kick-dizzy-stars" src="/assets/tet/board/vfx_stars_dizzy.webp" alt="" />
      </div>
      <div class="kick-banner-text">💥 ${victimLabel}</div>
    `;

    frame.classList.remove('animate-shake');
    banner.classList.remove('hidden');
    void frame.offsetWidth;
    void banner.offsetWidth;
    frame.classList.add('animate-shake');
    window.SFX.kick(attackerSkin);
    setTimeout(() => banner.classList.add('hidden'), 1550);
  }

  function applyRoomState(room) {
    const hasIncomingChat = Array.isArray(room.chat);
    if (!hasIncomingChat && currentRoom && currentRoom.code === room.code && Array.isArray(currentRoom.chat)) {
      room.chat = currentRoom.chat;
    } else if (!hasIncomingChat) {
      room.chat = [];
    }
    currentRoom = room;
    if (room.status === 'lobby') {
      displayRoom = cloneRoom(room);
      animQueue.length = 0;
      activeHopAnim = null;
      isAnimBusy = false;
      victoryShownForWinner = null;
      document.getElementById('victory-modal').classList.add('hidden');
      switchScreen('lobby');
      renderLobby(room);
      return;
    }

    skinModal?.classList.add('hidden');
    switchScreen('game');
    if (!displayRoom || !isAnimBusy) {
      displayRoom = cloneRoom(room);
      renderGameUI(displayRoom, hasIncomingChat);
    } else {
      if (hasIncomingChat) renderChatFeed('game-chat-feed', room);
      const logFeed = document.getElementById('game-log-feed');
      if (logFeed) {
        logFeed.innerHTML = room.logs.map((l) => `<div class="log-item">${l.html}</div>`).join('');
      }
    }
  }

  // ==================== IN-GAME CONTROLS ====================
  document.getElementById('btn-roll').addEventListener('click', () => {
    if (!currentRoom || isAnimBusy || activeHopAnim) return;
    document.getElementById('btn-roll').disabled = true;
    socket.emit('game:roll', { roomCode: currentRoom.code, playerId }, (res) => {
      if (!res?.ok) {
        document.getElementById('btn-roll').disabled = false;
        showToast(res?.error || 'Chưa tung được');
      }
    });
  });

  document.querySelectorAll('.emote-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (!currentRoom) return;
      socket.emit('emote:send', { roomCode: currentRoom.code, playerId, emoji: btn.dataset.emote });
    });
  });

  function handleSendChat(text) {
    if (!currentRoom || !text.trim()) return;
    socket.emit('chat:send', { roomCode: currentRoom.code, playerId, text: text.trim() }, (res) => {
      if (res && !res.ok && res.error) showToast(res.error);
    });
  }

  document.getElementById('game-chat-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const inp = document.getElementById('game-chat-input');
    handleSendChat(inp.value);
    inp.value = '';
  });

  document.getElementById('lobby-chat-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const inp = document.getElementById('lobby-chat-input');
    handleSendChat(inp.value);
    inp.value = '';
  });

  document.querySelectorAll('.quick-chip').forEach((btn) => {
    btn.addEventListener('click', () => handleSendChat(btn.dataset.msg));
  });

  const chatPopover = document.getElementById('chat-popover');
  const logPopover = document.getElementById('log-popover');
  const chatUnreadDot = document.getElementById('chat-unread-dot');

  document.getElementById('btn-toggle-chat').addEventListener('click', () => {
    logPopover.classList.add('hidden');
    chatPopover.classList.toggle('hidden');
    if (!chatPopover.classList.contains('hidden')) {
      chatUnreadDot.classList.add('hidden');
      const feed = document.getElementById('game-chat-feed');
      if (feed) feed.scrollTop = feed.scrollHeight;
    }
  });
  document.getElementById('btn-close-chat').addEventListener('click', () => chatPopover.classList.add('hidden'));

  document.getElementById('btn-toggle-log').addEventListener('click', () => {
    chatPopover.classList.add('hidden');
    logPopover.classList.toggle('hidden');
  });
  document.getElementById('btn-close-log').addEventListener('click', () => logPopover.classList.add('hidden'));

  document.getElementById('btn-rematch').addEventListener('click', () => {
    if (!currentRoom) return;
    socket.emit('room:rematch', { roomCode: currentRoom.code, playerId });
  });
  document.getElementById('btn-close-victory').addEventListener('click', () => {
    document.getElementById('victory-modal').classList.add('hidden');
  });

  // ==================== SOCKET LISTENERS ====================
  socket.on('connect', () => {
    // Tự động kết nối lại vào phòng đang chơi nếu điện thoại vừa chợp tắt màn hình / chuyển mạng
    if (currentRoom?.code) {
      socket.emit('room:join', { ...getPlayerProfile(), roomCode: currentRoom.code }, (res) => {
        if (res?.ok) {
          applyRoomState(res.room);
        } else {
          doLeaveRoom();
          if (res?.error) showToast(res.error);
        }
      });
    }
  });

  socket.on('room:state', (room) => applyRoomState(room));

  socket.on('game:rolled', ({ playerId: rollerId, dice }) => {
    enqueueAnim(() => playCenterDiceRollAsync(rollerId, dice));
  });

  socket.on('game:moved', (res) => {
    enqueueAnim(() => runStepByStepHopAsync(res));
  });

  socket.on('chat:message', (msg) => {
    if (!currentRoom) return;
    currentRoom.chat = currentRoom.chat || [];
    currentRoom.chat.push(msg);
    renderChatFeed('game-chat-feed', currentRoom);
    renderChatFeed('lobby-chat-feed', currentRoom);

    if (currentRoom.status !== 'lobby') {
      setPlayerBubble(msg.playerId, msg.text);
      if (chatPopover.classList.contains('hidden') && msg.playerId !== playerId) {
        chatUnreadDot.classList.remove('hidden');
      }
    }
    if (msg.playerId !== playerId) window.SFX.chat();
  });

  socket.on('emote:event', (ev) => {
    if (!currentRoom) return;
    const pl = currentRoom.players.find((p) => p.id === ev.playerId);
    setPlayerBubble(ev.playerId, ev.emoji);
    showFloatingBubble(ev.name, ev.emoji, pl?.meta?.color || '#522E14');
  });

  let lastTickSec = -1;
  setInterval(() => {
    const pill = document.getElementById('timer-pill');
    if (!pill || !currentRoom || currentRoom.status !== 'playing' || !currentRoom.turnDeadline) return;
    const left = Math.max(0, Math.ceil((currentRoom.turnDeadline - Date.now()) / 1000));
    pill.textContent = `⏱ ${left}s`;
    pill.style.background = left <= 5 ? '#FDE0E0' : '#FFF5D6';
    pill.style.color = left <= 5 ? '#A62525' : '#522E14';
    if (left > 0 && left <= 5 && left !== lastTickSec && currentRoom.currentTurnPlayerId === playerId) {
      lastTickSec = left;
      window.SFX.timerTick();
    } else if (left > 5) {
      lastTickSec = -1;
    }
  }, 250);
})();
