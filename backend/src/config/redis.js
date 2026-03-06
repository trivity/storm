const Redis = require('ioredis');

let client;

function getRedisClient() {
  if (!client) {
    client = new Redis(process.env.REDIS_URL || 'redis://localhost:6379', {
      retryStrategy: (times) => {
        if (times > 3) return null;
        return Math.min(times * 200, 2000);
      },
      lazyConnect: true,
    });

    client.on('error', (err) => {
      console.warn('Redis connection error (non-fatal):', err.message);
    });
  }
  return client;
}

async function get(key) {
  try {
    return await getRedisClient().get(key);
  } catch {
    return null;
  }
}

async function set(key, value, ttlSeconds) {
  try {
    if (ttlSeconds) {
      await getRedisClient().setex(key, ttlSeconds, value);
    } else {
      await getRedisClient().set(key, value);
    }
  } catch {
    // Redis is optional for caching
  }
}

async function del(key) {
  try {
    await getRedisClient().del(key);
  } catch {
    // ignore
  }
}

module.exports = { get, set, del, getRedisClient };
