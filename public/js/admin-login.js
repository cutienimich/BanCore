document.addEventListener('DOMContentLoaded', function () {
  // Redirect if already logged in as admin
  if (localStorage.getItem('bcs_admin_token')) {
    window.location.href = '/pages/admin.html';
    return;
  }

  var usernameEl = document.getElementById('username');
  var passwordEl = document.getElementById('password');
  var btnLogin   = document.getElementById('btn-login');
  var errEl      = document.getElementById('error-msg');

  // Demo account autofill
  document.querySelectorAll('.demo-item').forEach(function (item) {
    item.addEventListener('click', function () {
      usernameEl.value = item.getAttribute('data-user');
      passwordEl.value = item.getAttribute('data-pass');
      errEl.style.display = 'none';
    });
  });

  async function doLogin() {
    var username = usernameEl.value.trim();
    var password = passwordEl.value;
    if (!username || !password) {
      errEl.textContent = 'Enter your username and password.';
      errEl.style.display = 'block'; return;
    }
    btnLogin.disabled = true; btnLogin.textContent = 'Signing in...';
    errEl.style.display = 'none';
    try {
      var res  = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      var data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message || 'Invalid credentials');
      localStorage.setItem('bcs_admin_token', data.data.token);
      localStorage.setItem('bcs_admin_user',  JSON.stringify({ fullName: data.data.fullName, username }));
      window.location.href = '/pages/admin.html';
    } catch (e) {
      errEl.textContent = e.message;
      errEl.style.display = 'block';
      btnLogin.disabled = false; btnLogin.textContent = 'Sign in as Admin';
    }
  }

  btnLogin.addEventListener('click', doLogin);
  passwordEl.addEventListener('keydown', function (e) { if (e.key === 'Enter') doLogin(); });
});
