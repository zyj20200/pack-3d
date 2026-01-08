
import express from 'express';
import bodyParser from 'body-parser';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import Packer from './packer.js';

// Load env vars
dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 5500;

// Auth Configuration
const AUTH_USER = process.env.AUTH_USER || 'admin';
const AUTH_PASS = process.env.AUTH_PASS || 'admin';
const AUTH_ENABLED = true;

app.use(bodyParser.json());
app.use(express.static(path.join(__dirname, 'public')));

// Login Endpoint
app.post('/api/login', (req, res) => {
    const { username, password } = req.body;
    if (username === AUTH_USER && password === AUTH_PASS) {
        // Simple token: just base64 of credentials
        const token = Buffer.from(`${username}:${password}`).toString('base64');
        res.json({ success: true, token });
    } else {
        res.status(401).json({ success: false, error: 'Invalid credentials' });
    }
});

// Middleware to check auth
const requireAuth = (req, res, next) => {
    if (!AUTH_ENABLED) return next();
    
    const token = req.headers.authorization?.replace('Bearer ', '');
    const expectedToken = Buffer.from(`${AUTH_USER}:${AUTH_PASS}`).toString('base64');
    
    if (token === expectedToken) {
        next();
    } else {
        res.status(401).json({ error: 'Unauthorized' });
    }
};

app.post('/api/calculate', requireAuth, (req, res) => {
    const { container, boxes } = req.body;
    
    // Validate inputs
    if (!container || !boxes) {
        return res.status(400).json({ error: 'Missing container or boxes data' });
    }

    // Initialize Packer
    // Note: logic uses width(x), height(y), depth(z)
    // Front-end sends: L (x), H (y), W (z).
    // Let's ensure consistency.
    // Frontend sends: { cL, cH, cW, maxStackH }
    // Packer expects: containerW, containerH, containerD
    // Let's map: L->W(x), H->H(y), W->D(z) (using Packer's internal naming x,y,z)
    // Packer(x, y, z)
    
    // In packer.js: constructor(containerW, containerH, containerD) -> x, y, z
    // So we pass cL, effectiveH, cW
    const effectiveH = Math.min(container.cH, container.maxStackH || container.cH);
    
    const packer = new Packer(container.cL, effectiveH, container.cW);
    
    // Pack
    const placedBoxes = packer.pack(boxes);
    const unpackedBoxes = boxes.filter(b => !b.placed);
    
    res.json({
        placedBoxes: placedBoxes,
        unpackedBoxes: unpackedBoxes,
        stats: {
            totalVolume: container.cL * container.cH * container.cW,
            packedCount: placedBoxes.length,
            totalCount: boxes.length
        }
    });
});

app.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
});
