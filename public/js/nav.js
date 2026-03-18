/**
 * nav.js — injects the full sidebar into every page automatically
 * Include this script in every HTML page after api.js
 * It reads the current URL to highlight the active nav item
 */
(function () {
  var currentPath = window.location.pathname;

  var NAV_HTML = `
    <span class="nav-section-label">Banking</span>
    <a class="nav-item" href="/pages/dashboard.html">
      <svg class="nav-icon" fill="none" stroke="currentColor" viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="7" rx="1" stroke-width="1.5"/><rect x="14" y="3" width="7" height="7" rx="1" stroke-width="1.5"/><rect x="3" y="14" width="7" height="7" rx="1" stroke-width="1.5"/><rect x="14" y="14" width="7" height="7" rx="1" stroke-width="1.5"/></svg>
      Overview
    </a>
    <a class="nav-item" href="/pages/profile.html">
      <svg class="nav-icon" fill="none" stroke="currentColor" viewBox="0 0 24 24"><circle cx="12" cy="8" r="4" stroke-width="1.5"/><path d="M4 20c0-4 3.6-7 8-7s8 3 8 7" stroke-width="1.5" stroke-linecap="round"/></svg>
      Profile
    </a>
    <a class="nav-item" href="/pages/accounts.html">
      <svg class="nav-icon" fill="none" stroke="currentColor" viewBox="0 0 24 24"><rect x="2" y="5" width="20" height="14" rx="2" stroke-width="1.5"/><path d="M2 10h20" stroke-width="1.5"/></svg>
      Accounts
    </a>
    <a class="nav-item" href="/pages/transactions.html">
      <svg class="nav-icon" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M4 6h16M4 12h10M4 18h6" stroke-width="1.5" stroke-linecap="round"/></svg>
      Transactions
    </a>
    <a class="nav-item" href="/pages/transfer.html">
      <svg class="nav-icon" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M5 12h14M12 5l7 7-7 7" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>
      Send Money
    </a>
    <a class="nav-item" href="/pages/edit-profile.html">
      <svg class="nav-icon" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7" stroke-width="1.5" stroke-linecap="round"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z" stroke-width="1.5" stroke-linecap="round"/></svg>
      Edit Profile
    </a>

    <span class="nav-section-label">Developer</span>
    <a class="nav-item" href="/pages/developer.html">
      <svg class="nav-icon" fill="none" stroke="currentColor" viewBox="0 0 24 24"><polyline points="16 18 22 12 16 6" stroke-width="1.5"/><polyline points="8 6 2 12 8 18" stroke-width="1.5"/></svg>
      API Portal
    </a>
    <a class="nav-item" href="/pages/mobile-app.html">
      <svg class="nav-icon" fill="none" stroke="currentColor" viewBox="0 0 24 24"><rect x="5" y="2" width="14" height="20" rx="2" stroke-width="1.5"/><path d="M12 18h.01" stroke-width="2" stroke-linecap="round"/></svg>
      Mobile App Demo
    </a>

    <span class="nav-section-label">System</span>
    <a class="nav-item" href="/pages/legacy-viewer.html">
      <svg class="nav-icon" fill="none" stroke="currentColor" viewBox="0 0 24 24"><rect x="2" y="3" width="20" height="14" rx="2" stroke-width="1.5"/><path d="M8 21h8M12 17v4" stroke-width="1.5" stroke-linecap="round"/></svg>
      Legacy Viewer
    </a>
    <a class="nav-item" href="/pages/audit.html">
      <svg class="nav-icon" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M9 12h6M9 16h6M9 8h6M5 4h14a1 1 0 011 1v14a1 1 0 01-1 1H5a1 1 0 01-1-1V5a1 1 0 011-1z" stroke-width="1.5"/></svg>
      Audit Log
    </a>
    <a class="nav-item" href="/api/health" target="_blank">
      <svg class="nav-icon" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M22 12h-4l-3 9L9 3l-3 9H2" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>
      API Health
    </a>
  `;

  // Inject into .sidebar element
  var sidebar = document.querySelector('.sidebar');
  if (sidebar) {
    sidebar.innerHTML = NAV_HTML;

    // Highlight active item based on current URL
    sidebar.querySelectorAll('.nav-item').forEach(function (link) {
      var href = link.getAttribute('href');
      if (href && currentPath.endsWith(href.replace('/pages/', '').replace('.html', ''))
          || (currentPath === href)
          || (currentPath.includes(href.replace('/pages/', '').replace('.html', '')) && href !== '/pages/dashboard.html')) {
        link.classList.add('active');
      }
      // Special case for dashboard — only active when exactly on dashboard
      if (href === '/pages/dashboard.html' && currentPath === '/pages/dashboard.html') {
        link.classList.add('active');
      }
    });

    // More accurate active detection
    sidebar.querySelectorAll('.nav-item').forEach(function (link) {
      link.classList.remove('active');
      var href = link.getAttribute('href');
      if (!href || href.startsWith('#') || href === '/api/health') return;
      var page = href.split('/').pop(); // e.g. "dashboard.html"
      if (currentPath.endsWith(page)) {
        link.classList.add('active');
      }
    });
  }
})();
