// Content & engine validator. Run: node tests/validate.js
// Fails (exit 1) on any question with an invalid/ambiguous answer key.
const path = require('path');
const root = path.join(__dirname, '..');
global.window = global; global.localStorage = (() => { let m = {}; return { getItem: k => m[k] || null, setItem: (k, v) => { m[k] = String(v); }, removeItem: k => { delete m[k]; } }; })();
require(path.join(root, 'js/content-core.js'));
require(path.join(root, 'js/content-lang.js'));
require(path.join(root, 'js/content-extra.js'));
require(path.join(root, 'js/engine.js'));
const SP = global.SP, E = global.Engine;
let errors = [], checked = 0; const uniq = {}; const strip = h => String(h || '').replace(/<[^>]+>/g, '');
function err(q, msg) { errors.push(`[${q.skill} L${q.level} seed ${q.seed}] ${msg} :: ${String(q.prompt).slice(0, 80)}`); }
function verifyMath(q) {
  const ch = q.type === 'input' ? String(q.answer) : (q.choices[q.answer] || {}).t;
  let m;
  if ((m = /^(\d+) \+ (\d+) = \?$/.exec(q.prompt))) { if (+ch !== +m[1] + +m[2]) err(q, 'addition key wrong'); }
  else if ((m = /^(\d+) − (\d+) = \?$/.exec(q.prompt))) { if (+ch !== +m[1] - +m[2]) err(q, 'subtraction key wrong'); if (+m[1] - +m[2] < 0) err(q, 'negative result'); }
  else if ((m = /^(\d+) \+ ◻ = (\d+)$/.exec(q.prompt))) { if (+m[1] + +ch !== +m[2]) err(q, 'missing addend wrong'); }
  else if ((m = /^◻ \+ (\d+) = (\d+)$/.exec(q.prompt))) { if (+ch + +m[1] !== +m[2]) err(q, 'missing addend wrong'); }
  else if ((m = /^(\d+) ◻ (\d+)/.exec(q.prompt))) { const a = +m[1], b = +m[2]; const exp = a > b ? '>' : a < b ? '<' : '='; if (ch !== exp) err(q, 'sign wrong'); }
  else if ((m = /^What is (\d+) plus (\d+)\?$/.exec(q.prompt))) { if (+ch !== +m[1] + +m[2]) err(q, 'plus wrong'); }
  else if ((m = /^What is (\d+) minus (\d+)\?$/.exec(q.prompt))) { if (+ch !== +m[1] - +m[2]) err(q, 'minus wrong'); }
  else if ((m = /^เติมตัวเลขในช่องว่าง: (.*)$/.exec(q.prompt))) { const parts = m[1].split(', '); const i = parts.indexOf('◻'); const nums = parts.map(Number); const st = i > 1 ? nums[1] - nums[0] : nums[3] - nums[2]; const exp = i > 0 ? nums[i - 1] + st : nums[1] - st; if (+ch !== exp) err(q, 'pattern wrong'); }
  else if ((m = /^มีจาน (\d+) ใบ ใบละ (\d+)/.exec(q.prompt))) { if (+ch !== +m[1] * +m[2]) err(q, 'multiplication wrong'); }
  else if ((m = /^มีเงิน (\d+) บาท ซื้อ.+ (\d+) บาท/.exec(q.prompt))) { if (+ch !== +m[1] - +m[2]) err(q, 'change wrong'); }
  if (q.skill === 'ma.count' || q.skill === 'mep.math' && /How many/.test(q.prompt)) { const n = (q.pic.match(/class="em"/g) || []).length; if (n && +ch !== n) err(q, 'count key wrong'); }
  if (q.skill === 'ma.money' && !/ทอน/.test(q.prompt)) { const vals = (q.pic.match(/aria-label="(?:เหรียญ|ธนบัตร) (\d+) บาท"/g) || []).map(s => +s.match(/(\d+) บาท/)[1]); if (vals.reduce((a, b) => a + b, 0) !== +ch) err(q, 'money sum wrong'); }
}
for (const sk of SP.SKILLS) {
  uniq[sk.id] = new Set();
  if (sk.bank) for (const row of sk.bank) {
    const [lv, q, a, ds, ex] = row; const d = ds.split('|');
    if (![1, 2, 3].includes(lv)) errors.push(`[${sk.id}] bad level in row: ${q}`);
    if (d.includes(a)) errors.push(`[${sk.id}] correct answer also listed as distractor: ${q}`);
    if (new Set(d).size !== d.length) errors.push(`[${sk.id}] duplicate distractors: ${q}`);
    if (d.length < 2) errors.push(`[${sk.id}] fewer than 2 distractors: ${q}`);
    if (!ex) errors.push(`[${sk.id}] missing explanation: ${q}`);
  }
  if (sk.bank) { const qs = sk.bank.map(r => r[1] + '|' + r[2]); if (new Set(qs).size !== qs.length) errors.push(`[${sk.id}] duplicate bank rows`); }
  for (const L of [1, 2, 3]) for (let i = 1; i <= 400; i++) {
    const seed = i * 2654435761 % 2147483000 + 1; let q;
    try { q = E.makeQuestion(sk.id, seed, L); } catch (e) { errors.push(`[${sk.id} L${L} seed ${seed}] THROW ${e.message}`); continue; }
    checked++;
    const q2 = E.makeQuestion(sk.id, seed, L); if (JSON.stringify(q2.choices || q2.tiles || q2.pairs || q2.phrase) !== JSON.stringify(q.choices || q.tiles || q.pairs || q.phrase) || q2.prompt !== q.prompt) err(q, 'not deterministic');
    if (!q.prompt) err(q, 'empty prompt');
    if (!q.explain) err(q, 'no explanation');
    if (!q.hint) err(q, 'no hint');
    if (!q.alt) err(q, 'no alternative explanation');
    if (!Array.isArray(q.steps) || !q.steps.length) err(q, 'no steps');
    if (/undefined|NaN/.test(q.prompt + q.explain + (q.steps || []).join() + JSON.stringify(q.choices || ''))) err(q, 'undefined/NaN in text');
    let sig = q.prompt + '|' + strip(q.pic) + '|' + (q.passage || '') + '|' + (q.say ? q.say[0] : '') + '|' + (q.pic || '').length;
    if (q.type === 'mc') {
      if (!Array.isArray(q.choices) || q.choices.length < 2) err(q, 'need >=2 choices');
      else {
        if (!(q.answer >= 0 && q.answer < q.choices.length)) err(q, 'answer index invalid');
        const keys = q.choices.map(c => c.t + '|' + (c.pic || '')); if (new Set(keys).size !== keys.length) err(q, 'duplicate choices');
        q.choices.forEach(c => { if (!c.t && !c.pic) err(q, 'empty choice'); });
        sig += '|' + (q.choices[q.answer] || {}).t + strip((q.choices[q.answer] || {}).pic);
      }
    } else if (q.type === 'input') { if (!Number.isFinite(q.answer) || q.answer < 0) err(q, 'input answer invalid'); sig += '|' + q.answer; }
    else if (q.type === 'order') { if (q.tiles.slice().sort().join() !== q.answer.slice().sort().join()) err(q, 'tiles not a permutation'); if (q.tiles.join('\u0001') === q.answer.join('\u0001')) err(q, 'tiles already solved'); sig += '|' + q.answer.join(); }
    else if (q.type === 'match') { const l = q.pairs.map(p => p[0]), r = q.pairs.map(p => p[1]); if (new Set(l).size !== l.length || new Set(r).size !== r.length) err(q, 'match duplicates'); sig += '|' + l.join(); }
    else if (q.type === 'speak') { if (!q.phrase) err(q, 'no phrase'); sig += q.phrase; }
    else err(q, 'unknown type ' + q.type);
    if (q.subj === 'ma' || q.skill === 'mep.math') verifyMath(q);
    if (E.checkAnswer(q, q.type === 'order' ? q.answer : q.type === 'match' ? true : q.answer) !== true) err(q, 'checkAnswer rejects the key');
    uniq[sk.id].add(sig);
  }
}
// engine smoke
const st = E.load(); E.recordAttempt({ skill: 'ma.add', seed: 1, level: 1, correct: true, ms: 5000, expect: 15, mode: 'practice' });
E.recordAttempt({ skill: 'ma.add', seed: 2, level: 1, correct: false, ms: 5000, expect: 15, mode: 'practice' });
const d = E.derive(); if (d.wrong.length !== 1) errors.push('engine: wrong bank should have 1 item');
if (!E.recommend().length) errors.push('engine: no recommendations');
if (!E.planFor(E.localDate(Date.now())).blocks.length) errors.push('engine: empty daily plan');
['subject', 'full', 'mep', 'timed'].forEach(k => { const it = E.examItems(k, k === 'subject' ? 'ma' : undefined); if (!it || !it.length) errors.push('engine: exam ' + k + ' empty'); });
const rep = E.report(7); if (rep.overall.n !== 2) errors.push('engine: report count');

