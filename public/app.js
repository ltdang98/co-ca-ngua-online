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
  let selectedHorseSkins = ['default', 'default', 'default', 'default'];
  try {
    const savedSkins = JSON.parse(localStorage.getItem('ccn_horse_skins_v1') || 'null');
    if (Array.isArray(savedSkins)) {
      selectedHorseSkins = [0, 1, 2, 3].map((i) => (validSkinIds.includes(savedSkins[i]) ? savedSkins[i] : 'default'));
    }
  } catch {
    selectedHorseSkins = ['default', 'default', 'default', 'default'];
  }
  let activeSkinHorseIdx = 0;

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

  function switchScreen(name) {
    screenHome.classList.toggle('hidden', name !== 'home');
    screenLobby.classList.toggle('hidden', name !== 'lobby');
    screenGame.classList.toggle('hidden', name !== 'game');
    btnLeave.classList.toggle('hidden', name === 'home');
    document.getElementById('main-topbar').classList.toggle('hidden', name === 'game');
    document.body.classList.toggle('in-room', name !== 'home');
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

  // ==================== TẾT DICE WITH REAL PNG FACES & ROLL FRAMES ====================
  [1, 2, 3, 4, 5, 6].forEach((n) => {
    const a = new Image();
    a.src = `/assets/tet/dice/dice_${n}.png`;
    const b = new Image();
    b.src = `/assets/tet/dice/dice_roll_${n}.png`;
  });

  function renderDice3D(el, val, isRollingFrame = false) {
    const face = Math.max(1, Math.min(6, Number(val) || 1));
    const src = isRollingFrame
      ? `/assets/tet/dice/dice_roll_${face}.png`
      : `/assets/tet/dice/dice_${face}.png`;
    el.innerHTML = `<img src="${src}" alt="Xúc xắc ${face}" />`;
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

  // ==================== PER-HORSE SKIN PICKER (HOME & LOBBY ONLY — LOCKED IN-GAME) ====================
  const skinModal = document.getElementById('skin-modal');

  function getMyPreviewColor() {
    if (currentRoom) {
      const me = currentRoom.players.find((p) => p.id === playerId);
      if (me?.meta?.tetColor) return me.meta.tetColor;
    }
    return 'red';
  }

  function saveAndSyncSkins() {
    localStorage.setItem('ccn_horse_skins_v1', JSON.stringify(selectedHorseSkins));
    selectedHorseSkins.forEach((s) => window.SFX?.preloadSkin?.(s));
    renderSkinMiniStrips();
    renderSkinModal();
    if (currentRoom && currentRoom.status === 'lobby') {
      socket.emit('room:updateSkins', {
        roomCode: currentRoom.code,
        playerId,
        horseSkins: selectedHorseSkins,
      }, (res) => {
        if (res && !res.ok && res.error) showToast(res.error);
      });
    }
  }

  function openSkinModal(horseIdx = 0) {
    if (currentRoom && currentRoom.status !== 'lobby') {
      showToast('🔒 Đang trong ván đấu, không thể đổi skin ngựa!');
      return;
    }
    activeSkinHorseIdx = Math.max(0, Math.min(3, horseIdx));
    renderSkinModal();
    skinModal.classList.remove('hidden');
    window.SFX.popup();
  }

  function renderSkinAnimThumbHTML(skinId, color, sizeClass = 'skin-mini-anim') {
    const sheet = Art.getGreekAnimSheet({ meta: { tetColor: color } }, skinId, 'idle');
    if (sheet) {
      return `
        <div class="horse-sprite-clip ${sizeClass}">
          <img class="horse-sprite-sheet" src="${sheet.src}" alt="${Art.getSkinMeta(skinId).name}"
            style="width:${sheet.frames * 100}%;animation:sheetPlay ${sheet.duration}s steps(${sheet.frames}, end) infinite;" />
        </div>
      `;
    }
    return `<img src="${Art.getSkinPreviewSrc(skinId, color)}" alt="${Art.getSkinMeta(skinId).name}" />`;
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
        return `
          <button type="button" class="skin-mini-chip" data-horse-idx="${idx}" title="Đổi skin Ngựa #${idx + 1}">
            ${renderSkinAnimThumbHTML(skinId, color, 'skin-mini-anim')}
            <span>#${idx + 1} ${meta.name}</span>
          </button>
        `;
      }).join('');
      el.querySelectorAll('.skin-mini-chip').forEach((btn) => {
        const idx = Number(btn.dataset.horseIdx);
        btn.addEventListener('click', () => openSkinModal(idx));
        bindHoverSelectedAnim(btn, selectedHorseSkins[idx] || 'default', color);
      });
    });
  }

  function renderSkinModal() {
    const color = getMyPreviewColor();
    const tabsEl = document.getElementById('skin-horse-tabs');
    const gridEl = document.getElementById('skin-cards-grid');
    if (!tabsEl || !gridEl) return;

    tabsEl.innerHTML = [0, 1, 2, 3].map((idx) => {
      const skinId = selectedHorseSkins[idx] || 'default';
      const meta = Art.getSkinMeta(skinId);
      return `
        <button type="button" class="skin-horse-tab ${idx === activeSkinHorseIdx ? 'active' : ''}" data-tab-idx="${idx}">
          <span class="skin-horse-tab-num">Ngựa #${idx + 1}</span>
          ${renderSkinAnimThumbHTML(skinId, color, 'skin-tab-anim')}
          <span class="skin-horse-tab-name">${meta.name}</span>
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

    const currentSkin = selectedHorseSkins[activeSkinHorseIdx] || 'default';
    gridEl.innerHTML = Art.HORSE_SKINS.map((s) => {
      const isSelected = s.id === currentSkin;
      const artHTML = s.card
        ? `<img class="skin-card-art" src="${s.card}" alt="${s.name}" />`
        : `<div class="skin-card-default-wrap">
             <img src="${Art.getSkinPreviewSrc('default', color)}" alt="Tết Cổ Truyền" />
             <span style="font-size:10px;font-weight:900;color:#B81D24;">TẾT CỔ TRUYỀN</span>
           </div>`;
      return `
        <button type="button" class="skin-card-btn ${isSelected ? 'selected' : ''}" data-skin-id="${s.id}">
          ${artHTML}
          <span class="skin-card-title">${s.name}</span>
          <span class="skin-card-sub">${s.title}</span>
        </button>
      `;
    }).join('');

    gridEl.querySelectorAll('.skin-card-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const picked = btn.dataset.skinId;
        selectedHorseSkins[activeSkinHorseIdx] = picked;
        saveAndSyncSkins();
        if (picked !== 'default') window.SFX.exitYard(picked);
      });
    });
  }

  document.getElementById('btn-open-skins-home')?.addEventListener('click', () => openSkinModal(0));
  document.getElementById('btn-open-skins-lobby')?.addEventListener('click', () => openSkinModal(0));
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
    const greekOnly = validSkinIds.filter((id) => id !== 'default');
    selectedHorseSkins = [0, 1, 2, 3].map(() => greekOnly[Math.floor(Math.random() * greekOnly.length)]);
    saveAndSyncSkins();
  });

  renderSkinMiniStrips();

  // ==================== ROOM ACTIONS ====================
  function getPlayerProfile() {
    const name = inputName.value.trim() || 'Người chơi';
    localStorage.setItem('ccn_name', name);
    return { playerId, name, avatar: selectedAvatar, horseSkins: selectedHorseSkins };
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
    currentRoom = null;
    victoryShownForWinner = null;
    window.history.replaceState({}, '', window.location.pathname);
    switchScreen('home');
    window.location.reload();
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
    let html = '';
    for (let s = 0; s < room.settings.maxPlayers; s++) {
      const p = room.players.find((pl) => pl.slot === s);
      if (p) {
        const canRemove = isHost && p.id !== room.hostId;
        html += `
          <div class="slot-card">
            <div class="portrait-badge" style="background:${p.meta.color}">${s + 1}</div>
            ${canRemove ? `<button class="slot-remove" data-remove="${p.id}" title="Xóa">×</button>` : ''}
            <div class="slot-portrait">${resolveAvatarSVG(p.avatar, p.slot)}</div>
            <div style="font-size:12px;font-weight:900;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" class="text-stroke-sm">
              ${escapeHtml(p.name)} ${p.id === room.hostId ? '👑' : ''}
            </div>
            <span class="coin-pill">${p.isBot ? '🤖 Bot AI' : (p.id === playerId ? '👤 Bạn' : '✅ Sẵn sàng')}</span>
          </div>
        `;
      } else {
        html += `
          <div class="slot-card empty">
            <div style="font-size:22px;opacity:0.65;">🪑</div>
            <div style="font-size:12px;font-weight:800;">Chỗ #${s + 1}</div>
          </div>
        `;
      }
    }
    slotsEl.innerHTML = html;

    slotsEl.querySelectorAll('[data-remove]').forEach((btn) => {
      btn.addEventListener('click', () => {
        socket.emit('room:removePlayer', { roomCode: room.code, playerId, targetId: btn.dataset.remove });
      });
    });

    renderChatFeed('lobby-chat-feed', room);
    renderSkinMiniStrips();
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
    const spread = totalHorses <= 2 ? [-15, 15] : totalHorses === 3 ? [-20, 0, 20] : [-23, -8, 8, 23];
    return { x: stX + (spread[horseId] || 0), y: stY + 7 };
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
    const sig = `${room.settings.safeZones ? 'S1' : 'S0'}_${activeSlot}`;
    if (lastTetGridSig === sig && grid.childElementCount > 0) return;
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

    // 1. 4 Corner Stables (each 6×6 cells = 40% × 40%)
    TET_STABLE_ORIGINS.forEach((st, slot) => {
      const isActive = slot === activeSlot;
      parts.push(`
        <div class="tet-stable tet-stable-${st.color} ${isActive ? 'active-stable' : ''}" style="left:${st.left}%;top:${st.top}%;">
          <img src="/assets/tet/board/stable_${st.color}.png" alt="Chuồng ${st.color}" />
        </div>
      `);
    });

    // 2. 56 Outer Track Tiles (exact 15×15 grid cells)
    const cellPct = 100 / 15;
    CLASSIC_56_TRACK.forEach(([r, c], idx) => {
      let src = '/assets/tet/board/tile_normal.png';
      let extraClass = '';
      if (startTileMap[idx]) {
        src = `/assets/tet/board/tile_start_${startTileMap[idx]}.png`;
        extraClass = 'tile-start';
      } else if (doorTileMap[idx]) {
        src = `/assets/tet/board/tile_goal_${doorTileMap[idx]}.png`;
        extraClass = 'tile-door';
      } else if (room.settings.safeZones && safeSet.has(idx)) {
        src = '/assets/tet/board/tile_safe_mai.png';
        extraClass = 'tile-safe';
      }
      parts.push(`
        <img class="tet-tile ${extraClass}" src="${src}" alt="Ô ${idx + 1}"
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
          <img class="tet-tile tile-home" src="/assets/tet/board/tile_home_${color}_${num}.png" alt="Bậc ${num}"
            style="left:${(c * cellPct).toFixed(4)}%;top:${(r * cellPct).toFixed(4)}%;width:${cellPct.toFixed(4)}%;height:${cellPct.toFixed(4)}%;" />
        `);
      });
    });

    // 4. Center Trống Đồng at (7, 7)
    parts.push(`
      <img class="tet-center-drum" src="/assets/tet/board/board_center_drum.png" alt="Trống đồng trung tâm" />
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
          dot.innerHTML = '<img src="/assets/tet/board/vfx_target_mai.png" alt="Ô đích" />';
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

    for (const item of list) {
      const { player, horse, coords, stackIdx, key } = item;
      const horseKey = `${player.id}_${horse.id}`;
      activeKeys.add(horseKey);

      const totalAtKey = posBuckets.get(key);
      let ox = 0, oy = 0;
      if (totalAtKey > 1) {
        const angle = (stackIdx / totalAtKey) * Math.PI * 2;
        ox = Math.cos(angle) * 1.3;
        oy = Math.sin(angle) * 1.3;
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
      const baseSize = isInStable ? 9.8 : 9.3;
      // Phối cảnh 3D: quân càng gần phía dưới (trước mặt) càng to hơn
      const depthScale = 0.93 + 0.15 * (coords.top / 100);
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
      // Hướng mặt gốc trong file PNG: default, ares, hades nhìn sang phải ('right'); 6 skin Hy Lạp còn lại nhìn sang trái ('left')
      const naturalFacing = (horseSkin === 'default' || horseSkin === 'ares' || horseSkin === 'hades') ? 'right' : 'left';
      const flipX = desiredFacing !== naturalFacing ? -1 : 1;

      const isActiveWaitTurn = room.status === 'playing' && room.currentTurnPlayerId === player.id && room.turnPhase === 'roll';
      const isHovered = hoveredHorseKey === horseKey;
      const animType = isThisHorseHopping
        ? 'hop'
        : ((isSelectable || isHovered) ? 'idle_selected' : (isActiveWaitTurn ? 'idle_wait' : 'idle'));
      const visualSig = `${horseSkin}|${spriteState}|${animType}|${isSelectable ? 1 : 0}|${flipX}`;

      if (token.dataset.visualSig !== visualSig) {
        token.dataset.visualSig = visualSig;
        const greekSheet = (spriteState === 'idle' || spriteState === 'hop')
          ? Art.getGreekAnimSheet(player, horseSkin, animType)
          : null;

        let horseVisualHTML = '';
        if (greekSheet) {
          horseVisualHTML = `
            <div class="horse-sprite-clip" style="transform:scaleX(${flipX});">
              <img class="horse-sprite-sheet" src="${greekSheet.src}" alt="Ngựa"
                style="width:${greekSheet.frames * 100}%;animation:sheetPlay ${greekSheet.duration}s steps(${greekSheet.frames}, end) infinite;" />
            </div>
          `;
        } else {
          horseVisualHTML = `<img class="piece-horse-img" src="${Art.getHorseImgSrc(player, spriteState, horseSkin)}" alt="Ngựa" style="transform:scaleX(${flipX});" />`;
        }

        token.innerHTML = `
          ${isSelectable ? '<img class="piece-highlight-mai" src="/assets/tet/board/vfx_highlight_mai.png" alt="" />' : ''}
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
      svgEl('rect', {
        x: -44, y: -26, width: 88, height: 52, rx: 14,
        fill: pal.light, stroke: isTurn ? '#F59E0B' : '#522E14', 'stroke-width': isTurn ? 4 : 2.8,
      }, stG);
      // Colored top bar
      svgEl('rect', { x: -42, y: -24, width: 84, height: 15, rx: 8, fill: pal.color }, stG);
      const nm = svgEl('text', {
        x: 0, y: -13, 'text-anchor': 'middle', 'font-size': '10.5', 'font-weight': '900', fill: '#FFFFFF',
      }, stG);
      nm.textContent = pl ? pl.name.slice(0, 8) : `Trống #${s + 1}`;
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
      const size = isFinished
        ? 44
        : prog === -1
          ? (isOctagon ? 44 : 62)
          : (isOctagon ? 58 : 68);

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

      // Render large crisp PNG Horse sprite (with per-horse Greek/Tết skin)
      const localOctFallback = player.id === playerId ? selectedHorseSkins[horse.id] : 'default';
      const octSkin = horse.skin || player.horseSkins?.[horse.id] || localOctFallback || 'default';
      svgEl('image', {
        href: Art.getHorseImgSrc(player, midHop ? 'hopping' : 'idle', octSkin),
        x: -size / 2,
        y: -size * 0.64,
        width: size,
        height: size,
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
  function renderGameUI(room) {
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

    renderChatFeed('game-chat-feed', room);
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
          <div class="coin-pill">
            <span>🪙</span>
            <span>${(p.coins || 1000).toLocaleString('en-US')}</span>
            <span style="opacity:0.85;">• 🏁${p.finishedCount}/${room.settings.horsesPerPlayer}</span>
          </div>
        </div>
      </div>
    `;
  }

  function renderCornerPortraits(room) {
    const leftCol = document.getElementById('corner-col-left');
    const rightCol = document.getElementById('corner-col-right');
    if (!leftCol || !rightCol) return;

    const isOctagon = room.boardConfig.mode === 'octagon8';
    const isCompact = room.players.length > 4;

    // Order players into left & right corner columns matching board geometry
    let leftSlots, rightSlots;
    if (!isOctagon) {
      // Classic 4: Slot 0 (TL) & Slot 3 (BL) on left; Slot 1 (TR) & Slot 2 (BR) on right
      leftSlots = [0, 3];
      rightSlots = [1, 2];
    } else {
      // Octagon 8: Left side top->bottom (7, 6, 5, 4); Right side top->bottom (0, 1, 2, 3)
      leftSlots = [7, 6, 5, 4];
      rightSlots = [0, 1, 2, 3];
    }

    const leftPlayers = leftSlots.map((s) => room.players.find((p) => p.slot === s)).filter(Boolean);
    const rightPlayers = rightSlots.map((s) => room.players.find((p) => p.slot === s)).filter(Boolean);

    leftCol.innerHTML = leftPlayers.map((p) => buildPortraitCardHTML(p, room, 'left', isCompact)).join('');
    rightCol.innerHTML = rightPlayers.map((p) => buildPortraitCardHTML(p, room, 'right', isCompact)).join('');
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
    const layer = document.getElementById('emote-layer');
    if (!layer) return;
    const vfx = document.createElement('img');
    vfx.className = 'goal-skin-vfx';
    vfx.src = `/assets/skins/goal_vfx/vfx_goal_${skinId}.png`;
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
    const dizzySheet = victimPlayer ? Art.getGreekAnimSheet(victimPlayer, victimSkin, 'dizzy') : null;
    const kickedImgSrc = victimPlayer
      ? Art.getHorseImgSrc(victimPlayer, 'kicked', victimSkin)
      : '/assets/tet/pieces/horse_red_kicked.png';
    const kickedVisualHTML = dizzySheet
      ? `<div class="horse-sprite-clip kick-horse-img">
           <img class="horse-sprite-sheet" src="${dizzySheet.src}" alt="Ngựa bị đá"
             style="width:${dizzySheet.frames * 100}%;animation:sheetPlay ${dizzySheet.duration}s steps(${dizzySheet.frames}, end) infinite;" />
         </div>`
      : `<img class="kick-horse-img" src="${kickedImgSrc}" alt="Ngựa bị đá" />`;
    const victimLabel = victimPlayer ? `${escapeHtml(victimPlayer.name)} bị đá bay về chuồng!` : 'ĐÁ BAY VỀ CHUỒNG!';

    banner.innerHTML = `
      <div class="kick-horse-stage">
        <img class="kick-impact-bg" src="/assets/tet/board/vfx_impact_burst.png" alt="" />
        ${kickedVisualHTML}
        <img class="kick-dizzy-stars" src="/assets/tet/board/vfx_stars_dizzy.png" alt="" />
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

    // Đảm bảo khóa & đóng tủ skin ngay khi ván đấu bắt đầu + preload âm thanh tất cả skin trong phòng!
    skinModal?.classList.add('hidden');
    if (window.SFX?.preloadSkin) {
      selectedHorseSkins.forEach((s) => window.SFX.preloadSkin(s));
      (room.players || []).forEach((p) => {
        (p.horseSkins || []).forEach((s) => window.SFX.preloadSkin(s));
        (p.horses || []).forEach((h) => window.SFX.preloadSkin(h.skin));
      });
    }
    switchScreen('game');
    if (!displayRoom || !isAnimBusy) {
      displayRoom = cloneRoom(room);
      renderGameUI(displayRoom);
    } else {
      // While dice/hop animation is playing, ONLY refresh chat & logs — hold board steady until hop finishes!
      renderChatFeed('game-chat-feed', room);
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
