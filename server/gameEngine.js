const PLAYER_SLOTS = [
  { slot: 0, color: '#D62828', light: '#FDE0E0', dark: '#9E1B1B', label: 'Đỏ',      avatar: 'avatar_1_boy_red',           horseImg: '/assets/tet/pieces/horse_red_idle.webp',    tetColor: 'red' },
  { slot: 1, color: '#F97316', light: '#FFEDD5', dark: '#9A3412', label: 'Cam',     avatar: 'avatar_09_girl_orange_buns', horseImg: '/assets/horses/horse_orange.webp',          tetColor: null },
  { slot: 2, color: '#F4B942', light: '#FFF5CC', dark: '#C6861A', label: 'Vàng',    avatar: 'avatar_2_girl_yellow',       horseImg: '/assets/tet/pieces/horse_yellow_idle.webp', tetColor: 'yellow' },
  { slot: 3, color: '#1B6B45', light: '#DCF5DF', dark: '#10472D', label: 'Xanh Lá', avatar: 'avatar_4_girl_green',        horseImg: '/assets/tet/pieces/horse_green_idle.webp',  tetColor: 'green' },
  { slot: 4, color: '#06B6D4', light: '#CFFAFE', dark: '#155E75', label: 'Ngọc',    avatar: 'avatar_10_girl_teal_beanie', horseImg: '/assets/horses/horse_teal.webp',            tetColor: null },
  { slot: 5, color: '#2E74B5', light: '#DCEEFF', dark: '#1E4E7E', label: 'Dương',   avatar: 'avatar_3_boy_blue',          horseImg: '/assets/tet/pieces/horse_blue_idle.webp',   tetColor: 'blue' },
  { slot: 6, color: '#8B5CF6', light: '#EDE9FE', dark: '#5B21B6', label: 'Tím',     avatar: 'avatar_08_boy_purple_beanie',horseImg: '/assets/horses/horse_purple.webp',          tetColor: null },
  { slot: 7, color: '#EC4899', light: '#FCE7F3', dark: '#9D174D', label: 'Hồng',    avatar: 'avatar_11_girl_pink_bob',    horseImg: '/assets/horses/horse_pink.webp',            tetColor: null },
];

// Bàn cờ chuẩn Việt Nam 15×15: 56 ô đường chạy ngoài (14 ô mỗi góc) + 6 bậc chuồng (1..6)
const CLASSIC4_SLOT_MAP = [0, 5, 2, 3]; // Đỏ (TL), Xanh Dương (TR), Vàng (BR), Xanh Lá (BL)
const CLASSIC4_START_OFFSETS = [0, 14, 28, 42];
const CLASSIC4_SAFE_TILES = new Set([8, 22, 36, 50]);

const OCTAGON8_START_OFFSETS = [0, 7, 14, 21, 28, 35, 42, 49];
const OCTAGON8_SAFE_TILES = new Set([3, 10, 17, 24, 31, 38, 45, 52]);

const BOT_NAMES = ['Bot Tí', 'Bot Sửu', 'Bot Dần', 'Bot Mão', 'Bot Thìn', 'Bot Tỵ', 'Bot Ngọ', 'Bot Mùi'];

const VALID_HORSE_SKINS = [
  'default',
  // Thần Thoại Hy Lạp (8 skins)
  'zeus', 'poseidon', 'hades', 'ares', 'athena', 'apollo', 'pegasus', 'troy',
  // Tam Quốc Diễn Nghĩa (8 skins)
  'xichtho', 'khongminh', 'dichlo', 'tuyetanh', 'quancong', 'trieuvan', 'traohoang', 'nguachien',
];

const VALID_STABLE_SKINS = [
  'default',
  'ho_lao_quan',
  'thuy_trai_xich_bich',
  'ngoa_long',
  'dong_tuoc_dai',
];

function sanitizeStableSkin(skin) {
  const val = typeof skin === 'string' ? skin.trim().toLowerCase() : 'default';
  return VALID_STABLE_SKINS.includes(val) ? val : 'default';
}

function sanitizeHorseSkins(skins) {
  const arr = Array.isArray(skins) ? skins : [];
  return [0, 1, 2, 3].map((i) => {
    const val = typeof arr[i] === 'string' ? arr[i].trim().toLowerCase() : 'default';
    return VALID_HORSE_SKINS.includes(val) ? val : 'default';
  });
}

function generateRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 5; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

function getBoardConfig(settings) {
  const isClassic4 = settings.maxPlayers <= 4;
  return {
    mode: isClassic4 ? 'classic4' : 'octagon8',
    trackLen: 56,
    homeSteps: isClassic4 ? 6 : 5,
    startOffsets: isClassic4 ? CLASSIC4_START_OFFSETS : OCTAGON8_START_OFFSETS,
    safeTiles: isClassic4 ? CLASSIC4_SAFE_TILES : OCTAGON8_SAFE_TILES,
  };
}