// adaptive scenarios
E.replaceAll(E.blank());
for (let i = 0; i < 3; i++) E.recordAttempt({ skill: 'en.sound', seed: 100 + i, level: 1, correct: i === 0, ms: 9000, expect: 20, mode: 'practice' });
for (let i = 0; i < 4; i++) E.recordAttempt({ skill: 'en.cvc', seed: 200 + i, level: 1, correct: false, ms: 9000, expect: 20, mode: 'practice' });
let recs = E.recommend(); const pr = recs.find(r => r.kind === 'prereq' && r.from === 'en.cvc');
if (!pr || pr.skill !== 'en.sound' || pr.from !== 'en.cvc') errors.push('adaptive: repeated CVC errors should redirect to Letter Sounds, got ' + JSON.stringify(pr));
else console.log('Adaptive prereq redirect OK:', pr.reason);
E.replaceAll(E.blank());
for (let i = 0; i < 10; i++) E.recordAttempt({ skill: 'ma.add', seed: 300 + i, level: 2, correct: true, ms: 40000, expect: 15, mode: 'practice' });
recs = E.recommend(); const fl = recs.find(r => r.skill === 'ma.add');
if (!fl || fl.kind !== 'fluency') errors.push('adaptive: accurate-but-slow addition should give fluency recommendation, got ' + JSON.stringify(fl));
else console.log('Adaptive fluency OK:', fl.reason);
const sst = E.derive().skills['ma.add']; if (!(sst.p > 0.6 && sst.due > Date.now())) errors.push('SRS: mastered skill should be scheduled for review');
E.replaceAll(E.blank());
for (let i = 0; i < 6; i++) E.recordAttempt({ skill: 'iq.odd', seed: 400 + i, level: 2, correct: true, ms: 1500, expect: 20, mode: 'practice' });
recs = E.recommend(); const cf = recs.find(r => r.skill === 'iq.odd');
if (!cf || cf.kind !== 'confirm') errors.push('adaptive: very fast correct answers should trigger confirmation (guess check), got ' + JSON.stringify(cf));
else console.log('Guess detection OK:', cf.reason);

const total = Object.values(uniq).reduce((a, s) => a + s.size, 0);
console.log('Skills:', SP.SKILLS.length, ' Questions checked:', checked, ' Distinct questions:', total);
const bySubj = {}; for (const sk of SP.SKILLS) bySubj[sk.subj] = (bySubj[sk.subj] || 0) + uniq[sk.id].size;
console.log('Distinct by subject:', JSON.stringify(bySubj));
console.log('Per skill:', SP.SKILLS.map(s => s.id + '=' + uniq[s.id].size).join(' '));
if (errors.length) { console.log('ERRORS (' + errors.length + '):'); console.log(errors.slice(0, 60).join('\n')); process.exit(1); }
console.log('ALL CHECKS PASSED');
