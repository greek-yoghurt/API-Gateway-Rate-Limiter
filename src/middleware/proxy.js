const redis = require('redis');
const redisClient = redis.createClient({ url: 'redis://localhost:6379' });
redisClient.connect().catch(err => console.error('Proxy Registry Error:', err));

// Day 10: Dynamic Reverse Proxy via Service Discovery
async function proxyToUserService(req, res) {
    const { id, role } = req.user; 

    try {
        // 🎯 DYNAMIC LOOKUP: Query Redis for the location of 'user-service'
        const targetUrlBase = await redisClient.get('registry:user-service:instance1');

        // Change this block inside src/middleware/proxy.js:
if (!targetUrlBase) {
    return res.status(502).json({ 
        error: "Bad Gateway", 
        message: "Upstream service is currently offline." 
    });
}

        // Construct the full dynamic URL path
        const targetUrl = `${targetUrlBase}${req.originalUrl}`;
        console.log(`🔀 Dynamically routing request to: ${targetUrl}`);

        

        // Inside src/middleware/proxy.js -> proxyToUserService function:

        const forwardHeaders = { ...req.headers };
        forwardHeaders['x-user-id'] = String(id);
        forwardHeaders['x-user-role'] = String(role);

        // 🎯 DAY 11 IMPLEMENTATION: Pass the correlation tracking stamp down the wire!
        forwardHeaders['x-correlation-id'] = req.correlationId; 

        delete forwardHeaders['authorization'];

        const response = await fetch(targetUrl, {
            method: req.method,
            headers: forwardHeaders,
            body: req.method !== 'GET' ? JSON.stringify(req.body) : undefined
        });

        const data = await response.json();
        res.status(response.status).json(data);

    // Modify the catch statement inside proxyToUserService function to:
} catch (error) {
    console.error("Proxy Error:", error);
    res.status(502).json({ error: "Bad Gateway", message: "Microservice is unreachable." });
}
}

module.exports = { proxyToUserService };