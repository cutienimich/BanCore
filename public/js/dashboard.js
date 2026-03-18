document.addEventListener('DOMContentLoaded', function () {
  auth.requireLogin();
  var user = auth.getUser();

  document.getElementById('btn-logout').addEventListener('click', function () {
    auth.clearSession(); window.location.href = '/';
  });

  document.getElementById('last-updated').textContent =
    'Updated ' + new Date().toLocaleTimeString('en-PH', { hour: '2-digit', minute: '2-digit' });

  async function init() {
    try {
      var results = await Promise.all([
        api.customers.get(user.customerId),
        api.accounts.list(user.customerId),
      ]);
      var p        = results[0].data;
      var accounts = results[1].data.accounts;

      document.getElementById('greeting-name').textContent  = p.firstName;
      document.getElementById('user-initials').textContent  = fmt.initials(p.fullName);
      document.getElementById('user-name').textContent      = p.fullName;
      document.getElementById('stat-since').textContent     = fmt.date(p.memberSince);
      document.getElementById('stat-kyc').textContent       = 'Level ' + p.kycLevel;

      var active = accounts.filter(function (a) { return a.status === 'active'; });
      document.getElementById('stat-accounts').textContent  = active.length;

      var total = accounts.reduce(function (s, a) { return s + (a.balance && a.balance.available || 0); }, 0);
      document.getElementById('stat-total').textContent     = fmt.currency(total);

      // Accounts mini list
      var accEl = document.getElementById('dash-accounts');
      accEl.innerHTML = accounts.map(function (a) {
        return '<div style="display:flex;justify-content:space-between;align-items:center;padding:10px 0;border-bottom:1px solid var(--gray-100)">' +
          '<div>' +
          '<div style="font-size:13px;font-weight:500;color:var(--navy);text-transform:capitalize">' + a.type + ' account</div>' +
          '<div style="font-size:11px;color:var(--gray-400);font-family:\'DM Mono\',monospace">' + fmt.accountNumber(a.accountNumber) + '</div>' +
          '</div>' +
          '<div style="text-align:right">' +
          '<div style="font-size:14px;font-weight:600;color:var(--navy);font-family:\'DM Mono\',monospace">' + fmt.currency(a.balance && a.balance.available || 0) + '</div>' +
          '<div style="font-size:11px;color:' + (a.status === 'active' ? 'var(--green)' : 'var(--red)') + '">' + a.status + '</div>' +
          '</div>' +
          '</div>';
      }).join('') || '<div class="empty-state"><p>No accounts found</p></div>';

      // Recent transactions
      if (active.length > 0) {
        var txRes = await api.accounts.transactions(user.customerId, active[0].accountNumber, { limit: 5 });
        renderRecentTxns(txRes.data.transactions);
      } else {
        document.getElementById('dash-txns').innerHTML = '<div class="empty-state"><p>No transactions</p></div>';
      }
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  function renderRecentTxns(txns) {
    var el = document.getElementById('dash-txns');
    if (!txns || !txns.length) {
      el.innerHTML = '<div class="empty-state"><p>No recent transactions</p></div>';
      return;
    }
    el.innerHTML = '<table><thead><tr><th>Description</th><th>Date</th><th>Amount</th></tr></thead><tbody>' +
      txns.map(function (t) {
        var isCredit = t.type === 'deposit' || t.type === 'credit';
        return '<tr>' +
          '<td><span class="badge-type badge-' + (isCredit ? 'deposit' : t.type === 'withdrawal' ? 'withdrawal' : 'transfer') + '">' + t.type + '</span> ' +
          '<span style="font-size:12px;color:var(--gray-600)">' + t.description + '</span></td>' +
          '<td style="font-size:12px;color:var(--gray-400)">' + fmt.date(t.date) + '</td>' +
          '<td class="' + (isCredit ? 'tx-credit' : 'tx-debit') + '" style="font-family:\'DM Mono\',monospace;white-space:nowrap">' +
          (isCredit ? '+' : '-') + fmt.currency(t.amount) + '</td>' +
          '</tr>';
      }).join('') +
      '</tbody></table>';
  }

  init();
});