const COLOR_TO_CLASSIC4_SLOT = {
  red: 0,
  blue: 1,
  yellow: 2,
  green: 3,
};

const COLOR_TO_OCTAGON8_SLOT = {
  red: 0,
  yellow: 2,
  green: 3,
  blue: 5,
};

function resolvePreferredSlot(maxPlayers, preferredColor, preferredSlot, takenSet = new Set()) {
  if (Number.isInteger(preferredSlot) && preferredSlot >= 0 && preferredSlot < maxPlayers && !takenSet.has(preferredSlot)) {
    return preferredSlot;
  }
  const colorKey = typeof preferredColor === 'string' ? preferredColor.trim().toLowerCase() : 'yellow';
  const map = maxPlayers <= 4 ? COLOR_TO_CLASSIC4_SLOT : COLOR_TO_OCTAGON8_SLOT;
  const mapped = map[colorKey];
  if (Number.isInteger(mapped) && mapped >= 0 && mapped < maxPlayers && !takenSet.has(mapped)) {
    return mapped;
  }
  // Ưu tiên chuồng Vàng (slot 2) nếu còn trống, sau đó lấy slot trống đầu tiên
  if (2 < maxPlayers && !takenSet.has(2)) return 2;
  for (let i = 0; i < maxPlayers; i++) {
    if (!takenSet.has(i)) return i;
  }
  return -1;
}

