(async function () {
    const box = document.getElementById('featured-vehicles');
    try {
        const res = await fetch('/api/vehicles');
        if (!res.ok) throw new Error('Failed');
        const vehicles = await res.json();
        box.innerHTML = vehicles.slice(0, 3).map((v) => vehicleCard(v)).join('');
    } catch (e) {
        box.innerHTML = '<p class="muted">Could not load vehicles. Please make sure the server is running.</p>';
    }
})();
