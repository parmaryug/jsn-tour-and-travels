const API_URL = 'http://localhost:3000';

// Fetch and display vehicles
async function loadVehicles() {
    const response = await fetch(`${API_URL}/api/vehicles`);
    const vehicles = await response.json();

    const vehicleList = document.getElementById('vehicle-list');
    const vehicleSelect = document.getElementById('vehicle-select');

    vehicleList.innerHTML = '';

    vehicles.forEach(vehicle => {
        // Create vehicle card
        vehicleList.innerHTML += `
            <div class="vehicle-card">
                <h3>${vehicle.name}</h3>
                <p>Type: ${vehicle.type}</p>
                <p>Seats: ${vehicle.seats}</p>
                <p class="price">₹${vehicle.price_per_day} / day</p>
            </div>
        `;

               // Add to dropdown
        const option = document.createElement('option');
        option.value = vehicle.id;
        option.textContent = `${vehicle.name} (${vehicle.type})`;
        vehicleSelect.appendChild(option);

        // Store price for calculation later
        vehiclePrices[vehicle.id] = parseFloat(vehicle.price_per_day);
    });
}

// Handle booking form submission
let vehiclePrices = {}; // store price per vehicle id

// Update price estimate whenever vehicle or days change
function updatePriceEstimate() {
    const vehicleId = document.getElementById('vehicle-select').value;
    const days = document.getElementById('number-of-days').value;
    const priceBox = document.getElementById('price-estimate');

    if (vehicleId && days && vehiclePrices[vehicleId]) {
        const total = vehiclePrices[vehicleId] * days;
        priceBox.textContent = `Estimated Price: ₹${total} (excludes toll tax)`;
    } else {
        priceBox.textContent = '';
    }
}

document.getElementById('vehicle-select').addEventListener('change', updatePriceEstimate);
document.getElementById('number-of-days').addEventListener('input', updatePriceEstimate);

// Handle booking form submission
document.getElementById('booking-form').addEventListener('submit', async (e) => {
    e.preventDefault();

    const vehicleId = document.getElementById('vehicle-select').value;
    const days = document.getElementById('number-of-days').value;
    const estimatedPrice = vehiclePrices[vehicleId] * days;

    const bookingData = {
        customer_name: document.getElementById('customer-name').value,
        phone: document.getElementById('phone').value,
        vehicle_id: vehicleId,
        booking_date: document.getElementById('booking-date').value,
        pickup_location: document.getElementById('pickup-location').value,
        drop_location: document.getElementById('drop-location').value,
        number_of_days: days,
        estimated_price: estimatedPrice
    };

    const response = await fetch(`${API_URL}/api/bookings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(bookingData)
    });

    const result = await response.json();

    const messageBox = document.getElementById('confirmation-message');
    if (response.ok) {
        messageBox.textContent = 'Booking successful! We will contact you soon.';
        document.getElementById('booking-form').reset();
    } else {
        messageBox.textContent = 'Something went wrong: ' + result.error;
        messageBox.style.color = 'red';
    }
});

// Load vehicles when page opens
loadVehicles();