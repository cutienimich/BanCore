document.addEventListener('DOMContentLoaded', function () {
  auth.requireLogin();
  var user = auth.getUser();
  document.getElementById('btn-logout') && (document.getElementById('btn-logout').onclick = function () { auth.clearSession(); window.location.href = '/'; });

  // ── Raw data ──────────────────────────────────────────────────────
  var RAW_DATA = {
    customers: {
      title: 'CUST_MSTR.DAT — Customer Master File',
      info: { name: 'CUST_MSTR.DAT', records: '5 records' },
      headers: ['CUST_ID','LAST_NAME','FIRST_NAME','DOB','SEX','CITY','PHONE','EMAIL','STAT','KYC','RISK','OPEN_DT'],
      rows: [
        ['C001','DELA CRUZ           ','JUAN                ','19850312','M','QUEZON CITY         ','09171234567','JDELACRUZ@EMAIL.COM           ','A','3','L','20100601'],
        ['C002','SANTOS              ','MARIA               ','19920715','F','MAKATI              ','09189876543','MSANTOS@EMAIL.COM             ','A','2','L','20151120'],
        ['C003','REYES               ','JOSE                ','19780922','M','TAGUIG              ','09201112233','JREYES@EMAIL.COM              ','I','1','M','20050310'],
        ['C004','GARCIA              ','ANA                 ','19901105','F','QUEZON CITY         ','09155556789','AGARCIA@EMAIL.COM             ','A','3','L','20120401'],
        ['C005','MENDOZA             ','CARLO               ','19881230','M','MANDALUYONG         ','09177778888','CMENDOZA@EMAIL.COM            ','A','2','L','20180915'],
      ]
    },
    accounts: {
      title: 'ACCT_MSTR.DAT — Account Master File',
      info: { name: 'ACCT_MSTR.DAT', records: '7 records' },
      headers: ['ACCT_NO','CUST_ID','TYPE','BAL_AVAIL','BAL_LEDGER','STAT','CCY','OPEN_DT','LAST_TXN'],
      rows: [
        ['0010001234','C001','SAV','000015250080','000015250080','A','PHP','20100601','20240318'],
        ['0010001235','C001','CHK','000002340000','000002500000','A','PHP','20120301','20240317'],
        ['0020004567','C002','SAV','000008750050','000008750050','A','PHP','20151120','20240318'],
        ['0030009999','C003','SAV','000000050000','000000050000','I','PHP','20050310','20200601'],
        ['0040001111','C004','SAV','000032100000','000032100000','A','PHP','20120401','20240315'],
        ['0040001112','C004','TD ','000050000000','000050000000','A','PHP','20200101','20241231'],
        ['0050002222','C005','SAV','000011800075','000011800075','A','PHP','20180915','20240316'],
      ]
    },
    transactions: {
      title: 'TXN_HIST.DAT — Transaction History File',
      info: { name: 'TXN_HIST.DAT', records: '8 records (sample)' },
      headers: ['TX_REF','ACCT_NO','TX_DT','TX_TIME','TYPE','TX_AMT','BAL_AFTER','DESCRIPTION','CH','ST'],
      rows: [
        ['TX20240318001','0010001234','20240318','093012','DEP','000000500000','000015250080','PAYROLL DEPOSIT             ','AHB','P'],
        ['TX20240317044','0010001234','20240317','141500','WDR','000000100000','000014750080','ATM WITHDRAWAL              ','ATM','P'],
        ['TX20240315112','0010001234','20240315','100300','TRF','000000250000','000014850080','TRANSFER TO 0010001235      ','OLB','P'],
        ['TX20240310088','0010001234','20240310','080000','DEP','000001000000','000015100080','ONLINE TRANSFER IN          ','OLB','P'],
        ['TX20240318090','0020004567','20240318','111500','DEP','000001000000','000008750050','ONLINE TRANSFER IN          ','OLB','P'],
        ['TX20240316055','0020004567','20240316','160000','WDR','000000500000','000007750050','ATM WITHDRAWAL              ','ATM','P'],
        ['TX20240318200','0040001111','20240318','100000','DEP','000002000000','000032100000','ONLINE TRANSFER IN          ','OLB','P'],
        ['TX20240317180','0040001111','20240317','150000','WDR','000000800000','000030100000','ATM WITHDRAWAL              ','ATM','P'],
      ]
    },
    users: {
      title: 'USR_AUTH.DAT — User Authentication File',
      info: { name: 'USR_AUTH.DAT', records: '5 records' },
      headers: ['USERNAME','CUST_ID','PASSWORD'],
      rows: [
        ['juan.delacruz       ','C001','Password123!        '],
        ['maria.santos        ','C002','Password123!        '],
        ['jose.reyes          ','C003','Password123!        '],
        ['ana.garcia          ','C004','Password123!        '],
        ['carlo.mendoza       ','C005','Password123!        '],
      ]
    }
  };

  // ── Tab switching ─────────────────────────────────────────────────
  var termBooted = false;
  var compareInit = false;

  document.querySelectorAll('.win-tab').forEach(function (tab) {
    tab.addEventListener('click', function () {
      document.querySelectorAll('.win-tab').forEach(function (t) { t.classList.remove('active'); });
      document.querySelectorAll('.tab-content').forEach(function (c) { c.classList.remove('active'); });
      tab.classList.add('active');
      var key = tab.getAttribute('data-tab');
      document.getElementById('tab-' + key).classList.add('active');
      if (key === 'terminal' && !termBooted) { termBooted = true; bootTerminal(); }
      if (key === 'compare'  && !compareInit) { compareInit = true; initCompare(); }
    });
  });

  // ── File list tab ─────────────────────────────────────────────────
  var currentFile = 'customers';

  document.querySelectorAll('.file-item').forEach(function (item) {
    item.addEventListener('click', function () {
      document.querySelectorAll('.file-item').forEach(function (i) { i.classList.remove('active'); });
      item.classList.add('active');
      currentFile = item.getAttribute('data-file');
      renderGrid(currentFile);
    });
  });

  function renderGrid(key) {
    var data = RAW_DATA[key];
    var panel = document.getElementById('data-panel');
    document.getElementById('grid-title').textContent = data.title;
    document.getElementById('file-info-name').textContent    = data.info.name;
    document.getElementById('file-info-records').textContent = data.info.records;
    document.getElementById('status-records').textContent    = data.rows.length + ' object(s)';
    document.getElementById('status-mode').textContent       = data.info.name;

    var html = '<table class="data-grid"><thead><tr><th>#</th>';
    data.headers.forEach(function (h) { html += '<th>' + h + '</th>'; });
    html += '</tr></thead><tbody>';

    data.rows.forEach(function (row, ri) {
      var isId = function (i) { return data.headers[i].includes('ID') || data.headers[i].includes('NO') || data.headers[i].includes('REF'); };
      html += '<tr>';
      html += '<td style="color:#808080;font-size:10px">' + (ri + 1) + '</td>';
      row.forEach(function (cell, ci) {
        html += '<td class="' + (isId(ci) ? 'col-id' : '') + '">' + esc(cell) + '</td>';
      });
      html += '</tr>';
      // Raw line
      html += '<tr class="raw-row"><td colspan="' + (data.headers.length + 1) + '" style="padding:0">';
      html += '<td colspan="99"><span style="color:#808080">RAW: </span>' + esc(row.join('')) + '</td>';
      html += '</td></tr>';
    });

    html += '</tbody></table>';
    panel.innerHTML = html;
  }

  renderGrid('customers');

  // ── Terminal ──────────────────────────────────────────────────────
  var termScreen = document.getElementById('term-screen');
  var termInput  = document.getElementById('term-input');
  var history_   = [], histIdx = -1;

  function tPrint(html) { termScreen.innerHTML += html + '\n'; termScreen.scrollTop = 9999; }

  function bootTerminal() {
    termScreen.innerHTML = '';
    tPrint('<span class="t-amber">════════════════════════════════════════════════════════</span>');
    tPrint('<span class="t-amber">  BANCOSYS MAINFRAME SYSTEM v2.1.4 BUILD 3805</span>');
    tPrint('<span class="t-dim">  IBM System/370 Model 195  |  MVS/ESA 4.3  |  CICS 3.3</span>');
    tPrint('<span class="t-amber">════════════════════════════════════════════════════════</span>');
    tPrint('');
    tPrint('<span class="t-white">  System date.....: ' + new Date().toLocaleDateString('en-PH',{year:'numeric',month:'long',day:'numeric'}) + '</span>');
    tPrint('<span class="t-white">  CICS Region......: NCR-PROD-01</span>');
    tPrint('<span class="t-white">  DB2 Instance.....: BANCDB01 (ONLINE)</span>');
    tPrint('<span class="t-white">  VSAM Catalog.....: BANCSYS.MASTER.CAT</span>');
    tPrint('');
    tPrint('<span class="t-green">  LOGON SUCCESSFUL — USER: SYSOP  |  SECURITY: CLASS A</span>');
    tPrint('<span class="t-dim">  ──────────────────────────────────────────────────────</span>');
    tPrint('<span class="t-green">  Type HELP for available commands.</span>');
    tPrint('');
    termInput.focus();
  }

  function runCmd(cmd) {
    cmd = cmd.trim().toUpperCase();
    if (!cmd) return;
    tPrint('<span class="t-dim">C:\\BANCSYS&gt;</span> <span class="t-white">' + esc(cmd) + '</span>');
    tPrint('');
    if (cmd === 'HELP') {
      tPrint('<span class="t-amber">  BANCOSYS CICS COMMAND REFERENCE v2.1</span>');
      tPrint('<span class="t-dim">  ────────────────────────────────────────────</span>');
      [['LIST CUSTOMERS','Display all customer records'],['LIST ACCOUNTS','Display all account records'],
       ['LIST TRANSACTIONS','Display transaction history'],['SHOW CUSTOMER Cxxx','Customer detail inquiry'],
       ['CLEAR','Clear terminal screen'],['HELP','Display this reference']
      ].forEach(function (c) {
        tPrint('  <span class="t-amber">' + padE(c[0],22) + '</span><span class="t-dim">' + c[1] + '</span>');
      });
    } else if (cmd === 'CLEAR') {
      bootTerminal(); return;
    } else if (cmd === 'LIST CUSTOMERS') {
      tPrint('<span class="t-amber">  INQUIRY: VSAM KSDS — BANCSYS.CUST.MASTER</span>');
      tPrint('<span class="t-dim">  ────────────────────────────────────────────────────────</span>');
      tPrint('  <span class="t-amber">' + padE('CUST_ID',8) + padE('LAST_NAME',22) + padE('FIRST_NAME',20) + 'DOB      STAT KYC</span>');
      tPrint('<span class="t-dim">  ────────────────────────────────────────────────────────</span>');
      RAW_DATA.customers.rows.forEach(function (r) {
        tPrint('  <span class="t-green">' + padE(r[0],8) + '</span><span class="t-white">' + padE(r[1].trim(),22) + padE(r[2].trim(),20) + r[3] + '  ' + r[8] + '    ' + r[9] + '</span>');
      });
      tPrint('<span class="t-dim">  ────────────────────────────────────────────────────────</span>');
      tPrint('  <span class="t-dim">SQLCODE: 000  RECORDS RETURNED: ' + RAW_DATA.customers.rows.length + '</span>');
    } else if (cmd === 'LIST ACCOUNTS') {
      tPrint('<span class="t-amber">  INQUIRY: VSAM KSDS — BANCSYS.ACCT.MASTER</span>');
      tPrint('<span class="t-dim">  ──────────────────────────────────────────────────────────</span>');
      tPrint('  <span class="t-amber">' + padE('ACCT_NO',12) + padE('CUST',6) + padE('TYPE',5) + padE('BAL_AVAIL',14) + 'STAT CCY</span>');
      tPrint('<span class="t-dim">  ──────────────────────────────────────────────────────────</span>');
      RAW_DATA.accounts.rows.forEach(function (r) {
        tPrint('  <span class="t-green">' + padE(r[0],12) + '</span><span class="t-white">' + padE(r[1],6) + padE(r[2].trim(),5) + padE(r[3],14) + r[5] + '   ' + r[6] + '</span>');
      });
      tPrint('<span class="t-dim">  ──────────────────────────────────────────────────────────</span>');
      tPrint('  <span class="t-dim">SQLCODE: 000  RECORDS RETURNED: ' + RAW_DATA.accounts.rows.length + '</span>');
    } else if (cmd === 'LIST TRANSACTIONS') {
      tPrint('<span class="t-amber">  INQUIRY: VSAM ESDS — BANCSYS.TXN.HISTORY</span>');
      tPrint('<span class="t-dim">  ──────────────────────────────────────────────────────────</span>');
      tPrint('  <span class="t-amber">' + padE('TX_REF',15) + padE('ACCT_NO',12) + padE('DATE',10) + padE('TYPE',5) + 'TX_AMT</span>');
      tPrint('<span class="t-dim">  ──────────────────────────────────────────────────────────</span>');
      RAW_DATA.transactions.rows.forEach(function (r) {
        tPrint('  <span class="t-green">' + padE(r[0],15) + '</span><span class="t-white">' + padE(r[1],12) + padE(r[2],10) + padE(r[4],5) + r[5] + '</span>');
      });
      tPrint('<span class="t-dim">  ──────────────────────────────────────────────────────────</span>');
      tPrint('  <span class="t-dim">SQLCODE: 000  RECORDS RETURNED: ' + RAW_DATA.transactions.rows.length + '</span>');
    } else if (cmd.startsWith('SHOW CUSTOMER')) {
      var id = cmd.replace('SHOW CUSTOMER','').trim();
      var rec = RAW_DATA.customers.rows.find(function (r) { return r[0] === id; });
      if (!rec) {
        tPrint('  <span class="t-red">ABEND S0C7: RECORD NOT FOUND IN VSAM CATALOG</span>');
        tPrint('  <span class="t-dim">CUST_ID: ' + esc(id) + ' — SQLCODE: -805</span>');
      } else {
        tPrint('<span class="t-amber">  CUSTOMER DETAIL INQUIRY — BANCSYS.CUST.MASTER</span>');
        tPrint('<span class="t-dim">  ──────────────────────────────────────</span>');
        var lbls = ['CUST_ID','CUST_NM_LAST','CUST_NM_FIRST','CUST_DOB','CUST_GENDER',
                    'CUST_ADDR_CITY','CUST_PHONE','CUST_EMAIL','CUST_STAT','KYC_LVL','RISK_RATING','OPEN_DT'];
        lbls.forEach(function (l, i) {
          tPrint('  <span class="t-amber">' + padE(l,18) + '</span><span class="t-green">: ' + esc(rec[i] || '') + '</span>');
        });
        tPrint('<span class="t-dim">  ──────────────────────────────────────</span>');
        tPrint('  <span class="t-dim">RETURN CODE: 00  INQUIRY COMPLETE</span>');
      }
    } else {
      tPrint('  <span class="t-red">IKJ56500I COMMAND ' + esc(cmd.split(' ')[0]) + ' NOT FOUND</span>');
      tPrint('  <span class="t-dim">TYPE HELP FOR AVAILABLE COMMANDS</span>');
    }
    tPrint('');
  }

  document.querySelectorAll('.term-qbtn').forEach(function (btn) {
    btn.addEventListener('click', function () {
      if (!termBooted) { termBooted = true; bootTerminal(); }
      var cmd = btn.getAttribute('data-cmd');
      setTimeout(function () { runCmd(cmd); }, 80);
    });
  });

  termInput.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') {
      var cmd = termInput.value;
      history_.unshift(cmd); histIdx = -1;
      runCmd(cmd); termInput.value = '';
    } else if (e.key === 'ArrowUp') {
      histIdx = Math.min(histIdx + 1, history_.length - 1);
      termInput.value = history_[histIdx] || ''; e.preventDefault();
    } else if (e.key === 'ArrowDown') {
      histIdx = Math.max(histIdx - 1, -1);
      termInput.value = histIdx >= 0 ? history_[histIdx] : ''; e.preventDefault();
    }
  });

  // ── Compare ───────────────────────────────────────────────────────
  function initCompare() {
    populateCmpRecords();
    document.getElementById('cmp-type').addEventListener('change', populateCmpRecords);
    document.getElementById('btn-compare').addEventListener('click', renderCompare);
  }

  function populateCmpRecords() {
    var type = document.getElementById('cmp-type').value;
    var sel  = document.getElementById('cmp-record');
    sel.innerHTML = '';
    var opts = {
      customer:    [['C001','C001 — Juan Dela Cruz'],['C002','C002 — Maria Santos'],['C003','C003 — Jose Reyes'],['C004','C004 — Ana Garcia'],['C005','C005 — Carlo Mendoza']],
      account:     [['0010001234','SAV 0010001234'],['0010001235','CHK 0010001235'],['0020004567','SAV 0020004567'],['0040001111','SAV 0040001111'],['0040001112','TD  0040001112']],
      transaction: [['TX20240318001','TX20240318001 — DEP'],['TX20240317044','TX20240317044 — WDR'],['TX20240315112','TX20240315112 — TRF'],['TX20240318090','TX20240318090 — DEP']],
    };
    (opts[type] || []).forEach(function (o) {
      var el = document.createElement('option'); el.value = o[0]; el.textContent = o[1];
      sel.appendChild(el);
    });
  }

  function renderCompare() {
    var type = document.getElementById('cmp-type').value;
    var id   = document.getElementById('cmp-record').value;
    var rawEl  = document.getElementById('cmp-raw');
    var jsonEl = document.getElementById('cmp-json');
    var rawFields = [], jsonFields = [];

    if (type === 'customer') {
      var r = RAW_DATA.customers.rows.find(function (x) { return x[0] === id; });
      if (!r) return;
      rawFields = [['CUST_ID',r[0]],['CUST_NM_LAST',r[1]],['CUST_NM_FIRST',r[2]],['CUST_DOB',r[3]],
        ['CUST_GENDER',r[4]],['CUST_ADDR_CITY',r[5]],['CUST_PHONE',r[6]],['CUST_EMAIL',r[7]],
        ['CUST_STAT',r[8]],['KYC_LVL',r[9]],['RISK_RATING',r[10]],['OPEN_DT',r[11]]];
      var dob = r[3], op = r[11];
      jsonFields = [
        ['customerId',  r[0],                                                               false],
        ['fullName',    toTitle(r[2].trim())+' '+toTitle(r[1].trim()),                      true],
        ['dateOfBirth', dob.slice(0,4)+'-'+dob.slice(4,6)+'-'+dob.slice(6,8),              true],
        ['gender',      r[4]==='M'?'male':'female',                                         true],
        ['email',       r[7].trim().toLowerCase(),                                          true],
        ['phone',       r[6],                                                               false],
        ['city',        toTitle(r[5].trim()),                                               true],
        ['status',      r[8]==='A'?'active':'inactive',                                    true],
        ['kycLevel',    r[9],                                                               false],
        ['riskRating',  r[10]==='L'?'low':r[10]==='M'?'medium':'high',                     true],
        ['memberSince', op.slice(0,4)+'-'+op.slice(4,6)+'-'+op.slice(6,8),                 true],
      ];
    } else if (type === 'account') {
      var a = RAW_DATA.accounts.rows.find(function (x) { return x[0] === id; });
      if (!a) return;
      rawFields = [['ACCT_NO',a[0]],['CUST_ID',a[1]],['ACCT_TYPE',a[2]],['BAL_AVAIL',a[3]],
        ['BAL_LEDGER',a[4]],['ACCT_STAT',a[5]],['CURRENCY',a[6]],['OPEN_DT',a[7]],['LAST_TXN_DT',a[8]]];
      var typeMap = {SAV:'savings',CHK:'checking','TD ':'time_deposit'};
      var bA = (parseInt(a[3])/100).toLocaleString('en-PH',{minimumFractionDigits:2});
      var bL = (parseInt(a[4])/100).toLocaleString('en-PH',{minimumFractionDigits:2});
      var op = a[7];
      jsonFields = [
        ['accountNumber', a[0],                                          false],
        ['type',         typeMap[a[2]]||a[2].trim(),                     true],
        ['currency',     a[6],                                           false],
        ['balance.available','PHP '+bA,                                  true],
        ['balance.ledger',   'PHP '+bL,                                  true],
        ['status',       a[5]==='A'?'active':'inactive',                 true],
        ['openedOn',     op.slice(0,4)+'-'+op.slice(4,6)+'-'+op.slice(6,8), true],
      ];
    } else {
      var t = RAW_DATA.transactions.rows.find(function (x) { return x[0] === id; });
      if (!t) return;
      rawFields = [['TX_REF',t[0]],['ACCT_NO',t[1]],['TX_DT',t[2]],['TX_TIME',t[3]],
        ['TX_TYPE',t[4]],['TX_AMT',t[5]],['TX_BAL_AFTER',t[6]],['TX_DESC',t[7]],['TX_CHANNEL',t[8]],['TX_STAT',t[9]]];
      var tMap = {DEP:'deposit',WDR:'withdrawal',TRF:'transfer'};
      var cMap = {AHB:'automated_clearing',ATM:'atm',OLB:'online_banking',POS:'point_of_sale'};
      var td = t[2], tt = t[3];
      var amt = (parseInt(t[5])/100).toLocaleString('en-PH',{minimumFractionDigits:2});
      var bal = (parseInt(t[6])/100).toLocaleString('en-PH',{minimumFractionDigits:2});
      jsonFields = [
        ['reference',    t[0],                                                    false],
        ['date',         td.slice(0,4)+'-'+td.slice(4,6)+'-'+td.slice(6,8),      true],
        ['time',         tt.slice(0,2)+':'+tt.slice(2,4)+':'+tt.slice(4,6),      true],
        ['type',         tMap[t[4]]||t[4],                                        true],
        ['amount',       'PHP '+amt,                                              true],
        ['balanceAfter', 'PHP '+bal,                                              true],
        ['description',  t[7].trim(),                                            true],
        ['channel',      cMap[t[8]]||t[8],                                       true],
        ['status',       t[9]==='P'?'posted':'pending',                           true],
      ];
    }

    rawEl.innerHTML = rawFields.map(function (f) {
      return '<div class="cmp-row"><span class="cmp-key-raw">'+f[0]+'</span><span>'+esc(String(f[1]))+'</span></div>';
    }).join('');

    jsonEl.innerHTML = jsonFields.map(function (f) {
      return '<div class="cmp-row"><span class="cmp-key-json">'+f[0]+'</span><span class="'+(f[2]?'cmp-val-changed':'')+'">'+esc(String(f[1]))+'</span></div>';
    }).join('');
  }

  // ── Helpers ───────────────────────────────────────────────────────
  function esc(s) { return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }
  function padE(s,n) { s=String(s); while(s.length<n) s+=' '; return s.slice(0,n); }
  function toTitle(s) { return s.replace(/\w\S*/g, function(w){ return w.charAt(0).toUpperCase()+w.slice(1).toLowerCase(); }); }
});