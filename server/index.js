require('dotenv').config();
const path = require('path');
const http = require('http');
const zlib = require('zlib');
const express = require('express');
const { Server } = require('socket.io');

const store = require('./redisStore');
const engine = require('./gameEngine');

const PORT = process.env.PORT || 3000;
const PUBLIC_DIR = path.join(__dirname, '..', 'public');

// Thời gian tự dọn phòng không còn người chơi online (ms)
const OFFLINE_DELETE_FINISHED_MS = 15 * 1000;
const OFFLINE_DELETE_LOBBY_MS = 45 * 1000;
const OFFLINE_DELETE_PLAYING_MS = 60 * 1000;
const IDLE_LOBBY_MAX_MS = 15 * 60 * 1000;
const IDLE_FINISHED_MAX_MS = 5 * 60 * 1000;
const IDLE_PLAYING_MAX_MS = 20 * 60 * 1000;

const app = express();
app.disable('x-powered-by');

// Nén Gzip/Deflate siêu nhẹ cho HTML/CSS/JS/JSON (không cần cài thêm thư viện ngoài)
const COMPRESSIBLE_RE = /^(text\/|application\/(javascript|json|manifest\+json)|image\/svg\+xml)/i;
app.use((req, res, next) => {
  const accept = req.headers['accept-encoding'] || '';
  if (req.method !== 'GET' || (!accept.includes('gzip') && !accept.includes(' br'))) {
    return next();
  }
  const origWrite = res.write.bind(res);
  const origEnd = res.end.bind(res);
  let chunks = [];
  let intercepting = null;

  function decide() {
    if (intercepting !== null) return intercepting;
    const ct = String(res.getHeader('Content-Type') || '');
    const alreadyEncoded = Boolean(res.getHeader('Content-Encoding'));
    intercepting = !alreadyEncoded && COMPRESSIBLE_RE.test(ct);
    if (intercepting) {
      res.removeHeader('Content-Length');
      res.setHeader('Vary', 'Accept-Encoding');
    }
    return intercepting;
  }

  res.write = function (chunk, encoding, cb) {
    if (decide()) {
      if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, encoding));
      if (typeof encoding === 'function') encoding();
      else if (typeof cb === 'function') cb();
      return true;
    }
    return origWrite(chunk, encoding, cb);
  };

  res.end = function (chunk, encoding, cb) {
    if (typeof chunk === 'function') {
      cb = chunk;
      chunk = null;
    } else if (typeof encoding === 'function') {
      cb = encoding;
      encoding = undefined;
    }
    if (decide()) {
      if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, encoding));
      const body = Buffer.concat(chunks);
      chunks = [];
      if (body.length < 512) {
        res.setHeader('Content-Length', body.length);
        return origEnd(body, cb);
      }
      res.setHeader('Content-Encoding', 'gzip');
      zlib.gzip(body, { level: 6 }, (err, compressed) => {
        if (err) return origEnd(body, cb);
        res.setHeader('Content-Length', compressed.length);
        return origEnd(compressed, cb);
      });
      return res;
    }
    return origEnd(chunk, encoding, cb);
  };
  next();
});

// Cache dài hạn (7 ngày, immutable) cho toàn bộ ảnh/âm thanh trong /assets để tiết kiệm tối đa băng thông
app.use('/assets', express.static(path.join(PUBLIC_DIR, 'assets'), {
  maxAge: '7d',
  immutable: true,
  etag: true,
}));

// Các file JS/CSS có ?v=... cache 1 ngày; index.html luôn kiểm tra ETag nhanh (no-cache)
app.use(express.static(PUBLIC_DIR, {
  maxAge: '1d',
  etag: true,
  setHeaders: (res, filePath) => {
    if (filePath.endsWith('.html')) {
      res.setHeader('Cache-Control', 'no-cache');
    }
  },
}));

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
  },
  httpCompression: true,
  perMessageDeflate: {
    threshold: 1024,
  },
  pingInterval: 25000,
  pingTimeout: 20000,
});

// Timers & Rate Limits (per room / per socket)
const roomTimers = new Map();
const botTimers = new Map();
const offlineRoomTimers = new Map();
const offlinePlayerTimers = new Map(); // `${roomCode}:${playerId}` -> Timeout
const lastChatAt = new Map();
const lastEmoteAt = new Map();