function createRoom(code, hostPlayer) {
  const settings = {
    maxPlayers: 4,
    horsesPerPlayer: 4,
    diceCount: 1, // Phòng tối đa 4 người mặc định đổ 1 viên xúc xắc
    turnSeconds: 20,
    safeZones: false, // Chuẩn truyền thống VN: không có ô bất tử, có thể bật trong Lobby nếu thích
    climbRule: 'step', // 'step' (dịch từng bậc) | 'exact' (đổ đúng số bậc)
    forceSix: false, // Mod vui / test nhanh: người chơi luôn đổ ra 6
  };

  const hostSlot = resolvePreferredSlot(
    settings.maxPlayers,
    hostPlayer.preferredColor || 'yellow',
    hostPlayer.preferredSlot,
    new Set()
  );
  const hostPalette = PLAYER_SLOTS[CLASSIC4_SLOT_MAP[hostSlot % 4]];

  return {
    code,
    status: 'lobby', // 'lobby' | 'playing' | 'finished'
    hostId: hostPlayer.id,
    settings,
    players: [
      {
        id: hostPlayer.id,
        name: hostPlayer.name,
        avatar: hostPlayer.avatar || hostPalette.avatar,
        horseSkins: sanitizeHorseSkins(hostPlayer.horseSkins),
        stableSkin: sanitizeStableSkin(hostPlayer.stableSkin),
        slot: hostSlot,
        isBot: false,
        connected: true,
        ready: true,
        coins: 1000,
        horses: [],
        finishedCount: 0,
      },
    ],
    turnIndex: 0,
    turnPhase: 'roll', // 'roll' | 'move'
    lastDice: [],
    validMoves: [],
    bonusStreak: 0,
    winnerId: null,
    rankings: [],
    chat: [],
    logs: [],
    turnDeadline: null,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
}

function getSlotMeta(room, slotIndex) {
  const isClassic4 = room.settings.maxPlayers <= 4;
  const paletteIdx = isClassic4 ? CLASSIC4_SLOT_MAP[slotIndex % 4] : slotIndex % 8;
  return PLAYER_SLOTS[paletteIdx];
}

function getNextFreeSlot(room) {
  const taken = new Set(room.players.map((p) => p.slot));
  for (let i = 0; i < room.settings.maxPlayers; i++) {
    if (!taken.has(i)) return i;
  }
  return -1;
}

function addPlayerToRoom(room, { id, name, avatar, horseSkins, stableSkin, preferredColor, preferredSlot, isBot = false }) {
  const existing = room.players.find((p) => p.id === id);
  if (existing) {
    existing.connected = true;
    if (name) existing.name = name;
    if (room.status === 'lobby') {
      if (horseSkins) existing.horseSkins = sanitizeHorseSkins(horseSkins);
      if (stableSkin !== undefined) existing.stableSkin = sanitizeStableSkin(stableSkin);
    }
    return { ok: true, player: existing, reconnected: true };
  }
  if (room.status !== 'lobby') {
    return { ok: false, error: 'Phòng đang chơi, không thể tham gia mới.' };
  }
  if (room.players.length >= room.settings.maxPlayers) {
    return { ok: false, error: 'Phòng đã đầy!' };
  }
  const taken = new Set(room.players.map((p) => p.slot));
  const slot = isBot
    ? getNextFreeSlot(room)
    : resolvePreferredSlot(room.settings.maxPlayers, preferredColor || 'yellow', preferredSlot, taken);
  if (slot === -1) return { ok: false, error: 'Không còn chỗ trống!' };

  const meta = getSlotMeta(room, slot);
  const player = {
    id,
    name: (name || (isBot ? BOT_NAMES[slot] : `Người chơi ${slot + 1}`)).slice(0, 18),
    avatar: avatar || meta.avatar,
    horseSkins: sanitizeHorseSkins(horseSkins),
    stableSkin: sanitizeStableSkin(stableSkin),
    slot,
    isBot,
    connected: true,
    ready: isBot ? true : false,
    coins: 1000,
    horses: [],
    finishedCount: 0,
  };
  room.players.push(player);
  return { ok: true, player, reconnected: false };
}

function updatePlayerSkins(room, playerId, horseSkins, stableSkin) {
  if (room.status !== 'lobby') {
    return { ok: false, error: 'Đang trong ván đấu, không thể đổi skin!' };
  }
  const player = room.players.find((p) => p.id === playerId);
  if (!player) return { ok: false, error: 'Không tìm thấy người chơi trong phòng.' };
  if (horseSkins !== undefined) {
    player.horseSkins = sanitizeHorseSkins(horseSkins);
  }
  if (stableSkin !== undefined) {
    player.stableSkin = sanitizeStableSkin(stableSkin);
  }
  return { ok: true, horseSkins: player.horseSkins, stableSkin: player.stableSkin };
}

function changePlayerSlot(room, playerId, targetSlot) {
  if (room.status !== 'lobby') {
    return { ok: false, error: 'Chỉ đổi màu chuồng / vị trí khi đang ở phòng chờ!' };
  }
  const s = Number(targetSlot);
  if (!Number.isInteger(s) || s < 0 || s >= room.settings.maxPlayers) {
    return { ok: false, error: 'Vị trí chuồng không hợp lệ.' };
  }
  const player = room.players.find((p) => p.id === playerId);
  if (!player) return { ok: false, error: 'Không tìm thấy người chơi.' };
  if (player.slot === s) return { ok: true, slot: s };

  const occupant = room.players.find((p) => p.slot === s);
  if (occupant) {
    if (!occupant.isBot) {
      return { ok: false, error: 'Chuồng màu này đã có người chơi khác chọn!' };
    }
    // Hoán đổi vị trí với Bot
    occupant.slot = player.slot;
  }
  player.slot = s;
  return { ok: true, slot: s };
}

function updateSettings(room, patch) {
  if (room.status !== 'lobby') return { ok: false, error: 'Chỉ đổi luật khi ở phòng chờ.' };

  if (patch.maxPlayers !== undefined) {
    const mp = Number(patch.maxPlayers);
    if ([4, 6, 8].includes(mp)) {
      if (room.players.length > mp) {
        return { ok: false, error: `Đang có ${room.players.length} người, không thể giảm xuống ${mp}.` };
      }
      const prevMp = room.settings.maxPlayers;
      // Ghi nhớ màu hiện tại của từng người trước khi đổi hệ bàn 4 <-> 6/8 để giữ đúng màu chuồng đã chọn!
      const prevColors = new Map(room.players.map((p) => [p.id, getSlotMeta(room, p.slot).tetColor]));
      room.settings.maxPlayers = mp;

      if (patch.diceCount === undefined && prevMp !== mp) {
        // Phòng tối đa 4 người mặc định 1 viên xúc xắc; phòng 6–8 người mặc định 2 viên
        room.settings.diceCount = mp <= 4 ? 1 : 2;
      }

      const assigned = new Set();
      // Ưu tiên giữ đúng màu/slot cho người thật trước, sau đó tới Bot
      const ordered = [...room.players].sort((a, b) => Number(a.isBot) - Number(b.isBot));
      for (const p of ordered) {
        const prevTetColor = prevColors.get(p.id);
        let nextSlot = -1;
        if (prevTetColor) {
          const map = mp <= 4 ? COLOR_TO_CLASSIC4_SLOT : COLOR_TO_OCTAGON8_SLOT;
          const cand = map[prevTetColor];
          if (Number.isInteger(cand) && cand < mp && !assigned.has(cand)) {
            nextSlot = cand;
          }
        }
        if (nextSlot === -1 && p.slot < mp && !assigned.has(p.slot)) {
          nextSlot = p.slot;
        }
        if (nextSlot === -1) {
          for (let i = 0; i < mp; i++) {
            if (!assigned.has(i)) {
              nextSlot = i;
              break;
            }
          }
        }
        p.slot = nextSlot;
        assigned.add(nextSlot);
      }
    }
  }
  if (patch.horsesPerPlayer !== undefined) {
    const hp = Number(patch.horsesPerPlayer);
    if ([2, 3, 4].includes(hp)) room.settings.horsesPerPlayer = hp;
  }
  if (patch.diceCount !== undefined) {
    const dc = Number(patch.diceCount);
    if ([1, 2].includes(dc)) room.settings.diceCount = dc;
  }
  if (patch.turnSeconds !== undefined) {
    const ts = Number(patch.turnSeconds);
    if ([15, 20, 30].includes(ts)) room.settings.turnSeconds = ts;
  }
  if (patch.safeZones !== undefined) {
    room.settings.safeZones = Boolean(patch.safeZones);
  }
  if (patch.climbRule !== undefined && ['step', 'exact'].includes(patch.climbRule)) {
    room.settings.climbRule = patch.climbRule;
  }
  if (patch.forceSix !== undefined) {
    room.settings.forceSix = Boolean(patch.forceSix);
  }
  return { ok: true };
}

function startGame(room) {
  if (room.players.length < 2) {
    return { ok: false, error: 'Cần ít nhất 2 người chơi (hoặc thêm Bot) để bắt đầu!' };
  }
  room.status = 'playing';
  room.winnerId = null;
  room.rankings = [];
  room.turnIndex = 0;
  room.turnPhase = 'roll';
  room.lastDice = [];
  room.validMoves = [];
  room.bonusStreak = 0;

  // Sắp theo thứ tự slot theo chiều kim đồng hồ trên bàn cờ
  room.players.sort((a, b) => a.slot - b.slot);
  // Chủ phòng luôn được ưu tiên đi lượt đầu tiên (dù chọn chuồng Vàng hay bất kỳ góc nào), sau đó xoay theo chiều kim đồng hồ
  const hostIdx = room.players.findIndex((p) => p.id === room.hostId);
  room.turnIndex = hostIdx >= 0 ? hostIdx : 0;

  for (const p of room.players) {
    p.finishedCount = 0;
    const skins = sanitizeHorseSkins(p.horseSkins);
    p.horseSkins = skins;
    p.stableSkin = sanitizeStableSkin(p.stableSkin);
    p.horses = Array.from({ length: room.settings.horsesPerPlayer }, (_, idx) => ({
      id: idx,
      skin: skins[idx] || 'default',
      progress: -1, // -1: trong chuồng, 0..trackLen-1: đường ngoài, trackLen..trackLen+homeSteps-1: bậc chuồng, trackLen+homeSteps: về đích
    }));
  }

  pushLog(room, `🚀 Ván đấu bắt đầu! Bàn ${room.settings.maxPlayers <= 4 ? '4 người cổ điển' : '8 người bát giác'}.`);
  return { ok: true };
}

function getGlobalTile(room, player, progress) {
  const cfg = getBoardConfig(room.settings);
  if (progress < 0 || progress >= cfg.trackLen) return null;
  const startOffset = cfg.startOffsets[player.slot];
  return (startOffset + progress) % cfg.trackLen;
}

function canExitStable(dice, diceCount) {
  if (diceCount === 1) {
    return dice[0] === 1 || dice[0] === 6;
  }
  // Chuẩn truyền thống 2 xí ngầu: cặp đôi (nhất-nhất..lục-lục) HOẶC cặp nhất-lục (1-6)
  const isDouble = dice[0] === dice[1];
  const isOneSix = (dice[0] === 1 && dice[1] === 6) || (dice[0] === 6 && dice[1] === 1);
  return isDouble || isOneSix;
}

function isBonusRoll(dice, diceCount) {
  if (diceCount === 1) {
    // Chuẩn truyền thống 1 xí ngầu: đổ ra 1 (nhất) hoặc 6 (lục) đều được thưởng thêm lượt
    return dice[0] === 1 || dice[0] === 6;
  }
  const isDouble = dice[0] === dice[1];
  const isOneSix = (dice[0] === 1 && dice[1] === 6) || (dice[0] === 6 && dice[1] === 1);
  return isDouble || isOneSix;
}

function findAnyHorseAtGlobalTile(room, globalTile) {
  if (globalTile === null) return null;
  const cfg = getBoardConfig(room.settings);
  for (const p of room.players) {
    for (const h of p.horses) {
      if (h.progress >= 0 && h.progress < cfg.trackLen) {
        if (getGlobalTile(room, p, h.progress) === globalTile) {
          return { player: p, horse: h };
        }
      }
    }
  }
  return null;
}

function hasOwnHorseAtProgress(player, progress) {
  return player.horses.some((h) => h.progress === progress);
}

function getStairDisplayNumber(cfg, progress) {
  // Bàn 4P chuẩn VN: 6 bậc chuồng đánh số 1, 2, 3, 4, 5, 6 (progress = trackLen + 0..5)
  // Bàn 8P bát giác: 5 bậc chuồng đánh số 1, 2, 3, 4, 5 (progress = trackLen + 0..4)
  const stepIdx = progress - cfg.trackLen; // 0..homeSteps-1
  return stepIdx + 1;
}

function getMinWinProgress(room) {
  const cfg = getBoardConfig(room.settings);
  // Xếp kín từ đỉnh chuồng trở xuống (vd: 4 quân -> bậc 3,4,5,6; 3 quân -> bậc 4,5,6; 2 quân -> bậc 5,6)
  return cfg.trackLen + cfg.homeSteps - room.settings.horsesPerPlayer;
}

function countFinishedHorses(room, player) {
  const minWin = getMinWinProgress(room);
  return player.horses.filter((h) => h.progress >= minWin).length;
}

function isPlayerWinner(room, player) {
  const minWin = getMinWinProgress(room);
  return player.horses.length > 0 && player.horses.every((h) => h.progress >= minWin);
}

function isStairPathClear(player, fromProg, toProg) {
  for (let p = fromProg + 1; p <= toProg; p++) {
    if (hasOwnHorseAtProgress(player, p)) return false;
  }
  return true;
}

function computeValidMoves(room, player, dice) {
  const cfg = getBoardConfig(room.settings);
  const totalSteps = dice.reduce((a, b) => a + b, 0);
  const doorProgress = cfg.trackLen - 1; // Ô cửa chuồng (số 1)
  const maxStairProgress = cfg.trackLen + cfg.homeSteps - 1; // Đỉnh chuồng (số 6 ở 4P / số 5 ở 8P)
  const allowExit = canExitStable(dice, room.settings.diceCount);
  const climbRule = room.settings.climbRule || 'step';
  const moves = [];

  for (const horse of player.horses) {
    // 1. TRONG CHUỒNG (-1): Xuất quân ra Ô Xuất Phát (0)
    if (horse.progress === -1) {
      if (allowExit) {
        const startTile = getGlobalTile(room, player, 0);
        const occupant = findAnyHorseAtGlobalTile(room, startTile);
        // Không được chồng lên quân của chính mình ở ô xuất phát
        if (occupant && occupant.player.id === player.id) continue;

        const kickTarget = findKickableOpponent(room, player.id, startTile);
        // Nếu ô xuất phát có địch nhưng đang bật ô an toàn (dù mặc định XP không phải ô sao), vẫn kiểm tra
        if (occupant && !kickTarget) continue;

        moves.push({
          horseId: horse.id,
          type: 'exit',
          fromProgress: -1,
          toProgress: 0,
          targetTile: startTile,
          willKick: Boolean(kickTarget),
          steps: 1,
        });
      }
      continue;
    }

    // 2. ĐỨNG NGAY TRƯỚC CỬA CHUỒNG (progress === doorProgress):
    // Đổ được số nào (1..6), tiến thẳng lên ô có số tương ứng trong chuồng (không được vượt quân mình)
    if (horse.progress === doorProgress) {
      // Danh sách giá trị ứng viên từ xí ngầu (ưu tiên tổng, nếu tổng > 6 ở chế độ 2 viên thì xét từng viên)
      const candidates = [];
      if (totalSteps >= 1 && totalSteps <= 6) {
        candidates.push(totalSteps);
      } else if (dice.length === 2) {
        const uniq = Array.from(new Set(dice)).sort((a, b) => b - a);
        candidates.push(...uniq);
      }

      let chosenTarget = null;
      for (const val of candidates) {
        // Bàn 4P chuẩn: 6 bậc chuồng 1..6 (đổ 1..6 lên đúng bậc 1..6)
        // Bàn 8P: 5 bậc chuồng 1..5 (đổ 1..5 lên đúng bậc 1..5; 6 -> lên đỉnh 5)
        const clamped = Math.max(1, Math.min(cfg.homeSteps, val));
        const targetProg = cfg.trackLen + (clamped - 1);
        if (targetProg <= maxStairProgress && isStairPathClear(player, doorProgress, targetProg)) {
          chosenTarget = targetProg;
          break;
        }
      }

      if (chosenTarget !== null) {
        moves.push({
          horseId: horse.id,
          type: chosenTarget >= getMinWinProgress(room) ? 'finish' : 'home',
          fromProgress: horse.progress,
          toProgress: chosenTarget,
          targetTile: null,
          willKick: false,
          steps: chosenTarget - horse.progress,
        });
      }
      continue;
    }

    // 3. ĐANG TRÊN ĐƯỜNG CHẠY NGOÀI (0 .. doorProgress - 1):
    // Luật KHÔNG ĐƯỢC VƯỢT bất kỳ quân nào (của mình hay đối thủ) chắn trên đường đi!
    if (horse.progress >= 0 && horse.progress < doorProgress) {
      // Thử đi bằng tổng 2 xúc xắc trước; nếu tổng bị lố qua cửa chuồng (vd còn cách cửa 1 ô khi chơi 2 viên),
      // cho phép tách dùng 1 viên xúc xắc (ưu tiên viên đi đúng cửa chuồng, rồi đến viên lớn hơn) để không bao giờ bị kẹt!
      const stepOptions = [totalSteps];
      if (dice.length === 2 && horse.progress + totalSteps > doorProgress) {
        const distToDoor = doorProgress - horse.progress;
        const singles = Array.from(new Set(dice)).sort((a, b) => {
          if (a === distToDoor) return -1;
          if (b === distToDoor) return 1;
          return b - a;
        });
        stepOptions.push(...singles);
      }

      for (const stepVal of stepOptions) {
        const nextProgress = horse.progress + stepVal;
        // Phải dừng đúng ở cửa chuồng trước khi leo chuồng, không được đi vượt qua cửa chuồng
        if (nextProgress > doorProgress) continue;

        // Kiểm tra TẤT CẢ các ô trung gian từ progress + 1 đến nextProgress - 1
        let blocked = false;
        for (let step = horse.progress + 1; step < nextProgress; step++) {
          const midTile = getGlobalTile(room, player, step);
          if (findAnyHorseAtGlobalTile(room, midTile)) {
            blocked = true;
            break;
          }
        }
        if (blocked) continue;

        // Kiểm tra ô đích: không được đè lên quân của chính mình; nếu có địch trên ô sao an toàn cũng không được đè
        const targetTile = getGlobalTile(room, player, nextProgress);
        const occupant = findAnyHorseAtGlobalTile(room, targetTile);
        if (occupant && occupant.player.id === player.id) continue;

        const kickTarget = findKickableOpponent(room, player.id, targetTile);
        if (occupant && !kickTarget) continue; // Có đối thủ đứng trên ô sao an toàn -> bị cản!

        moves.push({
          horseId: horse.id,
          type: 'move',
          fromProgress: horse.progress,
          toProgress: nextProgress,
          targetTile,
          willKick: Boolean(kickTarget),
          steps: stepVal,
        });
        break; // Chọn phương án hợp lệ tốt nhất cho quân này
      }
      continue;
    }

    // 4. ĐÃ Ở TRONG CHUỒNG (cfg.trackLen .. maxStairProgress - 1):
    // Không được nhảy qua quân của chính mình đang đứng trong chuồng!
    if (horse.progress >= cfg.trackLen && horse.progress < maxStairProgress) {
      let targetProg = null;

      if (climbRule === 'exact') {
        // Luật đổ đúng số bậc: đang ở ô 4 phải đổ đúng 5 mới lên ô 5
        const nextProg = horse.progress + 1;
        const neededNum = getStairDisplayNumber(cfg, nextProg);
        const matchesExact = totalSteps === neededNum || (dice.length === 2 && dice.includes(neededNum));
        if (matchesExact && isStairPathClear(player, horse.progress, nextProg)) {
          targetProg = nextProg;
        }
      } else {
        // Luật dịch từng bậc (step): đang ở ô 4 đổ 1 lên ô 5, đổ 2 lên ô 6
        const stepCandidates = [totalSteps];
        if (dice.length === 2) {
          stepCandidates.push(...Array.from(new Set(dice)).sort((a, b) => b - a));
        }
        for (const s of stepCandidates) {
          const cand = horse.progress + s;
          if (cand <= maxStairProgress && isStairPathClear(player, horse.progress, cand)) {
            targetProg = cand;
            break;
          }
        }
      }

      if (targetProg !== null) {
        moves.push({
          horseId: horse.id,
          type: targetProg >= getMinWinProgress(room) ? 'finish' : 'home',
          fromProgress: horse.progress,
          toProgress: targetProg,
          targetTile: null,
          willKick: false,
          steps: targetProg - horse.progress,
        });
      }
    }
  }

  return moves;
}

function findKickableOpponent(room, attackerId, globalTile) {
  if (globalTile === null) return null;
  const cfg = getBoardConfig(room.settings);
  if (room.settings.safeZones && cfg.safeTiles.has(globalTile)) {
    return null;
  }
  const victims = [];
  for (const p of room.players) {
    if (p.id === attackerId) continue;
    for (const h of p.horses) {
      if (h.progress >= 0 && h.progress < cfg.trackLen) {
        const tile = getGlobalTile(room, p, h.progress);
        if (tile === globalTile) {
          victims.push({ player: p, horse: h });
        }
      }
    }
  }
  return victims.length > 0 ? victims : null;
}

function rollDiceForCurrentPlayer(room, playerId) {
  if (room.status !== 'playing') return { ok: false, error: 'Ván đấu chưa bắt đầu.' };
  const current = room.players[room.turnIndex];
  if (!current || current.id !== playerId) return { ok: false, error: 'Chưa tới lượt của bạn.' };
  if (room.turnPhase !== 'roll') return { ok: false, error: 'Bạn đã tung xí ngầu rồi, hãy chọn quân đi.' };

  const alwaysSix = Boolean(room.settings.forceSix && !current.isBot);
  const dice = Array.from({ length: room.settings.diceCount }, () => (
    alwaysSix ? 6 : Math.floor(Math.random() * 6) + 1
  ));
  room.lastDice = dice;
  const moves = computeValidMoves(room, current, dice);
  room.validMoves = moves;

  const total = dice.reduce((a, b) => a + b, 0);
  const diceStr = dice.length === 2 ? `${dice[0]} + ${dice[1]} = ${total}` : `${dice[0]}`;
  pushLog(room, `🎲 <strong>${escapeHtml(current.name)}</strong> tung được <strong>${diceStr}</strong>.`);

  if (moves.length === 0) {
    pushLog(room, `😅 ${escapeHtml(current.name)} không có nước đi hợp lệ, chuyển lượt.`);
    advanceTurn(room, false);
    return { ok: true, dice, moves: [], autoPassed: true };
  }

  room.turnPhase = 'move';
  return { ok: true, dice, moves, autoPassed: false };
}

function executeMove(room, playerId, horseId) {
  if (room.status !== 'playing') return { ok: false, error: 'Ván đấu chưa bắt đầu.' };
  const current = room.players[room.turnIndex];
  if (!current || current.id !== playerId) return { ok: false, error: 'Chưa tới lượt của bạn.' };
  if (room.turnPhase !== 'move') return { ok: false, error: 'Hãy tung xí ngầu trước.' };

  const move = room.validMoves.find((m) => m.horseId === horseId);
  if (!move) return { ok: false, error: 'Nước đi không hợp lệ.' };

  const horse = current.horses.find((h) => h.id === horseId);
  const cfg = getBoardConfig(room.settings);
  const goalProgress = cfg.trackLen + cfg.homeSteps;

  const fromProgress = horse.progress;
  horse.progress = move.toProgress;

  // Xử lý đá quân đối thủ
  const kicked = [];
  if (move.targetTile !== null) {
    const victims = findKickableOpponent(room, current.id, move.targetTile);
    if (victims) {
      for (const v of victims) {
        v.horse.progress = -1;
        kicked.push({
          victimId: v.player.id,
          victimName: v.player.name,
          victimSlot: v.player.slot,
          horseId: v.horse.id,
        });
        current.coins = (current.coins || 1000) + 200;
        pushLog(room, `💥 <strong>${escapeHtml(current.name)}</strong> đá bay quân của <strong>${escapeHtml(v.player.name)}</strong> về chuồng (+200🪙)!`);
      }
    }
  }

  // Kiểm tra lên chuồng & chiến thắng (xếp kín các bậc cao nhất của chuồng)
  let finishedHorse = false;
  const prevFinished = current.finishedCount || 0;
  current.finishedCount = countFinishedHorses(room, current);

  if (move.toProgress >= cfg.trackLen) {
    const stairNum = getStairDisplayNumber(cfg, move.toProgress);
    if (current.finishedCount > prevFinished) {
      finishedHorse = true;
      current.coins = (current.coins || 1000) + 150;
      pushLog(room, `🏁 <strong>${escapeHtml(current.name)}</strong> đưa quân lên bậc <strong>${stairNum}</strong> (${current.finishedCount}/${room.settings.horsesPerPlayer})!`);
    } else {
      pushLog(room, `🪜 <strong>${escapeHtml(current.name)}</strong> leo lên bậc chuồng <strong>${stairNum}</strong>!`);
    }

    if (isPlayerWinner(room, current)) {
      if (!room.rankings.includes(current.id)) {
        room.rankings.push(current.id);
      }
      room.winnerId = current.id;
      room.status = 'finished';
      room.validMoves = [];
      pushLog(room, `🏆 <strong>${escapeHtml(current.name)}</strong> GIÀNH CHIẾN THẮNG CHUNG CUỘC!`);
      return {
        ok: true,
        moveResult: {
          playerId: current.id,
          slot: current.slot,
          horseId,
          fromProgress,
          toProgress: move.toProgress,
          kicked,
          finishedHorse: true,
          gameOver: true,
          winner: { id: current.id, name: current.name, slot: current.slot, avatar: current.avatar },
        },
      };
    }
  } else if (move.type === 'exit') {
    current.coins = (current.coins || 1000) + 50;
    pushLog(room, `🐎 <strong>${escapeHtml(current.name)}</strong> xuất quân ra bàn (+50🪙)!`);
  }

  // Xác định có được thưởng lượt hay không (tối đa 2 lần liên tiếp)
  const grantBonus = isBonusRoll(room.lastDice, room.settings.diceCount) && room.bonusStreak < 2;
  if (grantBonus) {
    pushLog(room, `✨ <strong>${escapeHtml(current.name)}</strong> được thưởng thêm 1 lượt!`);
  }
  advanceTurn(room, grantBonus);

  return {
    ok: true,
    moveResult: {
      playerId: current.id,
      slot: current.slot,
      horseId,
      fromProgress,
      toProgress: move.toProgress,
      kicked,
      finishedHorse,
      bonusTurn: grantBonus,
      gameOver: false,
    },
  };
}

function advanceTurn(room, grantBonus) {
  room.validMoves = [];
  room.turnPhase = 'roll';
  if (grantBonus) {
    room.bonusStreak += 1;
  } else {
    room.bonusStreak = 0;
    room.turnIndex = (room.turnIndex + 1) % room.players.length;
  }
}

function chooseBotMove(room) {
  if (!room.validMoves || room.validMoves.length === 0) return null;
  const cfg = getBoardConfig(room.settings);
  let best = room.validMoves[0];
  let bestScore = -Infinity;

  for (const m of room.validMoves) {
    let score = 0;
    if (m.willKick) score += 100;
    if (m.type === 'finish') score += 85;
    if (m.type === 'home') score += 50;
    if (m.type === 'exit') score += 45;
    if (room.settings.safeZones && m.targetTile !== null && cfg.safeTiles.has(m.targetTile)) {
      score += 25;
    }
    score += Math.max(0, m.toProgress) * 0.5 + Math.random() * 5;
    if (score > bestScore) {
      bestScore = score;
      best = m;
    }
  }
  return best.horseId;
}

function pushLog(room, html) {
  room.logs.unshift({ id: Date.now() + Math.random(), html, time: Date.now() });
  if (room.logs.length > 12) room.logs.length = 12;
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (m) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[m]));
}

