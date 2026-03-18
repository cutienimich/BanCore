document.addEventListener('DOMContentLoaded', function () {

  var token     = localStorage.getItem('bcs_admin_token');
  var adminUser = JSON.parse(localStorage.getItem('bcs_admin_user') || '{}');
  if (!token) { window.location.href = '/admin-login.html'; return; }

  var initials = (adminUser.fullName || 'Admin').split(' ').map(function(w){return w[0];}).slice(0,2).join('');
  document.getElementById('user-av').textContent    = initials;
  document.getElementById('admin-name').textContent = adminUser.fullName || adminUser.username || 'Admin';

  document.getElementById('btn-logout').addEventListener('click', function () {
    localStorage.removeItem('bcs_admin_token');
    localStorage.removeItem('bcs_admin_user');
    window.location.href = '/admin-login.html';
  });

  // ── Fetch helper ───────────────────────────────────────────────────
  async function adminFetch(method, path, body) {
    var res = await fetch('/api/admin' + path, {
      method: method || 'GET',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token },
      body: body ? JSON.stringify(body) : undefined,
    });
    var data = await res.json();
    if (!res.ok) throw new Error(data?.error?.message || 'Request failed');
    return data;
  }

  async function customerFetch(method, path, body) {
    var res = await fetch('/api' + path, {
      method: method || 'GET',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token },
      body: body ? JSON.stringify(body) : undefined,
    });
    var data = await res.json();
    if (!res.ok) throw new Error(data?.error?.message || 'Request failed');
    return data;
  }

  // ── Page switching ─────────────────────────────────────────────────
  function showPage(id) {
    document.querySelectorAll('.admin-page').forEach(function (p) { p.classList.remove('active'); });
    document.querySelectorAll('.nav-item[data-page]').forEach(function (b) { b.classList.remove('active'); });
    var page = document.getElementById('page-' + id);
    if (page) page.classList.add('active');
    var btn  = document.querySelector('.nav-item[data-page="' + id + '"]');
    if (btn)  btn.classList.add('active');
    if (id === 'overview')     loadOverview();
    if (id === 'customers')    loadCustomers();
    if (id === 'accounts')     loadAccounts();
    if (id === 'apikeys')      loadKeys();
    if (id === 'simulate')     initSimulate();
  }
  window.showPage = showPage;

  document.querySelectorAll('.nav-item[data-page]').forEach(function (btn) {
    btn.addEventListener('click', function () { showPage(btn.getAttribute('data-page')); });
  });

  // ── Overview ───────────────────────────────────────────────────────
  async function loadOverview() {
    try {
      var res = await adminFetch('GET', '/stats');
      var d   = res.data;
      document.getElementById('s-customers').textContent = d.totalCustomers;
      document.getElementById('s-accounts').textContent  = d.activeAccounts + ' / ' + d.totalAccounts;
      document.getElementById('s-txns').textContent      = d.totalTransactions;
      document.getElementById('s-keys').textContent      = d.activeApiKeys;

      var bal = d.totalBalance || 0;
      document.getElementById('s-balance').textContent   =
        '₱' + bal.toLocaleString('en-PH', { minimumFractionDigits: 2 });

      loadFeed();
      loadCustomerList();
    } catch (e) { console.error(e); }
  }

  async function loadFeed() {
    var el = document.getElementById('tx-feed');
    try {
      var res     = await adminFetch('GET', '/customers');
      var customers = res.data.customers;
      var allTxns = [];

      for (var i = 0; i < Math.min(customers.length, 5); i++) {
        var cust = customers[i];
        try {
          var aRes = await customerFetch('GET', '/customers/' + cust.customerId + '/accounts');
          var accts = aRes.data.accounts || [];
          var active = accts.find(function(a){ return a.status === 'active'; });
          if (active) {
            var tRes = await customerFetch('GET', '/customers/' + cust.customerId + '/accounts/' + active.accountNumber + '/transactions?limit=3');
            (tRes.data.transactions || []).forEach(function(t) {
              allTxns.push({ ...t, customerName: cust.fullName, customerId: cust.customerId });
            });
          }
        } catch(e) {}
      }

      allTxns.sort(function(a,b){ return (b.datetime||b.date||'').localeCompare(a.datetime||a.date||''); });
      var top = allTxns.slice(0, 8);
      document.getElementById('feed-count').textContent = top.length + ' recent';

      if (!top.length) { el.innerHTML = '<div style="padding:20px;text-align:center;color:var(--muted);font-size:13px">No transactions yet</div>'; return; }

      el.innerHTML = top.map(function(t) {
        var isC   = t.type === 'deposit' || t.type === 'credit';
        var icon  = isC ? '⬇' : t.type === 'withdrawal' ? '⬆' : '↔';
        var cls   = isC ? 'dep' : t.type === 'withdrawal' ? 'wdr' : 'trf';
        return '<div class="feed-item">' +
          '<div class="feed-icon ' + cls + '">' + icon + '</div>' +
          '<div class="feed-body">' +
            '<div class="feed-name">' + esc(t.customerName || t.customerId) + '</div>' +
            '<div class="feed-meta">' + esc(t.description || t.type) + ' · ' + (t.date || '') + '</div>' +
          '</div>' +
          '<div class="feed-amount ' + (isC?'cr':'dr') + '">' +
            (isC?'+':'-') + '₱' + (t.amount||0).toLocaleString('en-PH',{minimumFractionDigits:2}) +
          '</div>' +
        '</div>';
      }).join('');
    } catch(e) {
      el.innerHTML = '<div style="padding:20px;color:var(--muted);font-size:13px">' + e.message + '</div>';
    }
  }

  async function loadCustomerList() {
    var el = document.getElementById('customer-list');
    try {
      var res = await adminFetch('GET', '/customers');
      var customers = res.data.customers;
      el.innerHTML = customers.map(function(c) {
        return '<div class="feed-item">' +
          '<div style="width:36px;height:36px;border-radius:10px;background:#EEF3FA;display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:600;color:#185FA5;flex-shrink:0">' +
            c.fullName.split(' ').map(function(w){return w[0];}).slice(0,2).join('') +
          '</div>' +
          '<div class="feed-body">' +
            '<div class="feed-name">' + esc(c.fullName) + '</div>' +
            '<div class="feed-meta">' + c.customerId + ' · KYC L' + (c.kycLevel||'—') + '</div>' +
          '</div>' +
          '<span class="pill ' + (c.status==='active'?'pill-active':'pill-inactive') + '">' + c.status + '</span>' +
        '</div>';
      }).join('');
    } catch(e) {
      el.innerHTML = '<div style="padding:20px;color:var(--muted);font-size:13px">' + e.message + '</div>';
    }
  }

  document.getElementById('btn-refresh-overview').addEventListener('click', loadOverview);

  // ── Simulate Transaction ───────────────────────────────────────────
  var simCustomers = [];
  var simInited = false;

  async function initSimulate() {
    if (!simInited) {
      simInited = true;
      try {
        var res = await adminFetch('GET', '/customers');
        simCustomers = res.data.customers.filter(function(c){ return c.status === 'active'; });
        var sel = document.getElementById('sim-customer');
        sel.innerHTML = simCustomers.map(function(c) {
          return '<option value="' + c.customerId + '">' + c.fullName + ' (' + c.customerId + ')</option>';
        }).join('');
      } catch(e) {}
      loadSimHistory();
    }
  }

  document.getElementById('btn-simulate').addEventListener('click', runSimulation);

  document.getElementById('btn-random').addEventListener('click', function () {
    if (!simCustomers.length) return;
    var random = simCustomers[Math.floor(Math.random() * simCustomers.length)];
    document.getElementById('sim-customer').value = random.customerId;
    document.getElementById('sim-type').value = Math.random() > 0.5 ? 'deposit' : 'withdrawal';
    document.getElementById('sim-amount').value = (Math.floor(Math.random() * 10) + 1) * 1000;
    runSimulation();
  });

  async function runSimulation() {
    var custId  = document.getElementById('sim-customer').value;
    var type    = document.getElementById('sim-type').value;
    var amount  = parseFloat(document.getElementById('sim-amount').value);
    var resultEl = document.getElementById('sim-result');

    if (!custId || !amount || amount < 1) return;

    var btn = document.getElementById('btn-simulate');
    btn.disabled = true; btn.textContent = '⏳ Running...';
    resultEl.style.display = 'none';

    try {
      // Get first active account for this customer
      var aRes   = await customerFetch('GET', '/customers/' + custId + '/accounts');
      var accts  = aRes.data.accounts || [];
      var active = accts.find(function(a){ return a.status === 'active'; });
      if (!active) throw new Error('No active account for ' + custId);

      var acctNo = active.accountNumber;
      var path   = type === 'deposit' ? '/deposit' : '/withdraw';
      var txRes  = await customerFetch('POST',
        '/customers/' + custId + '/accounts/' + acctNo + path,
        { amount, description: 'SIMULATED ' + type.toUpperCase() + ' VIA BANCSYS DEMO' }
      );
      var tx = txRes.data;

      // Show modern view
      document.getElementById('modern-view').innerHTML =
        '<div style="font-family:\'DM Mono\',monospace;font-size:11px;line-height:2;color:var(--text)">' +
        '<div><span style="color:var(--muted)">reference:    </span><span style="color:#185FA5">' + tx.reference + '</span></div>' +
        '<div><span style="color:var(--muted)">type:         </span><span style="color:' + (type==='deposit'?'var(--green)':'var(--ubp-red)') + '">' + tx.type + '</span></div>' +
        '<div><span style="color:var(--muted)">amount:       </span>₱' + (tx.amount||amount).toLocaleString('en-PH',{minimumFractionDigits:2}) + '</div>' +
        '<div><span style="color:var(--muted)">balanceBefore:</span>₱' + (tx.balanceBefore||0).toLocaleString('en-PH',{minimumFractionDigits:2}) + '</div>' +
        '<div><span style="color:var(--muted)">balanceAfter: </span>₱' + (tx.balanceAfter||0).toLocaleString('en-PH',{minimumFractionDigits:2}) + '</div>' +
        '<div><span style="color:var(--muted)">message:      </span>' + tx.message + '</div>' +
        '</div>';

      // Show legacy view
      var packed = String(Math.round(amount * 100)).padStart(12, '0');
      var balPacked = String(Math.round((tx.balanceAfter||0) * 100)).padStart(12, '0');
      var today = new Date().toISOString().slice(0,10).replace(/-/g,'');
      var timeNow = new Date().toTimeString().slice(0,8).replace(/:/g,'');
      var rawLine = tx.reference.slice(0,13).padEnd(13) +
        acctNo.padEnd(10) + today + timeNow +
        (type==='deposit'?'DEP':'WDR') + packed + balPacked +
        'SIMULATED BANCSYS DEMO         OLB P';

      document.getElementById('legacy-view').innerHTML =
        '<div style="font-size:11px;color:var(--muted);margin-bottom:8px">New line appended to transactions.dat:</div>' +
        '<div style="font-family:\'DM Mono\',monospace;font-size:11px;background:#F5F5F5;border:1px solid var(--border);border-radius:6px;padding:10px;word-break:break-all;line-height:1.8;color:var(--text)">' +
        esc(rawLine) + '</div>' +
        '<div style="font-size:11px;color:var(--muted);margin-top:8px">accounts.dat BAL_AVAIL updated: <span style="font-family:\'DM Mono\',monospace;color:var(--green)">' + balPacked + '</span></div>';

      resultEl.textContent = '✓ Transaction written to legacy .dat files — Reference: ' + tx.reference;
      resultEl.className = 'sim-result ok';
      resultEl.style.display = 'block';

      loadSimHistory(custId, acctNo);

    } catch(e) {
      resultEl.textContent = '✗ ' + e.message;
      resultEl.className = 'sim-result err';
      resultEl.style.display = 'block';
    }
    btn.disabled = false; btn.textContent = '▶ Simulate';
  }

  async function loadSimHistory(custId, acctNo) {
    var el = document.getElementById('sim-history');
    if (!custId || !acctNo) {
      el.innerHTML = '<div style="padding:20px;text-align:center;color:var(--muted);font-size:13px">Run a simulation to see updated history</div>';
      return;
    }
    try {
      var res = await customerFetch('GET', '/customers/' + custId + '/accounts/' + acctNo + '/transactions?limit=8');
      var txns = res.data.transactions || [];
      el.innerHTML = '<table><thead><tr><th>Reference</th><th>Type</th><th>Description</th><th>Date</th><th style="text-align:right">Amount</th><th style="text-align:right">Balance after</th></tr></thead><tbody>' +
        txns.map(function(t) {
          var isC = t.type === 'deposit' || t.type === 'credit';
          return '<tr>' +
            '<td style="font-family:\'DM Mono\',monospace;font-size:11px;color:var(--muted)">' + (t.reference||'—') + '</td>' +
            '<td><span class="pill pill-' + (isC?'deposit':t.type==='withdrawal'?'withdrawal':'transfer') + '">' + t.type + '</span></td>' +
            '<td style="font-size:12px">' + esc(t.description||'—') + '</td>' +
            '<td style="font-size:12px">' + (t.date||'—') + '</td>' +
            '<td style="text-align:right;font-family:\'DM Mono\',monospace;font-weight:600;color:' + (isC?'var(--green)':'var(--ubp-red)') + '">' +
              (isC?'+':'-') + '₱' + (t.amount||0).toLocaleString('en-PH',{minimumFractionDigits:2}) +
            '</td>' +
            '<td style="text-align:right;font-family:\'DM Mono\',monospace;font-size:12px">₱' + (t.balanceAfter||0).toLocaleString('en-PH',{minimumFractionDigits:2}) + '</td>' +
          '</tr>';
        }).join('') +
        '</tbody></table>';
    } catch(e) {
      el.innerHTML = '<div style="padding:20px;color:var(--muted);font-size:13px">' + e.message + '</div>';
    }
  }

  // ── Customers ──────────────────────────────────────────────────────
  async function loadCustomers() {
    var el = document.getElementById('customers-table');
    el.innerHTML = '<div class="loader"><div class="spinner"></div>Reading customers.dat...</div>';
    try {
      var res = await adminFetch('GET', '/customers');
      el.innerHTML = '<table><thead><tr><th>ID</th><th>Full name</th><th>Date of birth</th><th>City</th><th>Phone</th><th>KYC</th><th>Status</th><th>Action</th></tr></thead><tbody>' +
        res.data.customers.map(function(c) {
          return '<tr>' +
            '<td style="font-family:\'DM Mono\',monospace;font-size:12px;color:#185FA5;font-weight:600">' + c.customerId + '</td>' +
            '<td style="font-weight:500">' + esc(c.fullName) + '</td>' +
            '<td style="font-size:12px">' + (c.dateOfBirth||'—') + '</td>' +
            '<td style="font-size:12px">' + esc(c.address?.city||'—') + '</td>' +
            '<td style="font-size:12px;font-family:\'DM Mono\',monospace">' + (c.contact?.phone||'—') + '</td>' +
            '<td><span style="font-family:\'DM Mono\',monospace;font-size:12px">L' + (c.kycLevel||'—') + '</span></td>' +
            '<td><span class="pill ' + (c.status==='active'?'pill-active':'pill-inactive') + '">' + c.status + '</span></td>' +
            '<td>' + (c.status==='active'
              ? '<button class="btn" style="font-size:11px;padding:4px 10px;background:var(--ubp-light);color:var(--ubp-red);border:none" onclick="toggleStatus(\'' + c.customerId + '\',\'inactive\')">Deactivate</button>'
              : '<button class="btn" style="font-size:11px;padding:4px 10px;background:var(--green-bg);color:var(--green);border:none" onclick="toggleStatus(\'' + c.customerId + '\',\'active\')">Activate</button>') +
            '</td>' +
          '</tr>';
        }).join('') + '</tbody></table>';
    } catch(e) {
      el.innerHTML = '<div style="padding:24px;color:var(--ubp-red);font-size:13px">' + e.message + '</div>';
    }
  }

  window.toggleStatus = async function(custId, status) {
    if (!confirm('Set ' + custId + ' to ' + status + '?')) return;
    try {
      await adminFetch('PATCH', '/customers/' + custId + '/status', { status });
      loadCustomers();
    } catch(e) { alert(e.message); }
  };

  document.getElementById('btn-refresh-customers').addEventListener('click', loadCustomers);

  // ── Add Customer ───────────────────────────────────────────────────
  document.getElementById('btn-add-customer').addEventListener('click', async function () {
    var btn = this;
    var fields = {
      firstName: document.getElementById('f-firstname').value.trim(),
      lastName:  document.getElementById('f-lastname').value.trim(),
      dateOfBirth: document.getElementById('f-dob').value,
      gender:    document.getElementById('f-gender').value,
      phone:     document.getElementById('f-phone').value.trim(),
      email:     document.getElementById('f-email').value.trim(),
      addr1:     document.getElementById('f-addr1').value.trim(),
      city:      document.getElementById('f-city').value.trim(),
      region:    document.getElementById('f-region').value.trim()||'NCR',
      zip:       document.getElementById('f-zip').value.trim()||'0000',
      username:  document.getElementById('f-username').value.trim(),
      password:  document.getElementById('f-password').value,
    };
    if (!fields.firstName||!fields.lastName||!fields.dateOfBirth||!fields.phone||!fields.email||!fields.city||!fields.username||!fields.password) {
      showRes('Please fill in all required fields.','error'); return;
    }
    btn.disabled=true; btn.textContent='Adding...';
    try {
      var res = await adminFetch('POST', '/customers', fields);
      showRes('✓ Customer added! ID: ' + res.data.customerId + ' · Username: ' + res.data.username + '\n\nRecord written to customers.dat and users.dat. Check Legacy Viewer to confirm.', 'success');
      ['f-firstname','f-lastname','f-dob','f-phone','f-email','f-addr1','f-city','f-region','f-zip','f-username','f-password'].forEach(function(id){document.getElementById(id).value='';});
    } catch(e) { showRes(e.message,'error'); }
    btn.disabled=false; btn.textContent='Add to Legacy System';
  });

  function showRes(msg, type) {
    var el = document.getElementById('add-result');
    el.style.display='block'; el.className='result-box '+type;
    el.style.whiteSpace='pre-line'; el.textContent=msg;
  }

  // ── Accounts ───────────────────────────────────────────────────────
  async function loadAccounts() {
    var el = document.getElementById('accounts-table');
    el.innerHTML = '<div class="loader"><div class="spinner"></div>Reading accounts.dat...</div>';
    try {
      var res = await adminFetch('GET', '/accounts');
      el.innerHTML = '<table><thead><tr><th>Account No.</th><th>Customer</th><th>Type</th><th>Available balance</th><th>Currency</th><th>Status</th><th>Opened</th></tr></thead><tbody>' +
        res.data.accounts.map(function(a) {
          return '<tr>' +
            '<td style="font-family:\'DM Mono\',monospace;font-size:12px;color:#185FA5;font-weight:600">' + a.accountNumber + '</td>' +
            '<td style="font-family:\'DM Mono\',monospace;font-size:12px">' + a.customerId + '</td>' +
            '<td style="text-transform:capitalize">' + a.type + '</td>' +
            '<td style="font-family:\'DM Mono\',monospace;font-size:13px;font-weight:600">₱' + (a.balance?.available||0).toLocaleString('en-PH',{minimumFractionDigits:2}) + '</td>' +
            '<td style="font-size:12px">' + a.currency + '</td>' +
            '<td><span class="pill ' + (a.status==='active'?'pill-active':'pill-inactive') + '">' + a.status + '</span></td>' +
            '<td style="font-size:12px">' + (a.openedOn||'—') + '</td>' +
          '</tr>';
        }).join('') + '</tbody></table>';
    } catch(e) {
      el.innerHTML = '<div style="padding:24px;color:var(--ubp-red);font-size:13px">' + e.message + '</div>';
    }
  }

  // ── API Keys ───────────────────────────────────────────────────────
  async function loadKeys() {
    var el = document.getElementById('keys-table');
    el.innerHTML = '<div class="loader"><div class="spinner"></div>Reading apikeys.dat...</div>';
    try {
      var res = await adminFetch('GET', '/keys');
      el.innerHTML = '<table><thead><tr><th>Key preview</th><th>App name</th><th>Label</th><th>Bound to</th><th>Status</th><th>Created</th></tr></thead><tbody>' +
        res.data.keys.map(function(k) {
          return '<tr>' +
            '<td style="font-family:\'DM Mono\',monospace;font-size:11px;color:#185FA5">' + k.keyPreview + '</td>' +
            '<td style="font-size:12px">' + esc(k.appName) + '</td>' +
            '<td style="font-size:12px">' + esc(k.label||'—') + '</td>' +
            '<td style="font-family:\'DM Mono\',monospace;font-size:12px;font-weight:600">' + (k.boundTo||'—') + '</td>' +
            '<td><span class="pill ' + (k.status==='active'?'pill-active':'pill-inactive') + '">' + k.status + '</span></td>' +
            '<td style="font-size:12px">' + (k.createdOn||'—') + '</td>' +
          '</tr>';
        }).join('') + '</tbody></table>';
    } catch(e) {
      el.innerHTML = '<div style="padding:24px;color:var(--ubp-red);font-size:13px">' + e.message + '</div>';
    }
  }

  function esc(s) { return String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }

  // Init
  loadOverview();
});

