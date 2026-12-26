'use strict';

const loginCard = document.getElementById('loginCard');
const adminPanel = document.getElementById('adminPanel');
const loginError = document.getElementById('loginError');
const adminError = document.getElementById('adminError');
const adminOk = document.getElementById('adminOk');
const prizeSelect = document.getElementById('prize');
const quantityInput = document.getElementById('quantity');
const generateBtn = document.getElementById('generateBtn');
const newCodesEl = document.getElementById('newCodes');
const offersList = document.getElementById('offersList');
const offersCount = document.getElementById('offersCount');
const codesList = document.getElementById('codesList');
const codesCount = document.getElementById('codesCount');
const logoutBtn = document.getElementById('logoutBtn');
const toastEl = document.getElementById('toast');

const DOT_COLORS = [
  '#b388ff', '#4fc3f7', '#ff8a80', '#ffd54f', '#81c784',
  '#f48fb1', '#90a4ae', '#aed581', '#ffab91', '#80cbc4',
];

function show(el, message) {
  el.textContent = message || '';
  el.hidden = !message;
}

/* ---------------- clipboard + toast ---------------- */

let toastTimer = null;
function showToast(message) {
  toastEl.textContent = message;
  toastEl.hidden = false;
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => { toastEl.hidden = true; }, 2200);
}

// Copy text to the clipboard. Tries the async Clipboard API first, then
// falls back to a temporary textarea + execCommand for older browsers.
// Returns true on success. Note: browsers may reject clipboard writes
// that happen too long after the user's tap (e.g. after a slow network
// request); callers should tell the user to tap the code to copy then.
async function copyText(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
    throw new Error('Clipboard API unavailable');
  } catch {
    try {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      textarea.setSelectionRange(0, text.length);
      const ok = document.execCommand('copy');
      textarea.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

async function copyCode(code) {
  const ok = await copyText(code);
  if (ok) {
    showToast(`Copied ✓ ${code}`);
    show(adminOk, `Copied ${code}`);
  } else {
    showToast('Tap the code again to copy');
    show(adminError, `Could not auto-copy. Tap the code ${code} to copy it.`);
  }
  return ok;
}

function clearMessages() {
  show(adminError, '');
  show(adminOk, '');
}

async function api(path, options) {
  const res = await fetch(path, {
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || 'Something went wrong.');
    err.status = res.status;
    throw err;
  }
  return data;
}

function escapeHtml(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}

/* ---------------- live international clock ---------------- */

const timezoneSelect = document.getElementById('timezone');
const clockTime = document.getElementById('clockTime');
const clockOffset = document.getElementById('clockOffset');

function updateClock() {
  const timeZone = timezoneSelect.value;
  const now = new Date();
  try {
    clockTime.textContent = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hour: 'numeric',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }).format(now);
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      timeZoneName: 'longOffset',
    }).formatToParts(now);
    const offset = parts.find((part) => part.type === 'timeZoneName');
    clockOffset.textContent = offset ? offset.value : '';
  } catch {
    clockTime.textContent = now.toLocaleString();
    clockOffset.textContent = '';
  }
}

timezoneSelect.addEventListener('change', updateClock);
updateClock();
window.setInterval(updateClock, 1000);

/* ---------------- offers ---------------- */

function renderOffers(offers) {
  const active = offers.filter((offer) => offer.active);
  offersCount.textContent = `${active.length} Active / ${offers.length} Total`;

  const selected = prizeSelect.value;
  prizeSelect.innerHTML = '';
  active.forEach((offer) => {
    const option = document.createElement('option');
    option.value = offer.text;
    option.textContent = offer.text;
    prizeSelect.appendChild(option);
  });
  // Only rewards the owner selects himself — no other option. Keep the
  // previous selection if still active, otherwise default to the first.
  prizeSelect.value = active.some((offer) => offer.text === selected)
    ? selected
    : (active.length ? active[0].text : '');

  if (!offers.length) {
    offersList.innerHTML = '<p class="hint">No offers yet. Add your first offer above.</p>';
    return;
  }
  offersList.innerHTML = offers
    .map(
      (offer, i) => `<div class="list-row">
        <span class="dot" style="background:${DOT_COLORS[i % DOT_COLORS.length]}"></span>
        <span class="list-main"><strong>${escapeHtml(offer.text)}</strong></span>
        <span class="badge ${offer.active ? 'badge-active' : 'badge-inactive'}">${offer.active ? 'Active' : 'Inactive'}</span>
        <button class="action-btn" data-offer-action="toggle" data-id="${escapeHtml(offer.id)}" data-active="${offer.active ? '0' : '1'}">${offer.active ? 'Deactivate' : 'Activate'}</button>
        <button class="action-btn action-danger" data-offer-action="delete" data-id="${escapeHtml(offer.id)}" data-text="${escapeHtml(offer.text)}">Delete</button>
      </div>`
    )
    .join('');
}