app.get('/health', (_req, res) => {
  res.json({
    ok: true,
    redis: store.isRedisEnabled,
    activeRooms: store.listCodes().length,
    uptime: Math.floor(process.uptime()),
  });
});

function clearTurnTimers(code) {
  if (roomTimers.has(code)) {
    clearTimeout(roomTimers.get(code));
    roomTimers.delete(code);
  }
  if (botTimers.has(code)) {
    clearTimeout(botTimers.get(code));
    botTimers.delete(code);
  }
}

function clearOfflineRoomTimer(code) {
  if (offlineRoomTimers.has(code)) {
    clearTimeout(offlineRoomTimers.get(code));
    offlineRoomTimers.delete(code);
  }
}

function clearOfflinePlayerTimer(code, playerId) {
  const key = `${code}:${playerId}`;
  if (offlinePlayerTimers.has(key)) {
    clearTimeout(offlinePlayerTimers.get(key));
    offlinePlayerTimers.delete(key);
  }
}

function clearAllRoomTimers(code) {
  clearTurnTimers(code);
  clearOfflineRoomTimer(code);
  for (const [k, t] of offlinePlayerTimers.entries()) {
    if (k.startsWith(`${code}:`)) {
      clearTimeout(t);
      offlinePlayerTimers.delete(k);
    }
  }
}

function hasConnectedHuman(room) {
  return Boolean(room && room.players.some((p) => !p.isBot && p.connected));
}

function hasAnyHuman(room) {
  return Boolean(room && room.players.some((p) => !p.isBot));
}

async function destroyRoom(code, reason = 'empty') {
  if (!code) return;
  const upper = String(code).toUpperCase();
  clearAllRoomTimers(upper);
  await store.delete(upper);
  io.in(upper).socketsLeave(upper);
  console.log(`[Room] Deleted room ${upper} (${reason})`);
}

function ensureActiveHost(room) {
  const currentHost = room.players.find((p) => p.id === room.hostId && !p.isBot && p.connected);
  if (currentHost) return false;
  const nextHost = room.players.find((p) => !p.isBot && p.connected)
    || room.players.find((p) => !p.isBot);
  if (nextHost && nextHost.id !== room.hostId) {
    room.hostId = nextHost.id;
    return true;
  }
  return false;
}

function scheduleOfflineRoomCleanup(room) {
  const code = room.code.toUpperCase();
  // Tạm dừng toàn bộ lượt Bot & timer tự đánh khi không còn ai online để không tốn CPU & Redis!
  clearTurnTimers(code);
  clearOfflineRoomTimer(code);

  if (!hasAnyHuman(room)) {
    destroyRoom(code, 'only_bots');
    return;
  }

  room.allOfflineSince = room.allOfflineSince || Date.now();
  const waitMs = room.status === 'finished'
    ? OFFLINE_DELETE_FINISHED_MS
    : room.status === 'lobby'
      ? OFFLINE_DELETE_LOBBY_MS
      : OFFLINE_DELETE_PLAYING_MS;

  const timer = setTimeout(async () => {
    offlineRoomTimers.delete(code);
    const latest = await store.get(code);
    if (!latest) return;
    if (!hasConnectedHuman(latest)) {
      await destroyRoom(code, `all_offline_${latest.status}`);
    }
  }, waitMs);
  if (timer.unref) timer.unref();
  offlineRoomTimers.set(code, timer);
}

function broadcastState(room, includeChat = false) {
  io.to(room.code).emit('room:state', engine.serializeRoom(room, { includeChat }));
}

function isPlayerStillConnectedInRoom(code, playerId, ignoringSocketId = null) {
  const roomSet = io.sockets.adapter.rooms.get(code);
  if (!roomSet) return false;
  for (const sid of roomSet) {
    if (sid === ignoringSocketId) continue;
    const s = io.sockets.sockets.get(sid);
    if (s && s.data.playerId === playerId) return true;
  }
  return false;
}

