document.addEventListener('DOMContentLoaded', function () {
  auth.requireLogin();
  var user = auth.getUser();

  document.getElementById('btn-logout').addEventListener('click', function () {
    auth.clearSession(); window.location.href = '/';
  });

  api.customers.get(user.customerId).then(function (r) {
    document.getElementById('user-initials').textContent = fmt.initials(r.data.fullName);
  }).catch(function () {});

  // ── Key visibility store (localStorage) ───────────────────────────
  // stores { appId: fullKey } so keys survive page refresh
  var keyStore = JSON.parse(localStorage.getItem('bcs_dev_keys') || '{}');

  function saveKey(appId, fullKey) {
    keyStore[appId] = fullKey;
    localStorage.setItem('bcs_dev_keys', JSON.stringify(keyStore));
  }

  // ── Load & render keys ─────────────────────────────────────────────
  async function loadKeys() {
    var el = document.getElementById('keys-list');
    try {
      var res  = await fetch('/api/developer/keys', {
        headers: { 'Authorization': 'Bearer ' + auth.getToken() }
      });
      var data = await res.json();
      var keys = data.data?.keys || [];

      if (!keys.length) {
        el.innerHTML = '<div class="empty-state"><p>No API keys yet — generate one above</p></div>';
        return;
      }

      el.innerHTML = keys.map(function (k) {
        var storedKey = keyStore[k.appId] || null;
        var displayVal = storedKey ? storedKey : k.keyPreview;
        var isVisible  = false; // start hidden

        return '<div class="key-card" id="kcard-' + k.appId + '">' +
          '<div class="key-status-dot ' + k.status + '"></div>' +
          '<div style="flex:1;min-width:0">' +
            '<div style="font-size:13px;font-weight:500;color:var(--navy)">' + (k.label || k.appName) + '</div>' +
            '<div style="display:flex;align-items:center;gap:6px;margin-top:4px">' +
              '<div class="key-value" id="kval-' + k.appId + '">' + k.keyPreview + '</div>' +
              (storedKey
                ? '<button class="btn-eye" data-appid="' + k.appId + '" data-full="' + storedKey + '" data-preview="' + k.keyPreview + '" title="Show/hide full key" style="background:none;border:1px solid var(--gray-200);border-radius:4px;padding:2px 8px;cursor:pointer;font-size:11px;color:var(--gray-600)">Show</button>'
                : '<span style="font-size:11px;color:var(--gray-400)">key hidden</span>') +
              '<button class="btn-copy-key" data-val="' + (storedKey || k.keyPreview) + '" style="background:none;border:1px solid var(--gray-200);border-radius:4px;padding:2px 8px;cursor:pointer;font-size:11px;color:var(--gray-600)">Copy</button>' +
            '</div>' +
            '<div style="font-size:11px;color:var(--gray-400);margin-top:3px">' + k.appId + ' · Created ' + (k.createdOn || '—') + ' · ' +
              '<span style="color:' + (k.status === 'active' ? 'var(--green)' : 'var(--red)') + '">' + k.status + '</span>' +
            '</div>' +
          '</div>' +
        '</div>';
      }).join('');

      // Show/hide toggle
      document.querySelectorAll('.btn-eye').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var appId   = btn.getAttribute('data-appid');
          var full    = btn.getAttribute('data-full');
          var preview = btn.getAttribute('data-preview');
          var valEl   = document.getElementById('kval-' + appId);
          if (btn.textContent === 'Show') {
            valEl.textContent = full;
            btn.textContent = 'Hide';
          } else {
            valEl.textContent = preview;
            btn.textContent = 'Show';
          }
        });
      });

      // Copy buttons
      document.querySelectorAll('.btn-copy-key').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var val = btn.getAttribute('data-val');
          navigator.clipboard.writeText(val).then(function () {
            btn.textContent = 'Copied!';
            setTimeout(function () { btn.textContent = 'Copy'; }, 1500);
          });
        });
      });

    } catch (e) {
      el.innerHTML = '<div class="empty-state"><p>' + e.message + '</p></div>';
    }
  }

  document.getElementById('btn-refresh-keys').addEventListener('click', loadKeys);

  // ── Generate key ───────────────────────────────────────────────────
  document.getElementById('btn-generate').addEventListener('click', async function () {
    var appName = document.getElementById('new-app-name').value.trim();
    var label   = document.getElementById('new-app-label').value.trim();
    if (!appName) { toast('Enter an app name', 'error'); return; }
    this.disabled = true; this.textContent = 'Generating...';
    try {
      var res  = await fetch('/api/developer/keys', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + auth.getToken() },
        body: JSON.stringify({ appName, label }),
      });
      var data = await res.json();
      var keyVal = data.data?.key  || '';
      var appId  = data.data?.appId || '';

      // Store the full key so show/hide works after refresh
      if (appId && keyVal) saveKey(appId, keyVal);

      document.getElementById('new-key-result').style.display = 'block';
      document.getElementById('new-key-value').textContent = keyVal;
      document.getElementById('new-app-name').value  = '';
      document.getElementById('new-app-label').value = '';

      document.getElementById('new-key-value').addEventListener('click', function () {
        navigator.clipboard.writeText(keyVal).then(function () {
          document.getElementById('copy-hint').textContent = '✓ Copied!';
          setTimeout(function () { document.getElementById('copy-hint').textContent = 'Click key to copy'; }, 1500);
        });
      });

      loadKeys();
      toast('API key generated!');
    } catch (e) { toast(e.message, 'error'); }
    this.disabled = false; this.textContent = 'Generate API key';
  });

  loadKeys();
});