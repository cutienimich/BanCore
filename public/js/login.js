document.addEventListener('DOMContentLoaded', function () {

  // Redirect if already logged in
  if (auth.isLoggedIn()) {
    window.location.href = '/pages/dashboard.html';
    return;
  }

  var usernameEl = document.getElementById('username');
  var passwordEl = document.getElementById('password');
  var btnLogin   = document.getElementById('btn-login');
  var errEl      = document.getElementById('error-msg');

  // ── Demo account autofill ─────────────────────────────────────────
  document.querySelectorAll('.demo-item').forEach(function (item) {
    item.addEventListener('click', function () {
      var username = item.getAttribute('data-user');
      usernameEl.value = username;
      passwordEl.value = 'Password123!';
      usernameEl.classList.remove('error');
      passwordEl.classList.remove('error');
      errEl.style.display = 'none';
      // Flash highlight so user sees it was filled
      usernameEl.style.borderColor = 'var(--gold)';
      passwordEl.style.borderColor = 'var(--gold)';
      setTimeout(function () {
        usernameEl.style.borderColor = '';
        passwordEl.style.borderColor = '';
      }, 800);
    });
  });

  // ── Login handler ─────────────────────────────────────────────────
  async function doLogin() {
    var username = usernameEl.value.trim();
    var password = passwordEl.value;

    errEl.style.display = 'none';
    usernameEl.classList.remove('error');
    passwordEl.classList.remove('error');

    if (!username || !password) {
      errEl.textContent = 'Please enter your username and password.';
      errEl.style.display = 'block';
      return;
    }

    btnLogin.disabled = true;
    btnLogin.textContent = 'Signing in...';

    try {
      var res = await api.auth.login(username, password);
      auth.setSession(res.data);
      window.location.href = '/pages/dashboard.html';
    } catch (err) {
      errEl.textContent = err.message || 'Invalid username or password.';
      errEl.style.display = 'block';
      usernameEl.classList.add('error');
      passwordEl.classList.add('error');
      btnLogin.disabled = false;
      btnLogin.textContent = 'Sign in';
    }
  }

  btnLogin.addEventListener('click', doLogin);

  // Allow Enter key on both fields
  usernameEl.addEventListener('keydown', function (e) { if (e.key === 'Enter') doLogin(); });
      passwordEl.addEventListener('keydown', function (e) { if (e.key === 'Enter') doLogin(); });
    });
