/* ENGINOVA shared site behaviour: nav drawer, theme toggle, footer year. */
'use strict';
(function () {
  function ready(fn) { if (document.readyState !== 'loading') fn(); else document.addEventListener('DOMContentLoaded', fn); }
  ready(function () {
    var btn = document.querySelector('.menu-btn');
    var drawer = document.querySelector('.drawer');
    if (btn && drawer) {
      btn.addEventListener('click', function () {
        var open = drawer.classList.toggle('open');
        btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      });
    }
    var saved = null;
    try { saved = localStorage.getItem('enginova:theme'); } catch (e) {}
    if (saved === 'light') document.documentElement.setAttribute('data-theme', 'light');
    var tog = document.querySelector('[data-theme-toggle]');
    if (tog) tog.addEventListener('click', function () {
      var el = document.documentElement;
      var light = el.getAttribute('data-theme') === 'light';
      if (light) el.removeAttribute('data-theme'); else el.setAttribute('data-theme', 'light');
      try { localStorage.setItem('enginova:theme', light ? 'dark' : 'light'); } catch (e) {}
    });
    var y = document.querySelector('[data-year]');
    if (y) y.textContent = new Date().getFullYear();
  });
/* Account chip: shows sign-in state once the database is connected. */
  fetch('/api/config').then(function (r) { return r.json(); }).then(function (cfg) {
    if (!cfg || !cfg.configured) return;
    function load(src, then) { var s = document.createElement('script'); s.src = src; s.onload = then; document.head.appendChild(s); }
    load('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.js', function () {
      load('/assets/js/auth.js', function () {
        var A = window.ENGINOVA && window.ENGINOVA.auth;
        if (!A) return;
        function paint() {
          var link = document.querySelector('nav.main a[href="/account.html"]');
          if (!link) return;
          var u = A.state.user;
          link.textContent = u ? (String(u.email).split('@')[0]) : 'Sign in';
        }
        A.init(function () { paint(); A.onChange(paint); });
      });
    });
  }).catch(function () {});
})();