function serializeRoom(room, opts = {}) {
  const includeChat = Boolean(opts.includeChat);
  const cfg = getBoardConfig(room.settings);
  const payload = {
    code: room.code,
    status: room.status,
    hostId: room.hostId,
    settings: room.settings,
    boardConfig: {
      mode: cfg.mode,
      trackLen: cfg.trackLen,
      homeSteps: cfg.homeSteps,
      startOffsets: cfg.startOffsets,
      safeTiles: Array.from(cfg.safeTiles),
    },
    players: room.players.map((p) => ({
      id: p.id,
      name: p.name,
      avatar: p.avatar,
      horseSkins: p.horseSkins,
      stableSkin: sanitizeStableSkin(p.stableSkin),
      slot: p.slot,
      isBot: p.isBot,
      connected: p.connected,
      coins: p.coins,
      horses: p.horses,
      finishedCount: p.finishedCount,
      meta: getSlotMeta(room, p.slot),
    })),
    turnIndex: room.turnIndex,
    currentTurnPlayerId: room.players[room.turnIndex]?.id || null,
    turnPhase: room.turnPhase,
    lastDice: room.lastDice,
    validMoves: room.validMoves,
    winnerId: room.winnerId,
    turnDeadline: room.turnDeadline,
    logs: room.logs.slice(0, 10),
  };
  if (includeChat) {
    payload.chat = (room.chat || []).slice(-25);
  }
  return payload;
}

module.exports = {
  PLAYER_SLOTS,
  VALID_HORSE_SKINS,
  VALID_STABLE_SKINS,
  sanitizeHorseSkins,
  sanitizeStableSkin,
  generateRoomCode,
  getBoardConfig,
  createRoom,
  addPlayerToRoom,
  changePlayerSlot,
  updatePlayerSkins,
  updateSettings,
  startGame,
  computeValidMoves,
  rollDiceForCurrentPlayer,
  executeMove,
  chooseBotMove,
  serializeRoom,
  escapeHtml,
};
