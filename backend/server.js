const express = require('express');
const cors = require('cors');
const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 5000;
const JWT_SECRET = 'shesheild_secure_jwt_token_key_2026';

// Middleware
app.use(cors());
app.use(express.json());

// Database connection
const dbPath = path.join(__dirname, 'database.sqlite');
const db = new sqlite3.Database(dbPath, (err) => {
    if (err) {
        console.error('Error connecting to SQLite database:', err.message);
    } else {
        console.log('Connected to the SQLite database.');
        initializeDatabase();
    }
});

// Configure Schema Tables
function initializeDatabase() {
    db.serialize(() => {
        // 1. Users table
        db.run(`
      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        email TEXT UNIQUE NOT NULL,
        password TEXT NOT NULL,
        phone TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'user', -- 'user' or 'volunteer'
        lat REAL,
        lng REAL
      )
    `);

        // 2. Emergency Contacts table
        db.run(`
      CREATE TABLE IF NOT EXISTS contacts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        name TEXT NOT NULL,
        phone TEXT NOT NULL,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      )
    `);

        // 3. Incidents table
        db.run(`
      CREATE TABLE IF NOT EXISTS incidents (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        lat REAL NOT NULL,
        lng REAL NOT NULL,
        status TEXT NOT NULL DEFAULT 'active', -- 'active' or 'resolved'
        responder_id INTEGER DEFAULT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (responder_id) REFERENCES users(id) ON DELETE SET NULL
      )
    `, (err) => {
            if (!err) {
                db.run("ALTER TABLE incidents ADD COLUMN responder_id INTEGER DEFAULT NULL", (alterErr) => {
                    // Ignore error if column already exists
                });
            }
        });

        // 4. Safe Zones table
        db.run(`
      CREATE TABLE IF NOT EXISTS safe_zones (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        type TEXT NOT NULL, -- 'police', 'hospital', 'shelter'
        lat REAL NOT NULL,
        lng REAL NOT NULL
      )
    `, () => {
            // Seed safe zones if table is empty
            db.get('SELECT COUNT(*) as count FROM safe_zones', (err, row) => {
                if (!err && row.count === 0) {
                    const stmt = db.prepare('INSERT INTO safe_zones (name, type, lat, lng) VALUES (?, ?, ?, ?)');

                    // Seed standard coordinates (Bangalore/mock layout centering around 12.9716, 77.5946)
                    const seedData = [
                        // Police Precincts
                        ['Central Police Station - Hub', 'police', 12.9716, 77.5946],
                        ['Koramangala Precinct Gate', 'police', 12.9348, 77.6189],
                        ['Indiranagar Police Post', 'police', 12.9784, 77.6408],
                        ['MG Road Security Booth', 'police', 12.9756, 77.6068],

                        // Medical Centers (24/7 Hospitals)
                        ['St. Philomenas 24/7 ER Hospital', 'hospital', 12.9620, 77.6105],
                        ['Mallya ER & Trauma Center', 'hospital', 12.9702, 77.5995],
                        ['Manipal Emergency Clinic', 'hospital', 12.9779, 77.6433],
                        ['Fortis Care ER Station', 'hospital', 12.9385, 77.5910],

                        // Safe Shelters (24/7 community safety stations)
                        ['Metro Transit Safe Refuge', 'shelter', 12.9748, 77.6095],
                        ['Inner-City Womens shelter', 'shelter', 12.9555, 77.5980],
                        ['Volunteer Relief Station Center', 'shelter', 12.9650, 77.6250]
                    ];

                    seedData.forEach(item => {
                        stmt.run(item[0], item[1], item[2], item[3]);
                    });
                    stmt.finalize();
                    console.log('Seeded database with mock Safe Zones.');
                }
            });
        });
    });
}

// Authentication Middleware
function authenticateToken(req, res, next) {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    if (!token) return res.status(401).json({ error: 'Access token required.' });

    jwt.verify(token, JWT_SECRET, (err, user) => {
        if (err) return res.status(403).json({ error: 'Invalid or expired token.' });
        req.user = user;
        next();
    });
}

// Spherical Distance Calculator (Haversine formula in km)
function calculateDistance(lat1, lon1, lat2, lon2) {
    const R = 6371; // Earth's radius in km
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
        Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c; // Distance in km
}

// --- API Endpoints ---

// 1. Authentication

// Register
app.post('/api/auth/register', (req, res) => {
    const { name, email, password, phone, role } = req.body;
    if (!name || !email || !password || !phone) {
        return res.status(400).json({ error: 'All fields are required.' });
    }
    const userRole = role === 'volunteer' ? 'volunteer' : 'user';

    bcrypt.hash(password, 10, (err, hash) => {
        if (err) return res.status(500).json({ error: 'Encryption failure.' });

        const sql = 'INSERT INTO users (name, email, password, phone, role) VALUES (?, ?, ?, ?, ?)';
        db.run(sql, [name, email, hash, phone, userRole], function (err) {
            if (err) {
                if (err.message.includes('UNIQUE constraint failed')) {
                    return res.status(400).json({ error: 'Email already registered.' });
                }
                return res.status(500).json({ error: err.message });
            }
            res.json({ message: 'User registered successfully!', userId: this.lastID });
        });
    });
});