function scheduleTurn(room, extraDelayMs = 0) {
  clearTurnTimers(room.code);
  if (room.status !== 'playing') {
    room.turnDeadline = null;
    return;
  }

  // Nếu cả phòng đều đã offline thì dừng ngay vòng lặp Bot, chờ xoá phòng!
  if (!hasConnectedHuman(room)) {
    room.turnDeadline = null;
    scheduleOfflineRoomCleanup(room);
    return;
  }

  const current = room.players[room.turnIndex];
  if (!current) return;

  const delay = Math.max(0, extraDelayMs);
  // Người chơi đang mất kết nối chỉ chờ 4s để không làm kẹt những người đang online khác
  const turnWaitSec = current.connected ? room.settings.turnSeconds : 4;
  room.turnDeadline = Date.now() + delay + turnWaitSec * 1000;

  if (current.isBot) {
    const bt = setTimeout(() => runBotAction(room.code, current.id), Math.max(600, delay + 500));
    botTimers.set(room.code, bt);
    return;
  }

  const rt = setTimeout(async () => {
    const latest = await store.get(room.code);
    if (!latest || latest.status !== 'playing') return;
    if (!hasConnectedHuman(latest)) {
      scheduleOfflineRoomCleanup(latest);
      return;
    }
    const cur = latest.players[latest.turnIndex];
    if (!cur || cur.id !== current.id) return;

    if (latest.turnPhase === 'roll') {
      const rollRes = engine.rollDiceForCurrentPlayer(latest, cur.id);
      if (rollRes.ok) {
        io.to(latest.code).emit('game:rolled', {
          playerId: cur.id,
          dice: rollRes.dice,
          autoPassed: rollRes.autoPassed,
          timedOut: true,
        });
        let nextDelay = 2400;
        if (!rollRes.autoPassed) {
          const horseId = engine.chooseBotMove(latest);
          if (horseId !== null) {
            const moveRes = engine.executeMove(latest, cur.id, horseId);
            if (moveRes.ok) {
              io.to(latest.code).emit('game:moved', moveRes.moveResult);
              nextDelay += estimateMoveAnimMs(moveRes.moveResult);
            }
          }
        }
        scheduleTurn(latest, nextDelay);
        await store.save(latest);
        broadcastState(latest);
      }
    } else if (latest.turnPhase === 'move') {
      const horseId = engine.chooseBotMove(latest);
      if (horseId !== null) {
        const moveRes = engine.executeMove(latest, cur.id, horseId);
        if (moveRes.ok) {
          io.to(latest.code).emit('game:moved', moveRes.moveResult);
          scheduleTurn(latest, estimateMoveAnimMs(moveRes.moveResult));
          await store.save(latest);
          broadcastState(latest);
        }
      }
    }
  }, delay + turnWaitSec * 1000 + 400);

  roomTimers.set(room.code, rt);
}

function estimateMoveAnimMs(moveResult) {
  if (!moveResult) return 600;
  const steps = moveResult.fromProgress === -1 ? 1 : Math.max(1, moveResult.toProgress - moveResult.fromProgress);
  const hopMs = steps * 205;
  const fxMs = moveResult.kicked && moveResult.kicked.length > 0 ? 1450 : (moveResult.finishedHorse ? 600 : 300);
  return hopMs + fxMs;
}

async function runBotAction(roomCode, botId) {
  const room = await store.get(roomCode);
  if (!room || room.status !== 'playing') return;
  if (!hasConnectedHuman(room)) {
    scheduleOfflineRoomCleanup(room);
    return;
  }
  const current = room.players[room.turnIndex];
  if (!current || current.id !== botId || !current.isBot) return;

  if (room.turnPhase === 'roll') {
    const rollRes = engine.rollDiceForCurrentPlayer(room, botId);
    if (!rollRes.ok) return;

    io.to(room.code).emit('game:rolled', {
      playerId: botId,
      dice: rollRes.dice,
      autoPassed: rollRes.autoPassed,
    });

    if (rollRes.autoPassed) {
      scheduleTurn(room, 2400);
      await store.save(room);
      broadcastState(room);
    } else {
      await store.save(room);
      broadcastState(room);
      const bt = setTimeout(() => runBotAction(roomCode, botId), 2350);
      botTimers.set(roomCode, bt);
    }
  } else if (room.turnPhase === 'move') {
    const horseId = engine.chooseBotMove(room);
    if (horseId === null) return;

    const moveRes = engine.executeMove(room, botId, horseId);
    if (!moveRes.ok) return;

    io.to(room.code).emit('game:moved', moveRes.moveResult);
    scheduleTurn(room, estimateMoveAnimMs(moveRes.moveResult));
    await store.save(room);
    broadcastState(room);
  }
}

