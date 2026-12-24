const express = require('express');
const cors = require('cors');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const multer = require('multer');
const db = require('./db');

const app = express();
const PORT = 3000;
const IMG_DIR = path.join(__dirname, 'images');

app.use(cors());
app.use(express.json());

// Do not let visitors download the server source files
const PRIVATE_FILES = ['/server.js', '/db.js', '/package.json', '/package-lock.json', '/update.sql'];
app.use((req, res, next) => {
    if (PRIVATE_FILES.includes(req.path)) return res.status(404).end();
    next();
});

app.use(express.static(__dirname)); // serves the html, css, js and images

// ---------- helpers ----------
function parseLocalDate(str) {
    const [y, m, d] = String(str).slice(0, 10).split('-').map(Number);
    return new Date(y, m - 1, d);
}

// ---------- admin login token ----------
// After a correct login the server gives the browser a secret token.
// Admin routes only work when the browser sends that token.
const adminTokens = new Set();

function requireAdmin(req, res, next) {
    const token = req.headers['x-admin-token'];
    if (token && adminTokens.has(token)) return next();
    res.status(401).json({ error: 'Admin login required.' });
}

// ---------- photo upload ----------
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        fs.mkdirSync(IMG_DIR, { recursive: true });
        cb(null, IMG_DIR);
    },
    filename: (req, file, cb) => {
        const ext = path.extname(file.originalname).toLowerCase();
        cb(null, `vehicle-${Date.now()}-${Math.round(Math.random() * 1e6)}${ext}`);
    }
});

const upload = multer({
    storage,
    limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB
    fileFilter: (req, file, cb) => {
        const okExt = ['.jpg', '.jpeg', '.png', '.webp'].includes(path.extname(file.originalname).toLowerCase());
        if (okExt && /^image\//.test(file.mimetype)) cb(null, true);
        else cb(new Error('Only JPG, PNG or WEBP photos are allowed.'));
    }
});

// Only photos uploaded from the admin page (vehicle-...) are ever deleted automatically
function removeUploadedImage(filename) {
    if (filename && String(filename).startsWith('vehicle-')) {
        fs.unlink(path.join(IMG_DIR, path.basename(filename)), () => {});
    }
}

// ---------- public: vehicles (only the ones shown on the website) ----------
app.get('/api/vehicles', (req, res) => {
    db.query('SELECT * FROM vehicles WHERE available = 1 ORDER BY id', (err, results) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(results);
    });
});

// ---------- public: create booking ----------
app.post('/api/bookings', (req, res) => {
    const { customer_name, phone, vehicle_id, booking_date, pickup_location, drop_location, number_of_days } = req.body;

    const name = String(customer_name || '').trim();
    const pickup = String(pickup_location || '').trim();
    const drop = String(drop_location || '').trim();
    const digits = String(phone || '').replace(/\D/g, '');
    const days = parseInt(number_of_days, 10);

    if (!name || !pickup || !drop || !vehicle_id || !booking_date) {
        return res.status(400).json({ error: 'Please fill in all the fields.' });
    }
    if (digits.length < 10) {
        return res.status(400).json({ error: 'Please enter a valid 10 digit phone number.' });
    }
    if (!(days >= 1 && days <= 60)) {
        return res.status(400).json({ error: 'Number of days must be between 1 and 60.' });
    }
    const travelDate = parseLocalDate(booking_date);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (isNaN(travelDate) || travelDate < today) {
        return res.status(400).json({ error: 'Travel date cannot be in the past.' });
    }

    const phone10 = digits.slice(-10);

    // The price is calculated again on the server, so it cannot be changed from the browser
    db.query('SELECT price_per_day, available FROM vehicles WHERE id = ?', [vehicle_id], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        if (rows.length === 0) return res.status(404).json({ error: 'Vehicle not found.' });
        if (!rows[0].available) return res.status(400).json({ error: 'This vehicle is not available right now.' });

        const estimatedPrice = parseFloat(rows[0].price_per_day) * days;

        const sql = `INSERT INTO bookings
            (customer_name, phone, vehicle_id, booking_date, pickup_location, drop_location, number_of_days, estimated_price)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)`;

        db.query(sql, [name, phone10, vehicle_id, booking_date, pickup, drop, days, estimatedPrice], (err2, result) => {
            if (err2) return res.status(500).json({ error: err2.message });
            res.json({ message: 'Booking created successfully', bookingId: result.insertId, estimated_price: estimatedPrice });
        });
    });
});