async function loadOffers() {
  const data = await api('/api/admin/offers', { method: 'GET' });
  renderOffers(data.offers || []);
}

async function addOffer() {
  clearMessages();
  const input = document.getElementById('newOffer');
  const text = input.value.trim();
  if (!text) return show(adminError, 'Please enter an offer.');
  try {
    const data = await api('/api/admin/offers', {
      method: 'POST',
      body: JSON.stringify({ text }),
    });
    input.value = '';
    renderOffers(data.offers || []);
    show(adminOk, `Offer added: ${text}`);
  } catch (err) {
    show(adminError, err.message);
  }
  return undefined;
}

offersList.addEventListener('click', async (event) => {
  const button = event.target.closest('button[data-offer-action]');
  if (!button) return;
  clearMessages();
  const { offerAction, id, active, text } = button.dataset;
  try {
    if (offerAction === 'toggle') {
      const data = await api('/api/admin/offers', {
        method: 'PATCH',
        body: JSON.stringify({ id, active: active === '1' }),
      });
      renderOffers(data.offers || []);
    } else if (offerAction === 'delete') {
      if (!window.confirm(`Delete offer "${text}"? Existing codes keep their reward.`)) return;
      const data = await api('/api/admin/offers', {
        method: 'DELETE',
        body: JSON.stringify({ id }),
      });
      renderOffers(data.offers || []);
      show(adminOk, `Offer deleted: ${text}`);
    }
  } catch (err) {
    show(adminError, err.message);
  }
});

document.getElementById('addOfferBtn').addEventListener('click', addOffer);
document.getElementById('newOffer').addEventListener('keydown', (event) => {
  if (event.key === 'Enter') addOffer();
});

/* ---------------- codes & spin history ---------------- */

function statusBadge(record) {
  if (record.status === 'claimed') return '<span class="badge badge-claimed">Claimed ✓</span>';
  if (record.status === 'used') return '<span class="badge badge-used">Used — not claimed</span>';
  return '<span class="badge badge-active">Unused</span>';
}

function renderCodes(codes) {
  codesCount.textContent = `${codes.length} Saved`;
  if (!codes.length) {
    codesList.innerHTML = '<p class="hint">No codes yet. Generate your first code above.</p>';
    return;
  }
  codesList.innerHTML = codes
    .map((record) => {
      const winner = record.customerName
        ? `<div class="list-sub">Winner: <strong>${escapeHtml(record.customerName)}</strong> • ${escapeHtml(formatDate(record.redeemedAt))}</div>`
        : `<div class="list-sub">Created: ${escapeHtml(formatDate(record.createdAt))}</div>`;
      const claimed = record.status === 'claimed' && record.claimedAt
        ? `<div class="list-sub">Claimed: ${escapeHtml(formatDate(record.claimedAt))}</div>`
        : '';
      return `<div class="list-row list-row-wrap">
        <span class="list-main">
          <strong class="code-text" data-copy-code="${escapeHtml(record.code)}" title="Tap to copy">${escapeHtml(record.code)}</strong>
          <span class="badge badge-prize">${escapeHtml(record.prize || 'Prize pending')}</span>
          ${statusBadge(record)}
          ${winner}${claimed}
        </span>
        <span class="list-actions">
          <button class="action-btn" data-action="copy" data-code="${escapeHtml(record.code)}">Copy</button>
          ${record.status === 'used' ? `<button class="action-btn action-claim" data-action="claimed" data-code="${escapeHtml(record.code)}">Mark Claimed</button>` : ''}
          ${record.status === 'unused' ? `<button class="action-btn" data-action="used" data-code="${escapeHtml(record.code)}">Mark used</button>` : ''}
          <button class="action-btn action-danger" data-action="delete" data-code="${escapeHtml(record.code)}">Delete</button>
        </span>
      </div>`;
    })
    .join('');
}

async function loadCodes() {
  const data = await api('/api/admin/codes', { method: 'GET' });
  renderCodes(data.codes || []);
}

async function loadAll() {
  await Promise.all([loadOffers(), loadCodes()]);
}

