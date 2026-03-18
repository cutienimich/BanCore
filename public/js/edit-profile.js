document.addEventListener('DOMContentLoaded', function () {
  auth.requireLogin();
  var user = auth.getUser();

  document.getElementById('btn-logout').addEventListener('click', function () {
    auth.clearSession(); window.location.href = '/';
  });

  var successBanner = document.getElementById('success-banner');
  var errorBanner   = document.getElementById('error-banner');

  function showSuccess(msg) {
    successBanner.textContent = '✓ ' + msg;
    successBanner.style.display = 'block';
    errorBanner.style.display = 'none';
    setTimeout(function () { successBanner.style.display = 'none'; }, 3500);
  }

  function showError(msg) {
    errorBanner.textContent = msg;
    errorBanner.style.display = 'block';
    successBanner.style.display = 'none';
  }

  function reqPatch(path, body) {
    return fetch('/api' + path, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + auth.getToken() },
      body: JSON.stringify(body),
    }).then(async function (res) {
      var data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message || 'Request failed');
      return data;
    });
  }

  function reqPost(path, body) {
    return fetch('/api' + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + auth.getToken() },
      body: JSON.stringify(body),
    }).then(async function (res) {
      var data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message || 'Request failed');
      return data;
    });
  }

  // Pre-fill current values
  async function loadProfile() {
    try {
      var res = await api.customers.get(user.customerId);
      var p   = res.data;
      document.getElementById('user-initials').textContent    = fmt.initials(p.fullName);
      document.getElementById('field-phone').value  = p.contact?.phone  || '';
      document.getElementById('field-email').value  = p.contact?.email  || '';
      document.getElementById('field-addr1').value  = p.address?.line1  || '';
      document.getElementById('field-city').value   = p.address?.city   || '';
      document.getElementById('field-region').value = p.address?.region || '';
      document.getElementById('field-zip').value    = p.address?.zip    || '';
    } catch (e) { showError(e.message); }
  }

  // Save contact
  document.getElementById('btn-save-contact').addEventListener('click', async function () {
    var btn   = this;
    var phone = document.getElementById('field-phone').value.trim();
    var email = document.getElementById('field-email').value.trim();
    if (!phone && !email) { showError('Enter at least one field to update.'); return; }
    btn.disabled = true; btn.textContent = 'Saving...';
    try {
      var body = {};
      if (phone) body.phone = phone;
      if (email) body.email = email;
      await reqPatch('/customers/' + user.customerId + '/profile', body);
      showSuccess('Contact information updated successfully.');
    } catch (e) { showError(e.message); }
    btn.disabled = false; btn.textContent = 'Save contact info';
  });

  // Save address
  document.getElementById('btn-save-address').addEventListener('click', async function () {
    var btn    = this;
    var addr1  = document.getElementById('field-addr1').value.trim();
    var city   = document.getElementById('field-city').value.trim();
    var region = document.getElementById('field-region').value.trim();
    var zip    = document.getElementById('field-zip').value.trim();
    if (!addr1 && !city && !region && !zip) { showError('Enter at least one field to update.'); return; }
    btn.disabled = true; btn.textContent = 'Saving...';
    try {
      var body = {};
      if (addr1)  body.addr1  = addr1;
      if (city)   body.city   = city;
      if (region) body.region = region;
      if (zip)    body.zip    = zip;
      await reqPatch('/customers/' + user.customerId + '/profile', body);
      showSuccess('Address updated successfully. Changes written to customers.dat.');
    } catch (e) { showError(e.message); }
    btn.disabled = false; btn.textContent = 'Save address';
  });

  // Change password
  document.getElementById('btn-save-pw').addEventListener('click', async function () {
    var btn     = this;
    var curPw   = document.getElementById('field-cur-pw').value;
    var newPw   = document.getElementById('field-new-pw').value;
    var confirm = document.getElementById('field-confirm-pw').value;
    if (!curPw || !newPw || !confirm) { showError('Please fill in all password fields.'); return; }
    if (newPw !== confirm)            { showError('New passwords do not match.');          return; }
    if (newPw.length < 8)             { showError('New password must be at least 8 characters.'); return; }
    btn.disabled = true; btn.textContent = 'Changing...';
    try {
      await reqPost('/customers/' + user.customerId + '/change-password', {
        currentPassword: curPw,
        newPassword:     newPw,
      });
      showSuccess('Password changed successfully. Use your new password next time you log in.');
      document.getElementById('field-cur-pw').value    = '';
      document.getElementById('field-new-pw').value    = '';
      document.getElementById('field-confirm-pw').value = '';
    } catch (e) { showError(e.message); }
    btn.disabled = false; btn.textContent = 'Change password';
  });

  loadProfile();
});
