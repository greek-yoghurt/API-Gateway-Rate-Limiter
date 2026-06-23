const redis = require('redis');

const redisClient = redis.createClient({
    url: 'redis://localhost:6379'
});

redisClient.connect()
    .then(() => console.log('🪙 Token Bucket Redis Client Connected'))
    .catch(err => console.error('Redis Connection Error:', err));


const BUCKET_CAPACITY = 5;      
const REFILL_RATE_PER_SEC = 0.2; 

async function tokenBucketRateLimiter(req, res, next) {
    const clientId = `tb:${req.ip}`; 
    const now = Date.now(); 

    try {
        
        const bucketData = await redisClient.hGetAll(clientId);

        let tokens = BUCKET_CAPACITY;
        let lastRefilled = now;

        
        if (bucketData.tokens !== undefined && bucketData.lastRefilled !== undefined) {
            const previousTokens = parseFloat(bucketData.tokens);
            const previousRefillTime = parseInt(bucketData.lastRefilled);

            
            const timeElapsed = (now - previousRefillTime) / 1000;
            
            
            const tokensToAdd = timeElapsed * REFILL_RATE_PER_SEC;
            
            
            tokens = Math.min(BUCKET_CAPACITY, previousTokens + tokensToAdd);
            lastRefilled = now;
        }


        if (tokens >= 1) {
            // Spend 1 token
            tokens = tokens - 1;

            
            await redisClient.hSet(clientId, {
                tokens: tokens.toString(),
                lastRefilled: now.toString()
            });

            
            await redisClient.expire(clientId, 3600);

            return next(); // Pass through safely to the service
        } else {
           
            return res.status(429).json({
                error: "Rate limit exceeded (Token Bucket)",
                message: "Your bucket is empty. Please wait for tokens to regenerate."
            });
        }

    } catch (error) {
        console.error("Token Bucket Error:", error);
        next(); 
    }
}

module.exports = { tokenBucketRateLimiter };