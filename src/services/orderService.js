const express = require('express');
const app = express();
const PORT = 4002;

app.use(express.json());

app.get('/history', (req, res) => {
    res.json({
        service: "Order Microservice",
        port: PORT,
        orders: [
            { orderId: "ORD-1001", total: 49.99, status: "Shipped" },
            { orderId: "ORD-2004", total: 120.00, status: "Processing" }
        ]
    });
});

app.listen(PORT, () => console.log(`📦 Order Service running on port ${PORT}`));