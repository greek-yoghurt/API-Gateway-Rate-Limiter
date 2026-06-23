// 🚀 Import the ALREADY connected rateLimitClient from your token engine!
const { rateLimitClient } = require('../utils/tokenEngine'); 

// Temporarily lift the ceiling inside src/middleware/rateLimiter.js:
const WINDOW_SIZE_IN_SECONDS = 60; 
const MAX_ALLOWED_REQUESTS = 50000; // 🚀 High enough to handle the k6 onslaught

async function slidingWindowRateLimiter(req, res, next) {
    const clientId = req.ip; 
    const now = Date.now(); 

    try {
        const windowStartTime = now - (WINDOW_SIZE_IN_SECONDS * 1000);

        // 🚀 Swap 'redisClient' out for our connected 'rateLimitClient'
        // Clear stale logs out of the rolling window
        await rateLimitClient.zRemRangeByScore(clientId, 0, windowStartTime);

        // Count how many timestamps exist within the current active window
        const requestsInWindow = await rateLimitClient.zRangeByScore(clientId, windowStartTime, now);

        if (requestsInWindow.length >= MAX_ALLOWED_REQUESTS) {
            return res.status(429).json({
                error: "Too many requests!",
                message: `You are limited to ${MAX_ALLOWED_REQUESTS} requests per minute. Please try again later.`
            });
        }

        // Add the current unique timestamp token down into the sorted set
        await rateLimitClient.zAdd(clientId, {
            score: now,
            value: `${now}-${Math.random()}`
        });

        next();

    } catch (error) {
        console.error("Rate Limiter Processing Error:", error);
        // Fail-open strategy: don't brick the gateway if internal metrics trip up
        next();
    }
}

module.exports = { slidingWindowRateLimiter };