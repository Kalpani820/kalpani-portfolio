// Enterprise conveyancing case study: independent portfolio prototypes.
// All records are fictional. Nothing here reproduces the commercial product's data, API or behaviour.
// Structure: a pure model (testable in Node) + a small DOM layer that renders from one shared store.
(function () {
  'use strict';

  /* =========================================================================
   * Model (pure functions, no DOM)
   * ========================================================================= */

  /**
   * @typedef {{ title: string, dueIn: number, done: boolean }} Task
   *   dueIn: days relative to "today" (negative = past due).
   * @typedef {{ ref: string, property: string, type: 'Purchase'|'Sale', owner: 'me'|'team',
   *             settlementIn: number, tasks: Task[] }} Matter
   * @typedef {'me'|'org'} Scope
   */

  /** @type {ReadonlyArray<Matter>} One fictional dataset shared by every demo on the page. */
  var MATTERS = Object.freeze([
    { ref: 'M-2041', property: '8 Sample Street, Demo Park', type: 'Purchase', owner: 'me', settlementIn: 0,
      tasks: [{ title: 'Confirm settlement figures', dueIn: 0, done: false }, { title: 'Book settlement', dueIn: -2, done: true }] },
    { ref: 'M-2043', property: 'Unit 3, 21 Example Road, Testvale', type: 'Sale', owner: 'me', settlementIn: 3,
      tasks: [{ title: 'Order title search', dueIn: -3, done: false }, { title: 'Send contract to vendor', dueIn: -10, done: true }] },
    { ref: 'M-2047', property: '42 Placeholder Avenue, Mockton', type: 'Purchase', owner: 'me', settlementIn: 5,
      tasks: [{ title: 'Request discharge authority', dueIn: -1, done: false }] },
    { ref: 'M-2052', property: 'Lot 12, Fictional Rise, Sampleton', type: 'Purchase', owner: 'me', settlementIn: 12,
      tasks: [{ title: 'Review special conditions', dueIn: 2, done: false }] },
    { ref: 'M-2055', property: '5 Specimen Court, Demo Park', type: 'Sale', owner: 'me', settlementIn: 21,
      tasks: [{ title: 'Prepare vendor statement', dueIn: 4, done: false }] },
    { ref: 'M-2058', property: '17 Draft Lane, Testvale', type: 'Purchase', owner: 'me', settlementIn: 30, tasks: [] },
    { ref: 'M-2039', property: '9 Example Road, Testvale', type: 'Sale', owner: 'team', settlementIn: 0,
      tasks: [{ title: 'Verify client identity', dueIn: 0, done: false }] },
    { ref: 'M-2044', property: '2 Mock Parade, Mockton', type: 'Purchase', owner: 'team', settlementIn: 0, tasks: [] },
    { ref: 'M-2046', property: '30 Sample Street, Demo Park', type: 'Sale', owner: 'team', settlementIn: 2,
      tasks: [{ title: 'Lodge transfer documents', dueIn: -4, done: false }] },
    { ref: 'M-2050', property: '11 Prototype Close, Sampleton', type: 'Purchase', owner: 'team', settlementIn: 6,
      tasks: [{ title: 'Arrange pre-settlement inspection', dueIn: 1, done: false }] },
    { ref: 'M-2053', property: '7 Wireframe Way, Mockton', type: 'Sale', owner: 'team', settlementIn: 9,
      tasks: [{ title: 'Confirm payout figures', dueIn: -1, done: false }] },
    { ref: 'M-2060', property: '64 Placeholder Avenue, Mockton', type: 'Purchase', owner: 'team', settlementIn: 40, tasks: [] }
  ]);

  var UPCOMING_DAYS = 7;
  var SCOPE_LABEL = { me: 'My matters', org: 'Organisation' };

  /** @param {ReadonlyArray<Matter>} data @param {Scope} scope */
  function scopeMatters(data, scope) {
    return data.filter(function (m) { return scope === 'org' || m.owner === 'me'; });
  }

  /** Every open task in scope, most urgent first (most overdue, then soonest due, then reference). */
  function openTasks(matters) {
    var out = [];
    matters.forEach(function (m) {
      m.tasks.forEach(function (t) { if (!t.done) out.push({ ref: m.ref, title: t.title, dueIn: t.dueIn }); });
    });
    return out.sort(function (a, b) { return a.dueIn - b.dueIn || (a.ref < b.ref ? -1 : a.ref > b.ref ? 1 : 0); });
  }

  /** One status per matter, in priority order. */
  function matterStatus(m) {
    if (m.tasks.some(function (t) { return !t.done && t.dueIn < 0; })) return 'overdue';
    if (m.settlementIn === 0) return 'today';
    if (m.settlementIn > 0 && m.settlementIn <= UPCOMING_DAYS) return 'upcoming';
    return 'ontrack';
  }
  var RANK = { overdue: 0, today: 1, upcoming: 2, ontrack: 3 };

  /**
   * Derive every figure and list from the same scoped records,
   * so the metrics, the list and the briefing can never disagree.
   * @param {ReadonlyArray<Matter>} data @param {Scope} scope
   */
  function deriveOverview(data, scope) {
    var matters = scopeMatters(data, scope);
    var tasks = openTasks(matters);
    var rows = matters.map(function (m) { return { ref: m.ref, property: m.property, type: m.type, settlementIn: m.settlementIn, status: matterStatus(m) }; })
      .sort(function (a, b) { return RANK[a.status] - RANK[b.status] || a.settlementIn - b.settlementIn; });
    return {
      scope: scope,
      total: matters.length,
      settlingToday: matters.filter(function (m) { return m.settlementIn === 0; }).length,
      overdueTasks: tasks.filter(function (t) { return t.dueIn < 0; }).length,
      upcoming: matters.filter(function (m) { return m.settlementIn > 0 && m.settlementIn <= UPCOMING_DAYS; }).length,
      attention: rows.filter(function (r) { return r.status !== 'ontrack'; }),
      quiet: rows.filter(function (r) { return r.status === 'ontrack'; }).length,
      tasks: tasks
    };
  }

  function plural(n, one, many) { return n + ' ' + (n === 1 ? one : many); }
  function dueText(d) {
    if (d < 0) return plural(-d, 'day', 'days') + ' overdue';
    if (d === 0) return 'due today';
    return 'due in ' + plural(d, 'day', 'days');
  }
  function settleText(d) { return d === 0 ? 'Settles today' : 'Settles in ' + plural(d, 'day', 'days'); }

  /** Deterministic briefing text built from the derived overview (no AI service). */
  function buildBriefing(ov) {
    var lines = [];
    lines.push(ov.settlingToday ? plural(ov.settlingToday, 'matter settles', 'matters settle') + ' today.' : 'No matters settle today.');
    lines.push(ov.overdueTasks ? plural(ov.overdueTasks, 'task is', 'tasks are') + ' overdue.' : 'No tasks are overdue.');
    lines.push(ov.upcoming ? plural(ov.upcoming, 'more matter settles', 'more matters settle') + ' in the next ' + UPCOMING_DAYS + ' days.' : 'Nothing else settles in the next ' + UPCOMING_DAYS + ' days.');
    var p = ov.tasks[0] || null;
    if (p) lines.push('Start with “' + p.title + '” on ' + p.ref + ', ' + dueText(p.dueIn) + '.');
    return { lines: lines, priority: p };
  }

  /* ---- Diary notes ---- */
  /** @typedef {{ text: string, author: string, when: string }} Note  (newest first) */

  /** @returns {{ notes: Note[], error: null|'empty'|'duplicate' }} */
  function addNote(notes, text, author, when) {
    var t = String(text || '').trim();
    if (!t) return { notes: notes, error: 'empty' };
    if (notes[0] && notes[0].text === t) return { notes: notes, error: 'duplicate' };
    return { notes: [{ text: t, author: author, when: when }].concat(notes), error: null };
  }
  function notesView(notes) {
    return { latest: notes[0] || null, earlier: Math.max(0, notes.length - 1), total: notes.length };
  }

  var model = {
    MATTERS: MATTERS, UPCOMING_DAYS: UPCOMING_DAYS, scopeMatters: scopeMatters, openTasks: openTasks,
    matterStatus: matterStatus, deriveOverview: deriveOverview, buildBriefing: buildBriefing,
    addNote: addNote, notesView: notesView, dueText: dueText
  };
  if (typeof module === 'object' && module.exports) module.exports = model;
  if (typeof document === 'undefined') return;

  /* =========================================================================
   * DOM layer
   * ========================================================================= */

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }
  var BADGE = {
    overdue: '<span class="badge b-overdue">Overdue task</span>',
    today: '<span class="badge b-today">Settles today</span>',
    upcoming: '<span class="badge b-upcoming">Upcoming</span>',
    ontrack: '<span class="badge b-ontrack">On track</span>'
  };
  function taskBadge(d) {
    if (d < 0) return '<span class="badge b-overdue">' + esc(dueText(d)) + '</span>';
    if (d === 0) return '<span class="badge b-today">Due today</span>';
    return '<span class="badge b-upcoming">' + esc(dueText(d)) + '</span>';
  }

  // One shared store: scope and briefing state. Every view renders from it.
  var store = { scope: 'me', briefOpen: true };
  var views = [];
  function setState(patch) {
    var changed = false;
    Object.keys(patch).forEach(function (k) { if (store[k] !== patch[k]) { store[k] = patch[k]; changed = true; } });
    if (!changed) return;
    var ov = deriveOverview(MATTERS, store.scope);
    views.forEach(function (v) { v(ov, patch); });
  }

  // Keep every scope control on the page in sync.
  function bindScope(root, name) {
    root.querySelectorAll('input[name="' + name + '"]').forEach(function (r) {
      r.addEventListener('change', function () { if (r.checked) setState({ scope: r.value }); });
    });
    views.push(function () {
      root.querySelectorAll('input[name="' + name + '"]').forEach(function (r) { r.checked = r.value === store.scope; });
    });
  }

  /* ---- Settlement overview ---- */
  var ovRoot = document.querySelector('[data-demo="overview"]');
  if (ovRoot) {
    bindScope(ovRoot, 'ov-scope');
    var label = ovRoot.querySelector('[data-scope-label]');
    var metrics = ovRoot.querySelector('[data-metrics]');
    var rowsEl = ovRoot.querySelector('[data-rows]');
    var ovMsg = ovRoot.querySelector('[data-ov-msg]');
    views.push(function (ov, patch) {
      label.innerHTML = 'Showing <b>' + SCOPE_LABEL[ov.scope] + '</b> · ' + plural(ov.total, 'matter', 'matters');
      metrics.innerHTML =
        '<li' + (ov.settlingToday ? ' class="is-urgent"' : '') + '><span class="v">' + ov.settlingToday + '</span><span class="k">Settling today</span></li>' +
        '<li' + (ov.overdueTasks ? ' class="is-urgent"' : '') + '><span class="v">' + ov.overdueTasks + '</span><span class="k">Overdue tasks</span></li>' +
        '<li><span class="v">' + ov.upcoming + '</span><span class="k">Upcoming (next ' + UPCOMING_DAYS + ' days)</span></li>';
      rowsEl.innerHTML = ov.attention.map(function (r) {
        return '<li><span class="ref">' + esc(r.ref) + '</span><span class="what">' + esc(r.property) + '<small>' + esc(r.type) + ' · ' + esc(settleText(r.settlementIn)) + '</small></span>' + BADGE[r.status] + '</li>';
      }).join('') + (ov.quiet ? '<li><span class="quiet">' + plural(ov.quiet, 'other matter needs', 'other matters need') + ' no action this week.</span></li>' : '');
      if (patch && 'scope' in patch) {
        ovMsg.textContent = 'Showing ' + SCOPE_LABEL[ov.scope].toLowerCase() + ': ' + ov.settlingToday + ' settling today, ' + ov.overdueTasks + ' overdue tasks, ' + ov.upcoming + ' upcoming.';
      }
    });
  }

  /* ---- Existing vs proposed comparison (same records, "My matters") ---- */
  var cmpRoot = document.querySelector('[data-compare]');
  if (cmpRoot) {
    var c = deriveOverview(MATTERS, 'me');
    var week = scopeMatters(MATTERS, 'me').filter(function (m) { return m.settlementIn <= UPCOMING_DAYS; }).length;
    cmpRoot.querySelector('[data-cmp="old"]').innerHTML =
      '<div class="cmp-tiles">' +
        '<div class="cmp-tile"><span>Settlements this week</span><b>' + week + '</b></div>' +
        '<div class="cmp-tile"><span>Settling today</span><b>' + c.settlingToday + '</b></div>' +
        '<div class="cmp-tile"><span>Upcoming settlements</span><b>' + c.upcoming + '</b></div>' +
        '<div class="cmp-tile"><span>Open tasks</span><b>' + c.tasks.length + '</b></div>' +
        '<div class="cmp-tile"><span>Overdue tasks</span><b>' + c.overdueTasks + '</b><span class="hover-only">Hover for details</span></div>' +
        '<div class="cmp-tile"><span>Matters</span><b>' + c.total + '</b></div>' +
      '</div>' +
      '<div class="cmp-empty">Key dates: no items</div>';
    cmpRoot.querySelector('[data-cmp="new"]').innerHTML =
      '<div class="cmp-attn"><b>Needs attention</b><ol>' + c.attention.map(function (r) {
        return '<li><span>' + esc(r.ref) + ' · ' + esc(settleText(r.settlementIn)) + '</span>' + BADGE[r.status] + '</li>';
      }).join('') + '</ol></div>' +
      '<div class="cmp-strip"><span><b>' + c.settlingToday + '</b> settling today</span><span><b>' + c.overdueTasks + '</b> overdue tasks</span><span><b>' + c.upcoming + '</b> upcoming</span><span>Scope: My matters</span></div>' +
      '<div class="cmp-empty compact">No key dates this week</div>';
  }

  /* ---- Contextual briefing ---- */
  var brRoot = document.querySelector('[data-demo="briefing"]');
  if (brRoot) {
    bindScope(brRoot, 'br-scope');
    var toggle = brRoot.querySelector('[data-brief-toggle]');
    var body = brRoot.querySelector('[data-brief-body]');
    var lines = brRoot.querySelector('[data-brief-lines]');
    var compact = brRoot.querySelector('[data-brief-compact]');
    var go = brRoot.querySelector('[data-brief-go]');
    var tasksEl = brRoot.querySelector('[data-tasks]');
    var brMsg = brRoot.querySelector('[data-brief-msg]');
    var priority = null;

    function taskId(t) { return 'task-' + t.ref + '-' + t.title.toLowerCase().replace(/[^a-z0-9]+/g, '-'); }

    views.push(function (ov, patch) {
      var b = buildBriefing(ov);
      priority = b.priority;
      compact.textContent = SCOPE_LABEL[ov.scope] + ' · ' + ov.settlingToday + ' settling today · ' + ov.overdueTasks + ' overdue';
      lines.innerHTML = b.lines.map(function (l) { return '<li>' + esc(l) + '</li>'; }).join('');
      go.disabled = !priority;
      tasksEl.innerHTML = ov.tasks.length ? ov.tasks.map(function (t) {
        return '<li id="' + taskId(t) + '" tabindex="-1"><span class="ref">' + esc(t.ref) + '</span><span class="what">' + esc(t.title) + '</span>' + taskBadge(t.dueIn) + '</li>';
      }).join('') : '<li><span class="quiet">No open tasks.</span></li>';
      body.hidden = !store.briefOpen;
      toggle.setAttribute('aria-expanded', String(store.briefOpen));
      toggle.textContent = store.briefOpen ? 'Hide briefing' : 'Show briefing';
      if (patch && 'briefOpen' in patch) brMsg.textContent = store.briefOpen ? 'Briefing shown.' : 'Briefing hidden. Your tasks are unchanged.';
    });

    toggle.addEventListener('click', function () { setState({ briefOpen: !store.briefOpen }); });
    go.addEventListener('click', function () {
      if (!priority) return;
      var el = document.getElementById(taskId(priority));
      if (!el) return;
      tasksEl.querySelectorAll('.is-hl').forEach(function (n) { n.classList.remove('is-hl'); });
      el.classList.add('is-hl');
      el.focus();
      brMsg.textContent = 'Moved to “' + priority.title + '” on ' + priority.ref + '.';
    });
  }

  // First render of everything that reads the store.
  (function () { var ov = deriveOverview(MATTERS, store.scope); views.forEach(function (v) { v(ov, null); }); })();

  /* ---- Diary notes ---- */
  var diaryRoot = document.querySelector('[data-demo="diary"]');
  if (diaryRoot) {
    var ITEMS = [
      { key: 'a', title: 'Confirm settlement figures', ref: 'M-2041 · Workflow item', badge: '<span class="badge b-today">Due today</span>',
        notes: [
          { text: 'Incoming lender confirmed figures by phone; written confirmation expected this afternoon. Settlement statement updated with the adjusted rates amount and sent to the client for review before booking.', author: 'You', when: 'Today, 9:40 am' },
          { text: 'Requested updated payout figures from the outgoing mortgagee.', author: 'Colleague', when: 'Yesterday, 4:05 pm' },
          { text: 'Client asked whether water usage is adjusted at settlement. Explained the process and next steps.', author: 'You', when: 'Monday, 11:20 am' }
        ] },
      { key: 'b', title: 'Book settlement', ref: 'M-2058 · Diary item (manual)', badge: '<span class="badge b-upcoming">Due in 6 days</span>', notes: [] }
    ];
    var noteState = {};

    function renderItem(item) {
      var id = 'di-' + item.key;
      return '<article class="di" aria-labelledby="' + id + '-t">' +
        '<div class="di-head"><p class="di-title" id="' + id + '-t">' + esc(item.title) + '<small>' + esc(item.ref) + '</small></p>' + item.badge + '</div>' +
        '<div class="di-preview" data-preview></div>' +
        '<div class="di-actions"><button type="button" class="btn btn-sm" data-hist-toggle aria-expanded="false" aria-controls="' + id + '-h"></button><span class="di-count" data-count></span></div>' +
        '<ol class="di-hist" id="' + id + '-h" data-hist hidden aria-label="Note history for ' + esc(item.title) + '"></ol>' +
        '<form data-form novalidate><label for="' + id + '-n">Add a note</label>' +
          '<textarea id="' + id + '-n" rows="2" aria-describedby="' + id + '-k"></textarea>' +
          '<span class="hint" id="' + id + '-k">Ctrl + Enter also adds the note.</span>' +
          '<div class="di-actions"><button type="submit" class="btn btn-primary btn-sm" data-add disabled>Add note</button></div></form>' +
        '<p class="status-msg" role="status" aria-live="polite" data-msg></p>' +
      '</article>';
    }

    function update(el, key, focusHist) {
      var notes = noteState[key];
      var v = notesView(notes);
      var prev = el.querySelector('[data-preview]');
      prev.classList.toggle('is-empty', !v.latest);
      prev.innerHTML = v.latest
        ? '<span class="lbl">Latest note · ' + esc(v.latest.author) + ' · ' + esc(v.latest.when) + '</span><p class="txt">' + esc(v.latest.text) + '</p>'
        : '<p class="txt">No notes yet. Add the first note so the team has context.</p>';
      var btn = el.querySelector('[data-hist-toggle]');
      var hist = el.querySelector('[data-hist]');
      btn.disabled = v.total === 0;
      if (v.total === 0) { hist.hidden = true; btn.setAttribute('aria-expanded', 'false'); }
      btn.textContent = (hist.hidden ? 'Show all notes' : 'Hide notes') + ' (' + v.total + ')';
      el.querySelector('[data-count]').textContent = v.earlier ? '+' + plural(v.earlier, 'earlier note', 'earlier notes') : (v.total ? 'No earlier notes' : '');
      hist.innerHTML = notes.map(function (n) { return '<li>' + esc(n.text) + '<small>' + esc(n.author) + ' · ' + esc(n.when) + '</small></li>'; }).join('');
    }

    function mount() {
      var list = diaryRoot.querySelector('[data-diary]');
      list.innerHTML = ITEMS.map(renderItem).join('');
      ITEMS.forEach(function (item) {
        noteState[item.key] = item.notes.slice();
        var el = list.querySelector('[aria-labelledby="di-' + item.key + '-t"]');
        var ta = el.querySelector('textarea');
        var add = el.querySelector('[data-add]');
        var msg = el.querySelector('[data-msg]');
        var btn = el.querySelector('[data-hist-toggle]');
        var hist = el.querySelector('[data-hist]');
        update(el, item.key);

        ta.addEventListener('input', function () { add.disabled = !ta.value.trim(); msg.textContent = ''; });
        ta.addEventListener('keydown', function (e) {
          if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); var f = el.querySelector('[data-form]'); if (f.requestSubmit) f.requestSubmit(); else f.dispatchEvent(new Event('submit', { cancelable: true })); }
        });
        btn.addEventListener('click', function () {
          hist.hidden = !hist.hidden;
          btn.setAttribute('aria-expanded', String(!hist.hidden));
          update(el, item.key);
        });
        el.querySelector('[data-form]').addEventListener('submit', function (e) {
          e.preventDefault();
          var r = addNote(noteState[item.key], ta.value, 'You', 'Just now');
          if (r.error === 'empty') { msg.textContent = 'Write a note before adding it.'; ta.focus(); return; }
          if (r.error === 'duplicate') { msg.textContent = 'This note matches the latest note, so it wasn’t added again.'; ta.focus(); return; }
          add.disabled = true; // cleared input keeps the button disabled, preventing a repeat submission
          noteState[item.key] = r.notes;
          ta.value = '';
          update(el, item.key);
          msg.textContent = 'Note added. ' + plural(r.notes.length, 'note', 'notes') + ' in total.';
          ta.focus();
        });
      });
    }
    mount();
    diaryRoot.querySelector('[data-diary-reset]').addEventListener('click', function () {
      mount();
      diaryRoot.querySelector('[data-diary-msg]').textContent = 'Demo reset to its original notes.';
    });
  }

  /* ---- Component board: date validation ---- */
  var dateIn = document.getElementById('cb-date');
  var dateMsg = document.getElementById('cb-date-msg');
  if (dateIn && dateMsg) {
    function checkDate() {
      var v = dateIn.value.trim();
      var m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(v);
      var ok = false;
      if (m) {
        var d = new Date(+m[3], +m[2] - 1, +m[1]);
        ok = d.getFullYear() === +m[3] && d.getMonth() === +m[2] - 1 && d.getDate() === +m[1];
      }
      dateIn.setAttribute('aria-invalid', String(!ok));
      dateMsg.className = ok ? 'ok' : 'err';
      dateMsg.textContent = ok ? '✓ Valid date' : (v ? '× Enter a real date as DD/MM/YYYY' : '× Settlement date is required');
    }
    dateIn.addEventListener('input', checkDate);
    checkDate();
  }
})();
