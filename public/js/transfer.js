document.addEventListener('DOMContentLoaded', function () {
  auth.requireLogin();
  var user = auth.getUser();
  var accounts = [];

  document.getElementById('btn-logout').addEventListener('click', function () {
    auth.clearSession(); window.location.href = '/';
  });

  // ── Tab switching ─────────────────────────────────────────────────
  document.querySelectorAll('.action-tab').forEach(function (btn) {
    btn.addEventListener('click', function () {
      document.querySelectorAll('.action-tab').forEach(function (b) { b.classList.remove('active'); });
      document.querySelectorAll('.action-pane').forEach(function (p) { p.classList.remove('active'); });
      btn.classList.add('active');
      document.getElementById('pane-' + btn.getAttribute('data-tab')).classList.add('active');
    });
  });

  // ── Load accounts ─────────────────────────────────────────────────
  async function loadAccounts() {
    try {
      var res = await api.customers.get(user.customerId);
      document.getElementById('user-initials').textContent = fmt.initials(res.data.fullName);

      var aRes = await api.accounts.list(user.customerId);
      accounts = aRes.data.accounts.filter(function (a) { return a.status === 'active'; });
      populateSelects();
      renderAccountSummary();
      loadRecentActivity();
    } catch (e) { toast(e.message, 'error'); }
  }

  function populateSelects() {
    var opts = accounts.map(function (a) {
      return '<option value="' + a.accountNumber + '">' +
        cap(a.type) + ' — ' + fmt.accountNumber(a.accountNumber) +
        ' (' + fmt.currency(a.balance.available) + ')</option>';
    }).join('');
    document.getElementById('dep-account').innerHTML = opts;
    document.getElementById('wdr-account').innerHTML = opts;
    document.getElementById('txr-from').innerHTML    = opts;
    updateBalanceInfo('wdr');
    updateBalanceInfo('txr');
  }

  function updateBalanceInfo(prefix) {
    var sel = document.getElementById(prefix + (prefix === 'txr' ? '-from' : '-account'));
    if (!sel) return;
    var acct = accounts.find(function (a) { return a.accountNumber === sel.value; });
    var info = document.getElementById(prefix + '-balance-info');
    if (acct && info) {
      info.style.display = 'block';
      info.textContent = 'Available balance: ' + fmt.currency(acct.balance.available);
    }
  }

  document.getElementById('wdr-account').addEventListener('change', function () { updateBalanceInfo('wdr'); });
  document.getElementById('txr-from').addEventListener('change',    function () { updateBalanceInfo('txr'); });

  function renderAccountSummary() {
    var el = document.getElementById('acct-summary');
    el.innerHTML = accounts.map(function (a) {
      return '<div style="display:flex;justify-content:space-between;align-items:center;padding:8px 0;border-bottom:1px solid var(--gray-100)">' +
        '<div><div style="font-size:13px;font-weight:500;color:var(--navy)">' + cap(a.type) + '</div>' +
        '<div style="font-size:11px;color:var(--gray-400);font-family:\'DM Mono\',monospace">' + fmt.accountNumber(a.accountNumber) + '</div></div>' +
        '<div style="font-size:13px;font-weight:600;font-family:\'DM Mono\',monospace;color:var(--navy)">' + fmt.currency(a.balance.available) + '</div>' +
        '</div>';
    }).join('');
  }

  async function loadRecentActivity() {
    if (!accounts.length) return;
    try {
      var res = await api.accounts.transactions(user.customerId, accounts[0].accountNumber, { limit: 4 });
      var el  = document.getElementById('recent-activity');
      var txs = res.data.transactions;
      if (!txs.length) { el.innerHTML = '<div class="empty-state"><p>No recent transactions</p></div>'; return; }
      el.innerHTML = '<table><thead><tr><th>Type</th><th>Description</th><th style="text-align:right">Amount</th></tr></thead><tbody>' +
        txs.map(function (t) {
          var isC = t.type === 'deposit' || t.type === 'credit';
          return '<tr><td><span class="badge-type badge-' + (isC ? 'deposit' : t.type === 'withdrawal' ? 'withdrawal' : 'transfer') + '">' + t.type + '</span></td>' +
            '<td style="font-size:12px;color:var(--gray-600)">' + t.description + '</td>' +
            '<td style="text-align:right;font-family:\'DM Mono\',monospace" class="' + (isC ? 'tx-credit' : 'tx-debit') + '">' + (isC ? '+' : '-') + fmt.currency(t.amount) + '</td></tr>';
        }).join('') + '</tbody></table>';
    } catch (e) {}
  }

  // ── Result renderer ───────────────────────────────────────────────
  function showResult(elId, data, isError) {
    var el = document.getElementById(elId);
    el.style.display = 'block';
    el.className = 'result-box ' + (isError ? 'error' : 'success');
    if (isError) {
      el.innerHTML = '<div class="result-title error">Transaction failed</div><div style="font-size:13px;color:var(--red)">' + data + '</div>';
      return;
    }
    var rows = Object.entries(data).filter(function (e) { return e[0] !== 'message'; }).map(function (e) {
      return '<div class="result-row"><span class="result-key">' + e[0] + '</span><span class="result-val">' + e[1] + '</span></div>';
    }).join('');
    el.innerHTML = '<div class="result-title success">' + (data.message || 'Success') + '</div>' + rows;
    // Refresh accounts
    setTimeout(function () { loadAccounts(); }, 600);
  }

  // ── Deposit ───────────────────────────────────────────────────────
  document.getElementById('btn-deposit').addEventListener('click', async function () {
    var btn    = this;
    var acctNo = document.getElementById('dep-account').value;
    var amount = document.getElementById('dep-amount').value;
    var desc   = document.getElementById('dep-desc').value;
    if (!amount || parseFloat(amount) < 1) { toast('Enter a valid amount', 'error'); return; }
    btn.disabled = true; btn.textContent = 'Processing...';
    try {
      var res = await api.request('POST', '/customers/' + user.customerId + '/accounts/' + acctNo + '/deposit', { amount: parseFloat(amount), description: desc });
      showResult('dep-result', {
        'Reference':       res.data.reference,
        'Amount':          fmt.currency(res.data.amount),
        'Balance before':  fmt.currency(res.data.balanceBefore),
        'Balance after':   fmt.currency(res.data.balanceAfter),
        'message':         res.data.message,
      });
      document.getElementById('dep-amount').value = '';
      document.getElementById('dep-desc').value   = '';
    } catch (e) { showResult('dep-result', e.message, true); }
    btn.disabled = false; btn.textContent = 'Deposit funds';
  });

  // ── Withdraw ──────────────────────────────────────────────────────
  document.getElementById('btn-withdraw').addEventListener('click', async function () {
    var btn    = this;
    var acctNo = document.getElementById('wdr-account').value;
    var amount = document.getElementById('wdr-amount').value;
    var desc   = document.getElementById('wdr-desc').value;
    if (!amount || parseFloat(amount) < 1) { toast('Enter a valid amount', 'error'); return; }
    btn.disabled = true; btn.textContent = 'Processing...';
    try {
      var res = await api.request('POST', '/customers/' + user.customerId + '/accounts/' + acctNo + '/withdraw', { amount: parseFloat(amount), description: desc });
      showResult('wdr-result', {
        'Reference':       res.data.reference,
        'Amount':          fmt.currency(res.data.amount),
        'Balance before':  fmt.currency(res.data.balanceBefore),
        'Balance after':   fmt.currency(res.data.balanceAfter),
        'message':         res.data.message,
      });
      document.getElementById('wdr-amount').value = '';
    } catch (e) { showResult('wdr-result', e.message, true); }
    btn.disabled = false; btn.textContent = 'Withdraw funds';
  });

  // ── Transfer ──────────────────────────────────────────────────────
  document.getElementById('btn-transfer').addEventListener('click', async function () {
    var btn    = this;
    var fromNo = document.getElementById('txr-from').value;
    var toNo   = document.getElementById('txr-to').value.trim();
    var amount = document.getElementById('txr-amount').value;
    var desc   = document.getElementById('txr-desc').value;
    if (!toNo)   { toast('Enter destination account number', 'error'); return; }
    if (!amount || parseFloat(amount) < 1) { toast('Enter a valid amount', 'error'); return; }
    btn.disabled = true; btn.textContent = 'Processing...';
    try {
      var res = await api.request('POST', '/customers/' + user.customerId + '/accounts/' + fromNo + '/transfer', { toAccountNumber: toNo, amount: parseFloat(amount), description: desc });
      showResult('txr-result', {
        'Reference':       res.data.referenceOut,
        'From account':    fmt.accountNumber(res.data.fromAccount),
        'To account':      fmt.accountNumber(res.data.toAccount),
        'Amount':          fmt.currency(res.data.amount),
        'Balance after':   fmt.currency(res.data.fromBalanceAfter),
        'message':         res.data.message,
      });
      document.getElementById('txr-to').value     = '';
      document.getElementById('txr-amount').value = '';
    } catch (e) { showResult('txr-result', e.message, true); }
    btn.disabled = false; btn.textContent = 'Send transfer';
  });

  function cap(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : ''; }

  // Expose request method on api object
  api.request = function (method, path, body) {
    return fetch('/api' + path, {
      method,
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + auth.getToken() },
      body: body ? JSON.stringify(body) : undefined,
    }).then(async function (res) {
      var data = await res.json();
      if (!res.ok) { var e = new Error(data?.error?.message || 'Request failed'); e.status = res.status; throw e; }
      return data;
    });
  };

  loadAccounts();
});
