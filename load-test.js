import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
    stages: [
        { duration: '10s', target: 50 },  // Ramp up to 50 concurrent users
        { duration: '20s', target: 100 }, // Hold steady stress testing at 100 users
        { duration: '5s', target: 0 },    // Cool down back to zero
    ],
    thresholds: {
        http_req_failed: ['rate<0.01'],   // The test fails if error rate hits >1%
    },
};

export default function () {
    // Change this line:

const url = 'http://api-gateway:3000/api/login';
    const payload = JSON.stringify({
        username: 'admin',
        password: 'password123',
    });

    const params = {
        headers: {
            'Content-Type': 'application/json',
        },
    };

    const res = http.post(url, payload, params);

    check(res, {
        'status is 200': (r) => r.status === 200,
    });

    sleep(0.05); // Rapid-fire pacing execution delay
}