// Login
app.post('/api/auth/login', (req, res) => {
    const { email, password } = req.body;
    if (!email || !password) {
        return res.status(400).json({ error: 'Email and password required.' });
    }

    const sql = 'SELECT * FROM users WHERE email = ?';
    db.get(sql, [email], (err, user) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!user) return res.status(400).json({ error: 'Invalid email or password.' });

        bcrypt.compare(password, user.password, (err, isMatch) => {
            if (err || !isMatch) return res.status(400).json({ error: 'Invalid email or password.' });

            const token = jwt.sign({ id: user.id, email: user.email, role: user.role }, JWT_SECRET, { expiresIn: '24h' });
            res.json({
                token,
                user: { id: user.id, name: user.name, email: user.email, phone: user.phone, role: user.role }
            });
        });
    });
});

// Get User Profile details
app.get('/api/auth/me', authenticateToken, (req, res) => {
    const sql = 'SELECT id, name, email, phone, role, lat, lng FROM users WHERE id = ?';
    db.get(sql, [req.user.id], (err, user) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(user);
    });
});


// 2. Emergency Contacts CRUD

// Get Contacts
app.get('/api/contacts', authenticateToken, (req, res) => {
    const sql = 'SELECT * FROM contacts WHERE user_id = ?';
    db.all(sql, [req.user.id], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

// Add Contact
app.post('/api/contacts', authenticateToken, (req, res) => {
    const { name, phone } = req.body;
    if (!name || !phone) return res.status(400).json({ error: 'Name and phone required.' });

    const sql = 'INSERT INTO contacts (user_id, name, phone) VALUES (?, ?, ?)';
    db.run(sql, [req.user.id, name, phone], function (err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ id: this.lastID, name, phone });
    });
});

// Delete Contact
app.delete('/api/contacts/:id', authenticateToken, (req, res) => {
    const sql = 'DELETE FROM contacts WHERE id = ? AND user_id = ?';
    db.run(sql, [req.params.id, req.user.id], function (err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ message: 'Contact deleted successfully.' });
    });
});


// 3. SOS Alerts & Incident Management

// Trigger SOS Alert
app.post('/api/sos/trigger', authenticateToken, (req, res) => {
    const { lat, lng } = req.body;
    if (!lat || !lng) return res.status(400).json({ error: 'Coordinates are required.' });

    // Update user's current location pin
    db.run('UPDATE users SET lat = ?, lng = ? WHERE id = ?', [lat, lng, req.user.id]);

    // Insert Incident
    const sql = "INSERT INTO incidents (user_id, lat, lng, status) VALUES (?, ?, ?, 'active')";
    db.run(sql, [req.user.id, lat, lng], function (err) {
        if (err) return res.status(500).json({ error: err.message });
        const incidentId = this.lastID;

        // Fetch user contacts to simulate SMS Dispatch
        db.all('SELECT * FROM contacts WHERE user_id = ?', [req.user.id], (err, contacts) => {
            if (!err && contacts.length > 0) {
                console.log('\n--- TELEMETRY DISPATCH SIMULATOR ---');
                console.log(`SOS ALERT TRIGGERED BY USER ID: ${req.user.id}`);
                console.log(`Coordinates: Lat ${lat}, Lng ${lng} (Map Link: https://www.google.com/maps?q=${lat},${lng})`);
                console.log('Sending emergency SMS to contacts:');
                contacts.forEach(c => {
                    console.log(`>> Sending SOS SMS to [${c.name}] (${c.phone}): "EMERGENCY! I need rescue. Live tracking link: https://www.google.com/maps?q=${lat},${lng}"`);
                });
                console.log('------------------------------------\n');
            }
        });

        // Query for nearby volunteers (simulated by finding volunteers in SQLite)
        // For simplicity, we just list all volunteers currently in the DB
        db.all('SELECT id, name, phone, lat, lng FROM users WHERE role = "volunteer" AND lat IS NOT NULL AND lng IS NOT NULL', (err, volunteers) => {
            res.json({
                message: 'SOS Alert triggered successfully! Contacts alerted (simulated).',
                incidentId,
                lat,
                lng,
                volunteersAlerted: volunteers || []
            });
        });
    });
});

// TRIGGER MOCK SOS INCIDENT (for live hackathon demos)
app.post('/api/sos/mock-trigger', (req, res) => {
    // Insert mock user
    const mockEmail = `mock_jane_${Date.now()}@sh.com`;
    const sqlUsers = "INSERT INTO users (name, email, password, phone, role, lat, lng) VALUES ('Jane Doe (Mock Alarm)', ?, 'none', '+91 9988776655', 'user', 12.9810, 77.6010)";
    db.run(sqlUsers, [mockEmail], function (err) {
        if (err) return res.status(500).json({ error: err.message });
        const userId = this.lastID;
        const sqlInc = "INSERT INTO incidents (user_id, lat, lng, status) VALUES (?, 12.9810, 77.6010, 'active')";
        db.run(sqlInc, [userId], function (err) {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ message: 'Mock distress incident created successfully near MG Road!' });
        });
    });
});

