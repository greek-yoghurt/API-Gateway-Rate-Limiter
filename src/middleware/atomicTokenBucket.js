const redis = require('redis');

const redisClient = redis.createClient({
    url: 'redis://localhost:6379'
});

redisClient.connect()
    .then(() => console.log('🛡️ Atomic Token Bucket (Lua) Connected'))
    .catch(err => console.error('Redis Connection Error:', err));

const BUCKET_CAPACITY = 5;
const REFILL_RATE_PER_SEC = 0.2;

const luaTokenBucketScript = `
    local key = KEYS[1]
    local capacity = tonumber(ARGV[1])
    local refill_rate = tonumber(ARGV[2])
    local now = tonumber(ARGV[3])
    
    -- 1. Fetch current bucket state from Redis Hash
    local data = redis.call('HMGET', key, 'tokens', 'lastRefilled')
    local tokens = tonumber(data[1])
    local lastRefilled = tonumber(data[2])
    
    -- 2. If it is a new user, initialize the bucket values
    if not tokens then
        tokens = capacity
        lastRefilled = now
    else
        -- Calculate time elapsed and add tokens
        local timeElapsed = (now - lastRefilled) / 1000
        tokens = math.min(capacity, tokens + (timeElapsed * refill_rate))
    end
    
    -- 3. Check if we have enough tokens to allow the request
    if tokens >= 1 then
        tokens = tokens - 1
        -- Save state back immediately
        redis.call('HMSET', key, 'tokens', tokens, 'lastRefilled', now)
        redis.call('EXPIRE', key, 3600) -- Clean up idle keys after 1 hour
        return 1 -- 1 means SUCCESS / ALLOWED
    else
        return 0 -- 0 means BLOCKED
    end
`;

async function atomicTokenBucketLimiter(req, res, next) {
    const clientId = `atomic_tb:${req.ip}`;
    const now = Date.now();

    try {
        
        const result = await redisClient.eval(luaTokenBucketScript, {
            keys: [clientId],
            arguments: [BUCKET_CAPACITY.toString(), REFILL_RATE_PER_SEC.toString(), now.toString()]
        });

        if (result === 1) {
            return next(); 
        } else {
            return res.status(429).json({
                error: "Rate limit exceeded (Atomic Bucket)",
                message: "Concurrency shield activated. Your bucket is empty."
            });
        }
    } catch (error) {
        console.error("Lua Script Error:", error);
        next(); // Fail-open
    }
}

module.exports = { atomicTokenBucketLimiter };