async function handleExplicitLeave(socket, roomCodeArg, playerIdArg) {
  const code = String(roomCodeArg || socket.data.roomCode || '').trim().toUpperCase();
  const pId = playerIdArg || socket.data.playerId;
  socket.data.roomCode = null;
  if (!code || !pId) return;

  socket.leave(code);
  clearOfflinePlayerTimer(code, pId);

  const room = await store.get(code);
  if (!room) return;

  if (room.status === 'lobby') {
    room.players = room.players.filter((p) => p.id !== pId);
    if (!hasConnectedHuman(room)) {
      await destroyRoom(code, 'left_empty_lobby');
      return;
    }
    ensureActiveHost(room);
    await store.save(room);
    broadcastState(room);
    return;
  }

  // Đang trong trận hoặc đã kết thúc:
  const leaving = room.players.find((p) => p.id === pId);
  if (leaving) {
    leaving.connected = false;
  }

  // Nếu không còn người thật nào online trong phòng -> xoá phòng ngay lập tức!
  if (!hasConnectedHuman(room)) {
    await destroyRoom(code, 'last_human_left_match');
    return;
  }

  // Nếu vẫn còn người thật khác đang chơi -> chuyển ghế người thoát thành Bot AI để ván đấu không bị kẹt
  if (leaving && !leaving.isBot) {
    leaving.isBot = true;
    leaving.connected = true;
    if (!leaving.name.startsWith('Bot ')) {
      leaving.name = `Bot ${leaving.name}`.slice(0, 18);
    }
  }
  ensureActiveHost(room);

  if (room.status === 'playing' && room.players[room.turnIndex]?.id === pId) {
    scheduleTurn(room, 300);
  }
  await store.save(room);
  broadcastState(room);
}

// Bộ dọn rác định kỳ mỗi 60s để giải phóng RAM & Redis cho các phòng treo / không hoạt động
const gcInterval = setInterval(async () => {
  const now = Date.now();
  for (const room of store.values()) {
    const code = room.code;
    const idleMs = now - (room.updatedAt || room.createdAt || now);

    if (!hasAnyHuman(room)) {
      await destroyRoom(code, 'gc_no_humans');
      continue;
    }
    if (!hasConnectedHuman(room)) {
      const offlineMs = now - (room.allOfflineSince || room.updatedAt || now);
      if (offlineMs >= OFFLINE_DELETE_PLAYING_MS) {
        await destroyRoom(code, 'gc_all_offline');
        continue;
      }
    }
    if (
      (room.status === 'finished' && idleMs > IDLE_FINISHED_MAX_MS) ||
      (room.status === 'lobby' && idleMs > IDLE_LOBBY_MAX_MS) ||
      (room.status === 'playing' && idleMs > IDLE_PLAYING_MAX_MS)
    ) {
      await destroyRoom(code, `gc_idle_${room.status}`);
    }
  }
}, 60 * 1000);
if (gcInterval.unref) gcInterval.unref();