// ---------- public: track my booking ----------
app.get('/api/track/:phone', (req, res) => {
    const digits = String(req.params.phone || '').replace(/\D/g, '');
    if (digits.length < 10) {
        return res.status(400).json({ error: 'Please enter a valid 10 digit phone number.' });
    }
    const sql = `
        SELECT b.id, b.customer_name, b.booking_date, b.pickup_location, b.drop_location,
               b.status, b.number_of_days, b.estimated_price, b.cancellation_charge,
               v.name AS vehicle_name, v.vehicle_number, v.image
        FROM bookings b
        JOIN vehicles v ON b.vehicle_id = v.id
        WHERE RIGHT(b.phone, 10) = ?
        ORDER BY b.id DESC`;
    db.query(sql, [digits.slice(-10)], (err, results) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(results);
    });
});

// ---------- admin: login ----------
app.post('/api/admin/login', (req, res) => {
    const { username, password } = req.body;

    db.query('SELECT * FROM admin WHERE username = ? AND password = ?', [username, password], (err, results) => {
        if (err) return res.status(500).json({ error: err.message });
        if (results.length > 0) {
            const token = crypto.randomBytes(24).toString('hex');
            adminTokens.add(token);
            res.json({ message: 'Login successful', token });
        } else {
            res.status(401).json({ error: 'Invalid credentials' });
        }
    });
});

app.post('/api/admin/logout', requireAdmin, (req, res) => {
    adminTokens.delete(req.headers['x-admin-token']);
    res.json({ message: 'Logged out' });
});

// ---------- admin: bookings ----------
app.get('/api/bookings', requireAdmin, (req, res) => {
    const sql = `
        SELECT b.id, b.customer_name, b.phone, b.booking_date, b.pickup_location, b.drop_location,
               b.status, b.number_of_days, b.estimated_price, b.cancellation_charge,
               v.name AS vehicle_name, v.vehicle_number
        FROM bookings b
        JOIN vehicles v ON b.vehicle_id = v.id
        ORDER BY b.id ASC`;
    db.query(sql, (err, results) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(results);
    });
});

app.put('/api/bookings/:id', requireAdmin, (req, res) => {
    const { status } = req.body;
    const { id } = req.params;

    if (!['pending', 'confirmed', 'cancelled'].includes(status)) {
        return res.status(400).json({ error: 'Invalid status.' });
    }

    if (status === 'cancelled') {
        db.query('SELECT booking_date, estimated_price FROM bookings WHERE id = ?', [id], (err, results) => {
            if (err) return res.status(500).json({ error: err.message });
            if (results.length === 0) return res.status(404).json({ error: 'Booking not found' });

            const tripDate = parseLocalDate(results[0].booking_date);
            const estimatedPrice = parseFloat(results[0].estimated_price) || 0;
            const hoursUntilTrip = (tripDate - new Date()) / (1000 * 60 * 60);

            // Policy: free if more than 24 hours before the trip, otherwise 20% of the estimated price
            const charge = hoursUntilTrip < 24 ? estimatedPrice * 0.2 : 0;

            db.query('UPDATE bookings SET status = ?, cancellation_charge = ? WHERE id = ?', [status, charge, id], (err2) => {
                if (err2) return res.status(500).json({ error: err2.message });
                res.json({ message: 'Booking cancelled', charge });
            });
        });
    } else {
        // Confirming (or resetting) a booking clears any earlier cancellation charge
        db.query('UPDATE bookings SET status = ?, cancellation_charge = 0 WHERE id = ?', [status, id], (err) => {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ message: 'Status updated', charge: 0 });
        });
    }
});

app.delete('/api/bookings/:id', requireAdmin, (req, res) => {
    db.query('DELETE FROM bookings WHERE id = ?', [req.params.id], (err) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ message: 'Booking deleted' });
    });
});

