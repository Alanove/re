const statusEl = document.getElementById('status');
const toastEl = document.getElementById('toast');
const viewer = document.getElementById('viewer');
const rows = document.getElementById('rows');
const viewerMeta = document.getElementById('viewer-meta');

let unlocked = null;
let unlockPassphrase = '';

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

function renderStatus(s) {
  const bits = [];
  if (s.plainExists) bits.push(`plaintext ready (${s.plainCount} sites)`);
  else bits.push('no plaintext');
  if (s.vaultExists) bits.push('encrypted vault on disk');
  else bits.push('no encrypted vault yet');
  statusEl.textContent = bits.join(' · ');
}

async function refreshStatus() {
  const s = await api('/api/status');
  renderStatus(s);
  document.getElementById('lock-panel').classList.toggle('hidden', !s.plainExists);
  document.getElementById('unlock-panel').classList.toggle('hidden', !s.vaultExists && !s.plainExists);
  return s;
}

function siteNames(data) {
  return Object.keys(data.sites || {}).sort();
}

function renderTable(filter = '') {
  const q = filter.trim().toLowerCase();
  rows.innerHTML = '';
  for (const name of siteNames(unlocked)) {
    if (q && !name.toLowerCase().includes(q) && !JSON.stringify(unlocked.sites[name]).toLowerCase().includes(q)) {
      continue;
    }
    const entry = unlocked.sites[name];
    const tr = document.createElement('tr');
    tr.dataset.site = name;
    tr.innerHTML = `
      <td class="site-name">${escapeHtml(name)}</td>
      <td><input data-field="adminUrl" type="text" value="${escapeAttr(entry.adminUrl || '')}" /></td>
      <td><input data-field="adminEmail" type="text" value="${escapeAttr(entry.adminEmail || '')}" /></td>
      <td>
        <div class="pass-cell">
          <input data-field="adminPassword" type="password" value="${escapeAttr(entry.adminPassword || '')}" />
          <button type="button" class="btn btn-tiny" data-reveal>Show</button>
          <button type="button" class="btn btn-tiny" data-copy>Copy</button>
        </div>
      </td>
      <td><input data-field="notes" type="text" value="${escapeAttr(entry.notes || '')}" /></td>
    `;
    rows.appendChild(tr);
  }
  viewerMeta.textContent = `Updated ${unlocked.updatedAt || '—'} · ${siteNames(unlocked).length} sites`;
}

function escapeHtml(s) {
  return String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

function escapeAttr(s) {
  return escapeHtml(s).replaceAll('"', '&quot;');
}

function readTableIntoUnlocked() {
  for (const tr of rows.querySelectorAll('tr')) {
    const site = tr.dataset.site;
    const entry = unlocked.sites[site] || {};
    for (const input of tr.querySelectorAll('input[data-field]')) {
      entry[input.dataset.field] = input.value;
    }
    unlocked.sites[site] = entry;
  }
}

async function showPlainPreview() {
  const data = await api('/api/plain');
  unlocked = data.payload;
  unlockPassphrase = '';
  viewer.classList.remove('hidden');
  renderTable();
  document.getElementById('btn-relock').classList.add('hidden');
}

document.getElementById('btn-collect').addEventListener('click', async () => {
  try {
    const data = await api('/api/collect', { method: 'POST', body: '{}' });
    toast(`Collected ${data.count} sites — review below, then encrypt`);
    await refreshStatus();
    await showPlainPreview();
  } catch (err) {
    toast(err.message, true);
  }
});

document.getElementById('lock-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const passphrase = document.getElementById('lock-pass').value;
  const confirm = document.getElementById('lock-pass2').value;
  if (passphrase !== confirm) {
    toast('Passphrases do not match', true);
    return;
  }
  try {
    await api('/api/lock', {
      method: 'POST',
      body: JSON.stringify({ passphrase }),
    });
    document.getElementById('lock-pass').value = '';
    document.getElementById('lock-pass2').value = '';
    unlocked = null;
    unlockPassphrase = '';
    viewer.classList.add('hidden');
    toast('Encrypted vault written. Plaintext removed.');
    await refreshStatus();
  } catch (err) {
    toast(err.message, true);
  }
});

document.getElementById('unlock-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const passphrase = document.getElementById('unlock-pass').value;
  try {
    const data = await api('/api/unlock', {
      method: 'POST',
      body: JSON.stringify({ passphrase }),
    });
    unlocked = data.payload;
    unlockPassphrase = passphrase;
    document.getElementById('unlock-pass').value = '';
    document.getElementById('btn-relock').classList.remove('hidden');
    viewer.classList.remove('hidden');
    renderTable();
    toast('Vault unlocked in this session');
  } catch (err) {
    toast(err.message, true);
  }
});

document.getElementById('filter').addEventListener('input', (e) => {
  if (!unlocked) return;
  readTableIntoUnlocked();
  renderTable(e.target.value);
});

rows.addEventListener('click', async (e) => {
  const btn = e.target.closest('button');
  if (!btn) return;
  const cell = btn.closest('.pass-cell');
  const input = cell?.querySelector('input');
  if (!input) return;
  if (btn.dataset.reveal !== undefined) {
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    btn.textContent = show ? 'Hide' : 'Show';
  }
  if (btn.dataset.copy !== undefined) {
    try {
      await navigator.clipboard.writeText(input.value);
      toast('Password copied');
    } catch {
      toast('Could not copy', true);
    }
  }
});

document.getElementById('btn-relock').addEventListener('click', async () => {
  if (!unlocked || !unlockPassphrase) {
    toast('Unlock first', true);
    return;
  }
  readTableIntoUnlocked();
  unlocked.updatedAt = new Date().toISOString();
  try {
    await api('/api/save-locked', {
      method: 'POST',
      body: JSON.stringify({ passphrase: unlockPassphrase, payload: unlocked }),
    });
    toast('Saved and encrypted');
    await refreshStatus();
  } catch (err) {
    toast(err.message, true);
  }
});

document.getElementById('btn-lock-screen').addEventListener('click', () => {
  unlocked = null;
  unlockPassphrase = '';
  rows.innerHTML = '';
  viewer.classList.add('hidden');
  toast('Screen locked');
});

refreshStatus()
  .then(async (s) => {
    if (s.plainExists && !s.vaultExists) {
      await showPlainPreview();
    }
  })
  .catch((err) => {
    statusEl.textContent = err.message;
  });
