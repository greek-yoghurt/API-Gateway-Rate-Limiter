const jwt = require('jsonwebtoken');

function authenticateToken(req, res, next) {
    const authHeader = req.headers['authorization'];

    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
        return res.status(401).json({ 
            error: "Access Denied", 
            message: "Missing token! Please attach your JWT as a Bearer token." 
        });
    }

    try {
        const verifiedUser = jwt.verify(token, process.env.JWT_SECRET || 'super_secret_gateway_master_key_123!');

        req.user = verifiedUser; 
        
        next(); 
    } catch (error) {
        return res.status(403).json({ 
            error: "Invalid Token", 
            message: "Your token is altered, corrupted, or expired." 
        });
    }
}

module.exports = { authenticateToken };