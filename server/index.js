require('dotenv').config();
const path = require('path');
const http = require('http');
const express = require('express');
const { Server } = require('socket.io');

const store = require('./redisStore');
const engine = require('./gameEngine');

const PORT = process.env.PORT || 3000;

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
  },
});

app.use(express.static(path.join(__dirname, '..', 'public')));

app.get('/health', (_req, res) => {
  res.json({
    ok: true,
    redis: store.isRedisEnabled,
    activeRooms: store.listCodes().length,
    uptime: Math.floor(process.uptime()),
  });
});

// Timers & Rate Limits (per room / per socket)
const roomTimers = new Map();
const botTimers = new Map();
const lastChatAt = new Map();
const lastEmoteAt = new Map();

function clearRoomTimers(code) {
  if (roomTimers.has(code)) {
    clearTimeout(roomTimers.get(code));
    roomTimers.delete(code);
  }
  if (botTimers.has(code)) {
    clearTimeout(botTimers.get(code));
    botTimers.delete(code);
  }
}

function broadcastState(room) {
  io.to(room.code).emit('room:state', engine.serializeRoom(room));
}

function scheduleTurn(room, extraDelayMs = 0) {
  clearRoomTimers(room.code);
  if (room.status !== 'playing') {
    room.turnDeadline = null;
    return;
  }

  const current = room.players[room.turnIndex];
  if (!current) return;

  const delay = Math.max(0, extraDelayMs);
  room.turnDeadline = Date.now() + delay + room.settings.turnSeconds * 1000;

  if (current.isBot) {
    const bt = setTimeout(() => runBotAction(room.code, current.id), Math.max(600, delay + 500));
    botTimers.set(room.code, bt);
    return;
  }

  // Timeout cho người chơi thật nếu AFK (tính sau khi animation trước chạy xong)
  const rt = setTimeout(async () => {
    const latest = await store.get(room.code);
    if (!latest || latest.status !== 'playing') return;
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
  }, delay + room.settings.turnSeconds * 1000 + 400);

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
      // Chờ animation xúc xắc (2.35s) chạy xong hẳn mới tới lượt kế tiếp
      scheduleTurn(room, 2400);
      await store.save(room);
      broadcastState(room);
    } else {
      await store.save(room);
      broadcastState(room);
      // Chờ animation xúc xắc mờ hẳn rồi Bot mới cho ngựa nhảy
      const bt = setTimeout(() => runBotAction(roomCode, botId), 2350);
      botTimers.set(room.code, bt);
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

io.on('connection', (socket) => {
  socket.data.roomCode = null;
  socket.data.playerId = null;

  socket.on('room:create', async ({ playerId, name, avatar, horseSkins }, cb) => {
    try {
      if (!playerId) return cb?.({ ok: false, error: 'Thiếu playerId.' });

      let code = engine.generateRoomCode();
      while (await store.get(code)) {
        code = engine.generateRoomCode();
      }

      const room = engine.createRoom(code, {
        id: playerId,
        name: (name || 'Chủ phòng').trim().slice(0, 18),
        avatar,
        horseSkins,
      });

      await store.save(room);
      socket.join(code);
      socket.data.roomCode = code;
      socket.data.playerId = playerId;

      cb?.({ ok: true, room: engine.serializeRoom(room) });
    } catch (err) {
      console.error('room:create error:', err);
      cb?.({ ok: false, error: 'Không thể tạo phòng.' });
    }
  });

  socket.on('room:join', async ({ roomCode, playerId, name, avatar, horseSkins }, cb) => {
    try {
      const code = String(roomCode || '').trim().toUpperCase();
      if (!code || !playerId) return cb?.({ ok: false, error: 'Thiếu mã phòng.' });

      const room = await store.get(code);
      if (!room) return cb?.({ ok: false, error: `Không tìm thấy phòng "${code}".` });

      const res = engine.addPlayerToRoom(room, {
        id: playerId,
        name: (name || '').trim().slice(0, 18),
        avatar,
        horseSkins,
      });
      if (!res.ok) return cb?.(res);

      await store.save(room);
      socket.join(code);
      socket.data.roomCode = code;
      socket.data.playerId = playerId;

      broadcastState(room);
      cb?.({ ok: true, room: engine.serializeRoom(room), reconnected: res.reconnected });
    } catch (err) {
      console.error('room:join error:', err);
      cb?.({ ok: false, error: 'Lỗi khi vào phòng.' });
    }
  });

  socket.on('room:updateSkins', async ({ roomCode, playerId, horseSkins }, cb) => {
    const room = await store.get(roomCode);
    if (!room) return cb?.({ ok: false, error: 'Phòng không tồn tại.' });

    const res = engine.updatePlayerSkins(room, playerId, horseSkins);
    if (!res.ok) return cb?.(res);

    await store.save(room);
    broadcastState(room);
    cb?.({ ok: true, horseSkins: res.horseSkins });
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

    clearRoomTimers(room.code);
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
    if (room.chat.length > 60) room.chat = room.chat.slice(-60);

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

    const room = await store.get(roomCode);
    if (!room) return;
    const p = room.players.find((pl) => pl.id === playerId);
    if (p) {
      p.connected = false;
      await store.save(room);
      broadcastState(room);
    }
  });
});

server.listen(PORT, () => {
  console.log(`🐴 Cờ Cá Ngựa Party server running at http://localhost:${PORT}`);
});
