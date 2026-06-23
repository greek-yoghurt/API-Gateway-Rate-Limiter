const crypto = require('crypto');
const redis = require('redis');
const jwt = require('jsonwebtoken');

const redisClient = redis.createClient({ url: 'redis://localhost:6379' });
redisClient.connect().catch(err => console.error('OAuth Redis Error:', err));

// Fallback key matching our Day 5 implementation
const JWT_SECRET = process.env.JWT_SECRET || 'super_secret_gateway_master_key_123!';

// Day 6: The Authorization Endpoint
// This endpoint simulates showing a login screen and redirecting back with a code
function handleAuthorize(req, res) {
    // 1. Extract the 'state' parameter alongside our standard query fields
    const { client_id, redirect_uri, response_type, state } = req.query;

    if (!client_id || !redirect_uri || response_type !== 'code') {
        return res.status(400).json({ error: 'invalid_request', message: 'Missing parameters.' });
    }

    const authCode = crypto.randomBytes(16).toString('hex');

    const sessionData = {
        userId: 999,
        username: 'oauth_user',
        scope: 'read:profile'
    };

    redisClient.setEx(`auth_code:${authCode}`, 300, JSON.stringify(sessionData))
        .then(() => {
            // 2. CRITICAL DAY 8 IMPLEMENTATION:
            // Construct the base redirect URL
            let callbackUrl = `${redirect_uri}?code=${authCode}`;
            
            // If the client app sent a state, append it back completely untouched!
            if (state) {
                callbackUrl += `&state=${encodeURIComponent(state)}`;
            }
            
            return res.redirect(callbackUrl);
        })
        .catch(err => {
            console.error(err);
            res.status(500).json({ error: 'server_error' });
        });
}

// Day 7: The Token Exchange Endpoint
// The app calls this behind the scenes to swap the temporary code for a JWT access token
async function handleTokenExchange(req, res) {
    const { grant_type, code, redirect_uri, client_id } = req.body;

    if (grant_type !== 'authorization_code' || !code) {
        return res.status(400).json({ error: 'unsupported_grant_type' });
    }

    try {
        // Look up the authorization code inside our Redis state engine
        const codeKey = `auth_code:${code}`;
        const data = await redisClient.get(codeKey);

        if (!data) {
            return res.status(400).json({ error: 'invalid_grant', message: 'Code is invalid or expired.' });
        }

        // CRITICAL OAUTH SECURITY: One-time use token code! Delete it immediately after reading.
        await redisClient.del(codeKey);

        const sessionUser = JSON.parse(data);

        // Sign and issue a standard stateless JWT access token (Day 5 Logic)
        const accessToken = jwt.sign(
            { id: sessionUser.userId, username: sessionUser.username, scope: sessionUser.scope },
            JWT_SECRET,
            { expiresIn: '1h' }
        );

        // Return standard OAuth2 JSON compliance format back to the application client
        return res.json({
            access_token: accessToken,
            token_type: 'Bearer',
            expires_in: 3600
        });

    } catch (error) {
        console.error(error);
        return res.status(500).json({ error: 'server_error' });
    }
}

module.exports = { handleAuthorize, handleTokenExchange };