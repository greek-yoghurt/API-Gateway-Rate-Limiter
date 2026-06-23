const jwt = require('jsonwebtoken');
const redis = require('redis');
const crypto = require('crypto');

const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379';
console.log("LOG -> Connecting to Redis at:", redisUrl);

// Initialize both client instances
const redisClient = redis.createClient({ url: redisUrl });
const rateLimitClient = redis.createClient({ url: redisUrl });

redisClient.on('error', (err) => console.error('❌ Redis Token Client Error', err));
redisClient.on('connect', () => console.log('🔄 Redis Token Client Connected Successfully'));

rateLimitClient.on('error', (err) => console.error('❌ Redis Rate Limiter Client Error', err));
rateLimitClient.on('connect', () => console.log('🔄 Redis Rate Limiter Client Connected Successfully'));

// 🚀 Unified async block to connect BOTH clients securely on startup
(async () => {
    try {
        if (!redisClient.isOpen) {
            await redisClient.connect();
        }
        if (!rateLimitClient.isOpen) {
            await rateLimitClient.connect();
        }
    } catch (err) {
        console.error('❌ Critical Error during Redis Cluster Initialization:', err);
    }
})();

const JWT_SECRET = process.env.JWT_SECRET || 'super_secret_key';
const ACCESS_TOKEN_EXPIRY = '15m'; 
const REFRESH_TOKEN_EXPIRY_SECONDS = 7 * 24 * 60 * 60; 

async function generateTokenPair(userId, role) {
    // 1. Sign a short-lived access token
    const accessToken = jwt.sign({ id: userId, role: role }, JWT_SECRET, { expiresIn: ACCESS_TOKEN_EXPIRY });

    // 2. Generate a secure, opaque, high-entropy string for the refresh token
    const refreshToken = crypto.randomBytes(40).toString('hex');

    // 3. Persist the refresh token in Redis with metadata
    const tokenKey = `refresh_token:${refreshToken}`;
    await redisClient.set(tokenKey, JSON.stringify({ userId, role }), {
        EX: REFRESH_TOKEN_EXPIRY_SECONDS
    });

    return { accessToken, refreshToken };
}

// 🚀 Export BOTH clients so your rate limiter middleware can grab the working connected instance!
module.exports = { generateTokenPair, redisClient, rateLimitClient };