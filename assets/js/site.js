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
})();
