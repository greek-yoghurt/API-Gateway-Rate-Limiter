const express = require('express');
const redis = require('redis');
const app = express();

app.use(express.json());

const PORT = process.env.PORT || 4001;
const SERVICE_NAME = 'user-service';

// 🚀 1. Use the REDIS_URL environment variable from docker-compose
const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379';
const redisClient = redis.createClient({ url: redisUrl });

redisClient.connect()
    .then(async () => {
        console.log('🏁 Connected to Service Registry (Redis)');
        
        const serviceKey = `registry:${SERVICE_NAME}:instance1`;
        
        // 🚀 2. Register using its container network hostname instead of localhost!
        const serviceAddress = `http://user-service:${PORT}`;
        
        await redisClient.setEx(serviceKey, 30, serviceAddress);
        console.log(`📝 Registered "${SERVICE_NAME}" at ${serviceAddress} inside registry.`);
    })
    .catch(err => console.error('Registry Connection Error:', err));

app.get('/user/profile', (req, res) => {
    const userId = req.headers['x-user-id'];
    const userRole = req.headers['x-user-role'];

    if (!userId) {
        return res.status(400).json({ error: "Missing identity headers." });
    }

    res.json({
        service: "User Microservice (Discovered Dynamically!)",
        data: { id: userId, role: userRole }
    });
});

app.listen(PORT, '0.0.0.0', () => {
    console.log(`📡 User Service container interface open globally on port ${PORT}`);
});