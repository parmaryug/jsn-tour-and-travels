// Only a logged-in admin can see this page
if (!sessionStorage.getItem('adminToken')) {
    window.location.href = 'login.html';
}

let bookings = [];

const tbody = document.getElementById('bookings-body');
const statsBox = document.getElementById('stats');
const searchInput = document.getElementById('search');
const statusFilter = document.getElementById('status-filter');

async function loadBookings() {
    try {
        const res = await adminFetch('/api/bookings');
        if (!res.ok) throw new Error('Failed');
        bookings = await res.json();
        renderStats();
        renderTable();
    } catch (e) {
        tbody.innerHTML = '<tr><td colspan="12">Could not load bookings. Is the server running?</td></tr>';
    }
}

function renderStats() {
    const count = (s) => bookings.filter((b) => b.status === s).length;
    const revenue = bookings
        .filter((b) => b.status === 'confirmed')
        .reduce((sum, b) => sum + (parseFloat(b.estimated_price) || 0), 0);

    statsBox.innerHTML = `
        <div class="stat"><div class="num">${bookings.length}</div><div class="label">Total bookings</div></div>
        <div class="stat"><div class="num">${count('pending')}</div><div class="label">Pending</div></div>
        <div class="stat"><div class="num">${count('confirmed')}</div><div class="label">Confirmed</div></div>
        <div class="stat"><div class="num">${count('cancelled')}</div><div class="label">Cancelled</div></div>
        <div class="stat"><div class="num">${money(revenue)}</div><div class="label">Confirmed bookings value</div></div>`;
}

function renderTable() {
    const q = searchInput.value.trim().toLowerCase();
    const status = statusFilter.value;

    const shown = bookings.filter((b) => {
        const text = `${b.id} ${b.customer_name} ${b.phone} ${b.vehicle_name}`.toLowerCase();
        return (status === 'all' || b.status === status) && text.includes(q);
    });

    if (shown.length === 0) {
        tbody.innerHTML = '<tr><td colspan="12">No bookings found.</td></tr>';
        return;
    }

    // The first column is the real Booking ID - the same number the customer sees when booking and tracking.
    tbody.innerHTML = shown.map((b) => `
        <tr>
            <td><strong>#${esc(b.id)}</strong></td>
            <td>${esc(b.customer_name)}</td>
            <td>${esc(b.phone)}</td>
            <td>${esc(b.vehicle_name)}${b.vehicle_number ? `<br><small>${esc(b.vehicle_number)}</small>` : ''}</td>
            <td>${fmtDate(b.booking_date)}</td>
            <td>${esc(b.number_of_days)}</td>
            <td>${esc(b.pickup_location)}</td>
            <td>${esc(b.drop_location)}</td>
            <td>${money(b.estimated_price)}</td>
            <td><span class="badge ${esc(b.status)}">${esc(b.status)}</span></td>
            <td>${b.status === 'cancelled' ? money(b.cancellation_charge) : '-'}</td>
            <td>
                <div class="actions">
                    <button data-action="confirmed" data-id="${b.id}">Confirm</button>
                    <button data-action="cancelled" data-id="${b.id}">Cancel</button>
                    <button class="delete-btn" data-action="delete" data-id="${b.id}">Delete</button>
                </div>
            </td>
        </tr>`).join('');
}

tbody.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-action]');
    if (!btn) return;
    const id = Number(btn.dataset.id);
    if (btn.dataset.action === 'delete') deleteBooking(id);
    else updateStatus(id, btn.dataset.action);
});

searchInput.addEventListener('input', renderTable);
statusFilter.addEventListener('change', renderTable);

async function updateStatus(id, status) {
    const b = bookings.find((x) => x.id === id);
    if (!b) return;

    if (status === 'cancelled' && !confirm('Cancel this booking? A cancellation charge may apply if the trip is within 24 hours.')) return;

    const res = await adminFetch(`/api/bookings/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status })
    });
    const result = await res.json();

    if (!res.ok) {
        alert(result.error || 'Could not update the booking.');
        return;
    }

    const trip = `Vehicle: ${b.vehicle_name}${b.vehicle_number ? ' (' + b.vehicle_number + ')' : ''}\nDate: ${fmtDate(b.booking_date)}\nRoute: ${b.pickup_location} to ${b.drop_location}`;
    let message;

    if (status === 'confirmed') {
        message = `Hi ${b.customer_name}, your booking #${b.id} with JSN Tour and Travels is CONFIRMED.\n${trip}\nEstimated price: ${money(b.estimated_price)} (Toll tax is not included).\nThank you for choosing us!`;
    } else {
        const charge = Number(result.charge) || 0;
        message = `Hi ${b.customer_name}, your booking #${b.id} with JSN Tour and Travels has been CANCELLED.\n${trip}\n` +
            (charge > 0 ? `A cancellation charge of ${money(charge)} applies.` : 'No cancellation charge applies.');
    }

    // Opens WhatsApp with the message ready - the admin just presses send
    const phone = String(b.phone).replace(/\D/g, '').slice(-10);
    window.open(`https://wa.me/91${phone}?text=${encodeURIComponent(message)}`, '_blank');

    loadBookings();
}

async function deleteBooking(id) {
    if (!confirm('Are you sure you want to delete this booking? This cannot be undone.')) return;
    await adminFetch(`/api/bookings/${id}`, { method: 'DELETE' });
    loadBookings();
}

document.getElementById('logout-btn').addEventListener('click', async () => {
    try { await adminFetch('/api/admin/logout', { method: 'POST' }); } catch (e) {}
    sessionStorage.removeItem('adminToken');
    sessionStorage.removeItem('isAdmin');
    window.location.href = 'login.html';
});

loadBookings();
