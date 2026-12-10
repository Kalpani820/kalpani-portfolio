// Run with: node --test case-studies/tests/conveyancing.test.js
// Tests the pure model behind the enterprise conveyancing portfolio prototypes (fictional data).
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const m = require('../conveyancing.js');

test('changing scope updates every dependent metric from the same records', () => {
  const me = m.deriveOverview(m.MATTERS, 'me');
  const org = m.deriveOverview(m.MATTERS, 'org');
  assert.deepEqual([me.total, me.settlingToday, me.overdueTasks, me.upcoming], [6, 1, 2, 2]);
  assert.deepEqual([org.total, org.settlingToday, org.overdueTasks, org.upcoming], [12, 3, 4, 4]);
  for (const ov of [me, org]) {
    const scoped = m.scopeMatters(m.MATTERS, ov.scope);
    // Metrics recomputed independently from the scoped records must match the derived state.
    assert.equal(ov.settlingToday, scoped.filter(x => x.settlementIn === 0).length);
    assert.equal(ov.upcoming, scoped.filter(x => x.settlementIn > 0 && x.settlementIn <= m.UPCOMING_DAYS).length);
    assert.equal(ov.overdueTasks, ov.tasks.filter(t => t.dueIn < 0).length);
    // The list covers every matter in scope exactly once.
    assert.equal(ov.attention.length + ov.quiet, ov.total);
    const refs = new Set(scoped.map(x => x.ref));
    ov.attention.forEach(r => assert.ok(refs.has(r.ref), r.ref + ' is outside scope'));
  }
});

test('"My matters" never includes team records', () => {
  assert.ok(m.scopeMatters(m.MATTERS, 'me').every(x => x.owner === 'me'));
});

test('attention list is ordered by urgency', () => {
  const rank = { overdue: 0, today: 1, upcoming: 2 };
  const rows = m.deriveOverview(m.MATTERS, 'org').attention;
  for (let i = 1; i < rows.length; i++) assert.ok(rank[rows[i - 1].status] <= rank[rows[i].status]);
});

test('briefing matches the selected dataset', () => {
  for (const scope of ['me', 'org']) {
    const ov = m.deriveOverview(m.MATTERS, scope);
    const b = m.buildBriefing(ov);
    const text = b.lines.join(' ');
    assert.match(text, new RegExp('^' + ov.settlingToday + ' matters? settles? today'));
    assert.match(text, new RegExp(ov.overdueTasks + ' tasks? (is|are) overdue'));
    assert.match(text, new RegExp(ov.upcoming + ' more matters? settles?'));
    assert.deepEqual(b.priority, ov.tasks[0]);
    assert.ok(text.includes(b.priority.ref) && text.includes(b.priority.title));
  }
  assert.equal(m.buildBriefing(m.deriveOverview(m.MATTERS, 'me')).priority.ref, 'M-2043');
  assert.equal(m.buildBriefing(m.deriveOverview(m.MATTERS, 'org')).priority.ref, 'M-2046');
});

test('briefing handles an empty dataset', () => {
  const b = m.buildBriefing(m.deriveOverview([], 'org'));
  assert.equal(b.priority, null);
  assert.deepEqual(b.lines, ['No matters settle today.', 'No tasks are overdue.', 'Nothing else settles in the next 7 days.']);
});

test('briefing is deterministic and does not depend on collapse state', () => {
  const a = m.buildBriefing(m.deriveOverview(m.MATTERS, 'me'));
  const b = m.buildBriefing(m.deriveOverview(m.MATTERS, 'me'));
  assert.deepEqual(a, b);
});

test('adding a note updates the preview, count and history', () => {
  const start = [{ text: 'Older', author: 'You', when: 'Mon' }, { text: 'Oldest', author: 'You', when: 'Sun' }];
  const r = m.addNote(start, '  New note  ', 'You', 'Just now');
  assert.equal(r.error, null);
  const v = m.notesView(r.notes);
  assert.equal(v.latest.text, 'New note');
  assert.equal(v.total, 3);
  assert.equal(v.earlier, 2);
  assert.deepEqual(r.notes.map(n => n.text), ['New note', 'Older', 'Oldest']);
  assert.equal(start.length, 2, 'original state is not mutated');
});

test('empty and duplicate note submissions are prevented', () => {
  const notes = [{ text: 'Same', author: 'You', when: 'Mon' }];
  assert.equal(m.addNote(notes, '   ', 'You', 'now').error, 'empty');
  assert.equal(m.addNote(notes, '', 'You', 'now').error, 'empty');
  const dup = m.addNote(notes, ' Same ', 'You', 'now');
  assert.equal(dup.error, 'duplicate');
  assert.equal(dup.notes, notes);
});

test('empty notes state', () => {
  assert.deepEqual(m.notesView([]), { latest: null, earlier: 0, total: 0 });
});