// ---------- admin: vehicles ----------
app.get('/api/admin/vehicles', requireAdmin, (req, res) => {
    const sql = `
        SELECT v.*, (SELECT COUNT(*) FROM bookings b WHERE b.vehicle_id = v.id) AS booking_count
        FROM vehicles v
        ORDER BY v.id`;
    db.query(sql, (err, results) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(results);
    });
});

// Add a new vehicle (photo is optional)
app.post('/api/admin/vehicles', requireAdmin, (req, res) => {
    upload.single('photo')(req, res, (uploadErr) => {
        if (uploadErr) return res.status(400).json({ error: uploadErr.message });

        const name = String(req.body.name || '').trim();
        const type = String(req.body.type || '').trim();
        const number = String(req.body.vehicle_number || '').trim().toUpperCase();
        const seats = parseInt(req.body.seats, 10);
        const price = parseFloat(req.body.price_per_day);
        const image = req.file ? req.file.filename : null;

        if (!name || !type || !(seats >= 1 && seats <= 60) || !(price > 0)) {
            removeUploadedImage(image);
            return res.status(400).json({ error: 'Please enter name, type, seats (1-60) and a price greater than 0.' });
        }

        db.query(
            'INSERT INTO vehicles (name, type, seats, price_per_day, available, vehicle_number, image) VALUES (?, ?, ?, ?, 1, ?, ?)',
            [name, type, seats, price, number || null, image],
            (err, result) => {
                if (err) {
                    removeUploadedImage(image);
                    return res.status(500).json({ error: err.message });
                }
                res.json({ message: 'Vehicle added', id: result.insertId });
            }
        );
    });
});

// Change the photo of a vehicle
app.put('/api/admin/vehicles/:id/photo', requireAdmin, (req, res) => {
    upload.single('photo')(req, res, (uploadErr) => {
        if (uploadErr) return res.status(400).json({ error: uploadErr.message });
        if (!req.file) return res.status(400).json({ error: 'Please choose a photo.' });

        const newImage = req.file.filename;
        db.query('SELECT image FROM vehicles WHERE id = ?', [req.params.id], (err, rows) => {
            if (err) { removeUploadedImage(newImage); return res.status(500).json({ error: err.message }); }
            if (rows.length === 0) { removeUploadedImage(newImage); return res.status(404).json({ error: 'Vehicle not found.' }); }

            db.query('UPDATE vehicles SET image = ? WHERE id = ?', [newImage, req.params.id], (err2) => {
                if (err2) { removeUploadedImage(newImage); return res.status(500).json({ error: err2.message }); }
                removeUploadedImage(rows[0].image);
                res.json({ message: 'Photo updated', image: newImage });
            });
        });
    });
});

// Show or hide a vehicle on the website
app.put('/api/admin/vehicles/:id/available', requireAdmin, (req, res) => {
    const available = req.body.available ? 1 : 0;
    db.query('UPDATE vehicles SET available = ? WHERE id = ?', [available, req.params.id], (err) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ message: available ? 'Vehicle is now visible' : 'Vehicle is now hidden', available });
    });
});

// Remove a vehicle (only if it has no bookings)
app.delete('/api/admin/vehicles/:id', requireAdmin, (req, res) => {
    const { id } = req.params;
    db.query('SELECT COUNT(*) AS total FROM bookings WHERE vehicle_id = ?', [id], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        if (rows[0].total > 0) {
            return res.status(409).json({
                error: `This vehicle has ${rows[0].total} booking(s), so it cannot be removed. Use "Hide" to take it off the website instead.`
            });
        }
        db.query('SELECT image FROM vehicles WHERE id = ?', [id], (err2, imgRows) => {
            if (err2) return res.status(500).json({ error: err2.message });
            db.query('DELETE FROM vehicles WHERE id = ?', [id], (err3) => {
                if (err3) return res.status(500).json({ error: err3.message });
                if (imgRows.length) removeUploadedImage(imgRows[0].image);
                res.json({ message: 'Vehicle removed' });
            });
        });
    });
});

app.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
});
