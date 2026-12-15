const { Redis } = require('@upstash/redis');

const ROOM_TTL_SECONDS = 60 * 60 * 2; // 2 giờ tự hết hạn

class RoomStore {
  constructor() {
    this.memory = new Map();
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

  async get(roomCode) {
    const code = roomCode.toUpperCase();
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
      // Lưu snapshot không đồng bộ để không làm chậm lượt chơi
      this.redis
        .set(this._key(code), JSON.stringify(room), { ex: ROOM_TTL_SECONDS })
        .catch((err) => console.error('[Store] Redis set error:', err.message));
    }
  }

  async delete(roomCode) {
    const code = roomCode.toUpperCase();
    this.memory.delete(code);
    if (this.redis) {
      this.redis
        .del(this._key(code))
        .catch((err) => console.error('[Store] Redis del error:', err.message));
    }
  }

  listCodes() {
    return Array.from(this.memory.keys());
  }
}

module.exports = new RoomStore();
