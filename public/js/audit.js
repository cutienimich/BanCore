document.addEventListener('DOMContentLoaded', function () {
  auth.requireLogin();
  var user = auth.getUser();
  var allEntries = [];

  document.getElementById('btn-logout').addEventListener('click', function () {
    auth.clearSession(); window.location.href = '/';
  });

  api.customers.get(user.customerId).then(function (res) {
    document.getElementById('user-initials').textContent = fmt.initials(res.data.fullName);
  }).catch(function () {});

  async function loadLog() {
    try {
      var res = await fetch('/api/audit?limit=100', {
        headers: { 'Authorization': 'Bearer ' + auth.getToken() }
      });
      var data = await res.json();
      allEntries = data.data?.entries || [];
      renderStats();
      renderTable(allEntries);
    } catch (e) {
      document.getElementById('audit-tbody').innerHTML =
        '<tr><td colspan="8"><div class="empty-state"><p>' + e.message + '</p></div></td></tr>';
    }
  }

  function renderStats() {
    document.getElementById('stat-total').textContent  = allEntries.length;
    document.getElementById('stat-errors').textContent = allEntries.filter(function (e) { return e.status >= 400; }).length;
    var users = new Set(allEntries.filter(function (e) { return e.userId; }).map(function (e) { return e.userId; }));
    document.getElementById('stat-users').textContent  = users.size;
    var last = allEntries[0];
    document.getElementById('stat-last').textContent   = last ? new Date(last.timestamp).toLocaleTimeString('en-PH') : '—';
  }

  function renderTable(entries) {
    var tbody = document.getElementById('audit-tbody');
    if (!entries.length) {
      tbody.innerHTML = '<tr><td colspan="8"><div class="empty-state"><div class="empty-icon">○</div><p>No log entries yet — make some API calls first</p></div></td></tr>';
      return;
    }
    tbody.innerHTML = entries.map(function (e) {
      var isErr   = e.status >= 400;
      var method  = (e.method || 'GET').toLowerCase();
      var ts      = e.timestamp ? new Date(e.timestamp).toLocaleString('en-PH', { month:'short', day:'numeric', hour:'2-digit', minute:'2-digit', second:'2-digit' }) : '—';
      return '<tr>' +
        '<td style="font-size:11px;color:var(--gray-400);white-space:nowrap;font-family:\'DM Mono\',monospace">' + ts + '</td>' +
        '<td><span class="log-badge ' + (isErr ? 'level-warn' : 'level-info') + '">' + (e.level || 'info') + '</span></td>' +
        '<td><span class="log-badge method-' + method + '">' + (e.method || '—') + '</span></td>' +
        '<td style="font-family:\'DM Mono\',monospace;font-size:11px;color:var(--gray-800);max-width:240px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + (e.path || '—') + '</td>' +
        '<td style="font-family:\'DM Mono\',monospace;font-size:12px;' + (isErr ? 'color:var(--red)' : 'color:var(--green)') + '">' + (e.status || '—') + '</td>' +
        '<td style="font-size:12px;color:var(--gray-400)">' + (e.duration || '—') + '</td>' +
        '<td style="font-size:12px;font-family:\'DM Mono\',monospace;color:var(--gray-600)">' + (e.userId || '—') + '</td>' +
        '<td style="font-size:10px;font-family:\'DM Mono\',monospace;color:var(--gray-400)">' + (e.requestId ? e.requestId.slice(0,8) + '…' : '—') + '</td>' +
        '</tr>';
    }).join('');
  }

  function filterTable() {
    var level  = document.getElementById('filter-level').value;
    var method = document.getElementById('filter-method').value;
    var search = document.getElementById('filter-search').value.toLowerCase();
    var filtered = allEntries.filter(function (e) {
      if (level  && e.level  !== level)                         return false;
      if (method && e.method !== method)                        return false;
      if (search && !(e.path || '').toLowerCase().includes(search) && !(e.userId || '').toLowerCase().includes(search)) return false;
      return true;
    });
    renderTable(filtered);
  }

  document.getElementById('filter-level').addEventListener('change',  filterTable);
  document.getElementById('filter-method').addEventListener('change', filterTable);
  document.getElementById('filter-search').addEventListener('input',  filterTable);
  document.getElementById('btn-refresh').addEventListener('click',    loadLog);

  // Auto-refresh every 10 seconds
  loadLog();
  setInterval(loadLog, 10000);
});
