// Your own merged pull requests and failed checks on GitHub. It asks one read-only question through the laptop's GitHub login (gh); the bot never sees the key.
const { execFile } = require('child_process'), clean = require('./clean.js'), createSwitch = require('../switch.js');
const CHECKS = 'statusCheckRollup { state }', QUERY = `query { viewer {
  merged: pullRequests(first: 10, states: MERGED, orderBy: { field: UPDATED_AT, direction: DESC }) { nodes { id title mergedAt repository { name } } }
  open: pullRequests(first: 10, states: OPEN, orderBy: { field: UPDATED_AT, direction: DESC }) { nodes { id title repository { name } commits(last: 1) { nodes { commit { oid ${CHECKS} } } } } }
  repos: repositories(first: 10, ownerAffiliations: [OWNER, COLLABORATOR, ORGANIZATION_MEMBER], orderBy: { field: PUSHED_AT, direction: DESC }) { nodes { id name defaultBranchRef { target { ... on Commit { oid ${CHECKS} } } } } }
} }`;
const BAD = ['FAILURE', 'ERROR'], NEWS = 600e3;

// Only finished checks count; one that is still running keeps what was known before.
function read(v) {
  const list = k => (v?.[k]?.nodes || []).filter(Boolean), check = (id, repo, title, c) => ({ id, repo: clean(repo, 40), title: clean(title, 70), oid: c?.oid, state: c?.statusCheckRollup?.state });
  return { merged: list('merged').map(p => ({ id: p.id, repo: clean(p.repository?.name, 40), title: clean(p.title, 70), at: Date.parse(p.mergedAt) })),
    checks: [...list('open').map(p => check(p.id, p.repository?.name, p.title, p.commits?.nodes?.[0]?.commit)), ...list('repos').map(r => check(r.id, r.name, '', r.defaultBranchRef?.target))].filter(c => c.state === 'SUCCESS' || BAD.includes(c.state)) };
}
// Compares with last time. The first look only learns how things are.
function createNotes() {
  let merged = null, checks = new Map(), last = null;
  return {
    take(v, now) {
      const { merged: done, checks: list } = read(v), first = !merged; let say = null;
      for (const c of list) {
        const was = checks.get(c.id); checks.set(c.id, c); if (first) continue;
        if (BAD.includes(c.state)) { if (!was || was.state === 'SUCCESS' || was.oid !== c.oid) say = { kind: 'failed', repo: c.repo, title: c.title }; }
        else if (was && was.state !== 'SUCCESS') say = { kind: 'fixed', repo: c.repo, title: c.title };
      }
      const fresh = first ? [] : done.filter(p => !merged.has(p.id) && now - p.at < 1800e3);
      if (fresh[0]) say = { kind: 'merged', repo: fresh[0].repo, title: fresh[0].title };
      merged = new Set([...(merged || []), ...done.map(p => p.id)]); if (say) last = { id: now, ...say };
    },
    latest: now => last && now - last.id < NEWS ? last : null,
  };
}

const ask = signal => new Promise((ok, no) => execFile('gh', ['api', 'graphql', '-f', 'query=' + QUERY], { windowsHide: true, signal, maxBuffer: 2e6, env: { ...process.env, GH_PROMPT_DISABLED: '1', GH_NO_UPDATE_NOTIFIER: '1' } }, (e, out, err) => {
  if (e) return no(Object.assign(new Error(e.code === 'ENOENT' ? 'gh is not installed' : String(err).split('\n')[0].slice(0, 100) || 'no answer'), { login: e.code === 'ENOENT' || e.code === 4 || /auth login|401|Bad credentials/i.test(err) }));
  try { ok(JSON.parse(out).data.viewer); } catch { no(new Error('no usable answer')); }
}));
function createGithub({ pick = w => w, get = ask } = {}) {
  const notes = createNotes(); let login = false;
  const s = createSwitch({ id: 'github', name: 'GitHub', every: 120e3, staleAfter: 1800e3, timeout: 20e3, cool: 60e3, setup: () => login ? 'On the laptop, install the GitHub CLI and run gh auth login' : '',
    ways: pick([{ name: 'your GitHub login', async get(signal) { try { const v = await get(signal); login = false; notes.take(v, Date.now()); return { ok: true }; } catch (e) { login = !!e.login; throw e; } } }]) });
  return { ...s, latest: notes.latest };
}
module.exports = { createGithub, createNotes };
