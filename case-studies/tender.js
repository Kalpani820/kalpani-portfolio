// Independent portfolio prototypes for the Tender Assist case study.
// Fictional content, deterministic transformations. Not connected to any AI service or product.
(function () {
  'use strict';

  /* ---------- 1. Drafting workspace: contextual refinement ---------- */
  var ORIGINAL = {
    s1: "We're a small team but we have a lot of experience delivering facilities maintenance for local councils. Over the past six years we have really focused on making sure that every job is done safely and on time. We are able to provide a dedicated contact person for the contract. We also use a cloud-based system to get updates to clients quickly.",
    s2: "Our quality process is pretty thorough. Every completed job gets checked by a supervisor before we close it. We keep records of all inspections and we can share them with the council at any time. If something isn't right we fix it straight away and we make sure the team learns from it."
  };

  // Pure transformation functions: text in, text out.
  var sentences = function (t) { return t.replace(/\s+/g, ' ').trim().match(/[^.!?]+[.!?]+/g) || [t]; };
  var stripBullets = function (t) { return t.split('\n').map(function (l) { return l.replace(/^•\s*/, ''); }).join(' '); };
  var TRANSFORMS = {
    concise: function (t) {
      var s = sentences(stripBullets(t)).slice(0, 2).join(' ');
      return s.replace(/\b(really|pretty|very|actually|also)\s+/gi, '')
              .replace(/we are able to/gi, 'we can').replace(/making sure that/gi, 'ensuring')
              .replace(/\s{2,}/g, ' ').trim();
    },
    formal: function (t) {
      var map = [[/\bWe're\b/g, 'We are'], [/\bisn't\b/g, 'is not'], [/\bcan't\b/g, 'cannot'], [/\ba lot of\b/gi, 'substantial'],
        [/\bpretty thorough\b/gi, 'rigorous'], [/\bgets checked\b/gi, 'is reviewed'], [/\bstraight away\b/gi, 'promptly'],
        [/\bmake sure\b/gi, 'ensure'], [/\bmaking sure\b/gi, 'ensuring'], [/\bget updates to\b/gi, 'provide updates to'], [/\breally\s+/gi, ''],
        [/\bsmall team but\b/gi, 'specialist team and']];
      return map.reduce(function (acc, m) { return acc.replace(m[0], m[1]); }, t);
    },
    structured: function (t) {
      return sentences(stripBullets(t)).map(function (s) { return '• ' + s.trim(); }).join('\n');
    }
  };
  var LABEL = { concise: 'Concise', formal: 'Formal', structured: 'Structured' };
  var words = function (t) { return (t.trim().match(/\S+/g) || []).length; };

  var draft = document.querySelector('[data-demo="draft"]');
  if (draft) {
    var state = { action: null, scope: 'section', active: 's1' };
    var areas = { s1: draft.querySelector('#d-s1'), s2: draft.querySelector('#d-s2') };
    var actionBtns = draft.querySelectorAll('[data-action]');
    var applyBtn = draft.querySelector('[data-apply]');
    var msg = draft.querySelector('[data-msg]');
    var activeLabel = draft.querySelector('[data-active-label]');

    var render = function () {
      actionBtns.forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.action === state.action)); });
      applyBtn.disabled = !state.action;
      Object.keys(areas).forEach(function (k) {
        var on = state.scope === 'all' || state.active === k;
        areas[k].classList.toggle('is-active', on);
      });
      activeLabel.textContent = state.scope === 'all' ? 'Both sections' : (state.active === 's1' ? 'Section 1: Capability' : 'Section 2: Quality assurance');
    };
    Object.keys(areas).forEach(function (k) {
      areas[k].value = ORIGINAL[k];
      areas[k].addEventListener('focus', function () { state.active = k; render(); });
    });
    actionBtns.forEach(function (b) {
      b.addEventListener('click', function () { state.action = state.action === b.dataset.action ? null : b.dataset.action; render(); });
    });
    draft.querySelectorAll('input[name="d-scope"]').forEach(function (r) {
      r.addEventListener('change', function () { state.scope = r.value; render(); });
    });
    applyBtn.addEventListener('click', function () {
      if (!state.action) return;
      var keys = state.scope === 'all' ? ['s1', 's2'] : [state.active];
      var before = 0, after = 0;
      keys.forEach(function (k) {
        before += words(areas[k].value);
        areas[k].value = TRANSFORMS[state.action](areas[k].value);
        after += words(areas[k].value);
      });
      msg.textContent = LABEL[state.action] + ' applied to ' + (keys.length === 2 ? 'both sections' : 'the selected section') + ' (' + before + ' → ' + after + ' words). Review the text and edit anything that no longer sounds right.';
    });
    draft.querySelector('[data-reset]').addEventListener('click', function () {
      Object.keys(areas).forEach(function (k) { areas[k].value = ORIGINAL[k]; });
      state.action = null;
      msg.textContent = 'Both sections reset to the original draft.';
      render();
    });
    render();
  }

  /* ---------- 2. Evidence readiness: derived state ---------- */
  var evidence = document.querySelector('[data-demo="evidence"]');
  if (evidence) {
    var STATES = { ready: 'Ready', processing: 'Processing', attention: 'Needs attention', missing: 'Missing' };
    var docs = [
      { id: 'e1', name: 'Company capability statement', note: 'PDF · updated this year', state: 'ready' },
      { id: 'e2', name: 'ISO 9001 certificate', note: 'Quality management', state: 'missing' },
      { id: 'e3', name: 'Public liability insurance', note: 'Expires within 30 days', state: 'attention' },
      { id: 'e4', name: 'Previous council project summary', note: 'Case study', state: 'processing' },
      { id: 'e5', name: 'Key staff profiles', note: '3 people', state: 'ready' }
    ];
    var list = evidence.querySelector('[data-list]');
    var summary = evidence.querySelector('[data-summary]');

    // Derived state: everything below is calculated from `docs`, never stored separately.
    var derive = function () {
      var count = { ready: 0, processing: 0, attention: 0, missing: 0 };
      docs.forEach(function (d) { count[d.state]++; });
      var blockers = docs.filter(function (d) { return d.state === 'missing' || d.state === 'attention'; });
      var level = count.missing ? 'missing' : count.attention ? 'attention' : count.processing ? 'processing' : 'ready';
      return { count: count, blockers: blockers, level: level, pct: Math.round(count.ready / docs.length * 100) };
    };
    var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };

    var renderList = function () {
      list.innerHTML = docs.map(function (d) {
        var opts = Object.keys(STATES).map(function (k) { return '<option value="' + k + '"' + (k === d.state ? ' selected' : '') + '>' + STATES[k] + '</option>'; }).join('');
        return '<li><span class="name">' + esc(d.name) + '<small>' + esc(d.note) + '</small></span>' +
          '<span class="badge b-' + d.state + '">' + STATES[d.state] + '</span>' +
          '<select aria-label="Status of ' + esc(d.name) + '" data-id="' + d.id + '">' + opts + '</select></li>';
      }).join('');
      list.querySelectorAll('select').forEach(function (sel) {
        sel.addEventListener('change', function () {
          docs.forEach(function (d) { if (d.id === sel.dataset.id) d.state = sel.value; });
          renderList(); renderSummary();
          var again = list.querySelector('select[data-id="' + sel.dataset.id + '"]'); if (again) again.focus();
        });
      });
    };
    var renderSummary = function () {
      var s = derive();
      var headline = {
        ready: 'Ready to support responses.',
        processing: 'Almost ready. Some information is still being prepared.',
        attention: 'Not ready yet. Some information needs review.',
        missing: 'Not ready. Expected information is missing.'
      }[s.level];
      var next = s.blockers.length
        ? 'Next: ' + s.blockers.map(function (d) { return (d.state === 'missing' ? 'add ' : 'review ') + d.name; }).join('; ') + '. Responses that rely on these items will be flagged for manual review.'
        : (s.count.processing ? 'Nothing needs your action right now.' : 'All expected information is available.');
      summary.innerHTML = '<span><span class="badge b-' + s.level + '">' + STATES[s.level] + '</span></span>' +
        '<b>' + headline + '</b>' +
        '<div class="meter" role="img" aria-label="' + s.count.ready + ' of ' + docs.length + ' items ready"><span style="width:' + s.pct + '%"></span></div>' +
        '<span>' + s.count.ready + ' of ' + docs.length + ' ready · ' + s.count.processing + ' processing · ' + s.count.attention + ' need attention · ' + s.count.missing + ' missing</span>' +
        '<span>' + esc(next) + '</span>';
    };
    renderList(); renderSummary();
  }

  /* ---------- 3. Component board: live validation example ---------- */
  var abn = document.querySelector('#cb-abn');
  if (abn) {
    var out = document.querySelector('#cb-abn-msg');
    var check = function () {
      var digits = abn.value.replace(/\s/g, '');
      if (!digits) { abn.removeAttribute('aria-invalid'); out.className = 'hint'; out.textContent = '11 digits, spaces allowed.'; return; }
      var ok = /^\d{11}$/.test(digits);
      abn.setAttribute('aria-invalid', String(!ok));
      out.className = ok ? 'ok' : 'err';
      out.textContent = ok ? '✓ Format looks right.' : '× Enter 11 digits. You have ' + digits.replace(/\D/g, '').length + '.';
    };
    abn.addEventListener('input', check);
    check();
  }
})();
