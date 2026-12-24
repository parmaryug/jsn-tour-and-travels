// Shared helpers + navbar + footer (loaded on every page)

const NAV_LINKS = [
    ['index.html', 'Home'],
    ['vehicles.html', 'Vehicles'],
    ['booking.html', 'Book Now'],
    ['track.html', 'Track Booking'],
    ['about.html', 'About'],
    ['contact.html', 'Contact']
];

// Stops user-typed text from being treated as HTML
function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, (c) => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
}

function todayStr() {
    const d = new Date();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${d.getFullYear()}-${mm}-${dd}`;
}

function fmtDate(str) {
    const p = String(str || '').slice(0, 10).split('-');
    return p.length === 3 ? `${p[2]}-${p[1]}-${p[0]}` : String(str || '');
}

function money(n) {
    return '₹' + Number(n || 0).toLocaleString('en-IN');
}

// Shown if a vehicle photo is missing, so the page never looks broken
const PLACEHOLDER_IMG = 'data:image/svg+xml;utf8,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 240">' +
    '<rect width="400" height="240" fill="#eeeeee"/>' +
    '<text x="200" y="128" font-family="Arial" font-size="18" fill="#999999" text-anchor="middle">Photo coming soon</text>' +
    '</svg>'
);

function imgFallback(img) {
    img.onerror = null;
    img.src = PLACEHOLDER_IMG;
}

function vehicleImg(v) {
    return `<img class="vehicle-photo" src="images/${esc(v.image || 'none.jpg')}" alt="${esc(v.name)}" onerror="imgFallback(this)">`;
}

function vehicleCard(v) {
    return `
        <div class="vehicle-card">
            ${vehicleImg(v)}
            <div class="vehicle-body">
                <h3>${esc(v.name)}</h3>
                ${v.vehicle_number ? `<span class="plate">${esc(v.vehicle_number)}</span>` : ''}
                <div class="chips"><span>${esc(v.type)}</span><span>${esc(v.seats)} seats</span></div>
                <p class="price">${money(v.price_per_day)} <small>/ day</small></p>
                <a class="btn btn-block" href="booking.html?vehicle=${esc(v.id)}">Book This Vehicle</a>
            </div>
        </div>`;
}

// Used by the admin pages: sends the admin token with every request
function adminFetch(url, options) {
    options = options || {};
    options.headers = Object.assign({}, options.headers, { 'x-admin-token': sessionStorage.getItem('adminToken') || '' });
    return fetch(url, options).then((res) => {
        if (res.status === 401) {
            sessionStorage.removeItem('adminToken');
            sessionStorage.removeItem('isAdmin');
            window.location.href = 'login.html';
        }
        return res;
    });
}

function renderLayout() {
    const page = location.pathname.split('/').pop() || 'index.html';

    const header = document.getElementById('site-header');
    if (header) {
        header.innerHTML = `
            <nav class="navbar">
                <a class="logo" href="index.html">JSN <span>Tour and Travels</span></a>
                <div class="nav-links">
                    ${NAV_LINKS.map(([href, label]) =>
                        `<a href="${href}" class="${href === page ? 'active' : ''}">${label}</a>`).join('')}
                </div>
            </nav>`;
    }

    const footer = document.getElementById('site-footer');
    if (footer) {
        footer.innerHTML = `
            <footer>
                <div class="footer-grid">
                    <div class="footer-col">
                        <h3>JSN Tour and Travels</h3>
                        <p>Your trusted travel partner. We provide reliable cars, SUVs and tempo travellers for family trips, tours and outstation travel.</p>
                    </div>
                    <div class="footer-col">
                        <h3>Contact Us</h3>
                        <p>Phone: <a href="tel:+919601143432">9601143432</a></p>
                        <p>Email: <a href="mailto:JSNTour&amp;Travels@gmail.com">JSNTour&amp;Travels@gmail.com</a></p>
                        <p>Location: Surat, Gujarat</p>
                        <p>Working Hours: 8:00 AM - 10:00 PM (all days)</p>
                        <a href="https://wa.me/919601143432" target="_blank" class="whatsapp-btn">Chat on WhatsApp</a>
                    </div>
                    <div class="footer-col">
                        <h3>Quick Links</h3>
                        <p><a href="index.html">Home</a></p>
                        <p><a href="vehicles.html">Our Vehicles</a></p>
                        <p><a href="booking.html">Book Now</a></p>
                        <p><a href="track.html">Track My Booking</a></p>
                        <p><a href="about.html">About Us</a></p>
                        <p><a href="contact.html">Contact &amp; FAQ</a></p>
                    </div>
                </div>
                <p class="footer-note">Toll tax is not included in the price.<br>&copy; 2026 JSN Tour and Travels. All rights reserved.</p>
            </footer>`;
    }
}

renderLayout();
