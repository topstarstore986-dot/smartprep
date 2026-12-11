// Sync test: two devices + a fake cloud db. Run: node tests/sync.test.js
// Verifies union-by-id merge (no duplicates, no overwrites) and offline → online recovery.
const path = require('path'); const vm = require('vm'); const fs = require('fs');
const root = path.join(__dirname, '..');
const cloud = {}; let online = true;
function fakeDb() {
  return {
    collection(base) { return { async get() { if (!online) return { docs: [], metadata: { fromCache: true } }; const docs = Object.keys(cloud).filter(k => k.startsWith(base + '/')).map(k => ({ id: k.slice(base.length + 1), data: () => JSON.parse(JSON.stringify(cloud[k])) })); return { docs, metadata: { fromCache: false } }; } }; },
    doc(p) { return { async set(v) { if (!online) throw new Error('offline'); cloud[p] = JSON.parse(JSON.stringify(v)); } }; }
  };
}
function device(name) {
  const store = {};
  const ctx = { console, setTimeout, clearTimeout, Date, Math, JSON, TextEncoder, crypto: require('crypto').webcrypto,
    localStorage: { getItem: k => store[k] || null, setItem: (k, v) => { store[k] = String(v); } },
    addEventListener() { }, claude: { use: async n => (n === 'db' ? fakeDb() : n === 'user' ? { id: async () => 'parent-1' } : null) } };
  ctx.window = ctx; ctx.globalThis = ctx; vm.createContext(ctx);
  for (const f of ['content-core.js', 'content-lang.js', 'content-extra.js', 'engine.js']) vm.runInContext(fs.readFileSync(path.join(root, 'js', f), 'utf8'), ctx);
  return ctx.Engine;
}
const fails = []; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails.push(m); };
(async () => {
  const A = device('ipad'), B = device('phone');
  await A.syncInit(); await B.syncInit();
  A.recordAttempt({ skill: 'ma.add', seed: 11, level: 1, correct: true, ms: 4000, expect: 15, mode: 'practice' });
  A.recordAttempt({ skill: 'th.cons', seed: 12, level: 1, correct: false, ms: 9000, expect: 15, mode: 'practice' });
  await A.syncNow();
  ok(A.Sync.status === 'synced', 'device A synced to cloud');
  B.recordAttempt({ skill: 'en.alpha', seed: 13, level: 1, correct: true, ms: 3000, expect: 12, mode: 'practice' });
  await B.syncNow();
  ok(B.load().attempts.length === 3, 'device B pulled A\'s attempts and kept its own (3 total)');
  await A.syncNow();
  ok(A.load().attempts.length === 3, 'device A now has B\'s attempt (3 total)');
  await A.syncNow(); await B.syncNow(); await A.syncNow();
  const ids = A.load().attempts.map(a => a.id);
  ok(new Set(ids).size === ids.length && ids.length === 3, 'repeated syncs create no duplicates');
  // offline: record on A, sync fails gracefully, data kept locally, then recovers
  online = false;
  A.recordAttempt({ skill: 'ma.sub', seed: 14, level: 1, correct: true, ms: 5000, expect: 15, mode: 'practice' });
  await A.syncNow();
  ok(A.Sync.status === 'offline' && A.load().attempts.length === 4, 'offline: sync deferred, attempt kept locally');
  ok(A.load().meta.dirtyDays.length >= 1, 'offline: day marked dirty for later upload');
  online = true; await A.syncNow(); await B.syncNow();
  ok(B.load().attempts.length === 4 && A.load().meta.dirtyDays.length === 0, 'back online: offline attempt reaches other device');
  // both devices edit same day concurrently -> union, nothing overwritten
  A.recordAttempt({ skill: 'sc.body', seed: 15, level: 1, correct: true, ms: 5000, expect: 20, mode: 'practice' });
  B.recordAttempt({ skill: 'gk.job', seed: 16, level: 1, correct: false, ms: 5000, expect: 20, mode: 'practice' });
  await A.syncNow(); await B.syncNow(); await A.syncNow();
  ok(A.load().attempts.length === 6 && B.load().attempts.length === 6, 'concurrent writes on same day merge without overwriting (6 each)');
  // settings last-writer-wins
  A.load().settings.holiday = true; A.load().settings.updatedAt = Date.now() + 1000; A.save(); await A.syncNow(); await B.syncNow();
  ok(B.load().settings.holiday === true, 'settings: newer change wins on other device');
  // backup/restore
  const bk = A.exportJSON(); const C = device('restore'); C.importJSON(bk, false);
  ok(C.load().attempts.length === 6, 'backup → restore on a fresh device');
  C.importJSON(bk, true); ok(C.load().attempts.length === 6, 'merge-restore of same backup adds no duplicates');
  console.log(fails.length ? fails.length + ' FAILED' : 'ALL SYNC TESTS PASSED'); process.exit(fails.length ? 1 : 0);
})();
