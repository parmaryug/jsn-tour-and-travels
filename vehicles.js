let allVehicles = [];
let activeType = 'All';

const listBox = document.getElementById('vehicle-list');
const filterBox = document.getElementById('type-filters');

function renderFilters() {
    const types = ['All', ...new Set(allVehicles.map((v) => v.type))];
    filterBox.innerHTML = types
        .map((t) => `<button type="button" class="${t === activeType ? 'active' : ''}" data-type="${esc(t)}">${esc(t)}</button>`)
        .join('');
}

function renderVehicles() {
    const shown = activeType === 'All' ? allVehicles : allVehicles.filter((v) => v.type === activeType);
    listBox.innerHTML = shown.length
        ? shown.map((v) => vehicleCard(v)).join('')
        : '<p class="muted">No vehicles found.</p>';
}

filterBox.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-type]');
    if (!btn) return;
    activeType = btn.dataset.type;
    renderFilters();
    renderVehicles();
});

(async function () {
    try {
        const res = await fetch('/api/vehicles');
        if (!res.ok) throw new Error('Failed');
        allVehicles = await res.json();
        renderFilters();
        renderVehicles();
    } catch (e) {
        listBox.innerHTML = '<p class="muted">Could not load vehicles. Please make sure the server is running.</p>';
    }
})();
