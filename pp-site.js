
(function () {
  'use strict';
  var PP = window.PP || {};
  PP.categories = PP.categories || []; PP.referrals = PP.referrals || [];
  PP.services = PP.services || []; PP.tools = PP.tools || [];
  PP.pages = PP.pages || []; PP.reviews = PP.reviews || [];

  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
  function norm(s) { return String(s == null ? '' : s).toLowerCase(); }

  /* ───────── THEME (same key as Flutter app: flutter.user_theme_mode) ───────── */
  function readTheme() {
    try { var v = localStorage.getItem('flutter.user_theme_mode'); if (v === 'true') return true; if (v === 'false') return false; } catch (e) {}
    return false;
  }
  function applyTheme(dark) {
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
    var b = $('#ppTheme');
    if (b) { b.textContent = dark ? '\u2600\uFE0F' : '\uD83C\uDF19'; b.setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode'); }
  }
  applyTheme(readTheme());
  var themeBtn = $('#ppTheme');
  if (themeBtn) themeBtn.addEventListener('click', function () {
    var dark = document.documentElement.getAttribute('data-theme') !== 'dark';
    applyTheme(dark);
    try { localStorage.setItem('flutter.user_theme_mode', dark ? 'true' : 'false'); } catch (e) {}
  });
  window.addEventListener('storage', function (e) { if (e.key === 'flutter.user_theme_mode') applyTheme(readTheme()); });

  /* ───────── DROPDOWNS (click / tap — works on mobile too) ───────── */
  function closeAll(except) {
    $$('.pp-dd.open, .pp-lang.open, .pp-userwrap.open').forEach(function (el) { if (el !== except) el.classList.remove('open'); });
  }
  function placeMenu(wrap) {
    var m = $('.pp-dd-menu', wrap); if (!m) return;
    if (window.innerWidth < 700) {
      var nav = $('.pp-nav');
      m.style.position = 'fixed'; m.style.left = '10px'; m.style.right = '10px'; m.style.width = 'auto';
      m.style.top = (nav.getBoundingClientRect().bottom + 4) + 'px'; m.style.maxHeight = '65vh';
    } else { m.style.position = m.style.left = m.style.right = m.style.width = m.style.top = m.style.maxHeight = ''; }
  }
  document.addEventListener('click', function (e) {
    var btn = e.target.closest('.pp-dd-btn, .pp-lang-btn, .pp-user-btn');
    if (btn) {
      var wrap = btn.parentElement, was = wrap.classList.contains('open');
      closeAll(); if (!was) { wrap.classList.add('open'); placeMenu(wrap); }
      e.preventDefault(); return;
    }
    if (!e.target.closest('.pp-dd-menu, .pp-user-menu, .pp-lang-menu')) closeAll();
    if (!e.target.closest('.pp-searchbox, #ppSearchToggle')) { var sg = $('#ppSuggest'); if (sg) sg.hidden = true; }
  });
  window.addEventListener('resize', function () { $$('.pp-dd.open').forEach(placeMenu); });

  /* ───────── Categories + Earnings menus ───────── */
  var cm = $('#ppCatMenu');
  if (cm) {
    var h = '<a class="pp-dd-all" href="/categories.html">\uD83D\uDCC2 All Categories</a>';
    PP.categories.forEach(function (c) { h += '<a href="/' + c.s + '/"><span>' + esc(c.n) + '</span><small>(' + c.c + ')</small></a>'; });
    cm.innerHTML = h;
  }
  var em = $('#ppEarnMenu');
  if (em) {
    var eh = '<a class="pp-dd-all" href="/refer-and-earn.html">\uD83D\uDCB0 Refer &amp; Earn</a>', groups = {}, order = [];
    PP.referrals.forEach(function (r) { if (!groups[r.cat]) { groups[r.cat] = []; order.push(r.cat); } groups[r.cat].push(r); });
    order.forEach(function (cat) {
      eh += '<a class="pp-dd-head" href="/refer-and-earn.html#cat-' + esc(groups[cat][0].cs) + '">' + esc(cat) + '</a>';
      groups[cat].forEach(function (r) { eh += '<a class="pp-dd-sub" href="/refer-and-earn/' + r.s + '.html"><span>' + esc(r.n) + '</span></a>'; });
    });
    em.innerHTML = eh;
  }

  /* ───────── LOGIN DETECTION (reads Firebase Auth session of the Flutter app, same origin) ───────── */
  function fromStorage() {
    var stores = [window.localStorage, window.sessionStorage];
    for (var i = 0; i < stores.length; i++) {
      try {
        var st = stores[i];
        for (var j = 0; j < st.length; j++) {
          var k = st.key(j);
          if (k && k.indexOf('firebase:authUser:') === 0) { var u = JSON.parse(st.getItem(k)); if (u && u.uid) return u; }
        }
      } catch (e) {}
    }
    return null;
  }
  function readAuthUser(cb) {
    var done = false;
    function finish(u) { if (done) return; done = true; cb(u || fromStorage()); }
    try {
      if (!window.indexedDB) return finish(null);
      var req = indexedDB.open('firebaseLocalStorageDb');
      req.onupgradeneeded = function (e) { try { e.target.transaction.abort(); } catch (x) {} };
      req.onerror = function () { finish(null); };
      req.onsuccess = function (e) {
        var db = e.target.result;
        try {
          if (!db.objectStoreNames.contains('firebaseLocalStorage')) { db.close(); return finish(null); }
          var all = db.transaction('firebaseLocalStorage', 'readonly').objectStore('firebaseLocalStorage').getAll();
          all.onsuccess = function () {
            var rows = all.result || [], u = null;
            for (var i = 0; i < rows.length; i++) {
              var r = rows[i];
              if (r && typeof r.fbase_key === 'string' && r.fbase_key.indexOf('firebase:authUser:') === 0 && r.value && r.value.uid) { u = r.value; break; }
            }
            db.close(); finish(u);
          };
          all.onerror = function () { db.close(); finish(null); };
        } catch (x) { try { db.close(); } catch (y) {} finish(null); }
      };
    } catch (e) { finish(null); }
    setTimeout(function () { finish(null); }, 1500);
  }
  function applyUser(u) {
    var si = $('#ppSignIn'), ub = $('#ppUserBtn');
    if (si) si.classList.remove('pp-pending');
    if (u) {
      var name = u.displayName || (u.email ? u.email.split('@')[0] : 'User');
      var initial = (u.email || name || 'U').charAt(0).toUpperCase();
      if (si) si.hidden = true;
      if (ub) {
        ub.hidden = false;
        var av = $('.pp-avatar', ub);
        if (av) {
          if (u.photoURL) { av.innerHTML = '<img src="' + esc(u.photoURL) + '" alt="" referrerpolicy="no-referrer">'; var im = $('img', av); im.onerror = function () { av.textContent = initial; }; }
          else av.textContent = initial;
        }
        var nm = $('.pp-uname', ub); if (nm) nm.textContent = name;
      }
      $$('[data-pp="name"]').forEach(function (el) { el.textContent = name; });
      $$('[data-pp="email"]').forEach(function (el) { el.textContent = u.email || ''; });
      $$('[data-pp-show="in"]').forEach(function (el) { el.hidden = false; });
      $$('[data-pp-show="out"]').forEach(function (el) { el.hidden = true; });
    } else {
      if (si) si.hidden = false;
      if (ub) ub.hidden = true;
      $$('[data-pp-show="in"]').forEach(function (el) { el.hidden = true; });
      $$('[data-pp-show="out"]').forEach(function (el) { el.hidden = false; });
    }
  }
  readAuthUser(applyUser);

  /* ───────── SEARCH (services, categories, referral services, tools, pages) ───────── */
  function runSearch(q, lim) {
    q = norm(q).trim(); if (!q) return [];
    lim = lim || { c: 3, s: 8, r: 4, t: 4, p: 3 };
    function pick(arr, nameOf, catOf, limit) {
      var hits = [];
      for (var i = 0; i < arr.length; i++) {
        var n = norm(nameOf(arr[i])), c = catOf ? norm(catOf(arr[i])) : '', sc = -1;
        if (n.indexOf(q) === 0) sc = 0; else if (n.indexOf(q) !== -1) sc = 1; else if (c && c.indexOf(q) !== -1) sc = 2;
        if (sc >= 0) hits.push({ sc: sc, it: arr[i] });
      }
      hits.sort(function (a, b) { return a.sc - b.sc; });
      return hits.slice(0, limit).map(function (h) { return h.it; });
    }
    var out = [];
    pick(PP.categories, function (x) { return x.n; }, null, lim.c).forEach(function (x) { out.push({ g: 'CATEGORIES', t: x.n, sub: x.c + ' services', href: '/' + x.s + '/' }); });
    pick(PP.services, function (x) { return x.n; }, function (x) { return x.c; }, lim.s).forEach(function (x) { out.push({ g: 'SERVICES', t: x.n, sub: '\uD83D\uDCC2 ' + x.c, href: '/' + x.cs + '/' + x.s + '.html', badge: '\u20B9' + x.a }); });
    pick(PP.referrals, function (x) { return x.n; }, function (x) { return x.cat; }, lim.r).forEach(function (x) { out.push({ g: 'REFER & EARN', t: x.n, sub: '\uD83D\uDCC2 ' + x.cat, href: '/refer-and-earn/' + x.s + '.html', badge: x.p ? 'Earn \u20B9' + x.p : '' }); });
    pick(PP.tools, function (x) { return x.n; }, function (x) { return x.cat; }, lim.t).forEach(function (x) { out.push({ g: 'TOOLS', t: x.n, sub: x.d, href: '/tools/' + x.s + '.html', badge: 'Free' }); });
    pick(PP.pages, function (x) { return x.n; }, null, lim.p).forEach(function (x) { out.push({ g: 'PAGES', t: x.n, sub: '', href: x.u }); });
    return out;
  }
  function renderList(list, q, empty) {
    if (!list.length) return '<div class="pp-sg-empty">' + (empty || 'No results found for \u201C' + esc(q) + '\u201D') + '</div>';
    var h = '', last = '';
    list.forEach(function (r) {
      if (r.g !== last) { h += '<div class="pp-sg-h">' + r.g + '</div>'; last = r.g; }
      h += '<a href="' + esc(r.href) + '"><div><strong>' + esc(r.t) + '</strong>' + (r.sub ? '<small>' + esc(r.sub) + '</small>' : '') + '</div>' + (r.badge ? '<span class="pp-badge">' + esc(r.badge) + '</span>' : '') + '</a>';
    });
    return h;
  }
  var sBar = $('#ppSearchBar'), sIn = $('#ppSearchInput'), sSg = $('#ppSuggest'), sTg = $('#ppSearchToggle');
  if (sTg && sBar) sTg.addEventListener('click', function () {
    sBar.hidden = !sBar.hidden;
    if (!sBar.hidden && sIn) sIn.focus();
  });
  if (sIn && sSg) {
    sIn.addEventListener('input', function () {
      var q = sIn.value.trim();
      if (q.length < 1) { sSg.hidden = true; return; }
      sSg.innerHTML = renderList(runSearch(q), q); sSg.hidden = false;
    });
    sIn.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && sIn.value.trim()) { location.href = '/search.html?q=' + encodeURIComponent(sIn.value.trim()); }
      if (e.key === 'Escape') { sSg.hidden = true; sBar.hidden = true; }
    });
    sIn.addEventListener('focus', function () { if (sIn.value.trim()) sSg.hidden = false; });
  }
  // search.html page
  var pIn = $('#ppPageSearch'), pOut = $('#ppPageResults');
  if (pIn && pOut) {
    var go = function () {
      var q = pIn.value.trim();
      if (!q) { pOut.innerHTML = '<p class="muted-center">Start typing to search ' + PP.services.length + '+ services, tools &amp; earning offers...</p>'; return; }
      pOut.innerHTML = renderList(runSearch(q, { c: 10, s: 60, r: 20, t: 20, p: 10 }), q);
    };
    pIn.addEventListener('input', function () {
      go();
      try { history.replaceState(null, '', pIn.value.trim() ? '?q=' + encodeURIComponent(pIn.value.trim()) : location.pathname); } catch (e) {}
    });
    try { var qp = new URLSearchParams(location.search).get('q'); if (qp) pIn.value = qp; } catch (e) {}
    go();
  }

  /* ───────── LIST FILTERS (tool hub, categories, price chart, refer & earn, sitemap) ───────── */
  (function () {
    var q = $('[data-pp-q]'), chips = $$('[data-pp-cat]'), items = $$('[data-pp-item]');
    if (!items.length) return;
    var cat = 'All';
    function apply() {
      var term = norm(q ? q.value : '').trim(), shown = 0;
      items.forEach(function (it) {
        var ok = (cat === 'All' || it.getAttribute('data-cat') === cat) && (!term || (it.getAttribute('data-search') || '').indexOf(term) !== -1);
        it.hidden = !ok; if (ok) shown++;
      });
      $$('[data-pp-group]').forEach(function (g) {
        var vis = $$('[data-pp-item]', g).filter(function (x) { return !x.hidden; }).length;
        g.hidden = vis === 0; if (term && vis) g.open = true;
      });
      $$('[data-pp-count]').forEach(function (el) { el.textContent = shown; });
      var emp = $('[data-pp-empty]'); if (emp) emp.hidden = shown !== 0;
    }
    function setCat(c) { cat = c; chips.forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-pp-cat') === c); }); apply(); }
    chips.forEach(function (b) { b.addEventListener('click', function () { setCat(b.getAttribute('data-pp-cat')); }); });
    if (q) q.addEventListener('input', apply);
    var sel = $('[data-pp-select]'); if (sel) sel.addEventListener('change', function () { cat = sel.value || 'All'; apply(); });
    if (location.hash.indexOf('#cat-') === 0) {
      var slug = location.hash.slice(5), m = chips.filter(function (b) { return b.getAttribute('data-slug') === slug; })[0];
      if (m) setCat(m.getAttribute('data-pp-cat'));
    }
    apply();
  })();

  /* ───────── REVIEWS (Play Store reviews, same as Flutter home) ───────── */
  (function () {
    var sec = $('#ppReviews'); if (!sec || !PP.reviews.length) return;
    var row = $('#ppRvRow', sec), total = 0, cnt = 0, html = '';
    function stars(n) { var s = ''; for (var i = 0; i < 5; i++) s += i < n ? '\u2605' : '\u2606'; return s; }
    function fmt(d) { try { var dt = new Date(d); if (isNaN(dt)) return ''; return dt.getDate() + ' ' + ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][dt.getMonth()] + ' ' + dt.getFullYear(); } catch (e) { return ''; } }
    PP.reviews.forEach(function (r) {
      if (r.r > 0) { total += r.r; cnt++; }
      html += '<a class="pp-rv" href="' + esc(PP.playStore || '#') + '" target="_blank" rel="noopener"><div class="pp-rv-top"><span class="pp-stars">' + stars(r.r || 0) + '</span><span class="pp-rv-store">\u2714 Play Store</span></div>' +
        '<div class="pp-rv-text">' + esc(r.t) + '</div>' + (r.rep ? '<div class="pp-rv-reply">\u21A9 ' + esc(r.rep) + '</div>' : '') +
        '<div class="pp-rv-foot"><b>' + esc(r.n || 'Verified User') + '</b><span>' + esc(fmt(r.d)) + '</span></div></a>';
    });
    row.innerHTML = html;
    var avg = cnt ? (total / cnt).toFixed(1) : '0.0';
    $('#ppRvAvg', sec).textContent = avg; $('#ppRvCount', sec).textContent = PP.reviews.length;
    sec.hidden = false;
    $$('[data-rv-dir]', sec).forEach(function (b) { b.addEventListener('click', function () { row.scrollBy({ left: Number(b.getAttribute('data-rv-dir')) * 330, behavior: 'smooth' }); }); });
  })();

  /* ───────── SOCIAL "coming soon" + back to top ───────── */
  $$('[data-soon]').forEach(function (a) { a.addEventListener('click', function (e) { e.preventDefault(); alert(a.getAttribute('data-soon') + ' link coming soon!'); }); });
  var topBtn = $('#ppTop');
  if (topBtn) {
    window.addEventListener('scroll', function () { topBtn.hidden = window.scrollY < 400; }, { passive: true });
    topBtn.addEventListener('click', function () { window.scrollTo({ top: 0, behavior: 'smooth' }); });
  }
})();