function updateGenerateLabel() {
  const quantity = Math.min(50, Math.max(1, parseInt(quantityInput.value, 10) || 1));
  generateBtn.textContent = quantity === 1 ? '✨ GENERATE 1 CODE' : `✨ GENERATE ${quantity} CODES`;
}
quantityInput.addEventListener('input', updateGenerateLabel);
updateGenerateLabel();

async function generate() {
  clearMessages();
  newCodesEl.hidden = true;
  newCodesEl.innerHTML = '';
  const prize = prizeSelect.value;
  if (!prize) {
    show(adminError, 'Please select a reward first.');
    return;
  }
  const quantity = Math.min(50, Math.max(1, parseInt(quantityInput.value, 10) || 1));
  generateBtn.disabled = true;
  try {
    const data = await api('/api/admin/codes', {
      method: 'POST',
      body: JSON.stringify({ prize, quantity }),
    });
    const created = data.codes || [];
    newCodesEl.innerHTML =
      '<p class="hint">New code' + (created.length > 1 ? 's' : '') + ' — tap Copy and send to the customer:</p>' +
      created
        .map(
          (record) => `<div class="new-code">
            <strong class="code-text" data-copy-code="${escapeHtml(record.code)}" title="Tap to copy">${escapeHtml(record.code)}</strong>
            <span class="badge badge-prize">${escapeHtml(record.prize || 'Prize pending')}</span>
            <button class="action-btn" data-action="copy" data-code="${escapeHtml(record.code)}">Copy</button>
          </div>`
        )
        .join('');
    newCodesEl.hidden = false;
    // Auto-copy right away (all codes, one per line, if several).
    if (created.length) {
      const text = created.map((record) => record.code).join('\n');
      const copied = await copyText(text);
      if (copied) {
        showToast(created.length === 1 ? `Copied ✓ ${created[0].code}` : `Copied ✓ ${created.length} codes`);
        show(adminOk, created.length === 1
          ? `New code copied: ${created[0].code}`
          : `${created.length} new codes copied.`);
      } else {
        show(adminOk, 'New code ready — tap it to copy.');
      }
    }
    await loadCodes();
  } catch (err) {
    show(adminError, err.message);
  } finally {
    generateBtn.disabled = false;
  }
}

async function handleCodeAction(event) {
  const button = event.target.closest('button[data-action]');
  if (!button) return;
  const { action, code } = button.dataset;
  clearMessages();
  try {
    if (action === 'copy') {
      await copyCode(code);
    } else if (action === 'used' || action === 'claimed') {
      await api('/api/admin/codes', {
        method: 'PATCH',
        body: JSON.stringify({ code, action }),
      });
      await loadCodes();
      if (action === 'claimed') show(adminOk, `${code} marked claimed ✓`);
    } else if (action === 'delete') {
      if (!window.confirm(`Delete code ${code}?`)) return;
      await api('/api/admin/codes', {
        method: 'DELETE',
        body: JSON.stringify({ code }),
      });
      await loadCodes();
    }
  } catch (err) {
    show(adminError, err.message);
  }
}

codesList.addEventListener('click', handleCodeAction);
newCodesEl.addEventListener('click', handleCodeAction);

document.addEventListener('click', (event) => {
  const el = event.target.closest('[data-copy-code]');
  if (el) copyCode(el.dataset.copyCode);
});

/* ---------------- login / logout ---------------- */

async function enterAdmin() {
  loginCard.hidden = true;
  adminPanel.hidden = false;
  logoutBtn.hidden = false;
  await loadAll();
}

async function login() {
  show(loginError, '');
  const passcode = document.getElementById('passcode').value;
  try {
    await api('/api/admin/login', {
      method: 'POST',
      body: JSON.stringify({ passcode }),
    });
    await enterAdmin();
  } catch (err) {
    show(loginError, err.message);
  }
}

document.getElementById('loginBtn').addEventListener('click', login);
document.getElementById('passcode').addEventListener('keydown', (event) => {
  if (event.key === 'Enter') login();
});
generateBtn.addEventListener('click', generate);
document.getElementById('refreshBtn').addEventListener('click', () => {
  loadAll().catch((err) => show(adminError, err.message));
});
logoutBtn.addEventListener('click', async () => {
  await api('/api/admin/logout', { method: 'POST', body: '{}' }).catch(() => {});
  adminPanel.hidden = true;
  logoutBtn.hidden = true;
  loginCard.hidden = false;
});

// If already logged in (cookie present), go straight to the panel.
loadAll()
  .then(() => {
    loginCard.hidden = true;
    adminPanel.hidden = false;
    logoutBtn.hidden = false;
  })
  .catch(() => {
    /* stay on login */
  });
