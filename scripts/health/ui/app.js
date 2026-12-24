const statusEl = document.getElementById('status');
const toastEl = document.getElementById('toast');
const rowsEl = document.getElementById('rows');
const downBanner = document.getElementById('down-banner');
const alertNote = document.getElementById('alert-note');
const btnCheck = document.getElementById('btn-check');
const btnEmail = document.getElementById('btn-email');
const btnTelegram = document.getElementById('btn-telegram');

let checking = false;
let lastCheckedAt = null;
let intervalMs = 300000;

function toast(message, isError = false) {
  toastEl.textContent = message;
  toastEl.classList.toggle('error', isError);
  toastEl.classList.remove('hidden');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => toastEl.classList.add('hidden'), 3200);
}

async function api(path, options = {}) {
  const res = await fetch(path, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

function formatTime(iso) {
  if (!iso) return 'Never';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString();
}

function pill(row) {
  if (row.up === true) return '<span class="pill up">UP</span>';
  if (row.up === false) return '<span class="pill down">DOWN</span>';
  return '<span class="pill unknown">WAIT</span>';
}

function render(data) {
  lastCheckedAt = data.checkedAt;
  intervalMs = data.intervalMs || intervalMs;
  document.getElementById('up-count').textContent = String(data.upCount ?? 0);
  document.getElementById('down-count').textContent = String(data.downCount ?? 0);
  document.getElementById('checked-at').textContent = formatTime(data.checkedAt);

  const down = (data.results || []).filter((row) => row.up === false);
  if (down.length) {
    downBanner.textContent = `Down: ${down.map((row) => row.name || row.id).join(', ')}`;
    downBanner.classList.remove('hidden');
  } else {
    downBanner.classList.add('hidden');
  }

  const alerts = data.alertsConfig || {};
  const bits = [];
  bits.push(alerts.email ? 'Email alerts ready' : 'Email alerts not configured');
  bits.push(alerts.telegram ? 'Telegram alerts ready' : 'Telegram alerts not configured');
  if (alerts.reason) bits.push(alerts.reason);
  alertNote.textContent = bits.join(' · ');

  if (!data.checkedAt) {
    statusEl.textContent = `${data.total} sites · not checked yet`;
  } else if (data.downCount) {
    statusEl.textContent = `${data.upCount}/${data.total} up · ${data.downCount} down`;
  } else {
    statusEl.textContent = `All ${data.total} sites up`;
  }

  rowsEl.innerHTML = (data.results || []).map((row) => {
    const extras = (row.extraUrls || []).map((url) => `<div class="site-url"><a href="${url}" target="_blank" rel="noopener">${url}</a></div>`).join('');
    return `<tr class="${row.up === false ? 'down' : ''}">
      <td>
        <div class="site-name">${row.name || row.id}</div>
        <div class="site-url"><a href="${row.url}" target="_blank" rel="noopener">${row.url}</a></div>
        ${extras}
      </td>
      <td>${pill(row)}</td>
      <td>${row.status == null ? '–' : row.status}</td>
      <td>${row.ms == null ? '–' : `${row.ms} ms`}</td>
      <td>${formatTime(row.checkedAt)}</td>
      <td class="detail">${row.error || ''}</td>
    </tr>`;
  }).join('');
}

async function refreshStatus() {
  const data = await api('/api/status');
  render(data);
  return data;
}

async function checkNow(manual) {
  if (checking) return;
  checking = true;
  btnCheck.disabled = true;
  btnCheck.textContent = 'Checking…';
  try {
    const data = await api('/api/check', { method: 'POST', body: '{}' });
    render(data);
    if (manual) {
      toast(data.downCount ? `${data.downCount} site(s) down` : 'All sites up', Boolean(data.downCount));
    }
    if (data.lastRun?.delivery?.errors?.length) {
      toast(data.lastRun.delivery.errors.join('; '), true);
    }
  } catch (err) {
    toast(err.message, true);
  } finally {
    checking = false;
    btnCheck.disabled = false;
    btnCheck.textContent = 'Check now';
  }
}

btnCheck.addEventListener('click', () => checkNow(true));

btnEmail.addEventListener('click', async () => {
  btnEmail.disabled = true;
  try {
    await api('/api/test-email', { method: 'POST', body: '{}' });
    toast('Test email sent');
  } catch (err) {
    toast(err.message, true);
  } finally {
    btnEmail.disabled = false;
  }
});

btnTelegram.addEventListener('click', async () => {
  btnTelegram.disabled = true;
  try {
    await api('/api/test-telegram', { method: 'POST', body: '{}' });
    toast('Test Telegram sent');
  } catch (err) {
    toast(err.message, true);
  } finally {
    btnTelegram.disabled = false;
  }
});

refreshStatus()
  .then((data) => {
    if (!data.checkedAt) return checkNow(false);
  })
  .catch((err) => {
    statusEl.textContent = err.message;
  });

setInterval(() => {
  refreshStatus().catch(() => {});
}, 10000);

setInterval(() => {
  const age = lastCheckedAt ? Date.now() - new Date(lastCheckedAt).getTime() : Infinity;
  if (age >= intervalMs) checkNow(false);
}, 15000);
