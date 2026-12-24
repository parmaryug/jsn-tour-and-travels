let vehicles = [];

const form = document.getElementById('booking-form');
const vehicleSelect = document.getElementById('vehicle-select');
const daysInput = document.getElementById('number-of-days');
const dateInput = document.getElementById('booking-date');
const priceBox = document.getElementById('price-estimate');
const summaryBox = document.getElementById('summary');
const resultBox = document.getElementById('booking-result');

function selectedVehicle() {
    return vehicles.find((v) => String(v.id) === vehicleSelect.value);
}

function updateSummary() {
    const v = selectedVehicle();
    const days = parseInt(daysInput.value, 10);

    if (!v) {
        priceBox.textContent = '';
        summaryBox.innerHTML = '<div class="summary-empty">Select a vehicle to see its photo, number and price.</div>';
        return;
    }

    const total = days > 0 ? Number(v.price_per_day) * days : null;
    priceBox.textContent = total !== null ? `Estimated Price: ${money(total)} (Toll tax is not included)` : '';

    summaryBox.innerHTML = `
        ${vehicleImg(v)}
        <div class="vehicle-body">
            <h3>${esc(v.name)}</h3>
            ${v.vehicle_number ? `<span class="plate">${esc(v.vehicle_number)}</span>` : ''}
            <div class="chips"><span>${esc(v.type)}</span><span>${esc(v.seats)} seats</span></div>
            <p>Rate: <strong>${money(v.price_per_day)}</strong> / day</p>
            ${total !== null ? `<p class="estimate">Estimated Price: ${money(total)} <small>(Toll tax is not included)</small></p>` : ''}
        </div>`;
}

vehicleSelect.addEventListener('change', updateSummary);
daysInput.addEventListener('input', updateSummary);

form.addEventListener('submit', async (e) => {
    e.preventDefault();
    resultBox.innerHTML = '';

    const data = {
        customer_name: document.getElementById('customer-name').value,
        phone: document.getElementById('phone').value,
        vehicle_id: vehicleSelect.value,
        booking_date: dateInput.value,
        number_of_days: daysInput.value,
        pickup_location: document.getElementById('pickup-location').value,
        drop_location: document.getElementById('drop-location').value
    };

    try {
        const res = await fetch('/api/bookings', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        });
        const result = await res.json();

        if (res.ok) {
            resultBox.innerHTML = `
                <div class="result-box">
                    <strong>Booking received!</strong><br>
                    Your booking ID is <strong>#${esc(result.bookingId)}</strong>.
                    Estimated price: <strong>${money(result.estimated_price)}</strong> (Toll tax is not included).<br>
                    We will confirm on WhatsApp soon.
                    <a href="track.html">Track My Booking</a>
                </div>`;
            form.reset();
            daysInput.value = 1;
            updateSummary();
        } else {
            resultBox.innerHTML = `<div class="result-box error">${esc(result.error || 'Something went wrong.')}</div>`;
        }
    } catch (err) {
        resultBox.innerHTML = '<div class="result-box error">Could not reach the server. Please try again.</div>';
    }
});

(async function () {
    dateInput.min = todayStr();
    try {
        const res = await fetch('/api/vehicles');
        if (!res.ok) throw new Error('Failed');
        vehicles = await res.json();

        vehicles.forEach((v) => {
            const option = document.createElement('option');
            option.value = v.id;
            option.textContent = `${v.name} (${v.type}, ${v.seats} seats)`;
            vehicleSelect.appendChild(option);
        });

        // Coming from "Book This Vehicle": select that vehicle automatically
        const wanted = new URLSearchParams(location.search).get('vehicle');
        if (wanted && vehicles.some((v) => String(v.id) === wanted)) {
            vehicleSelect.value = wanted;
        }
    } catch (e) {
        resultBox.innerHTML = '<div class="result-box error">Could not load vehicles. Please make sure the server is running.</div>';
    }
    updateSummary();
})();
