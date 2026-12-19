// node github.test.js
const assert = require('assert'), { createNotes, createGithub } = require('./feeds/github.js');
const T = Date.parse('2026-12-19T10:00:00Z'), pr = (id, title, min) => ({ id, title, mergedAt: new Date(T + min * 60e3).toISOString(), repository: { name: 'shop' } });
const repo = (state, oid = 'a', id = 'r1') => ({ id, name: 'shop', defaultBranchRef: { target: { oid, statusCheckRollup: state && { state } } } }), view = (merged, repos = [], open = []) => ({ merged: { nodes: merged }, open: { nodes: open }, repos: { nodes: repos } });
const at = m => T + m * 60e3;
{ const n = createNotes(); n.take(view([pr('1', 'Old', -5)], [repo('FAILURE')]), at(0)); assert.equal(n.latest(at(0)), null, 'what was already there is not news');
  n.take(view([pr('2', 'Add login', 1), pr('1', 'Old', -5)]), at(2)); assert.deepEqual(n.latest(at(2)), { id: at(2), kind: 'merged', repo: 'shop', title: 'Add login' });
  n.take(view([pr('2', 'Add login', 1)]), at(4)); assert.equal(n.latest(at(4)).id, at(2), 'said once'); assert.equal(n.latest(at(13)), null, 'old news goes away');
  n.take(view([pr('0', 'Edited long after it merged', -900)]), at(14)); assert.equal(n.latest(at(14)), null, 'an old one that comes back is not news'); }
{ const n = createNotes(), see = (m, ...r) => { n.take(view([], r), at(m)); const l = n.latest(at(m)); return l?.id === at(m) ? l.kind : ''; };
  assert.equal(see(0, repo('SUCCESS')), ''); assert.equal(see(2, repo('PENDING', 'b')), '', 'still running'); assert.equal(see(4, repo('FAILURE', 'b')), 'failed'); assert.equal(see(6, repo('FAILURE', 'b')), '');
  assert.equal(see(8, repo('ERROR', 'c')), 'failed', 'failed again after a new push'); assert.equal(see(10, repo(null, 'd')), ''); assert.equal(see(12, repo('SUCCESS', 'd')), 'fixed'); assert.equal(see(14, repo('SUCCESS', 'e')), '', 'passing is normal'); }
{ const n = createNotes(); for (const odd of [null, {}, view([null], [{ id: 'x', name: 'empty', defaultBranchRef: null }]), view([], [], [{ id: 'p', title: 't', commits: { nodes: [] } }])]) n.take(odd, T); assert.equal(n.latest(T), null); }
(async () => {
  const g = createGithub({ get: async () => { throw Object.assign(new Error('401'), { login: true }); } }), say = console.error; console.error = () => {}; g.start(); await new Promise(r => setTimeout(r, 50)); g.stop(); console.error = say;
  assert.equal(g.status().state, 'setup'); assert.match(g.status().note, /gh auth login/);
  console.log('github: ok');
})().catch(e => { console.error(e); process.exit(1); });