io.on('connection', (socket) => {
  socket.data.roomCode = null;
  socket.data.playerId = null;

  socket.on('room:create', async ({ playerId, name, avatar, horseSkins, stableSkin, preferredColor, preferredSlot }, cb) => {
    try {
      if (!playerId) return cb?.({ ok: false, error: 'Thiếu playerId.' });

      if (socket.data.roomCode) {
        await handleExplicitLeave(socket, socket.data.roomCode, socket.data.playerId);
      }

      let code = engine.generateRoomCode();
      while (await store.get(code)) {
        code = engine.generateRoomCode();
      }

      const room = engine.createRoom(code, {
        id: playerId,
        name: (name || 'Chủ phòng').trim().slice(0, 18),
        avatar,
        horseSkins,
        stableSkin,
        preferredColor,
        preferredSlot,
      });

      await store.save(room);
      socket.join(code);
      socket.data.roomCode = code;
      socket.data.playerId = playerId;

      cb?.({ ok: true, room: engine.serializeRoom(room, { includeChat: true }) });
    } catch (err) {
      console.error('room:create error:', err);
      cb?.({ ok: false, error: 'Không thể tạo phòng.' });
    }
  });

  socket.on('room:join', async ({ roomCode, playerId, name, avatar, horseSkins, stableSkin, preferredColor, preferredSlot }, cb) => {
    try {
      const code = String(roomCode || '').trim().toUpperCase();
      if (!code || !playerId) return cb?.({ ok: false, error: 'Thiếu mã phòng.' });

      if (socket.data.roomCode && socket.data.roomCode !== code) {
        await handleExplicitLeave(socket, socket.data.roomCode, socket.data.playerId);
      }

      const room = await store.get(code);
      if (!room) return cb?.({ ok: false, error: `Phòng "${code}" không tồn tại hoặc đã đóng do trống người.` });

      const wasAllOffline = !hasConnectedHuman(room);
      const res = engine.addPlayerToRoom(room, {
        id: playerId,
        name: (name || '').trim().slice(0, 18),
        avatar,
        horseSkins,
        stableSkin,
        preferredColor,
        preferredSlot,
      });
      if (!res.ok) return cb?.(res);

      room.allOfflineSince = null;
      clearOfflineRoomTimer(code);
      clearOfflinePlayerTimer(code, playerId);
      ensureActiveHost(room);

      socket.join(code);
      socket.data.roomCode = code;
      socket.data.playerId = playerId;

      // Nếu phòng đang chơi mà trước đó tạm dừng do mọi người offline, nay có người quay lại -> tiếp tục lượt!
      if (wasAllOffline && room.status === 'playing') {
        scheduleTurn(room, 600);
      }

      await store.save(room);
      broadcastState(room, false);
      cb?.({ ok: true, room: engine.serializeRoom(room, { includeChat: true }), reconnected: res.reconnected });
    } catch (err) {
      console.error('room:join error:', err);
      cb?.({ ok: false, error: 'Lỗi khi vào phòng.' });
    }
  });

  socket.on('room:leave', async ({ roomCode, playerId } = {}, cb) => {
    try {
      await handleExplicitLeave(socket, roomCode, playerId);
      cb?.({ ok: true });
    } catch (err) {
      console.error('room:leave error:', err);
      cb?.({ ok: false });
    }
  });

  socket.on('room:changeSlot', async ({ roomCode, playerId, targetSlot }, cb) => {
    const room = await store.get(roomCode);
    if (!room) return cb?.({ ok: false, error: 'Phòng không tồn tại.' });

    const res = engine.changePlayerSlot(room, playerId, Number(targetSlot));
    if (!res.ok) return cb?.(res);

    await store.save(room);
    broadcastState(room);
    cb?.({ ok: true, slot: res.slot });
  });

  socket.on('room:updateSkins', async ({ roomCode, playerId, horseSkins, stableSkin }, cb) => {
    const room = await store.get(roomCode);
    if (!room) return cb?.({ ok: false, error: 'Phòng không tồn tại.' });

    const res = engine.updatePlayerSkins(room, playerId, horseSkins, stableSkin);
    if (!res.ok) return cb?.(res);

    await store.save(room);
    broadcastState(room);
    cb?.({ ok: true, horseSkins: res.horseSkins, stableSkin: res.stableSkin });
  });

  socket.on('room:settings', async ({ roomCode, playerId, patch }, cb) => {
    const room = await store.get(roomCode);
    if (!room) return cb?.({ ok: false, error: 'Phòng không tồn tại.' });
    if (room.hostId !== playerId) return cb?.({ ok: false, error: 'Chỉ chủ phòng mới đổi được luật.' });

    const res = engine.updateSettings(room, patch || {});
    if (!res.ok) return cb?.(res);

    await store.save(room);
    broadcastState(room);
    cb?.({ ok: true });
  });

  socket.on('room:addBot', async ({ roomCode, playerId }, cb) => {
    const room = await store.get(roomCode);
    if (!room) return cb?.({ ok: false, error: 'Phòng không tồn tại.' });
    if (room.hostId !== playerId) return cb?.({ ok: false, error: 'Chỉ chủ phòng mới thêm được Bot.' });

    const botId = `bot_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
    const res = engine.addPlayerToRoom(room, { id: botId, isBot: true });
    if (!res.ok) return cb?.(res);

    await store.save(room);
    broadcastState(room);
    cb?.({ ok: true });
  });

  socket.on('room:fillBots', async ({ roomCode, playerId }, cb) => {
    const room = await store.get(roomCode);
    if (!room) return cb?.({ ok: false, error: 'Phòng không tồn tại.' });
    if (room.hostId !== playerId) return cb?.({ ok: false, error: 'Chỉ chủ phòng mới thêm được Bot.' });

    while (room.players.length < room.settings.maxPlayers) {
      const botId = `bot_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
      const res = engine.addPlayerToRoom(room, { id: botId, isBot: true });
      if (!res.ok) break;
    }

    await store.save(room);
    broadcastState(room);
    cb?.({ ok: true });
  });

  socket.on('room:removePlayer', async ({ roomCode, playerId, targetId }, cb) => {
    const room = await store.get(roomCode);
    if (!room || room.status !== 'lobby') return cb?.({ ok: false, error: 'Không thể xóa lúc này.' });
    if (room.hostId !== playerId || targetId === room.hostId) {
      return cb?.({ ok: false, error: 'Không có quyền xóa.' });
    }

    room.players = room.players.filter((p) => p.id !== targetId);
    await store.save(room);
    broadcastState(room);
    cb?.({ ok: true });
  });

  socket.on('room:start', async ({ roomCode, playerId }, cb) => {
    const room = await store.get(roomCode);
    if (!room) return cb?.({ ok: false, error: 'Phòng không tồn tại.' });
    if (room.hostId !== playerId) return cb?.({ ok: false, error: 'Chỉ chủ phòng mới bắt đầu được.' });

    const res = engine.startGame(room);
    if (!res.ok) return cb?.(res);

    scheduleTurn(room);
    await store.save(room);
    broadcastState(room);
    cb?.({ ok: true });
  });

  socket.on('room:rematch', async ({ roomCode, playerId }, cb) => {
    const room = await store.get(roomCode);
    if (!room) return cb?.({ ok: false, error: 'Phòng không tồn tại.' });
    if (room.hostId !== playerId) return cb?.({ ok: false, error: 'Chỉ chủ phòng mới chơi lại được.' });

    clearTurnTimers(room.code);
    // Loại bỏ những người thật đã offline khỏi phòng chờ ván mới
    room.players = room.players.filter((p) => p.isBot || p.connected);
    if (!hasConnectedHuman(room)) {
      await destroyRoom(room.code, 'rematch_no_humans');
      return cb?.({ ok: false });
    }
    ensureActiveHost(room);
    room.status = 'lobby';
    room.winnerId = null;
    room.validMoves = [];
    room.lastDice = [];
    await store.save(room);
    broadcastState(room);
    cb?.({ ok: true });
  });

  socket.on('game:roll', async ({ roomCode, playerId }, cb) => {
    const room = await store.get(roomCode);
    if (!room) return cb?.({ ok: false, error: 'Phòng không tồn tại.' });

    const res = engine.rollDiceForCurrentPlayer(room, playerId);
    if (!res.ok) return cb?.(res);

    io.to(room.code).emit('game:rolled', {
      playerId,
      dice: res.dice,
      autoPassed: res.autoPassed,
    });

    if (res.autoPassed) {
      scheduleTurn(room, 2400);
    }
    await store.save(room);
    broadcastState(room);
    cb?.({ ok: true, ...res });
  });

  socket.on('game:move', async ({ roomCode, playerId, horseId }, cb) => {
    const room = await store.get(roomCode);
    if (!room) return cb?.({ ok: false, error: 'Phòng không tồn tại.' });

    const res = engine.executeMove(room, playerId, Number(horseId));
    if (!res.ok) return cb?.(res);

    io.to(room.code).emit('game:moved', res.moveResult);
    scheduleTurn(room, estimateMoveAnimMs(res.moveResult));
    await store.save(room);
    broadcastState(room);
    cb?.({ ok: true, moveResult: res.moveResult });
  });

  socket.on('chat:send', async ({ roomCode, playerId, text }, cb) => {
    const now = Date.now();
    if (now - (lastChatAt.get(socket.id) || 0) < 450) {
      return cb?.({ ok: false, error: 'Nhắn chậm lại chút nha!' });
    }
    lastChatAt.set(socket.id, now);

    const room = await store.get(roomCode);
    if (!room) return cb?.({ ok: false, error: 'Phòng không tồn tại.' });

    const player = room.players.find((p) => p.id === playerId);
    if (!player) return cb?.({ ok: false, error: 'Bạn không ở trong phòng.' });

    const clean = String(text || '').trim().slice(0, 140);
    if (!clean) return cb?.({ ok: false });

    const msg = {
      id: `${now}_${Math.floor(Math.random() * 1000)}`,
      playerId: player.id,
      name: player.name,
      avatar: player.avatar,
      slot: player.slot,
      text: clean,
      time: now,
    };

    room.chat.push(msg);
    if (room.chat.length > 25) room.chat = room.chat.slice(-25);

    await store.save(room);
    io.to(room.code).emit('chat:message', msg);
    cb?.({ ok: true });
  });

  socket.on('emote:send', async ({ roomCode, playerId, emoji }, cb) => {
    const now = Date.now();
    if (now - (lastEmoteAt.get(socket.id) || 0) < 900) {
      return cb?.({ ok: false });
    }
    lastEmoteAt.set(socket.id, now);

    const room = await store.get(roomCode);
    if (!room) return cb?.({ ok: false });

    const player = room.players.find((p) => p.id === playerId);
    if (!player) return cb?.({ ok: false });

    const allowed = ['😂', '😭', '😡', '🔥', '🐎', '👏', '😎', '💥'];
    const safeEmoji = allowed.includes(emoji) ? emoji : '😂';

    io.to(room.code).emit('emote:event', {
      playerId: player.id,
      name: player.name,
      avatar: player.avatar,
      slot: player.slot,
      emoji: safeEmoji,
    });
    cb?.({ ok: true });
  });

  socket.on('disconnect', async () => {
    lastChatAt.delete(socket.id);
    lastEmoteAt.delete(socket.id);
    const { roomCode, playerId } = socket.data;
    if (!roomCode || !playerId) return;

    const code = String(roomCode).toUpperCase();
    // Nếu người chơi vẫn còn kết nối ở một tab/socket mới khác thì bỏ qua
    if (isPlayerStillConnectedInRoom(code, playerId, socket.id)) return;

    const room = await store.get(code);
    if (!room) return;
    const p = room.players.find((pl) => pl.id === playerId);
    if (!p) return;

    p.connected = false;
    p.disconnectedAt = Date.now();

    // Trường hợp 1: Toàn bộ người thật trong phòng đều đã offline -> tạm dừng ngay Bot & hẹn xoá phòng!
    if (!hasConnectedHuman(room)) {
      room.allOfflineSince = Date.now();
      scheduleOfflineRoomCleanup(room);
      await store.save(room);
      return;
    }

    // Trường hợp 2: Vẫn còn người thật khác đang online trong phòng
    const hostChanged = ensureActiveHost(room);

    if (room.status === 'lobby') {
      // Nếu người chơi rớt mạng ở phòng chờ quá 45s không vào lại -> tự xoá khỏi ghế phòng chờ
      clearOfflinePlayerTimer(code, playerId);
      const pt = setTimeout(async () => {
        offlinePlayerTimers.delete(`${code}:${playerId}`);
        const latest = await store.get(code);
        if (!latest || latest.status !== 'lobby') return;
        const target = latest.players.find((pl) => pl.id === playerId);
        if (target && !target.connected) {
          latest.players = latest.players.filter((pl) => pl.id !== playerId);
          if (!hasConnectedHuman(latest)) {
            await destroyRoom(code, 'lobby_offline_prune_empty');
            return;
          }
          ensureActiveHost(latest);
          await store.save(latest);
          broadcastState(latest);
        }
      }, OFFLINE_DELETE_LOBBY_MS);
      if (pt.unref) pt.unref();
      offlinePlayerTimers.set(`${code}:${playerId}`, pt);
    } else if (room.status === 'playing' && room.players[room.turnIndex]?.id === playerId) {
      // Nếu đang tới lượt người vừa rớt mạng -> rút ngắn thời gian chờ xuống 4s để bàn không bị treo
      scheduleTurn(room, 0);
    }

    await store.save(room);
    if (hostChanged || room.status === 'lobby') {
      broadcastState(room);
    }
  });
});

server.listen(PORT, () => {
  console.log(`🐴 Cờ Cá Ngựa Party server running at http://localhost:${PORT}`);
});