// Resolve SOS Alert
app.post('/api/sos/resolve', authenticateToken, (req, res) => {
    const sql = "UPDATE incidents SET status = 'resolved' WHERE user_id = ? AND status = 'active'";
    db.run(sql, [req.user.id], function (err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ message: 'Active SOS alert resolved successfully.' });
    });
});

// Fetch active incident for user
app.get('/api/sos/active', authenticateToken, (req, res) => {
    // If user, get their own active alert (with responder info if accepted)
    // If volunteer, get all active alerts in the system
    if (req.user.role === 'volunteer') {
        const sql = `
      SELECT incidents.*, 
             users.name as user_name, 
             users.phone as user_phone,
             responder.name as responder_name
      FROM incidents 
      JOIN users ON incidents.user_id = users.id 
      LEFT JOIN users responder ON incidents.responder_id = responder.id
      WHERE incidents.status = 'active'
    `;
        // Query the volunteer's own current coordinates first
        db.get('SELECT lat, lng FROM users WHERE id = ?', [req.user.id], (err, volunteer) => {
            if (err) return res.status(500).json({ error: err.message });

            db.all(sql, [], (err, rows) => {
                if (err) return res.status(500).json({ error: err.message });

                const volunteerLat = volunteer ? volunteer.lat : null;
                const volunteerLng = volunteer ? volunteer.lng : null;

                const mappedRows = rows.map(row => {
                    let dist = null;
                    if (volunteerLat !== null && volunteerLng !== null && row.lat !== null && row.lng !== null) {
                        dist = calculateDistance(row.lat, row.lng, volunteerLat, volunteerLng);
                    }
                    return {
                        ...row,
                        distance: dist !== null ? parseFloat(dist.toFixed(2)) : null
                    };
                });

                // Sort by distance (putting null coordinates at the end)
                mappedRows.sort((a, b) => {
                    if (a.distance === null && b.distance === null) return 0;
                    if (a.distance === null) return 1;
                    if (b.distance === null) return -1;
                    return a.distance - b.distance;
                });

                res.json(mappedRows);
            });
        });
    } else {
        const sql = `
      SELECT incidents.*, 
             responder.name as responder_name, 
             responder.phone as responder_phone,
             responder.lat as responder_lat,
             responder.lng as responder_lng
      FROM incidents 
      LEFT JOIN users responder ON incidents.responder_id = responder.id
      WHERE incidents.user_id = ? AND incidents.status = 'active' 
      ORDER BY incidents.created_at DESC LIMIT 1
    `;
        db.get(sql, [req.user.id], (err, row) => {
            if (err) return res.status(500).json({ error: err.message });
            res.json(row || null);
        });
    }
});

// Accept SOS Incident (Volunteers)
app.post('/api/sos/accept/:id', authenticateToken, (req, res) => {
    if (req.user.role !== 'volunteer') {
        return res.status(403).json({ error: 'Only verified rescue responders can accept incidents.' });
    }
    const incidentId = req.params.id;
    const sql = "UPDATE incidents SET responder_id = ? WHERE id = ? AND status = 'active'";
    db.run(sql, [req.user.id, incidentId], function (err) {
        if (err) return res.status(500).json({ error: err.message });
        if (this.changes === 0) {
            return res.status(400).json({ error: 'Incident not active or already accepted/closed.' });
        }

        db.get('SELECT incidents.*, users.name as user_name FROM incidents JOIN users ON incidents.user_id = users.id WHERE incidents.id = ?', [incidentId], (err, row) => {
            if (!err && row) {
                console.log(`\n--- RESCUE OPERATION ACCEPTED ---`);
                console.log(`Volunteer Guard [ID ${req.user.id}] has accepted distress CALL [${incidentId}] for Survivor [${row.user_name}].`);
                console.log(`En Route coordinates tracked. Status: COMMITTED.\n`);
            }
        });

        res.json({ message: 'Rescue operation accepted. Guard dispatched.' });
    });
});

// Update Volunteer Location
app.post('/api/volunteer/location', authenticateToken, (req, res) => {
    const { lat, lng } = req.body;
    if (!lat || !lng) return res.status(400).json({ error: 'Coordinates required.' });

    const sql = 'UPDATE users SET lat = ?, lng = ? WHERE id = ? AND role = "volunteer"';
    db.run(sql, [lat, lng, req.user.id], function (err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ message: 'Volunteer coordinates updated.' });
    });
});


// 4. Safe Zones Query
app.get('/api/safe-zones', (req, res) => {
    db.all('SELECT * FROM safe_zones', [], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

app.listen(PORT, () => {
    console.log(`SheShield Backend listening on port ${PORT}`);
});
