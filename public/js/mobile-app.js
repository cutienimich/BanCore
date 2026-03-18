document.addEventListener('DOMContentLoaded', function () {

  var apiKey      = '';
  var custId      = '';   // determined by the API key, not user input
  var logEntries  = [];
  var isConnected = false;

  // Restore saved API key
  var savedKey = localStorage.getItem('bcs_mobile_apikey') || '';
  if (savedKey) {
    document.getElementById('api-key-input').value = savedKey;
    apiKey = savedKey;
    setTimeout(doConnect, 300);
  }

  // ── Logger ──────────────────────────────────────────────────────────
  function logCall(method, url, status, keyUsed, responseData) {
    logEntries.unshift({ method, url, status, keyUsed, responseData, time: new Date().toLocaleTimeString() });
    renderLog();
  }

  function renderLog() {
    var el = document.getElementById('api-log-body');
    if (!logEntries.length) {
      el.innerHTML = '<div style="text-align:center;padding:40px;color:var(--muted);font-size:12px">API calls will appear here</div>';
      return;
    }
    el.innerHTML = logEntries.map(function (e) {
      var isOk = e.status >= 200 && e.status < 300;
      var snip = JSON.stringify(e.responseData, null, 2);
      if (snip.length > 300) snip = snip.slice(0, 300) + '\n...';
      return '<div class="log-entry">' +
        '<div class="log-entry-header">' +
          '<span class="log-method log-' + e.method.toLowerCase() + '">' + e.method + '</span>' +
          '<span class="log-url">' + e.url + '</span>' +
          '<span class="log-status ' + (isOk ? 'ok' : 'err') + '">' + e.status + '</span>' +
          '<span style="color:var(--muted);font-size:10px">' + e.time + '</span>' +
        '</div>' +
        '<div class="log-key-used">X-API-Key: ' + (e.keyUsed || '').slice(0, 24) + '...</div>' +
        '<div class="log-response">' + escHtml(snip) + '</div>' +
      '</div>';
    }).join('');
  }

  // ── Fetcher ─────────────────────────────────────────────────────────
  async function publicFetch(path) {
    var url = '/api/public' + path;
    var res  = await fetch(url, { headers: { 'X-API-Key': apiKey } });
    var data = await res.json();
    logCall('GET', url, res.status, apiKey, data);
    if (!res.ok) throw new Error(data?.error?.message || 'API error ' + res.status);
    return data;
  }

  // ── Connect ──────────────────────────────────────────────────────────
  document.getElementById('btn-connect').addEventListener('click', function () {
    apiKey = document.getElementById('api-key-input').value.trim();
    if (!apiKey) { setStatus('✗ Enter an API key', 'err'); return; }
    localStorage.setItem('bcs_mobile_apikey', apiKey);
    doConnect();
  });

  async function doConnect() {
    var btn = document.getElementById('btn-connect');
    btn.disabled = true; btn.textContent = 'Connecting...';
    setStatus('', '');

    try {
      // Validate key and get the bound customer ID from the key record
      var valRes  = await fetch('/api/developer/validate', { headers: { 'X-API-Key': apiKey } });
      var valData = await valRes.json();
      logCall('GET', '/api/developer/validate', valRes.status, apiKey, valData);

      if (!valRes.ok) throw new Error('Invalid or revoked API key');

      // custId is determined by the key — not chosen by the user
      custId = valData.data?.boundTo || '';
      if (!custId) throw new Error('This API key is not bound to any customer');

      isConnected = true;
      setStatus('✓ ' + (valData.data?.label || 'Connected') + ' · Customer: ' + custId, 'ok');

      // Show which customer this key is locked to
      renderKeyInfo(valData.data);
      await loadApp();
    } catch (e) {
      isConnected = false;
      setStatus('✗ ' + e.message, 'err');
      renderErrorScreen(e.message);
    }
    btn.disabled = false; btn.textContent = 'Refresh';
  }

  function setStatus(msg, type) {
    var el = document.getElementById('conn-status');
    el.textContent = msg;
    el.className = 'conn-status' + (type ? ' ' + type : '');
  }

  function renderKeyInfo(keyData) {
    var el = document.getElementById('key-info-bar');
    if (!el) return;
    el.style.display = 'flex';
    el.innerHTML =
      '<span style="font-size:11px;color:var(--muted)">API key bound to:</span>' +
      '<span style="font-size:12px;font-weight:700;color:var(--accent);font-family:\'DM Mono\',monospace">' + (keyData.boundTo || '—') + '</span>' +
      '<span style="font-size:11px;color:var(--muted)">App:</span>' +
      '<span style="font-size:12px;font-weight:600;color:var(--text)">' + escHtml(keyData.label || keyData.appName || '—') + '</span>' +
      '<span style="font-size:11px;background:#F0FDF4;color:#166534;padding:2px 8px;border-radius:12px;font-weight:600">Locked — cannot access other customers</span>';
  }

  // ── Load data ────────────────────────────────────────────────────────
  async function loadApp() {
    renderLoadingScreen();
    try {
      var profileRes  = await publicFetch('/customers/' + custId);
      var accountsRes = await publicFetch('/customers/' + custId + '/accounts');
      var profile     = profileRes.data;
      var accounts    = accountsRes.data.accounts || [];

      var txnsRes = null;
      var active  = accounts.find(function (a) { return a.status === 'active'; });
      if (active) txnsRes = await publicFetch('/customers/' + custId + '/transactions');

      renderAppScreen(profile, accounts, txnsRes ? (txnsRes.data.transactions || []) : []);
    } catch (e) {
      renderErrorScreen(e.message);
    }
  }

  // ── Screens ───────────────────────────────────────────────────────────
  function renderLoadingScreen() {
    document.getElementById('phone-screen').innerHTML =
      '<div style="padding-top:100px;text-align:center">' +
        '<div class="app-spinner"></div>' +
        '<div style="font-size:12px;color:var(--muted)">Loading ' + custId + '...</div>' +
      '</div>';
  }

  function renderErrorScreen(msg) {
    document.getElementById('phone-screen').innerHTML =
      '<div style="padding:40px 20px;text-align:center">' +
        '<div style="font-size:28px;margin-bottom:10px">⚠️</div>' +
        '<div style="font-size:13px;font-weight:600;color:#EF4444;margin-bottom:6px">Error</div>' +
        '<div style="font-size:11px;color:var(--muted)">' + escHtml(msg) + '</div>' +
      '</div>';
  }

  function renderAppScreen(profile, accts, txns) {
    var total   = accts.reduce(function (s, a) { return s + (a.balance && a.balance.available || 0); }, 0);
    var primary = accts.find(function (a) { return a.status === 'active'; }) || accts[0];

    var pills = accts.map(function (a, i) {
      return '<div class="acct-pill' + (i === 0 ? ' active' : '') + '">' +
        '<div class="acct-pill-type">' + a.type + '</div>' +
        '<div class="acct-pill-bal">₱' + (a.balance && a.balance.available || 0).toLocaleString('en-PH', { minimumFractionDigits: 2 }) + '</div>' +
      '</div>';
    }).join('') || '<div style="font-size:11px;color:var(--muted);padding:8px">No active accounts</div>';

    var txHtml = txns.length
      ? txns.slice(0, 5).map(function (t) {
          var isC = t.type === 'deposit' || t.type === 'credit';
          return '<div class="tx-item">' +
            '<div class="tx-icon ' + (isC ? 'dep' : t.type === 'withdrawal' ? 'wdr' : 'trf') + '">' +
              (isC ? '⬇' : t.type === 'withdrawal' ? '⬆' : '↔') +
            '</div>' +
            '<div class="tx-desc">' +
              '<div class="tx-desc-main">' + escHtml(t.description || t.type) + '</div>' +
              '<div class="tx-desc-date">' + (t.date || '') + '</div>' +
            '</div>' +
            '<div class="tx-amount ' + (isC ? 'cr' : 'dr') + '">' +
              (isC ? '+' : '-') + '₱' + (t.amount || 0).toLocaleString('en-PH', { minimumFractionDigits: 2 }) +
            '</div>' +
          '</div>';
        }).join('')
      : '<div class="app-empty">No transactions found</div>';

    var now = new Date();
    document.getElementById('phone-screen').innerHTML =
      '<div class="app-statusbar">' +
        '<span>' + now.toLocaleTimeString('en-PH', { hour:'2-digit', minute:'2-digit' }) + '</span>' +
        '<span>BancSys Mobile</span>' +
        '<span>📶</span>' +
      '</div>' +
      '<div class="app-header">' +
        '<div class="app-greeting">Hello,</div>' +
        '<div class="app-name">' + escHtml(profile.firstName || custId) + ' 👋</div>' +
        '<div class="app-balance-card">' +
          '<div class="app-bal-label">Total balance</div>' +
          '<div class="app-bal-amount">₱' + total.toLocaleString('en-PH', { minimumFractionDigits: 2 }) + '</div>' +
          '<div class="app-bal-acct">' + (primary ? primary.accountNumber : '—') + '</div>' +
        '</div>' +
      '</div>' +
      '<div class="app-body">' +
        '<div class="app-section-title">Accounts</div>' +
        '<div class="acct-pills">' + pills + '</div>' +
        '<div class="app-section-title">Recent transactions</div>' +
        txHtml +
        '<div style="margin-top:10px;background:#F0EEFF;border-radius:8px;padding:6px 10px;font-size:9px;color:var(--accent);font-family:\'DM Mono\',monospace">Powered by BancSys API · Key bound to: ' + custId + '</div>' +
      '</div>';
  }

  function escHtml(s) {
    return String(s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  }
});