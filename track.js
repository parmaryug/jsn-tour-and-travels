const trackForm = document.getElementById('track-form');
const trackResults = document.getElementById('track-results');

const STATUS_TEXT = {
    pending: 'Waiting for confirmation',
    confirmed: 'Confirmed',
    cancelled: 'Cancelled'
};

trackForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const phone = document.getElementById('track-phone').value.replace(/\D/g, '');
    trackResults.innerHTML = '<p class="muted" style="margin-top:16px;">Searching...</p>';

    try {
        const res = await fetch(`/api/track/${phone}`);
        const data = await res.json();

        if (!res.ok) {
            trackResults.innerHTML = `<div class="result-box error">${esc(data.error || 'Something went wrong.')}</div>`;
            return;
        }
        if (data.length === 0) {
            trackResults.innerHTML = '<div class="result-box error">No bookings found for this phone number.</div>';
            return;
        }

        trackResults.innerHTML = data.map((b) => `
            <div class="track-card">
                ${vehicleImg(b)}
                <div>
                    <h3>Booking #${esc(b.id)} <span class="badge ${esc(b.status)}">${esc(STATUS_TEXT[b.status] || b.status)}</span></h3>
                    <p><strong>${esc(b.vehicle_name)}</strong>${b.vehicle_number ? ` (${esc(b.vehicle_number)})` : ''}</p>
                    <p>Travel date: ${fmtDate(b.booking_date)} &middot; ${esc(b.number_of_days)} day(s)</p>
                    <p>Route: ${esc(b.pickup_location)} &rarr; ${esc(b.drop_location)}</p>
                    <p>Estimated price: ${money(b.estimated_price)} (Toll tax is not included)</p>
                    ${b.status === 'cancelled' ? `<p>Cancellation charge: <strong>${money(b.cancellation_charge)}</strong></p>` : ''}
                </div>
            </div>`).join('');
    } catch (err) {
        trackResults.innerHTML = '<div class="result-box error">Could not reach the server. Please try again.</div>';
    }
});
