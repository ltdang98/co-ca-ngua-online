const { Redis } = require('@upstash/redis');

const ROOM_TTL_SECONDS = 60 * 30; // 30 phút tự hết hạn trên Redis
const REDIS_SAVE_DEBOUNCE_MS = 450; // Gom nhiều cập nhật liên tiếp thành 1 lệnh ghi Redis

class RoomStore {
  constructor() {
    this.memory = new Map();
    this.pendingSaves = new Map(); // code -> Timeout
    this.redis = null;

    if (process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN) {
      this.redis = new Redis({
        url: process.env.UPSTASH_REDIS_REST_URL,
        token: process.env.UPSTASH_REDIS_REST_TOKEN,
      });
      console.log('[Store] Connected to Upstash Redis');
    } else {
      console.log('[Store] UPSTASH_REDIS env not set — using in-memory store (local dev mode)');
    }
  }

  get isRedisEnabled() {
    return Boolean(this.redis);
  }

  _key(roomCode) {
    return `cocangua:room:${roomCode.toUpperCase()}`;
  }

  _cancelPendingSave(code) {
    const t = this.pendingSaves.get(code);
    if (t) {
      clearTimeout(t);
      this.pendingSaves.delete(code);
    }
  }

  async get(roomCode) {
    if (!roomCode) return null;
    const code = String(roomCode).toUpperCase();
    if (this.memory.has(code)) {
      return this.memory.get(code);
    }
    if (this.redis) {
      try {
        const data = await this.redis.get(this._key(code));
        if (data) {
          const parsed = typeof data === 'string' ? JSON.parse(data) : data;
          this.memory.set(code, parsed);
          return parsed;
        }
      } catch (err) {
        console.error('[Store] Redis get error:', err.message);
      }
    }
    return null;
  }

  async save(room) {
    const code = room.code.toUpperCase();
    room.updatedAt = Date.now();
    this.memory.set(code, room);

    if (this.redis) {
      this._cancelPendingSave(code);
      const timer = setTimeout(() => {
        this.pendingSaves.delete(code);
        const latest = this.memory.get(code);
        if (!latest) return;
        this.redis
          .set(this._key(code), JSON.stringify(latest), { ex: ROOM_TTL_SECONDS })
          .catch((err) => console.error('[Store] Redis set error:', err.message));
      }, REDIS_SAVE_DEBOUNCE_MS);
      if (timer.unref) timer.unref();
      this.pendingSaves.set(code, timer);
    }
  }

  async delete(roomCode) {
    if (!roomCode) return;
    const code = String(roomCode).toUpperCase();
    this._cancelPendingSave(code);
    this.memory.delete(code);
    if (this.redis) {
      this.redis
        .del(this._key(code))
        .catch((err) => console.error('[Store] Redis del error:', err.message));
    }
  }

  values() {
    return Array.from(this.memory.values());
  }

  listCodes() {
    return Array.from(this.memory.keys());
  }
}

module.exports = new RoomStore();
