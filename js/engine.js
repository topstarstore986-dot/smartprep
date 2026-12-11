/* SMART PREP P.1 + MEP — Learning engine.
   Source of truth = append-only event log (attempts, sessions, exams) + settings.
   Everything else (skill mastery, spaced-repetition boxes, wrong-answer bank, reports)
   is DERIVED by replaying the log, so syncing two devices is a conflict-free union by id. */
(function (G) {
  'use strict';
  const SP = G.SP;
  const DAY = 86400000;
  const KEY = 'smartprep.v1';
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
  const localDate = ts => { const d = new Date(ts); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

  // ---------------- question factory ----------------
  function makeQuestion(skillId, seed, level) {
    const sk = SP.SK[skillId]; if (!sk) throw new Error('Unknown skill ' + skillId);
    const r = SP.rng(seed * 7919 + level * 104729);
    const q = sk.gen(r, level);
    q.skill = skillId; q.seed = seed; q.level = level; q.subj = sk.subj;
    q.expect = q.expect || sk.expect || 20; q.tags = sk.tags || [];
    if (!q.type) q.type = 'mc';
    return q;
  }
  function checkAnswer(q, given) {
    if (q.type === 'mc' || q.type === 'tf') return given === q.answer;
    if (q.type === 'input') return Number(given) === Number(q.answer);
    if (q.type === 'order') return Array.isArray(given) && given.join('\u0001') === q.answer.join('\u0001');
    if (q.type === 'match') return given === true; // UI only completes when all pairs correct; given=true if no mistakes
    if (q.type === 'speak') return true;
    return false;
  }
  const newSeed = () => 1 + Math.floor(Math.random() * 2147483000);

  // ---------------- storage ----------------
  const blank = () => ({ v: 1, profile: { name: '', created: Date.now() }, settings: { sound: true, rate: 0.85, holiday: false, morning: 20, evening: 30, holidayMinutes: 110, pinHash: '', updatedAt: 0, mepOn: true }, attempts: [], sessions: [], exams: [], meta: { assessmentDone: false, lastSync: 0, dirtyDays: [] } });
  let mem = null; let storageOK = true;
  function load() {
    if (mem) return mem;
    try { const raw = G.localStorage && G.localStorage.getItem(KEY); mem = raw ? Object.assign(blank(), JSON.parse(raw)) : blank(); }
    catch (e) { storageOK = false; mem = blank(); }
    mem.settings = Object.assign(blank().settings, mem.settings); mem.meta = Object.assign(blank().meta, mem.meta);
    return mem;
  }
  const listeners = [];
  function save(dirtyTs) {
    const s = load();
    if (dirtyTs) { const d = localDate(dirtyTs); if (!s.meta.dirtyDays.includes(d)) s.meta.dirtyDays.push(d); }
    if (s.attempts.length > 30000) s.attempts = s.attempts.slice(-30000);
    try { G.localStorage && G.localStorage.setItem(KEY, JSON.stringify(s)); storageOK = true; } catch (e) { storageOK = false; }
    derivedCache = null; listeners.forEach(f => { try { f(); } catch (e) { } });
  }
  function onChange(f) { listeners.push(f); }
  function replaceAll(obj) { mem = Object.assign(blank(), obj); mem.settings = Object.assign(blank().settings, mem.settings); mem.meta = Object.assign(blank().meta, mem.meta); save(); }

  // ---------------- recording ----------------
  function recordAttempt(a) {
    const s = load();
    const rec = Object.assign({ id: uid(), ts: Date.now() }, a);
    s.attempts.push(rec); save(rec.ts); return rec;
  }
  function recordSession(sess) { const s = load(); sess.id = sess.id || uid(); const i = s.sessions.findIndex(x => x.id === sess.id); if (i >= 0) s.sessions[i] = sess; else s.sessions.push(sess); save(sess.start); return sess; }
  function recordExam(ex) { const s = load(); ex.id = ex.id || uid(); const i = s.exams.findIndex(x => x.id === ex.id); if (i >= 0) s.exams[i] = ex; else s.exams.push(ex); save(ex.ts); return ex; }

  // ---------------- derivation (replay) ----------------
  const INTERVALS = [1, 2, 4, 7, 14, 30];
  let derivedCache = null;
  function patternOf(a, expect) {
    const ratio = a.ms / (expect * 1000);
    const fast = ratio < 0.5, slow = ratio > 1.6;
    if (a.correct) return fast ? 'fast-correct' : slow ? 'slow-correct' : 'ok-correct';
    return fast ? 'fast-wrong' : slow ? 'slow-wrong' : 'ok-wrong';
  }
  function derive() {
    if (derivedCache) return derivedCache;
    const s = load(); const att = s.attempts.slice().sort((a, b) => a.ts - b.ts);
    const skills = {}; const last = {};
    for (const sk of SP.SKILLS) skills[sk.id] = { id: sk.id, p: 0.15, n: 0, c: 0, box: 0, due: 0, lastTs: 0, recent: [], fastC: 0, cCount: 0, delayedN: 0, delayedC: 0, guess: 0, streakWrong: 0, mis: {} };
    for (const a of att) {
      const st = skills[a.skill]; if (!st) continue; const sk = SP.SK[a.skill];
      if (a.mode === 'speak' || sk.practiceOnly) { st.n++; st.lastTs = a.ts; continue; }
      const expect = a.expect || sk.expect || 20; const pat = patternOf(a, expect); a.pattern = pat;
      const delayed = st.lastTs && (a.ts - st.lastTs) > 20 * 3600000;
      if (delayed) { st.delayedN++; if (a.correct) st.delayedC++; }
      const L = a.level || 1;
      if (a.correct) {
        let gain = (0.16 + 0.07 * L) * (a.hint ? 0.45 : 1) * (a.tries > 1 ? 0.5 : 1);
        const guessy = pat === 'fast-correct' && a.ms < expect * 300 && L > 1;
        if (guessy) { gain *= 0.4; st.guess++; }
        st.p = st.p + (1 - st.p) * gain; st.c++; st.cCount++; if (a.ms <= expect * 1000) st.fastC++;
        st.streakWrong = 0;
        if (st.p >= 0.6) { st.box = Math.min(INTERVALS.length - 1, st.box + (delayed || st.box === 0 ? 1 : 0)); st.due = a.ts + INTERVALS[st.box] * DAY; }
      } else {
        st.p = st.p * (L === 1 ? 0.55 : 0.68); st.box = 0; st.due = a.ts + 0.5 * DAY; st.streakWrong++;
        if (a.misKey) st.mis[a.misKey] = (st.mis[a.misKey] || 0) + 1;
      }
      st.p = clamp(st.p, 0.02, 0.99); st.n++; st.lastTs = a.ts; st.recent.push(a.correct ? 1 : 0); if (st.recent.length > 10) st.recent.shift();
      last[a.skill + ':' + a.seed + ':' + a.level] = a;
    }
    // wrong-answer bank = items whose latest attempt was wrong
    const wrong = Object.values(last).filter(a => !a.correct).sort((a, b) => b.ts - a.ts);
    derivedCache = { skills, wrong, attempts: att };
    return derivedCache;
  }
  function levelOf(st) { return st.p < 0.45 ? 1 : st.p < 0.75 ? 2 : 3; }
  function stageOf(st) { if (st.n === 0) return 0; if (st.p >= 0.85 && st.delayedC >= 1) return 4; return levelOf(st); }
  const STAGE = ['ยังไม่เริ่ม', 'Level 1 Foundation', 'Level 2 Developing', 'Level 3 Advanced', 'Level 4 Exam Simulation'];

  // ---------------- adaptive recommendations ----------------
  function prereqGap(skillId, skills) {
    const sk = SP.SK[skillId];
    for (const pid of sk.prereq) { const ps = skills[pid]; if (ps && ps.p < 0.55) return pid; }
    return null;
  }
  function recommend(opts) {
    opts = opts || {}; const { skills } = derive(); const now = Date.now(); const out = [];
    const s = load(); const mepOn = s.settings.mepOn !== false;
    const usable = SP.SKILLS.filter(k => (opts.subj ? k.subj === opts.subj : true) && (mepOn || k.subj !== 'mep'));
    for (const sk of usable) {
      const st = skills[sk.id]; const recentAcc = st.recent.length ? st.recent.reduce((a, b) => a + b, 0) / st.recent.length : null;
      let score = 0, kind = 'new', reason = '';
      const gap = prereqGap(sk.id, skills);
      if (st.n > 0 && st.streakWrong >= 2 && gap) { kind = 'prereq'; score = 100; reason = 'ตอบ "' + sk.name + '" ผิดติดกันหลายข้อ และพื้นฐาน "' + SP.SK[gap].name + '" ยังไม่แน่น จึงกลับไปฝึกพื้นฐานก่อน'; out.push({ skill: gap, level: 1, kind, score, reason, from: sk.id }); continue; }
      if (st.guess >= 2 && st.recent.length >= 3) { kind = 'confirm'; score = 70; reason = 'มีคำตอบที่ถูกแต่ตอบเร็วมาก อาจเป็นการเดา จึงทดสอบซ้ำเพื่อยืนยันความเข้าใจ'; }
      else if (st.n > 0 && st.due && st.due <= now && st.p >= 0.6) { kind = 'review'; score = 80 + Math.min(10, (now - st.due) / DAY); reason = 'ถึงรอบทบทวนตามระบบ Spaced Repetition (เรียนผ่านแล้ว ตรวจว่ายังจำได้)'; }
      else if (st.n >= 4 && recentAcc !== null && recentAcc < 0.6) { kind = 'weak'; score = 60 + (1 - st.p) * 30; reason = 'ความแม่นยำล่าสุด ' + Math.round(recentAcc * 100) + '% ยังต้องฝึกเพิ่ม'; }
      else if (st.cCount >= 6 && st.p >= 0.6 && st.fastC / st.cCount < 0.5) { kind = 'fluency'; score = 45; reason = 'ตอบถูกเป็นส่วนใหญ่แต่ยังใช้เวลานาน ฝึกให้คล่องขึ้นโดยไม่เร่ง'; }
      else if (st.n > 0 && st.p < 0.85) { kind = 'continue'; score = 40 + (1 - st.p) * 20; reason = 'กำลังเรียนอยู่ (ความเข้าใจ ' + Math.round(st.p * 100) + '%) ต่อยอดให้มั่นใจ'; }
      else if (st.n === 0) { if (gap) continue; kind = 'new'; score = 30 - sk.prereq.length * 3; reason = 'บทเรียนใหม่ที่พร้อมเรียนแล้ว (พื้นฐานที่ต้องใช้ผ่านแล้ว)'; }
      else { kind = 'maintain'; score = 5; reason = 'เข้าใจดีแล้ว ทบทวนเป็นระยะ'; }
      out.push({ skill: sk.id, level: levelOf(st), kind, score, reason });
    }
    // de-duplicate (prereq may appear multiple times) keep highest
    const best = {}; for (const r of out) if (!best[r.skill] || best[r.skill].score < r.score) best[r.skill] = r;
    return Object.values(best).sort((a, b) => b.score - a.score);
  }

  // ---------------- practice set builder ----------------
  function buildPractice(opts) {
    // opts: {skill, subj, n, level, mode}
    const n = opts.n || 8; const { skills } = derive(); const items = [];
    if (opts.skill) {
      const st = skills[opts.skill]; const L = opts.level || levelOf(st);
      for (let i = 0; i < n; i++) items.push({ skill: opts.skill, seed: newSeed(), level: L });
      return items;
    }
    const recs = recommend({ subj: opts.subj }).filter(r => !SP.SK[r.skill].practiceOnly || opts.allowSpeak);
    const top = recs.slice(0, Math.max(3, Math.ceil(n / 3)));
    for (let i = 0; i < n; i++) { const r = top[i % top.length]; items.push({ skill: r.skill, seed: newSeed(), level: r.level, why: r.reason, kind: r.kind }); }
    return items;
  }
  function buildReview(n) {
    const { wrong } = derive(); const seen = new Set(); const items = [];
    for (const a of wrong) { const k = a.skill + a.seed; if (seen.has(k)) continue; seen.add(k); items.push({ skill: a.skill, seed: a.seed, level: a.level, review: true }); if (items.length >= n) break; }
    return items;
  }
  // exam blueprint
  const EXAMS = {
    timed: { name: 'ฝึกจับเวลา', perQ: 45, n: 10 },
    subject: { name: 'สอบรายวิชา', sec: 600, n: 10 },
    full: { name: 'สอบจำลองรวมทุกวิชา', sec: 1800, per: { th: 5, en: 5, ma: 6, sc: 4, iq: 5, gk: 5 } },
    mep: { name: 'สอบจำลอง MEP', sec: 900, per: { mep: 12, en: 3 } },
    review: { name: 'สอบทบทวนข้อที่เคยผิด', sec: 600, n: 10 }
  };
  function examItems(kind, subj) {
    const { skills } = derive(); const pickSkills = sj => SP.SKILLS.filter(k => k.subj === sj && !k.practiceOnly);
    const lvl = st => clamp(levelOf(st) + (Math.random() < 0.4 ? 1 : 0), 2, 3);
    if (kind === 'review') { const r = buildReview(EXAMS.review.n); return r.length ? r : null; }
    if (kind === 'subject' || kind === 'timed') { const pool = subj ? pickSkills(subj) : SP.SKILLS.filter(k => !k.practiceOnly && k.subj !== 'mep'); const n = EXAMS[kind].n; return SP.shuffle(Math.random, pool).concat(SP.shuffle(Math.random, pool)).slice(0, n).map(k => ({ skill: k.id, seed: newSeed(), level: kind === 'timed' ? levelOf(skills[k.id]) : lvl(skills[k.id]) })); }
    const per = EXAMS[kind].per; const items = [];
    for (const sj in per) { const pool = SP.shuffle(Math.random, pickSkills(sj)); for (let i = 0; i < per[sj]; i++) { const k = pool[i % pool.length]; items.push({ skill: k.id, seed: newSeed(), level: lvl(skills[k.id]) }); } }
    return items;
  }

  // ---------------- daily plan ----------------
  function planFor(dateStr) {
    const s = load(); const holiday = s.settings.holiday; const day = new Date(dateStr + 'T12:00:00').getDay();
    const recs = recommend(); const bySubj = {}; for (const r of recs) (bySubj[SP.SK[r.skill].subj] = bySubj[SP.SK[r.skill].subj] || []).push(r);
    const core = ['ma', 'th', 'en']; const rot = ['sc', 'iq', 'gk'];
    const extra = rot[day % 3], extra2 = rot[(day + 1) % 3]; const mep = s.settings.mepOn !== false && [1, 3, 5, 6].includes(day);
    const blocks = [];
    const add = (part, subj, min) => { const r = (bySubj[subj] || [])[blocks.filter(b => b.subj === subj).length] || (bySubj[subj] || [])[0]; if (!r) return; blocks.push({ id: dateStr + ':' + blocks.length, part, subj, skill: r.skill, level: r.level, minutes: min, reason: r.reason, n: Math.max(5, Math.min(10, Math.round(min * 60 / (SP.SK[r.skill].expect + 12)))) }); };
    if (!holiday) {
      // morning 20 min: 2 short blocks; evening 30 min: 3 blocks
      add('เช้า', core[day % 3], 10); add('เช้า', extra, 10);
      add('เย็น', core[(day + 1) % 3], 10); add('เย็น', core[(day + 2) % 3], 10); add('เย็น', mep ? 'mep' : extra2, 10);
    } else {
      const total = clamp(s.settings.holidayMinutes || 110, 90, 130); const nb = Math.round(total / 12);
      const order = ['ma', 'th', 'en', extra, 'ma', 'th', 'en', 'iq', mep ? 'mep' : extra2, 'gk', 'sc', 'ma'];
      for (let i = 0; i < nb; i++) add(i < nb / 3 ? 'เช้า' : i < 2 * nb / 3 ? 'บ่าย' : 'เย็น', order[i % order.length], 12);
    }
    const done = new Set(s.sessions.filter(x => x.planBlock && localDate(x.start) === dateStr && x.complete).map(x => x.planBlock));
    blocks.forEach(b => b.done = done.has(b.id));
    return { date: dateStr, holiday, blocks, minutes: blocks.reduce((a, b) => a + b.minutes, 0), breaks: holiday ? 'พัก 10 นาทีทุก ๆ 2 ช่วง (ประมาณทุก 25 นาที)' : 'พักสั้น ๆ 2–3 นาทีระหว่างช่วง' };
  }
  function weekPlan() { const out = []; const t = new Date(); for (let i = 0; i < 7; i++) { const d = new Date(t.getFullYear(), t.getMonth(), t.getDate() + i); out.push(planFor(localDate(d.getTime()))); } return out; }

  // ---------------- fatigue / pattern in-session ----------------
  function fatigueCheck(sessionAttempts) {
    const n = sessionAttempts.length; if (n < 10) return null;
    const first = sessionAttempts.slice(0, 5), lastN = sessionAttempts.slice(-5);
    const acc = xs => xs.filter(x => x.correct).length / xs.length; const tm = xs => xs.reduce((a, b) => a + b.ms / (b.expect * 1000), 0) / xs.length;
    if (acc(lastN) <= acc(first) - 0.4 && tm(lastN) > tm(first) * 1.3) return 'ช่วงหลังตอบถูกน้อยลงและใช้เวลานานขึ้น อาจเริ่มเหนื่อย';
    if (lastN.filter(x => x.pattern === 'fast-wrong').length >= 3) return 'ช่วงหลังตอบเร็วแต่ผิดหลายข้อ อาจเริ่มไม่มีสมาธิ';
    return null;
  }

  // ---------------- analytics ----------------
  function dims(attempts, skillsState) {
    const graded = attempts.filter(a => a.mode !== 'speak' && !(SP.SK[a.skill] || {}).practiceOnly);
    const n = graded.length; const c = graded.filter(a => a.correct).length;
    const corr = graded.filter(a => a.correct); const fast = corr.filter(a => a.ms <= (a.expect || 20) * 1000).length;
    const reason = graded.filter(a => (SP.SK[a.skill].tags || []).includes('reason'));
    const sks = Array.from(new Set(graded.map(a => a.skill)));
    const know = sks.length ? sks.reduce((t, k) => t + skillsState[k].p, 0) / sks.length : null;
    let dn = 0, dc = 0; sks.forEach(k => { dn += skillsState[k].delayedN; dc += skillsState[k].delayedC; });
    const pct = (a, b) => (b ? Math.round(100 * a / b) : null);
    return { n, correct: c, knowledge: know === null ? null : Math.round(know * 100), accuracy: pct(c, n), speed: pct(fast, corr.length), reasoning: pct(reason.filter(a => a.correct).length, reason.length), retention: pct(dc, dn), retentionN: dn };
  }
  function range(days) { const end = Date.now(); const t = new Date(); const start = new Date(t.getFullYear(), t.getMonth(), t.getDate() - (days - 1)).getTime(); return [start, end]; }
  function report(days) {
    const { skills, attempts } = derive(); const s = load(); const [a0, a1] = range(days);
    const att = attempts.filter(a => a.ts >= a0 && a.ts <= a1);
    const sess = s.sessions.filter(x => x.start >= a0);
    const minutes = Math.round(sess.reduce((t, x) => t + Math.max(0, (x.end || x.start) - x.start), 0) / 60000);
    const bySubj = {}; for (const sj of SP.SUBJECTS) { const as = att.filter(a => SP.SK[a.skill] && SP.SK[a.skill].subj === sj.id); bySubj[sj.id] = dims(as, skills); }
    const overall = dims(att, skills);
    const perSkill = SP.SKILLS.map(k => { const as = att.filter(a => a.skill === k.id && a.mode !== 'speak'); const st = skills[k.id]; return { id: k.id, name: k.name, subj: k.subj, cat: k.cat, n: as.length, correct: as.filter(a => a.correct).length, p: st.p, stage: stageOf(st), slow: st.cCount >= 5 && st.fastC / st.cCount < 0.5, guess: st.guess, mis: st.mis, totalN: st.n }; });
    const practiced = perSkill.filter(x => x.n > 0);
    const strengths = practiced.filter(x => x.p >= 0.75 && x.correct / x.n >= 0.75).sort((a, b) => b.p - a.p).slice(0, 6);
    const weak = practiced.filter(x => x.p < 0.6 || x.correct / x.n < 0.6).sort((a, b) => a.p - b.p).slice(0, 6);
    const slow = practiced.filter(x => x.slow && x.p >= 0.6);
    const repeated = practiced.filter(x => x.n - x.correct >= 3).map(x => ({ id: x.id, name: x.name, wrong: x.n - x.correct, top: Object.entries(x.mis).sort((a, b) => b[1] - a[1])[0] })).sort((a, b) => b.wrong - a.wrong);
    const trend = []; for (let i = days - 1; i >= 0; i--) { const t = new Date(); const d0 = new Date(t.getFullYear(), t.getMonth(), t.getDate() - i).getTime(); const as = att.filter(a => a.ts >= d0 && a.ts < d0 + DAY && a.mode !== 'speak'); trend.push({ date: localDate(d0), n: as.length, acc: as.length ? Math.round(100 * as.filter(a => a.correct).length / as.length) : null }); }
    const patterns = {}; att.forEach(a => { if (a.pattern) patterns[a.pattern] = (patterns[a.pattern] || 0) + 1; });
    const exams = s.exams.filter(e => e.ts >= a0).sort((a, b) => b.ts - a.ts);
    return { days, minutes, overall, bySubj, perSkill, strengths, weak, slow, repeated, trend, patterns, exams, attempts: att, sessions: sess };
  }

  // ---------------- parent guidance ----------------
  const TIPS = {
    'ma.count': ['ใช้ของจริง เช่น ช้อน ลูกบอล ให้ลูกหยิบทีละชิ้นพร้อมนับออกเสียง', 'ฝึกนับแบบ "แตะแล้วนับ" ไม่ข้าม ไม่ซ้ำ', '"ในจานมีส้มกี่ลูก ลองนับให้แม่ฟังหน่อย"'],
    'ma.add': ['ใช้สิ่งของจริง เช่น ลูกอมหรือดินสอ รวมสองกองแล้วนับ', 'สอนนับต่อจากจำนวนที่มากกว่า แทนการนับใหม่ตั้งแต่ 1', '"ถ้าแม่มีลูกอม 3 เม็ด แล้วให้หนูอีก 2 เม็ด หนูจะมีทั้งหมดกี่เม็ดนะ?"'],
    'ma.sub': ['เล่น "หยิบออก": วางของ 8 ชิ้น หยิบออก 3 ชิ้น แล้วถามว่าเหลือเท่าไร', 'ให้ตรวจคำตอบด้วยการบวกกลับ', '"มีไข่ 6 ฟอง แม่ใช้ทำกับข้าว 2 ฟอง เหลือกี่ฟอง?"'],
    'ma.word': ['อ่านโจทย์ให้ฟังช้า ๆ แล้วให้ลูกเล่าโจทย์ด้วยคำพูดของตัวเอง', 'ให้วาดรูปแทนสิ่งของในโจทย์ก่อนคิด', '"เรื่องนี้ของเพิ่มขึ้นหรือลดลง?"'],
    'ma.time': ['ชี้เข็มนาฬิกาจริงในบ้านตอนทำกิจวัตร เช่น "ตอนนี้ 7 โมงตรง ได้เวลากินข้าว"', 'แยกเข็มสั้น (ชั่วโมง) และเข็มยาว (นาที) ด้วยสี', '"เข็มสั้นชี้เลขอะไรอยู่จ๊ะ?"'],
    'ma.money': ['เล่นขายของด้วยเหรียญจริง 1, 2, 5, 10 บาท', 'ให้ลูกช่วยนับเงินทอนตอนซื้อของ', '"ขนมราคา 7 บาท เราจ่ายเหรียญอะไรได้บ้าง?"'],
    'ma.compare': ['จัดของสองกองแล้วจับคู่ทีละชิ้น กองที่เหลือคือกองที่มากกว่า', 'วาดเส้นจำนวนติดผนัง', '"ระหว่าง 12 กับ 21 อันไหนมากกว่า รู้ได้อย่างไร?"'],
    'ma': ['เชื่อมเลขกับชีวิตประจำวัน เช่น นับขั้นบันได แบ่งขนม', 'ชมความพยายามมากกว่าความเร็ว', '"หนูคิดได้อย่างไร เล่าให้แม่ฟังหน่อย"'],
    'th.cons': ['ร้องเพลง ก เอ๋ย ก ไก่ และชี้บัตรพยัญชนะ', 'เล่นหาพยัญชนะจากป้ายในชีวิตจริง', '"คำว่า ปลา ขึ้นต้นด้วยตัวอะไรนะ?"'],
    'th.vowel': ['ลากเสียงสระยาว ๆ ด้วยกัน เช่น "มา-า-า"', 'ทำบัตรสระแล้วเปลี่ยนพยัญชนะ เช่น กา มา ตา', '"ตา กับ ตี ต่างกันตรงไหน?"'],
    'th.final': ['สอนทีละมาตรา เริ่มจาก แม่กง แม่กม แม่กน', 'ให้หาคำที่ลงท้ายเสียงเดียวกันในบ้าน', '"ลิง ช้าง ยุง ลงท้ายด้วยตัวอะไรเหมือนกัน?"'],
    'th.read': ['อ่านนิทานภาพสั้น ๆ ด้วยกันวันละ 10 นาที', 'ให้ลูกชี้คำขณะที่พ่อแม่อ่าน', '"คำนี้อ่านว่าอะไร ลองสะกดให้ฟังหน่อย"'],
    'th.comp': ['อ่านเรื่องสั้นแล้วถามว่า ใคร ทำอะไร ที่ไหน', 'ให้ลูกเล่าเรื่องซ้ำด้วยคำพูดตัวเอง', '"ในเรื่องนี้ ใครเป็นคนพาไปสวนสัตว์?"'],
    'th': ['อ่านออกเสียงร่วมกันทุกวัน ให้ลูกได้ยินคำที่ถูกต้อง', 'ไม่ต้องรีบแก้ทุกคำ ชมเมื่ออ่านได้', '"วันนี้หนูอ่านคำไหนได้ใหม่บ้าง?"'],
    'en.sound': ['เล่นเกม "I spy something that begins with /b/"', 'เน้นเสียงตัวอักษร ไม่ใช่ชื่อตัวอักษร (บ๊ะ ไม่ใช่ บี)', '"ball ขึ้นต้นด้วยเสียงอะไร?"'],
    'en.cvc': ['เขียนคำ 3 ตัวอักษรบนกระดาษ ให้ลูกออกเสียงทีละตัวแล้วรวม', 'ใช้ภาพประกอบ cat, dog, pig', '"c-a-t รวมกันอ่านว่าอะไร?"'],
    'en.vocab': ['ติดป้ายคำภาษาอังกฤษบนสิ่งของในบ้าน', 'ฝึกวันละ 3–5 คำ แล้วทบทวนคำเก่า', '"What color is your shirt?"'],
    'en': ['ฟังเพลงหรือนิทานภาษาอังกฤษสั้น ๆ วันละ 10 นาที', 'ชมเมื่อลูกกล้าพูด แม้จะยังไม่ถูกทั้งหมด', '"How do you say แมว in English?"'],
    'sc': ['สังเกตธรรมชาติรอบบ้าน เช่น ต้นไม้ มด ฝนตก แล้วตั้งคำถาม', 'ทดลองง่าย ๆ เช่น อะไรลอยน้ำ อะไรจม', '"หนูคิดว่าถ้าไม่รดน้ำต้นไม้จะเกิดอะไรขึ้น?"'],
    'iq': ['เล่นต่อแบบรูปด้วยลูกปัดหรือบล็อก', 'เล่นหาของที่ไม่เข้าพวก', '"อันไหนไม่เหมือนเพื่อน เพราะอะไร?"'],
    'gk': ['พูดคุยเรื่องอาชีพและสถานที่ระหว่างเดินทาง', 'สอนเบอร์ฉุกเฉิน 191, 199, 1669 ผ่านบทบาทสมมติ', '"ถ้าหลงทางในห้าง หนูจะทำอย่างไร?"'],
    'mep': ['ใช้คำสั่งภาษาอังกฤษสั้น ๆ ในบ้าน เช่น "Wash your hands."', 'ถามตอบง่าย ๆ เป็นภาษาอังกฤษตอนกินข้าว', '"What do you want to eat?"']
  };
  function tipsFor(skillId) { const sk = SP.SK[skillId]; const t = TIPS[skillId] || TIPS[sk.subj]; return { teach: t[0], activity: t[1], ask: t[2] }; }
  function insight(rep) {
    const { skills } = derive(); const facts = [], hyp = [], recs = [];
    const o = rep.overall;
    if (o.n) facts.push('ทำแบบฝึกหัด ' + o.n + ' ข้อ ตอบถูก ' + o.correct + ' ข้อ (' + o.accuracy + '%) ใช้เวลาเรียนรวมประมาณ ' + rep.minutes + ' นาที');
    else facts.push('ยังไม่มีข้อมูลการทำแบบฝึกหัดในช่วงนี้');
    rep.strengths.forEach(x => facts.push('ทำได้ดี: ' + x.name + ' (ถูก ' + x.correct + '/' + x.n + ')'));
    rep.weak.forEach(x => facts.push('ยังต้องฝึก: ' + x.name + ' (ถูก ' + x.correct + '/' + x.n + ')'));
    rep.slow.forEach(x => facts.push('ตอบถูกแต่ใช้เวลานานกว่าเกณฑ์: ' + x.name));
    rep.repeated.forEach(x => facts.push('ผิดซ้ำ ' + x.wrong + ' ครั้ง: ' + x.name + (x.top ? ' (ลักษณะที่พบบ่อย: ' + x.top[0] + ')' : '')));
    const p = rep.patterns;
    if ((p['fast-wrong'] || 0) >= 5 && (p['fast-wrong'] || 0) > (p['slow-wrong'] || 0)) hyp.push('ความผิดพลาดส่วนมากเกิดตอนตอบเร็ว อาจเป็นเพราะรีบหรือเดา ไม่ได้แปลว่าไม่เข้าใจเสมอไป ลองชวนให้อ่านโจทย์ให้จบก่อนตอบ');
    if ((p['slow-correct'] || 0) >= 5) hyp.push('มีหลายข้อที่ใช้เวลานานแต่ตอบถูก แสดงว่าคิดอย่างรอบคอบ ควรฝึกความคล่องโดยไม่กดดันเรื่องเวลา');
    if ((p['slow-wrong'] || 0) >= 5) hyp.push('มีข้อที่ใช้เวลานานและยังตอบผิด อาจยังไม่เข้าใจหลักการ หรืออาจลังเล/เหนื่อย ควรสอนด้วยของจริงในบรรยากาศสบาย ๆ');
    if (rep.perSkill.some(x => x.guess >= 2)) hyp.push('บางทักษะมีคำตอบที่ถูกแต่เร็วผิดปกติ อาจเป็นการเดา ระบบจะให้ทดสอบซ้ำเพื่อยืนยัน');
    if (!hyp.length && o.n) hyp.push('ข้อมูลยังไม่พอจะสรุปรูปแบบการเรียนรู้ที่ชัดเจน ควรสังเกตต่ออีกระยะ');
    const focus = (rep.weak.length ? rep.weak : rep.perSkill.filter(x => x.totalN > 0).sort((a, b) => a.p - b.p)).slice(0, 3);
    focus.forEach(x => { const t = tipsFor(x.id); recs.push({ skill: x.id, name: x.name, finding: (x.n ? 'ถูก ' + x.correct + '/' + x.n + ' ข้อในช่วงนี้' : 'ความเข้าใจโดยรวม ' + Math.round(skills[x.id].p * 100) + '%') + (x.slow ? ' และยังใช้เวลานาน' : ''), ...t }); });
    rep.slow.slice(0, 2).forEach(x => { if (!recs.find(r => r.skill === x.id)) { const t = tipsFor(x.id); recs.push({ skill: x.id, name: x.name, finding: 'ตอบถูกแต่ใช้เวลานาน', teach: t.teach, activity: t.activity + ' — ไม่ควรเร่งให้ตอบทันที', ask: t.ask }); } });
    return { facts, hyp, recs, note: 'ข้อมูลนี้มาจากการทำแบบฝึกหัดในแอปเท่านั้น ใช้เพื่อช่วยวางแผนการสอน ไม่ใช่การวินิจฉัยทางการแพทย์หรือพัฒนาการ หากกังวลเรื่องพัฒนาการ ควรปรึกษาครูหรือผู้เชี่ยวชาญ' };
  }

  // ---------------- initial assessment ----------------
  const ASSESS = ['th.cons', 'th.vowel', 'th.read', 'th.ant', 'en.alpha', 'en.sound', 'en.cvc', 'en.vocab', 'ma.count', 'ma.compare', 'ma.add', 'ma.sub', 'ma.shape', 'sc.living', 'sc.body', 'sc.animal', 'iq.pattern', 'iq.odd', 'iq.spatial', 'gk.job', 'gk.safety', 'gk.manners'];
  function assessmentItems() { return ASSESS.map(id => ({ skill: id, seed: newSeed(), level: 1, adaptiveUp: true })); }

  // ---------------- rewards ----------------
  function rewards() {
    const { attempts, skills } = derive(); const s = load();
    const stars = attempts.filter(a => a.correct).length + s.sessions.filter(x => x.complete).length * 3;
    const days = Array.from(new Set(attempts.map(a => localDate(a.ts)))).sort();
    let streak = 0; { let d = new Date(); for (;;) { const k = localDate(d.getTime()); if (days.includes(k)) { streak++; d.setDate(d.getDate() - 1); } else break; } }
    const mastered = Object.values(skills).filter(x => x.p >= 0.75).length;
    const B = [['first', 'ก้าวแรก', 'ทำแบบฝึกหัดข้อแรก', attempts.length >= 1], ['ten', 'นักฝึกหัด', 'ทำครบ 50 ข้อ', attempts.length >= 50], ['hundred', 'ยอดนักเรียน', 'ทำครบ 300 ข้อ', attempts.length >= 300], ['streak3', 'ขยัน 3 วัน', 'เรียน 3 วันติดกัน', streak >= 3], ['streak7', 'ขยันทั้งสัปดาห์', 'เรียน 7 วันติดกัน', streak >= 7], ['master5', 'เข้าใจแล้ว 5 เรื่อง', 'เข้าใจดี 5 ทักษะ', mastered >= 5], ['master20', 'นักปราชญ์น้อย', 'เข้าใจดี 20 ทักษะ', mastered >= 20], ['exam', 'กล้าสอบ', 'ทำข้อสอบจำลองครั้งแรก', s.exams.length >= 1], ['mep', 'English Star', 'ทำแบบฝึกหัด MEP 20 ข้อ', attempts.filter(a => (SP.SK[a.skill] || {}).subj === 'mep').length >= 20], ['review', 'ไม่ยอมแพ้', 'แก้ข้อที่เคยผิดได้ 10 ข้อ', attempts.filter(a => a.review && a.correct).length >= 10]];
    return { stars, streak, mastered, badges: B.map(b => ({ id: b[0], name: b[1], desc: b[2], got: b[3] })) };
  }

  // ---------------- sync (Claude artifact db) ----------------
  // Day documents: data/users/<uid>/day-YYYY-MM-DD = {attempts:[], sessions:[], exams:[]}; union by id. Settings: LWW.
  const Sync = { status: 'local', lastError: '', db: null, uidv: null, busy: false };
  async function syncInit() {
    try {
      if (!G.claude || !G.claude.use) { Sync.status = 'local'; return; }
      const db = await G.claude.use('db'); const user = await G.claude.use('user');
      if (!db || !user) { Sync.status = 'local'; return; }
      Sync.db = db; Sync.uidv = await user.id(); Sync.status = 'ready';
      await syncNow();
      G.addEventListener && G.addEventListener('online', () => syncNow());
    } catch (e) { Sync.status = 'local'; Sync.lastError = String(e && e.message || e); }
  }
  function unionById(a, b) { const m = new Map(); (a || []).forEach(x => m.set(x.id, x)); (b || []).forEach(x => { const o = m.get(x.id); if (!o || (x.end || x.ts || 0) > (o.end || o.ts || 0)) m.set(x.id, x); }); return Array.from(m.values()); }
  let syncTimer = null;
  function scheduleSync() { if (Sync.status !== 'ready' && Sync.status !== 'synced' && Sync.status !== 'offline') return; clearTimeout(syncTimer); syncTimer = setTimeout(syncNow, 2500); }
  async function syncNow() {
    if (!Sync.db || Sync.busy) return; Sync.busy = true;
    const s = load(); const base = 'data/users/' + Sync.uidv;
    try {
      // pull everything (list), merge
      const col = await Sync.db.collection(base).get();
      if (col.metadata && col.metadata.fromCache) throw new Error('offline');
      const remoteDays = {};
      for (const d of col.docs) { const data = d.data(); const id = d.id || (d.ref && d.ref.id) || ''; if (id === 'settings') { if ((data.updatedAt || 0) > (s.settings.updatedAt || 0)) s.settings = Object.assign({}, s.settings, data); } else if (id.startsWith('day-')) remoteDays[id.slice(4)] = data; }
      for (const day in remoteDays) { const r = remoteDays[day]; s.attempts = unionById(s.attempts, r.attempts); s.sessions = unionById(s.sessions, r.sessions); s.exams = unionById(s.exams, r.exams); }
      // push dirty days (and days remote lacks)
      const localDays = new Set(s.attempts.map(a => localDate(a.ts)).concat(s.sessions.map(x => localDate(x.start))).concat(s.exams.map(x => localDate(x.ts))));
      for (const day of localDays) {
        if (remoteDays[day] && !s.meta.dirtyDays.includes(day)) continue;
        const doc = { attempts: s.attempts.filter(a => localDate(a.ts) === day).map(a => { const c = Object.assign({}, a); delete c.pattern; return c; }), sessions: s.sessions.filter(x => localDate(x.start) === day), exams: s.exams.filter(x => localDate(x.ts) === day) };
        await Sync.db.doc(base + '/day-' + day).set(doc);
      }
      await Sync.db.doc(base + '/settings').set(Object.assign({}, s.settings));
      s.meta.dirtyDays = []; s.meta.lastSync = Date.now(); Sync.status = 'synced'; Sync.lastError = '';
      try { G.localStorage && G.localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { }
      derivedCache = null; listeners.forEach(f => { try { f('sync'); } catch (e) { } });
    } catch (e) { Sync.status = String(e && e.message) === 'offline' ? 'offline' : 'ready'; Sync.lastError = String(e && e.message || e); }
    Sync.busy = false;
  }
  onChange(k => { if (k !== 'sync') scheduleSync(); });

  // ---------------- backup ----------------
  function exportJSON() { return JSON.stringify(load()); }
  function importJSON(text, merge) {
    const obj = JSON.parse(text); if (!obj || !Array.isArray(obj.attempts)) throw new Error('ไฟล์สำรองไม่ถูกต้อง');
    if (merge) { const s = load(); s.attempts = unionById(s.attempts, obj.attempts); s.sessions = unionById(s.sessions, obj.sessions); s.exams = unionById(s.exams, obj.exams); obj.attempts.forEach(a => { const d = localDate(a.ts); if (!s.meta.dirtyDays.includes(d)) s.meta.dirtyDays.push(d); }); save(); }
    else { replaceAll(obj); const s = load(); s.meta.dirtyDays = Array.from(new Set(s.attempts.map(a => localDate(a.ts)))); save(); }
  }

  // ---------------- PIN ----------------
  async function hashPin(pin) {
    const data = 'smartprep:' + pin;
    try { const buf = await G.crypto.subtle.digest('SHA-256', new TextEncoder().encode(data)); return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join(''); }
    catch (e) { let h = 5381; for (let i = 0; i < data.length; i++) h = ((h << 5) + h + data.charCodeAt(i)) >>> 0; return 'djb2-' + h.toString(16); }
  }

  G.Engine = { makeQuestion, checkAnswer, newSeed, load, save, onChange, recordAttempt, recordSession, recordExam, derive, levelOf, stageOf, STAGE, recommend, buildPractice, buildReview, EXAMS, examItems, planFor, weekPlan, fatigueCheck, dims, report, insight, tipsFor, assessmentItems, rewards, Sync, syncInit, syncNow, exportJSON, importJSON, hashPin, localDate, uid, patternOf, storageOK: () => storageOK, replaceAll, blank };
})(typeof window !== 'undefined' ? window : globalThis);
