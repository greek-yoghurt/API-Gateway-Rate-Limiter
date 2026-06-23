const express = require('express');
const router = express.Router();
const { generateTokenPair, redisClient } = require('../utils/tokenEngine');

// 🔄 TOKEN REFRESH & ROTATION PORTAL
router.post('/oauth/refresh', async (req, res) => {
    const { refreshToken } = req.body;

    if (!refreshToken) {
        return res.status(400).json({ error: "invalid_request", message: "Missing refresh token." });
    }

    const tokenKey = `refresh_token:${refreshToken}`;

    try {
        // 1. Check if token exists in Redis memory
        const tokenData = await redisClient.get(tokenKey);

        if (!tokenData) {
            // 🚨 Replay Attack or Expired token detected
            return res.status(401).json({ 
                error: "invalid_grant", 
                message: "Refresh token is invalid or has been rotated. Re-authentication required." 
            });
        }

        const { userId, role } = JSON.parse(tokenData);

        // 2. ROTATION ENFORCEMENT: Burn the used token instantly
        await redisClient.del(tokenKey);

        // 3. Issue the replacement sliding pair
        const tokens = await generateTokenPair(userId, role);

        res.json(tokens);

    } catch (error) {
        console.error("Refresh Rotation Error:", error);
        res.status(500).json({ error: "server_error" });
    }
});

// 🚫 TOKEN REVOCATION (LOGOUT)
router.post('/oauth/revoke', async (req, res) => {
    const { refreshToken } = req.body;
    
    if (refreshToken) {
        await redisClient.del(`refresh_token:${refreshToken}`);
    }
    
    res.json({ message: "Token successfully revoked." });
});

module.exports = router;