// Only a logged-in admin can see this page
if (!sessionStorage.getItem('adminToken')) {
    window.location.href = 'login.html';
}

const body = document.getElementById('vehicles-body');
const form = document.getElementById('vehicle-form');
const resultBox = document.getElementById('vehicle-result');
const photoInput = document.getElementById('photo-input');
let vehicles = [];
let photoTargetId = null;

function showResult(text, isError) {
    resultBox.innerHTML = `<div class="result-box${isError ? ' error' : ''}">${esc(text)}</div>`;
}

async function loadVehicles() {
    try {
        const res = await adminFetch('/api/admin/vehicles');
        if (!res.ok) throw new Error('Failed');
        vehicles = await res.json();
        render();
    } catch (e) {
        body.innerHTML = '<tr><td colspan="8">Could not load vehicles. Is the server running, and did you run update.sql?</td></tr>';
    }
}

function render() {
    if (vehicles.length === 0) {
        body.innerHTML = '<tr><td colspan="8">No vehicles yet. Add one above.</td></tr>';
        return;
    }
    body.innerHTML = vehicles.map((v) => `
        <tr>
            <td><img class="thumb" src="images/${esc(v.image || 'none.jpg')}" alt="${esc(v.name)}" onerror="imgFallback(this)"></td>
            <td>${esc(v.name)}${v.vehicle_number ? `<br><span class="plate">${esc(v.vehicle_number)}</span>` : ''}</td>
            <td>${esc(v.type)}</td>
            <td>${esc(v.seats)}</td>
            <td>${money(v.price_per_day)}</td>
            <td>${esc(v.booking_count)}</td>
            <td><span class="badge ${v.available ? 'confirmed' : 'cancelled'}">${v.available ? 'Visible' : 'Hidden'}</span></td>
            <td>
                <div class="actions">
                    <button data-action="photo" data-id="${v.id}">Change photo</button>
                    <button data-action="toggle" data-id="${v.id}">${v.available ? 'Hide' : 'Show'}</button>
                    <button class="delete-btn" data-action="remove" data-id="${v.id}">Remove</button>
                </div>
            </td>
        </tr>`).join('');
}

body.addEventListener('click', async (e) => {
    const btn = e.target.closest('button[data-action]');
    if (!btn) return;
    const id = Number(btn.dataset.id);
    const v = vehicles.find((x) => x.id === id);
    if (!v) return;

    if (btn.dataset.action === 'photo') {
        photoTargetId = id;
        photoInput.value = '';
        photoInput.click();
    } else if (btn.dataset.action === 'toggle') {
        await adminFetch(`/api/admin/vehicles/${id}/available`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ available: !v.available })
        });
        loadVehicles();
    } else if (btn.dataset.action === 'remove') {
        if (!confirm(`Remove "${v.name}" permanently? This cannot be undone.`)) return;
        const res = await adminFetch(`/api/admin/vehicles/${id}`, { method: 'DELETE' });
        const data = await res.json();
        if (!res.ok) { alert(data.error || 'Could not remove the vehicle.'); return; }
        showResult(`"${v.name}" was removed.`, false);
        loadVehicles();
    }
});

photoInput.addEventListener('change', async () => {
    if (!photoInput.files.length || photoTargetId === null) return;
    const data = new FormData();
    data.append('photo', photoInput.files[0]);
    const res = await adminFetch(`/api/admin/vehicles/${photoTargetId}/photo`, { method: 'PUT', body: data });
    const result = await res.json();
    showResult(res.ok ? 'Photo updated.' : (result.error || 'Could not upload the photo.'), !res.ok);
    photoTargetId = null;
    loadVehicles();
});

form.addEventListener('submit', async (e) => {
    e.preventDefault();
    resultBox.innerHTML = '';
    const res = await adminFetch('/api/admin/vehicles', { method: 'POST', body: new FormData(form) });
    const result = await res.json();
    if (res.ok) {
        showResult('Vehicle added. It is now visible on the website.', false);
        form.reset();
        loadVehicles();
    } else {
        showResult(result.error || 'Could not add the vehicle.', true);
    }
});

document.getElementById('logout-btn').addEventListener('click', async () => {
    try { await adminFetch('/api/admin/logout', { method: 'POST' }); } catch (e) {}
    sessionStorage.removeItem('adminToken');
    sessionStorage.removeItem('isAdmin');
    window.location.href = 'login.html';
});

loadVehicles();
