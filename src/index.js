require('dotenv').config(); 
const express = require('express');
const app = ModernExpress = express();

const authRoutes = require('./routes/auth');
const { authenticateToken } = require('./middleware/auth');
const { handleAuthorize, handleTokenExchange } = require('./middleware/oauth');
const { proxyToUserService } = require('./middleware/proxy');
const { generateTokenPair } = require('./utils/tokenEngine'); 

// 🚀 1. REMOVE atomicTokenBucketLimiter and REPLACE with your clean sliding window:
const { slidingWindowRateLimiter } = require('./middleware/rateLimiter');
app.use(slidingWindowRateLimiter);

app.use(express.json());
app.use(authRoutes); 

// 🔐 Authentication Endpoint
app.post('/api/login', async (req, res) => {
    const { username, password } = req.body;
    
    if (username === 'admin' && password === 'password123') {
        try {
            const tokens = await generateTokenPair(101, 'admin');
            return res.json({ 
                success: true, 
                accessToken: tokens.accessToken, 
                refreshToken: tokens.refreshToken 
            });
        } catch (error) {
            console.error("Login Token Generation Error:", error);
            return res.status(500).json({ error: "Internal Server Error" });
        }
    }
    return res.status(400).json({ error: "Invalid credentials" });
});

app.get('/api/secure-data', authenticateToken, (req, res) => {
    res.json({
        message: `Welcome to the secure vault, ${req.user.role}!`,
        secretSystemData: "🔑 Coordinates: 45.109, -122.682"
    });
});

app.get('/user/profile', authenticateToken, proxyToUserService);
app.get('/oauth/authorize', handleAuthorize);
app.post('/oauth/token', handleTokenExchange);

const PORT = process.env.PORT || 3000;
app.listen(PORT, '0.0.0.0', () => {
    console.log(`🚀 Gateway container interface open globally on port ${PORT}`);
});