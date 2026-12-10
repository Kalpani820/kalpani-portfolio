// Shared behaviour for research pages: reading time, active TOC, progress bar, figures + lightbox.
(function () {
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Reading time, calculated from the article's actual text.
  var article = document.querySelector('[data-article]');
  var readEl = document.querySelector('[data-read-time]');
  if (article && readEl) {
    var words = (article.innerText || '').trim().split(/\s+/).length;
    readEl.textContent = Math.max(1, Math.round(words / 220)) + ' min read';
  }

  // Active section in the table of contents.
  var links = Array.prototype.slice.call(document.querySelectorAll('.toc a[href^="#"]'));
  var map = {};
  links.forEach(function (a) { map[a.getAttribute('href').slice(1)] = a; });
  var current = null;
  function setActive(id) {
    if (id === current || !map[id]) return;
    if (current && map[current]) map[current].removeAttribute('aria-current');
    map[id].setAttribute('aria-current', 'true');
    current = id;
    var toc = map[id].closest('.toc');
    if (toc && toc.scrollWidth > toc.clientWidth) {
      var a = map[id];
      toc.scrollTo({ left: a.offsetLeft - 24, behavior: reduce ? 'auto' : 'smooth' });
    }
  }
  var sections = Object.keys(map).map(function (id) { return document.getElementById(id); }).filter(Boolean);
  var bar = document.querySelector('[data-progress]');
  function onScroll() {
    var mark = window.innerHeight * 0.3, act = sections.length ? sections[0].id : null;
    sections.forEach(function (s) { if (s.getBoundingClientRect().top < mark) act = s.id; });
    if (act) setActive(act);
    if (bar) {
      var d = document.documentElement;
      var p = window.scrollY / Math.max(1, d.scrollHeight - window.innerHeight);
      bar.style.transform = 'scaleX(' + Math.min(1, p).toFixed(4) + ')';
    }
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  onScroll();

  // Figures: open the full-resolution image in an accessible dialog.
  var dialog = document.querySelector('dialog.lb');
  var lbImg = dialog && dialog.querySelector('img');
  var lbCap = dialog && dialog.querySelector('[data-lb-caption]');
  document.querySelectorAll('.fig-media[data-full]').forEach(function (btn) {
    var img = btn.querySelector('img');
    // If an image file hasn't been added yet, show a neutral placeholder instead of a broken image.
    function missing() { btn.classList.add('is-missing'); btn.disabled = true; btn.removeAttribute('aria-label'); }
    if (img) {
      if (img.complete && img.naturalWidth === 0) missing();
      img.addEventListener('error', missing);
    }
    btn.addEventListener('click', function () {
      if (btn.disabled) return;
      if (!dialog || !dialog.showModal) { window.open(btn.getAttribute('data-full'), '_blank', 'noopener'); return; }
      lbImg.src = btn.getAttribute('data-full');
      lbImg.alt = img ? img.alt : '';
      if (lbCap) lbCap.textContent = btn.getAttribute('data-title') || '';
      dialog.showModal();
      dialog._from = btn;
    });
  });
  if (dialog) {
    dialog.querySelector('[data-lb-close]').addEventListener('click', function () { dialog.close(); });
    dialog.addEventListener('click', function (e) { if (e.target === dialog) dialog.close(); });
    dialog.addEventListener('close', function () { if (dialog._from) dialog._from.focus(); });
  }
})();
