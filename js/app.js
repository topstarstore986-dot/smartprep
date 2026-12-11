/* SMART PREP P.1 + MEP — User interface: Student Mode, Smart Teacher, Exam room, Parent Mode. */
{
  const E = window.Engine, SP = window.SP;
  const $ = s => document.querySelector(s);
  const app = $('#app');
  const esc = SP.esc;
  const S = () => E.load();
  const ui = { view: 'home', parentOK: false, ptab: 'dash', run: null, lessonSkill: null, lessonSubj: null, practiceSubj: null, rdays: 7, examResult: null };
  const TEACHER = 'ครูใบเตย';
  const ICON = {
    spk: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M16 9a4 4 0 0 1 0 6"/><path d="M18.5 6.5a8 8 0 0 1 0 11"/></svg>',
    mute: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M17 9l5 6M22 9l-5 6"/></svg>'
  };
  // Original teacher character (inline SVG)
  const teacherSVG = (mood) => '<svg class="tch" viewBox="0 0 120 140" role="img" aria-label="' + TEACHER + '"><ellipse cx="60" cy="136" rx="40" ry="4" fill="rgba(0,0,0,.12)"/><path d="M22 136c0-30 16-46 38-46s38 16 38 46z" fill="#2350d8"/><path d="M48 92l12 16 12-16" fill="#fff"/><circle cx="60" cy="56" r="34" fill="#3a2a22"/><circle cx="60" cy="60" r="27" fill="#f6d3b3"/><path d="M33 52c4-18 18-24 27-24s25 6 28 26c-10-8-22-12-28-12s-17 3-27 10z" fill="#3a2a22"/><circle cx="50" cy="60" r="3.4" fill="#152042"/><circle cx="70" cy="60" r="3.4" fill="#152042"/><circle cx="44" cy="69" r="4" fill="#ffb3a7" opacity=".7"/><circle cx="76" cy="69" r="4" fill="#ffb3a7" opacity=".7"/>' + (mood === 'think' ? '<path d="M53 74h14" stroke="#b5483f" stroke-width="3" stroke-linecap="round"/>' : '<path d="M51 72q9 8 18 0" stroke="#b5483f" stroke-width="3" fill="none" stroke-linecap="round"/>') + '<path d="M84 38l6-6 3 8z" fill="#ffc93c"/><circle cx="86" cy="36" r="4" fill="#ffc93c"/></svg>';
  const subjOf = id => SP.SUBJECTS.find(s => s.id === id);
  const PRAISE = ['เก่งมากเลย!', 'ถูกต้องค่ะ เยี่ยมมาก!', 'เก่งมากเลยที่หนูลองคิดเอง', 'ยอดเยี่ยม! หนูตั้งใจมาก', 'ถูกแล้ว! คิดได้ดีมากค่ะ', 'สุดยอดเลย!'];
  const RETRY = ['ไม่เป็นไรนะ ลองคิดอีกนิด ครูจะช่วยหนูเอง', 'หนูเกือบได้แล้ว ลองดูตรงนี้อีกครั้งนะ', 'ไม่เป็นไรนะคะ ค่อย ๆ คิดอีกครั้ง'];
  const pick = a => a[Math.floor(Math.random() * a.length)];

  // ---------------- voice ----------------
  const Voice = {
    voices: [], claudeTts: null,
    init() {
      const synth = window.speechSynthesis; if (!synth) return;
      const load = () => { this.voices = synth.getVoices() || []; }; load(); try { synth.onvoiceschanged = load; } catch (e) { }
      if (window.claude && window.claude.use) window.claude.use('tts').then(t => { this.claudeTts = t; }).catch(() => { });
    },
    pickVoice(lang) {
      const vs = this.voices.filter(v => (v.lang || '').toLowerCase().replace('_', '-').startsWith(lang === 'th' ? 'th' : 'en-us'));
      const pref = lang === 'th' ? ['kanya', 'narisa', 'premwadee', 'achara', 'female', 'google'] : ['samantha', 'allison', 'ava', 'aria', 'jenny', 'zira', 'susan', 'female', 'google us'];
      for (const p of pref) { const v = vs.find(x => x.name.toLowerCase().includes(p)); if (v) return v; }
      return vs[0] || (lang === 'en' ? this.voices.find(v => /^en/i.test(v.lang)) : null) || null;
    },
    speak(text, lang, force) {
      if (!text) return; if (!S().settings.sound && !force) return;
      const synth = window.speechSynthesis; const v = synth && this.pickVoice(lang);
      if (synth && (v || !this.claudeTts)) {
        try { synth.cancel(); const u = new SpeechSynthesisUtterance(text); u.lang = lang === 'th' ? 'th-TH' : 'en-US'; if (v) u.voice = v; u.rate = (S().settings.rate || 0.85) * (lang === 'en' ? 0.95 : 1); u.pitch = 1.08; synth.speak(u); return; } catch (e) { }
      }
      if (this.claudeTts) this.claudeTts.speak(text.slice(0, 1900), { language: lang === 'th' ? 'th' : 'en', rate: 0.85 }).catch(() => { });
    },
    stop() { try { window.speechSynthesis && window.speechSynthesis.cancel(); } catch (e) { } try { this.claudeTts && this.claudeTts.stop(); } catch (e) { } }
  };
  const sayBtn = (text, lang, label) => text ? '<button class="say" data-act="say" data-t="' + esc(text) + '" data-l="' + (lang || 'th') + '" aria-label="' + (label || 'ฟังเสียง') + '">' + ICON.spk + '</button>' : '';

  // ---------------- helpers ----------------
  function toast(msg) { const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; document.body.appendChild(t); setTimeout(() => t.remove(), 2600); }
  function modal(html) { const m = document.createElement('div'); m.className = 'modal'; m.innerHTML = '<div class="card pop">' + html + '</div>'; document.body.appendChild(m); return m; }
  function closeModal() { document.querySelectorAll('.modal').forEach(m => m.remove()); }
  const today = () => E.localDate(Date.now());
  const fmtTime = s => { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const fmtDate = ts => new Date(ts).toLocaleString('th-TH', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  function setView(v) { ui.view = v; Voice.stop(); clearRunTimers(); render(); window.scrollTo(0, 0); }
  function updateTop() {
    const b = $('#soundBtn'); b.innerHTML = S().settings.sound ? ICON.spk : ICON.mute; b.setAttribute('aria-pressed', S().settings.sound ? 'true' : 'false');
    const n = $('#net'); const on = navigator.onLine; n.textContent = on ? (E.Sync.status === 'synced' ? 'ซิงก์แล้ว' : 'ออนไลน์') : 'ออฟไลน์'; n.classList.toggle('off', !on);
  }

  // ---------------- render router ----------------
  function render() {
    updateTop();
    const v = ui.view; const s = S();
    if (!s.profile.name && v !== 'parent') return renderWelcome();
    if (v === 'home') return renderHome();
    if (v === 'lessons') return renderLessons();
    if (v === 'lesson') return renderLesson();
    if (v === 'practice') return renderPracticeHub();
    if (v === 'exam') return renderExamHub();
    if (v === 'review') return renderReviewHub();
    if (v === 'rewards') return renderRewards();
    if (v === 'run') return renderRun();
    if (v === 'result') return renderResult();
    if (v === 'parent') return renderParent();
    renderHome();
  }

  // ---------------- welcome / onboarding ----------------
  function renderWelcome() {
    app.innerHTML = '<div class="hero"><div class="card teacher">' + teacherSVG() + '<div class="bubble">สวัสดีค่ะ ครูชื่อ' + TEACHER + ' ครูจะช่วยหนูเตรียมตัวสอบเข้า ป.1 นะคะ</div></div>' +
      '<div class="card"><h2>เริ่มต้นใช้งาน</h2><p class="muted">ให้ผู้ปกครองกรอกข้อมูลนี้ครั้งแรกครั้งเดียว</p><form id="wf"><label for="wname">ชื่อเล่นของนักเรียน</label><input id="wname" maxlength="20" required placeholder="เช่น น้องมะลิ" autocomplete="off"><label for="wpin">ตั้งรหัส PIN ผู้ปกครอง 4 หลัก (ป้องกันเด็กเปลี่ยนคะแนนหรือการตั้งค่า)</label><input id="wpin" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" required placeholder="••••" autocomplete="off"><p class="small muted">ข้อมูลการเรียนเก็บในเครื่องนี้ และซิงก์เข้าบัญชีของคุณเมื่อเปิดผ่าน Claude และออนไลน์ ไม่มีโฆษณา</p><button class="btn sun" type="submit">บันทึกและเริ่ม</button></form></div></div>';
    $('#wf').addEventListener('submit', async e => { e.preventDefault(); const name = $('#wname').value.trim(); const pin = $('#wpin').value.trim(); if (!/^\d{4}$/.test(pin)) { toast('PIN ต้องเป็นตัวเลข 4 หลัก'); return; } const s = S(); s.profile.name = name; s.settings.pinHash = await E.hashPin(pin); s.settings.updatedAt = Date.now(); E.save(); setView('home'); });
  }

  // ---------------- home ----------------
  function renderHome() {
    const s = S(); const plan = E.planFor(today()); const rw = E.rewards(); const next = plan.blocks.find(b => !b.done);
    const greet = new Date().getHours() < 12 ? 'สวัสดีตอนเช้าค่ะ' : new Date().getHours() < 17 ? 'สวัสดีตอนบ่ายค่ะ' : 'สวัสดีตอนเย็นค่ะ';
    const msg = !s.meta.assessmentDone ? 'ก่อนเริ่มเรียน ครูขอชวน' + esc(s.profile.name) + 'เล่นเกมทายคำถามสั้น ๆ เพื่อดูว่าหนูรู้อะไรแล้วบ้างนะคะ ไม่มีถูกผิด ไม่ต้องกังวล' : next ? 'วันนี้เรามาเรียน "' + esc(SP.SK[next.skill].name) + '" กันนะคะ' : 'วันนี้หนูเรียนครบแล้ว เก่งมากเลย! พักผ่อนหรือเล่นทบทวนก็ได้นะ';
    app.innerHTML = '<div class="hero"><div class="card teacher">' + teacherSVG() + '<div><h1>' + greet + ' ' + esc(s.profile.name) + '</h1><div class="bubble">' + msg + ' ' + sayBtn(greet + ' ' + s.profile.name + ' ' + msg.replace(/<[^>]+>/g, ''), 'th') + '</div><div class="row" style="margin-top:12px">' +
      (!s.meta.assessmentDone ? '<button class="btn sun" data-act="assess">เริ่มเกมประเมิน</button>' : next ? '<button class="btn sun" data-act="planBlock" data-id="' + next.id + '">เริ่มเรียน</button>' : '<button class="btn sun" data-act="smart">ฝึกต่อแบบที่ครูแนะนำ</button>') + '</div></div></div>' +
      '<div class="card plan"><div class="row" style="justify-content:space-between"><h2 style="margin:0">ตารางเรียนวันนี้</h2><span class="pill">' + (plan.holiday ? 'ปิดเทอม' : 'วันปกติ') + ' · ' + plan.minutes + ' นาที</span></div><ul>' +
      plan.blocks.map(b => '<li class="' + (b.done ? 'done' : '') + '"><span class="t">' + b.part + '</span><span class="d"><b>' + esc(subjOf(b.subj).name) + '</b> · ' + esc(SP.SK[b.skill].name) + '<br><span class="small muted">' + b.minutes + ' นาที · ' + b.n + ' ข้อ</span></span>' + (b.done ? '<span class="ck">✓</span>' : '<button class="btn sm ghost" data-act="planBlock" data-id="' + b.id + '">เรียน</button>') + '</li>').join('') +
      '</ul><p class="small muted">' + plan.breaks + '</p></div></div>' +
      '<h2 style="margin-top:22px">เลือกกิจกรรม</h2><div class="grid g3">' +
      tile('lessons', 'บทเรียนของฉัน', 'เรียนกับครูทีละเรื่อง', '#2350d8', '📘') + tile('practice', 'แบบฝึกหัด', 'ฝึกทุกวิชา หลายระดับ', '#f07f22', '✏️') + tile('exam', 'ห้องสอบ', 'ฝึกจับเวลา สอบจำลอง', '#8e4ec6', '⏱️') +
      tile('review', 'ทบทวนบทเรียน', E.derive().wrong.length + ' ข้อที่ควรทบทวน', '#ff5e5b', '🔁') + tile('rewards', 'รางวัลและความสำเร็จ', '⭐ ' + rw.stars + ' ดาว · ' + rw.streak + ' วันติดกัน', '#d9a520', '🏅') + tile('smart', 'เริ่มเรียน (ครูแนะนำ)', 'ระบบเลือกเรื่องที่เหมาะกับหนู', '#1f9d55', '🚀') + '</div>';
  }
  const tile = (act, b, s, c, ic) => '<button class="tile" data-act="' + act + '"><i style="background:' + c + '">' + ic + '</i><b>' + b + '</b><span>' + s + '</span></button>';

  // ---------------- lessons ----------------
  function stageBadge(st) { const g = E.stageOf(st); return '<span class="stage st' + g + '">' + (g ? 'Lv.' + g : 'ใหม่') + '</span>'; }
  function renderLessons() {
    const { skills } = E.derive(); const sj = ui.lessonSubj;
    if (!sj) {
      app.innerHTML = '<button class="btn sm ghost back" data-act="home">‹ กลับ</button><h1>บทเรียนของฉัน</h1><p class="muted">เลือกวิชาที่อยากเรียน</p><div class="grid g3">' + SP.SUBJECTS.filter(x => x.id !== 'mep' || S().settings.mepOn !== false).map(x => { const ks = SP.SKILLS.filter(k => k.subj === x.id); const avg = ks.reduce((t, k) => t + skills[k.id].p, 0) / ks.length; const started = ks.filter(k => skills[k.id].n).length; return '<button class="tile subj" style="--c:' + x.color + '" data-act="lessonSubj" data-id="' + x.id + '"><b>' + x.name + '</b><span>' + ks.length + ' บทเรียน · เริ่มแล้ว ' + started + '</span><div class="bar" style="width:100%;--c:' + x.color + '"><i style="width:' + Math.round(avg * 100) + '%"></i></div></button>'; }).join('') + '</div>';
      return;
    }
    const subj = subjOf(sj); const ks = SP.SKILLS.filter(k => k.subj === sj); const cats = Array.from(new Set(ks.map(k => k.cat)));
    app.innerHTML = '<button class="btn sm ghost back" data-act="lessonSubj" data-id="">‹ ทุกวิชา</button><h1>' + subj.name + '</h1>' + cats.map(c => '<h3 style="margin-top:16px">' + esc(c) + '</h3><div class="grid g2">' + ks.filter(k => k.cat === c).map(k => { const st = skills[k.id]; return '<button class="skill" data-act="openLesson" data-id="' + k.id + '"><span style="flex:1"><b>' + esc(k.name) + '</b><div class="bar" style="--c:' + subj.color + ';margin-top:6px"><i style="width:' + Math.round(st.p * 100) + '%"></i></div></span>' + stageBadge(st) + '</button>'; }).join('') + '</div>').join('');
  }
  function renderLesson() {
    const k = SP.SK[ui.lessonSkill]; const { skills } = E.derive(); const st = skills[k.id]; const L = E.levelOf(st);
    const ex = E.makeQuestion(k.id, 12345 + L, L); const subj = subjOf(k.subj);
    const intro = 'วันนี้เราจะเรียนเรื่อง "' + k.name + '" กันนะคะ ' + 'เคล็ดลับของครูคือ ' + ex.hint;
    const exampleChoices = ex.type === 'mc' ? '<div class="choices ' + (ex.choices.some(c => c.pic) ? '' : 'txt') + '">' + ex.choices.map((c, i) => '<div class="ch ' + (i === ex.answer ? 'right' : '') + '">' + (c.pic || '') + (c.t ? '<span>' + esc(c.t) + '</span>' : '') + '</div>').join('') + '</div>' : ex.type === 'order' ? '<div class="slots">' + ex.answer.map(t => '<span class="tl">' + esc(t) + '</span>').join('') + '</div>' : ex.type === 'match' ? '<div class="seq">' + ex.pairs.map(p => '<span class="pill" style="font-size:28px">' + p[0] + ' – ' + p[1] + '</span>').join('') + '</div>' : ex.type === 'input' ? '<div class="inbox">' + ex.answer + '</div>' : '<div class="passage">' + esc(ex.phrase || '') + '</div>';
    app.innerHTML = '<button class="btn sm ghost back" data-act="lessonSubj" data-id="' + k.subj + '">‹ ' + subj.name + '</button><div class="hero"><div class="card teacher">' + teacherSVG() + '<div><span class="pill">' + esc(k.cat) + ' · ' + E.STAGE[E.stageOf(st)] + '</span><h1>' + esc(k.name) + '</h1><div class="bubble">' + esc(intro) + ' ' + sayBtn(intro, 'th') + '</div></div></div>' +
      '<div class="card"><h2>ตัวอย่างจากครู</h2>' + (ex.passage ? '<div class="passage">' + esc(ex.passage) + '</div>' : '') + '<p class="prompt" style="font-size:22px">' + esc(ex.prompt) + '</p><div class="pic">' + (ex.pic || '') + '</div>' + exampleChoices + '<h3 style="margin-top:14px">ครูคิดแบบนี้</h3><ol class="steps">' + ex.steps.map(x => '<li>' + esc(x) + '</li>').join('') + '</ol><p><b>สรุป:</b> ' + esc(ex.explain) + ' ' + sayBtn('ครูคิดแบบนี้นะคะ ' + ex.steps.join(' ') + ' สรุปว่า ' + ex.explain, ex.lang === 'en' && /^[\x00-\x7F]*$/.test(ex.explain) ? 'en' : 'th') + '</p></div></div>' +
      '<div class="row" style="margin-top:16px"><button class="btn sun" data-act="practiceSkill" data-id="' + k.id + '" data-n="6">ไปฝึกกันเลย (6 ข้อ)</button>' + [1, 2, 3].map(l => '<button class="btn sm ghost" data-act="practiceSkill" data-id="' + k.id + '" data-n="6" data-l="' + l + '">ระดับ ' + l + '</button>').join('') + '</div>';
  }

  // ---------------- practice hub ----------------
  function renderPracticeHub() {
    const recs = E.recommend().slice(0, 5);
    app.innerHTML = '<button class="btn sm ghost back" data-act="home">‹ กลับ</button><h1>แบบฝึกหัด</h1><div class="grid g2"><div class="card"><h2>ชุดฝึกที่ครูแนะนำ</h2><p class="muted">ระบบเลือกจากผลการเรียนจริงของหนู</p><ul class="small">' + recs.map(r => '<li><b>' + esc(SP.SK[r.skill].name) + '</b> — ' + esc(r.reason) + '</li>').join('') + '</ul><button class="btn sun" data-act="smart">เริ่มชุดแนะนำ (8 ข้อ)</button></div>' +
      '<div class="card"><h2>ฝึกตามวิชา</h2><div class="grid g3" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,140px),1fr))">' + SP.SUBJECTS.filter(x => x.id !== 'mep' || S().settings.mepOn !== false).map(x => '<button class="btn ghost" style="border-left:6px solid ' + x.color + '" data-act="practiceSubj" data-id="' + x.id + '">' + x.name + '</button>').join('') + '</div><p class="small muted" style="margin-top:10px">เลือกบทเรียนและระดับความยากเองได้ที่ "บทเรียนของฉัน"</p></div></div>' +
      '<div class="card" style="margin-top:14px"><h2>ฝึกพูดภาษาอังกฤษ</h2><p class="muted">ฟังเสียงครู แล้วพูดตามดัง ๆ</p><button class="btn ghost" data-act="practiceSkill" data-id="en.speak" data-n="5">ฟังและพูดตาม</button></div>';
  }
  // ---------------- exam hub ----------------
  function renderExamHub() {
    const s = S(); const hist = s.exams.slice().sort((a, b) => b.ts - a.ts).slice(0, 8);
    const wrongN = E.derive().wrong.length;
    app.innerHTML = '<button class="btn sm ghost back" data-act="home">‹ กลับ</button><h1>ห้องสอบ</h1><p class="muted">โหมดฝึกไม่มีจับเวลา ส่วนโหมดสอบมีจับเวลาและส่งอัตโนมัติเมื่อหมดเวลา</p><div class="grid g3">' +
      examTile('practice', '1. Practice Mode', 'ฝึกสบาย ๆ ไม่จับเวลา มีครูช่วย') + examTile('timed', '2. Timed Practice', '10 ข้อ ข้อละ 45 วินาที') + '<div class="tile"><b>3. Subject Test</b><span>สอบรายวิชา 10 ข้อ 10 นาที</span><div class="row">' + SP.SUBJECTS.filter(x => x.id !== 'mep').map(x => '<button class="btn sm ghost" data-act="exam" data-k="subject" data-s="' + x.id + '">' + x.name + '</button>').join('') + '</div></div>' +
      examTile('full', '4. Full Mock Exam', '30 ข้อ รวม 6 วิชา 30 นาที') + (s.settings.mepOn !== false ? examTile('mep', '5. MEP Mock Exam', '15 ข้อ ภาษาอังกฤษ 15 นาที') : '') + examTile('review', '6. Review Exam', wrongN ? 'สอบข้อที่เคยผิด (' + Math.min(10, wrongN) + ' ข้อ)' : 'ยังไม่มีข้อที่เคยผิด') + '</div>' +
      '<div class="card" style="margin-top:16px"><h2>ประวัติการสอบ</h2>' + (hist.length ? '<table class="stack"><thead><tr><th>วันที่</th><th>ชุดข้อสอบ</th><th class="n">คะแนน</th><th class="n">เวลา</th><th></th></tr></thead><tbody>' + hist.map(e => '<tr><td>' + fmtDate(e.ts) + '</td><td>' + esc(e.name) + (e.auto ? ' <span class="pill">หมดเวลา</span>' : '') + '</td><td class="n">' + e.score + '/' + e.total + '</td><td class="n">' + fmtTime(e.durationSec) + '</td><td><button class="btn sm ghost" data-act="showExam" data-id="' + e.id + '">ดูผล</button></td></tr>').join('') + '</tbody></table>' : '<p class="muted">ยังไม่เคยสอบ ลองเริ่มจาก Timed Practice ก็ได้นะ</p>') + '</div>';
  }
  const examTile = (k, b, s) => '<button class="tile" data-act="exam" data-k="' + k + '"><b>' + b + '</b><span>' + s + '</span></button>';
  // ---------------- review hub ----------------
  function renderReviewHub() {
    const { wrong, skills } = E.derive(); const now = Date.now();
    const due = SP.SKILLS.filter(k => skills[k.id].n && skills[k.id].due && skills[k.id].due <= now && skills[k.id].p >= 0.6);
    app.innerHTML = '<button class="btn sm ghost back" data-act="home">‹ กลับ</button><h1>ทบทวนบทเรียน</h1><div class="grid g2"><div class="card"><h2>ข้อที่เคยตอบผิด</h2><p><b style="font-size:34px;font-family:Mitr">' + wrong.length + '</b> ข้อ</p><p class="muted">ฝึกข้อเดิมอีกครั้งพร้อมครูช่วยอธิบาย เมื่อทำถูกแล้วจะออกจากรายการ</p><button class="btn coral" data-act="reviewWrong" ' + (wrong.length ? '' : 'disabled') + '>ทบทวนข้อที่ผิด</button></div>' +
      '<div class="card"><h2>ถึงรอบทบทวนความจำ</h2><p class="muted">เรื่องที่เรียนผ่านแล้ว ระบบจะชวนกลับมาทบทวนตามเวลา (1, 2, 4, 7, 14, 30 วัน)</p>' + (due.length ? '<ul>' + due.slice(0, 6).map(k => '<li>' + esc(k.name) + '</li>').join('') + '</ul><button class="btn sun" data-act="reviewDue">ทบทวนความจำ</button>' : '<p>ยังไม่มีเรื่องที่ถึงรอบทบทวน</p>') + '</div></div>';
  }
  // ---------------- rewards ----------------
  function renderRewards() {
    const rw = E.rewards();
    app.innerHTML = '<button class="btn sm ghost back" data-act="home">‹ กลับ</button><h1>รางวัลและความสำเร็จ</h1><div class="kpis"><div class="card kpi"><b>⭐ ' + rw.stars + '</b><span>ดาวที่สะสม</span></div><div class="card kpi"><b>' + rw.streak + '</b><span>วันที่เรียนติดกัน</span></div><div class="card kpi"><b>' + rw.mastered + '</b><span>เรื่องที่เข้าใจดีแล้ว</span></div></div><h2 style="margin-top:18px">เหรียญรางวัล</h2><div class="grid g2">' + rw.badges.map(b => '<div class="badge ' + (b.got ? '' : 'no') + '"><span class="md">' + (b.got ? '🏅' : '🔒') + '</span><span><b>' + b.name + '</b><br><span class="small muted">' + b.desc + '</span></span></div>').join('') + '</div><p class="muted small" style="margin-top:12px">รางวัลมาจากความพยายามของหนูเอง ไม่มีการเปรียบเทียบกับคนอื่น</p>';
  }

  // =====================================================================
  //                         RUNNER (practice / exam / assessment)
  // =====================================================================
  let timers = [];
  function clearRunTimers() { timers.forEach(t => clearTimeout(t) || clearInterval(t)); timers = []; }
  const RUN_KEY = 'smartprep.run';
  function persistRun() { try { if (ui.run && (ui.run.kind === 'exam' || ui.run.kind === 'timed')) localStorage.setItem(RUN_KEY, JSON.stringify(Object.assign({}, ui.run, { q: null }))); } catch (e) { } }
  function clearPersistRun() { try { localStorage.removeItem(RUN_KEY); } catch (e) { } }
  function startRun(cfg) {
    // cfg: {kind:'practice'|'assess'|'exam'|'timed', title, items, planBlock, examKind, sec, perQ}
    const run = Object.assign({ i: 0, results: [], sessionAtt: [], start: Date.now(), sessionId: E.uid(), answers: [] }, cfg);
    if (run.kind === 'exam') run.deadline = Date.now() + run.sec * 1000;
    ui.run = run; E.recordSession({ id: run.sessionId, start: run.start, end: run.start, mode: run.kind, title: run.title, planBlock: run.planBlock || null, n: 0, correct: 0, complete: false });
    persistRun(); ui.view = 'run'; loadQuestion(); render(); window.scrollTo(0, 0);
  }
  function loadQuestion() {
    const run = ui.run; const it = run.items[run.i];
    run.q = E.makeQuestion(it.skill, it.seed, it.level); run.tries = 0; run.hint = false; run.phase = 'answer'; run.qStart = Date.now(); run.sel = null; run.input = ''; run.order = []; run.matchSel = null; run.matchDone = []; run.matchBad = 0; run.tutor = null; run.nudged = 0; run.aiText = null;
    if (run.kind === 'exam' && run.answers[run.i]) { run.sel = run.answers[run.i].given; }
  }
  function currentSay(q) { return q.say ? q.say : null; }
  function renderRun() {
    const run = ui.run; if (!run) return setView('home'); const q = run.q; clearRunTimers();
    const total = run.items.length; const exam = run.kind === 'exam' || run.kind === 'timed';
    let top = '<div class="qtop"><button class="btn sm ghost" data-act="quitRun">‹ ออก</button><div class="bar"><i style="width:' + Math.round(100 * run.i / total) + '%"></i></div><span class="pill">ข้อ ' + (run.i + 1) + '/' + total + '</span>' + (exam ? '<span class="timer" id="timer">--:--</span>' : '') + '</div>';
    const say = currentSay(q);
    let body = '<div class="qcard pop">' + (run.kind === 'assess' ? '<p class="small muted" style="margin:0 0 6px">เกมประเมินความรู้ · ทำเท่าที่ทำได้ ไม่ต้องกังวลนะ</p>' : '') + (run.items[run.i].why && run.kind === 'practice' ? '<p class="small muted" style="margin:0 0 6px">ทำไมข้อนี้: ' + esc(run.items[run.i].why) + '</p>' : '') +
      (q.passage ? '<div class="passage">' + esc(q.passage) + '</div>' : '') +
      '<div class="prompt">' + (say ? sayBtn(say[0], say[1], 'ฟังโจทย์') : '') + '<span>' + esc(q.prompt) + '</span></div><div class="pic">' + (q.pic || '') + '</div>' + renderAnswerArea(q, run) + '</div>';
    body += renderTutor(run);
    app.innerHTML = top + body;
    // timers
    if (run.kind === 'exam') { const tick = () => { const left = (run.deadline - Date.now()) / 1000; const el = $('#timer'); if (el) { el.textContent = fmtTime(left); el.classList.toggle('warn', left <= 60); } if (left <= 0) { finishExam(true); return; } if (!run.warned5 && left <= 300 && run.sec > 300) { run.warned5 = true; toast('เหลือเวลา 5 นาทีค่ะ'); } if (!run.warned1 && left <= 60) { run.warned1 = true; toast('เหลือเวลา 1 นาทีค่ะ ค่อย ๆ ทำนะ'); } }; tick(); timers.push(setInterval(tick, 500)); }
    if (run.kind === 'timed') { const tick = () => { const left = (run.qStart + run.perQ * 1000 - Date.now()) / 1000; const el = $('#timer'); if (el) { el.textContent = fmtTime(left); el.classList.toggle('warn', left <= 10); } if (left <= 0 && ui.run === run) { clearRunTimers(); submitExamAnswer(null, true); } }; tick(); timers.push(setInterval(tick, 300)); }
    if (run.kind === 'practice' && run.phase === 'answer') {
      const ex = q.expect * 1000; const el0 = Date.now() - run.qStart;
      if (run.nudged < 1) timers.push(setTimeout(() => { if (ui.run === run && run.phase === 'answer') { run.nudged = 1; showNudge('ลองคิดอีกนิดนะ หนูทำได้', false); } }, Math.max(1000, ex * 2 - el0)));
      if (run.nudged < 2) timers.push(setTimeout(() => { if (ui.run === run && run.phase === 'answer') { run.nudged = 2; showNudge('ถ้ายังนึกไม่ออก ครูมีคำใบ้ให้ค่ะ', true); } }, Math.max(2000, ex * 3.5 - el0)));
    }
    if (say && run.phase === 'answer' && !run.spoke) { run.spoke = true; setTimeout(() => Voice.speak(say[0], say[1]), 250); }
  }
  function showNudge(text, withHint) {
    const run = ui.run; if (!run || run.tutor) return; const box = document.createElement('div'); box.className = 'tutor nudge pop';
    box.innerHTML = teacherSVG('think') + '<div class="msg"><b>' + TEACHER + ':</b> ' + esc(text) + (withHint ? '<div style="margin-top:8px"><button class="btn sm sun" data-act="hint">ดูคำใบ้</button></div>' : '') + '</div>';
    const old = document.querySelector('.nudge'); if (old) old.remove(); app.appendChild(box); Voice.speak(text, 'th');
  }
  function renderAnswerArea(q, run) {
    const locked = run.phase !== 'answer'; const exam = run.kind === 'exam' || run.kind === 'timed';
    if (q.type === 'mc' || q.type === 'tf') {
      const hasPic = q.choices.some(c => c.pic);
      return '<div class="choices ' + (hasPic ? '' : 'txt') + '">' + q.choices.map((c, i) => {
        let cls = ''; if (exam && run.sel === i) cls = 'sel';
        if (!exam && (run.disabled || []).includes(i)) cls = 'wrong';
        if (locked && !exam && i === q.answer) cls = 'right';
        const cSay = c.say || (q.lang === 'en' || /^[\x00-\x7F]+$/.test(c.t || '') && (c.t || '').length > 1 && SP.SK[q.skill].subj !== 'ma' ? c.t : '');
        return '<div class="ch ' + cls + '" role="button" tabindex="0" data-act="choose" data-i="' + i + '" aria-label="ตัวเลือก ' + (i + 1) + ' ' + esc(c.t || '') + '">' + (c.pic || '') + (c.t ? '<span>' + esc(c.t) + '</span>' : '') + (cSay ? '<button class="sp" data-act="say" data-t="' + esc(cSay) + '" data-l="en" aria-label="ฟังตัวเลือก">' + ICON.spk + '</button>' : '') + '</div>';
      }).join('') + '</div>' + (exam ? examNav(run) : '');
    }
    if (q.type === 'input') {
      return '<div class="inbox" id="inbox">' + (esc(run.input) || '<span class="muted">?</span>') + '</div><div class="keypad">' + [1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => '<button data-act="key" data-k="' + n + '">' + n + '</button>').join('') + '<button data-act="key" data-k="del" aria-label="ลบ">⌫</button><button data-act="key" data-k="0">0</button><button data-act="key" data-k="ok" style="background:var(--ok);color:#fff" aria-label="ตรวจคำตอบ">✓</button></div>' + (exam ? examNav(run, true) : '');
    }
    if (q.type === 'order') {
      const used = run.order; return '<div class="slots">' + (used.length ? used.map((ti, k) => '<button class="tl" data-act="unorder" data-k="' + k + '">' + esc(q.tiles[ti]) + '</button>').join(q.join === ' ' ? ' ' : '') : '<span class="muted">แตะคำด้านล่างเรียงตามลำดับ</span>') + '</div><div class="tiles">' + q.tiles.map((t, i) => '<button class="tl ' + (used.includes(i) ? 'used' : '') + '" data-act="order" data-i="' + i + '">' + esc(t) + '</button>').join('') + '</div><div class="row" style="justify-content:center;margin-top:14px"><button class="btn sm ghost" data-act="orderClear">เริ่มใหม่</button><button class="btn ok" data-act="orderCheck" ' + (used.length === q.tiles.length ? '' : 'disabled') + '>ตรวจคำตอบ</button></div>' + (exam ? examNav(run, true) : '');
    }
    if (q.type === 'match') {
      if (!run.rightOrder) run.rightOrder = SP.shuffle(Math.random, q.pairs.map((_, i) => i));
      return '<div class="match"><div class="col">' + q.pairs.map((p, i) => '<button class="mt ' + (run.matchDone.includes(i) ? 'done' : run.matchSel === i ? 'sel' : '') + '" data-act="mL" data-i="' + i + '">' + esc(p[0]) + '</button>').join('') + '</div><div class="col">' + run.rightOrder.map(i => '<button class="mt ' + (run.matchDone.includes(i) ? 'done' : '') + '" data-act="mR" data-i="' + i + '">' + esc(q.pairs[i][1]) + '</button>').join('') + '</div></div>';
    }
    if (q.type === 'speak') {
      return '<div class="passage" style="font-size:28px;font-family:Mitr;text-align:center">' + esc(q.phrase) + '</div><p class="muted" style="text-align:center">' + esc(q.meaning) + '</p><div class="row" style="justify-content:center"><button class="btn sun" data-act="say" data-t="' + esc(q.phrase) + '" data-l="en">ฟังครูพูด</button><button class="btn ok" data-act="spoke">หนูพูดตามแล้ว</button></div><p class="small muted" style="text-align:center">ให้ผู้ปกครองช่วยฟังว่าออกเสียงชัดไหม (ฝึกพูด ไม่นับคะแนน)</p>';
    }
    return '';
  }
  const examNav = (run, noNext) => '<div class="row" style="justify-content:space-between;margin-top:14px">' + (run.kind === 'exam' && run.i > 0 ? '<button class="btn sm ghost" data-act="examPrev">‹ ข้อก่อน</button>' : '<span></span>') + (noNext ? '' : '<button class="btn ' + (run.sel !== null && run.sel !== undefined ? 'sun' : 'ghost') + '" data-act="examNext">' + (run.i === run.items.length - 1 ? 'ส่งข้อสอบ' : 'ข้อต่อไป ›') + '</button>') + '</div>';

  function renderTutor(run) {
    const t = run.tutor; if (!t) return '';
    const q = run.q; let inner = '<b>' + TEACHER + ':</b> ' + esc(t.msg);
    if (t.hint) inner += '<p style="margin:6px 0 0"><b>คำใบ้:</b> ' + esc(q.hint) + '</p>';
    if (t.explain) {
      const ansText = q.type === 'mc' ? (q.choices[q.answer].t || '') + (q.choices[q.answer].pic ? ' (ภาพที่มีกรอบสีเขียว)' : '') : q.type === 'order' ? q.answer.join(q.join) : q.type === 'input' ? String(q.answer) : '';
      inner += (ansText ? '<p style="margin:8px 0 0"><b>คำตอบที่ถูก:</b> ' + esc(ansText) + '</p>' : '') + '<p style="margin:6px 0 0"><b>ทำไม:</b> ' + esc(q.explain) + '</p><b>ทีละขั้น:</b><ol class="steps">' + q.steps.map(s => '<li>' + esc(s) + '</li>').join('') + '</ol>';
      if (t.alt) inner += '<p class="hyp"><b>ลองคิดอีกแบบ:</b> ' + esc(q.alt) + '</p>';
      if (t.mis) inner += '<p class="small muted">สิ่งที่อาจทำให้สับสน: ' + esc(t.mis) + '</p>';
      if (run.aiText) inner += '<p class="fact" id="aiText">' + esc(run.aiText) + '</p>';
    }
    let btns = '';
    if (t.next) btns = '<div class="row" style="margin-top:10px">' + (t.similar ? '<button class="btn sun" data-act="similar">ลองข้อคล้ายกัน</button>' : '') + '<button class="btn ' + (t.similar ? 'ghost' : 'sun') + '" data-act="next">' + (run.i >= run.items.length - 1 && !t.similar ? 'ดูผล' : 'ข้อต่อไป') + '</button>' + (t.ai && aiAvailable() ? '<button class="btn sm ghost" data-act="askAI">ให้ครู AI อธิบายแบบใหม่</button>' : '') + sayBtn(t.speak || t.msg, 'th', 'ฟังครูอธิบาย') + '</div>';
    return '<div class="tutor pop ' + (t.cls || '') + '">' + teacherSVG(t.cls === 'no' ? 'think' : '') + '<div class="msg">' + inner + btns + '</div></div>';
  }

  // ----- answering (practice / assess) -----
  function answer(given) {
    const run = ui.run; const q = run.q; if (run.phase !== 'answer') return;
    if (run.kind === 'exam' || run.kind === 'timed') return submitExamAnswer(given);
    const ok = E.checkAnswer(q, given); const ms = Date.now() - run.qStart;
    if (run.kind === 'assess') {
      record(ok, ms, given); const it = run.items[run.i];
      if (ok && it.adaptiveUp && it.level < 3) run.items.splice(run.i + 1, 0, { skill: it.skill, seed: E.newSeed(), level: it.level + 1, adaptiveUp: it.level + 1 < 3 });
      run.phase = 'done'; run.tutor = { msg: ok ? pick(['เก่งมาก!', 'ดีมากค่ะ', 'เยี่ยมเลย']) : 'ไม่เป็นไรนะคะ ข้อนี้เราจะเรียนด้วยกันทีหลัง', cls: ok ? 'ok' : '', next: true }; Voice.speak(run.tutor.msg, 'th'); return render();
    }
    if (ok) {
      record(run.tries === 0, ms, given, run.tries > 0);
      run.phase = 'done'; const msg = run.tries === 0 ? pick(PRAISE) : 'ถูกแล้วค่ะ! หนูไม่ยอมแพ้ เก่งมาก';
      run.tutor = { msg: msg + ' ' + q.explain, speak: msg, cls: 'ok', next: true }; Voice.speak(msg, 'th'); return render();
    }
    // wrong
    const mis = misText(q, given); run.tries++;
    if (run.tries === 1) {
      run.hint = true; if (q.type === 'mc') { run.disabled = (run.disabled || []).concat([given]); }
      if (q.type === 'order') run.order = [];
      if (q.type === 'input') run.input = '';
      const msg = (mis ? mis + ' ' : pick(RETRY) + ' ') + 'ฟังโจทย์อีกครั้งนะคะ';
      run.tutor = { msg, hint: true, cls: '' }; run.lastMis = mis; render();
      Voice.speak(msg + ' ... ' + (q.say ? '' : '') + q.hint, 'th'); if (q.say) setTimeout(() => Voice.speak(q.say[0], q.say[1]), 4500);
      return;
    }
    // second wrong → full explanation, similar question
    record(false, ms, given, false, mis || run.lastMis);
    run.phase = 'done'; const it = run.items[run.i]; const failedSimilar = !!it.similar;
    if (failedSimilar) run.levelDown = Object.assign(run.levelDown || {}, { [q.skill]: true });
    const msg = failedSimilar ? 'ไม่เป็นไรนะคะ ครูจะลองอธิบายอีกแบบหนึ่ง แล้วเราลองข้อที่ง่ายขึ้นนิดหนึ่งกัน' : 'ไม่เป็นไรนะคะ เรามาดูไปด้วยกันทีละขั้น';
    run.tutor = { msg, explain: true, alt: failedSimilar, ai: failedSimilar, mis: mis || run.lastMis, cls: 'no', next: true, similar: (it.depth || 0) < 2, speak: msg + ' ' + q.steps.join(' ') + ' ' + q.explain };
    if (q.type === 'mc') run.disabled = [];
    render(); Voice.speak(run.tutor.speak, 'th');
  }
  function misText(q, given) {
    if (!q.mis) return null; let key = null;
    if (q.type === 'mc' && q.choices[given]) key = q.choices[given].t; else if (q.type === 'input') key = String(given);
    return key !== null && q.mis[key] ? q.mis[key] : null;
  }
  function record(correct, ms, given, recovered, misKey) {
    const run = ui.run; const q = run.q; const it = run.items[run.i];
    const a = E.recordAttempt({ skill: q.skill, seed: q.seed, level: q.level, correct: !!correct, ms, expect: q.expect, tries: run.tries + 1, hint: !!run.hint, mode: q.type === 'speak' ? 'speak' : run.kind, review: !!it.review, similar: !!it.similar, recovered: !!recovered, misKey: misKey || undefined, session: run.sessionId });
    a.pattern = E.patternOf(a, q.expect); run.sessionAtt.push(a); run.results.push({ skill: q.skill, correct: !!correct, ms });
    const sess = { id: run.sessionId, start: run.start, end: Date.now(), mode: run.kind, title: run.title, planBlock: run.planBlock || null, n: run.results.length, correct: run.results.filter(r => r.correct).length, complete: false };
    E.recordSession(sess);
  }
  function nextQuestion(similar) {
    const run = ui.run; const it = run.items[run.i];
    if (similar) run.items.splice(run.i + 1, 0, { skill: it.skill, seed: E.newSeed(), level: run.levelDown && run.levelDown[it.skill] ? Math.max(1, it.level - 1) : it.level, similar: true, depth: (it.depth || 0) + 1 });
    // fatigue / break
    const f = E.fatigueCheck(run.sessionAtt); const mins = (Date.now() - run.start) / 60000;
    if (run.kind === 'practice' && !run.breakOffered && (f || mins > 18)) { run.breakOffered = true; offerBreak(f); }
    run.i++; run.spoke = false; run.disabled = [];
    if (run.i >= run.items.length) return finishPractice();
    loadQuestion(); render(); window.scrollTo(0, 0);
  }
  function offerBreak(reason) {
    const msg = 'วันนี้หนูพยายามมากแล้ว พักสักนิดก็ได้นะ ดื่มน้ำ ยืดตัว แล้วค่อยกลับมาเรียนต่อ';
    modal(teacherSVG() + '<h2>พักสักนิดไหมคะ</h2><p>' + msg + '</p>' + (reason ? '<p class="small muted">สิ่งที่ระบบสังเกต: ' + esc(reason) + '</p>' : '') + '<div class="row"><button class="btn sun" data-act="takeBreak">พักก่อน</button><button class="btn ghost" data-act="closeModal">เรียนต่อ</button></div>');
    Voice.speak(msg, 'th');
  }
  function finishPractice() {
    const run = ui.run; const graded = run.results; const c = graded.filter(r => r.correct).length;
    E.recordSession({ id: run.sessionId, start: run.start, end: Date.now(), mode: run.kind, title: run.title, planBlock: run.planBlock || null, n: graded.length, correct: c, complete: true });
    if (run.kind === 'assess') { const s = S(); s.meta.assessmentDone = true; E.save(); }
    ui.examResult = { kind: run.kind, title: run.title, n: graded.length, c, results: graded }; ui.run = null; setView('result');
  }

  // ----- exam answering -----
  function submitExamAnswer(given, timeout) {
    const run = ui.run; const q = run.q; const ms = Date.now() - run.qStart;
    const prev = run.answers[run.i]; const totalMs = (prev ? prev.ms : 0) + ms;
    run.answers[run.i] = { given, ms: totalMs, correct: given === null || given === undefined ? false : E.checkAnswer(q, given), skill: q.skill, seed: q.seed, level: q.level, answered: given !== null && given !== undefined, timeout: !!timeout };
    persistRun();
    if (run.i >= run.items.length - 1) return finishExam(false);
    run.i++; loadQuestion(); render();
  }
  function finishExam(auto) {
    const run = ui.run; if (!run || run.finished) return; run.finished = true; clearRunTimers();
    // unanswered current question (exam mode) — keep selection if any
    if (run.kind === 'exam' && run.sel !== null && run.sel !== undefined && !run.answers[run.i]) run.answers[run.i] = { given: run.sel, ms: Date.now() - run.qStart, correct: E.checkAnswer(run.q, run.sel), skill: run.q.skill, seed: run.q.seed, level: run.q.level, answered: true };
    const items = run.items.map((it, i) => Object.assign({ skill: it.skill, seed: it.seed, level: it.level }, run.answers[i] || { answered: false, correct: false, ms: 0 }));
    items.forEach(a => { if (a.answered) { const q = E.makeQuestion(a.skill, a.seed, a.level); E.recordAttempt({ skill: a.skill, seed: a.seed, level: a.level, correct: a.correct, ms: a.ms, expect: q.expect, tries: 1, hint: false, mode: 'exam', session: run.sessionId, review: run.examKind === 'review' }); } });
    const score = items.filter(a => a.correct).length; const dur = Math.round((Date.now() - run.start) / 1000);
    const ex = E.recordExam({ id: run.sessionId, ts: run.start, kind: run.examKind, name: run.title, total: items.length, score, durationSec: dur, auto: !!auto, items: items.map(a => ({ skill: a.skill, seed: a.seed, level: a.level, given: a.given === undefined ? null : a.given, correct: a.correct, ms: a.ms, answered: a.answered })) });
    E.recordSession({ id: run.sessionId, start: run.start, end: Date.now(), mode: run.kind, title: run.title, n: items.length, correct: score, complete: true });
    clearPersistRun(); ui.run = null; ui.examResult = { kind: 'exam', exam: ex }; setView('result');
    if (auto) toast('หมดเวลาแล้ว ระบบส่งข้อสอบให้อัตโนมัติ');
  }

  // ---------------- results ----------------
  function renderResult() {
    const r = ui.examResult; if (!r) return setView('home');
    if (r.kind !== 'exam') {
      const pct = r.n ? Math.round(100 * r.c / r.n) : 0;
      const msg = r.kind === 'assess' ? 'ขอบคุณที่ช่วยตอบนะคะ ตอนนี้ครูรู้แล้วว่าจะเริ่มสอนหนูจากตรงไหน' : pct >= 80 ? 'เก่งมากเลย! วันนี้หนูตั้งใจมาก' : pct >= 50 ? 'หนูพยายามได้ดีมาก ครูเห็นความตั้งใจของหนูนะ' : 'วันนี้หนูได้ฝึกเรื่องใหม่ ๆ แล้ว พรุ่งนี้เราจะเก่งขึ้นอีกนะคะ';
      let extra = '';
      if (r.kind === 'assess') { const { skills } = E.derive(); extra = '<h3>ระดับเริ่มต้นที่ระบบประเมิน</h3><div class="grid g2">' + SP.SUBJECTS.filter(x => x.id !== 'mep').map(x => { const ks = SP.SKILLS.filter(k => k.subj === x.id && skills[k.id].n); const avg = ks.length ? ks.reduce((t, k) => t + skills[k.id].p, 0) / ks.length : 0; const lv = avg < 0.3 ? 1 : avg < 0.55 ? 2 : 3; return '<div class="card subj" style="--c:' + x.color + '"><b>' + x.name + '</b><br><span class="muted">เริ่มที่ Level ' + lv + '</span></div>'; }).join('') + '</div><p class="small muted">ระบบจะปรับระดับต่อเนื่องจากผลการเรียนจริง ไม่ได้กำหนดจากอายุ</p>'; }
      app.innerHTML = '<div class="card teacher" style="align-items:center">' + teacherSVG() + '<div><h1>' + (r.kind === 'assess' ? 'ประเมินเสร็จแล้ว!' : 'เก่งมาก ทำครบแล้ว!') + '</h1><div class="bubble">' + msg + '</div>' + (r.kind !== 'assess' ? '<p style="font-size:22px">⭐ ได้ดาว ' + (r.c + 3) + ' ดวง · ตอบถูกครั้งแรก ' + r.c + ' จาก ' + r.n + ' ข้อ</p>' : '') + '<div class="row"><button class="btn sun" data-act="home">กลับหน้าแรก</button><button class="btn ghost" data-act="smart">ฝึกต่อ</button></div></div></div>' + extra;
      Voice.speak(msg, 'th'); return;
    }
    const ex = r.exam; const bySubj = {};
    ex.items.forEach(a => { const sj = SP.SK[a.skill].subj; bySubj[sj] = bySubj[sj] || { n: 0, c: 0, ms: 0 }; bySubj[sj].n++; if (a.correct) bySubj[sj].c++; bySubj[sj].ms += a.ms; });
    const unanswered = ex.items.filter(a => !a.answered).length; const avgMs = ex.items.filter(a => a.answered).reduce((t, a) => t + a.ms, 0) / Math.max(1, ex.items.filter(a => a.answered).length);
    app.innerHTML = '<button class="btn sm ghost back" data-act="exam">‹ ห้องสอบ</button><div class="card teacher" style="align-items:center">' + teacherSVG() + '<div><h1>' + esc(ex.name) + '</h1><div class="bubble">หนูทำข้อสอบเสร็จแล้ว เก่งมากที่ตั้งใจทำจนจบนะคะ</div><p style="font-size:26px;font-family:Mitr">คะแนน ' + ex.score + ' / ' + ex.total + '</p><p class="muted">ใช้เวลา ' + fmtTime(ex.durationSec) + ' · เฉลี่ยข้อละ ' + Math.round(avgMs / 1000) + ' วินาที' + (unanswered ? ' · ไม่ได้ตอบ ' + unanswered + ' ข้อ' : '') + (ex.auto ? ' · ส่งอัตโนมัติเมื่อหมดเวลา' : '') + '</p></div></div>' +
      '<div class="card" style="margin-top:14px"><h2>วิเคราะห์รายวิชา</h2>' + Object.keys(bySubj).map(sj => { const b = bySubj[sj]; const pc = Math.round(100 * b.c / b.n); return '<div class="dim"><span>' + subjOf(sj).name + '</span><div class="bar" style="--c:' + subjOf(sj).color + '"><i style="width:' + pc + '%"></i></div><b>' + b.c + '/' + b.n + '</b></div>'; }).join('') + '</div>' +
      '<div class="card" style="margin-top:14px"><h2>เฉลยรายข้อ</h2><table class="stack"><thead><tr><th>ข้อ</th><th>เรื่อง</th><th>ผล</th><th class="n">เวลา</th><th></th></tr></thead><tbody>' + ex.items.map((a, i) => '<tr><td>' + (i + 1) + '</td><td>' + esc(SP.SK[a.skill].name) + '</td><td>' + (a.correct ? '✅ ถูก' : a.answered ? '❌ ผิด' : '⏳ ไม่ได้ตอบ') + '</td><td class="n">' + Math.round(a.ms / 1000) + ' วิ</td><td>' + (a.correct ? '' : '<button class="btn sm ghost" data-act="explainItem" data-i="' + i + '">ดูเฉลย</button>') + '</td></tr>').join('') + '</tbody></table>' +
      (ex.items.some(a => !a.correct) ? '<div class="row" style="margin-top:12px"><button class="btn coral" data-act="reviewExam">ฝึกข้อที่ผิดพร้อมครู</button></div>' : '') + '</div>';
  }
  function explainExamItem(i) {
    const ex = ui.examResult.exam; const a = ex.items[i]; const q = E.makeQuestion(a.skill, a.seed, a.level);
    const your = a.answered ? (q.type === 'mc' ? (q.choices[a.given] ? q.choices[a.given].t || '(ภาพ)' : '-') : Array.isArray(a.given) ? a.given.map(k => q.tiles ? q.tiles[k] : k).join(q.join || ' ') : String(a.given)) : 'ไม่ได้ตอบ';
    const ans = q.type === 'mc' ? (q.choices[q.answer].t || '') : q.type === 'order' ? q.answer.join(q.join) : String(q.answer);
    modal('<h2>เฉลยข้อ ' + (i + 1) + '</h2>' + (q.passage ? '<div class="passage">' + esc(q.passage) + '</div>' : '') + '<p class="prompt" style="font-size:21px">' + esc(q.prompt) + '</p><div class="pic">' + (q.pic || '') + '</div>' + (q.type === 'mc' && q.choices[q.answer].pic ? '<div class="pic"><div class="ch right">' + q.choices[q.answer].pic + '</div></div>' : '') + '<p><b>หนูตอบ:</b> ' + esc(your) + '</p><p><b>คำตอบที่ถูก:</b> ' + esc(ans) + '</p><p><b>ทำไม:</b> ' + esc(q.explain) + '</p><ol class="steps">' + q.steps.map(s => '<li>' + esc(s) + '</li>').join('') + '</ol><p class="hyp">' + esc(q.alt) + '</p><div class="row">' + sayBtn(q.steps.join(' ') + ' ' + q.explain, 'th') + '<button class="btn sm sun" data-act="closeModal">ปิด</button></div>');
  }

  // ---------------- AI teacher (online, optional) ----------------
  let sampleNS; const aiAvailable = () => !!sampleNS && navigator.onLine;
  async function askAI() {
    const run = ui.run; const q = run.q; if (!sampleNS) return;
    const correct = q.type === 'mc' ? (q.choices[q.answer].t || 'ภาพที่ถูกต้อง') : q.type === 'order' ? q.answer.join(q.join) : String(q.answer);
    const prompt = 'คุณคือ "' + TEACHER + '" ครูอนุบาลไทยผู้หญิง ใจดี อบอุ่น อดทน กำลังสอนเด็กอายุ 6 ขวบ\nกติกา: ตอบเป็นภาษาไทยง่าย ๆ 2-4 ประโยคสั้น ไม่ตำหนิ ไม่ประชด ไม่กดดัน ใช้ตัวอย่างจากชีวิตประจำวันหรือสิ่งของจริง อธิบายด้วยวิธีที่ต่างจากคำอธิบายเดิม ห้ามใช้ markdown\n\nโจทย์: ' + q.prompt + (q.passage ? '\nเรื่องที่อ่าน: ' + q.passage : '') + '\nคำตอบที่ถูก: ' + correct + '\nคำอธิบายเดิมที่เด็กยังไม่เข้าใจ: ' + q.explain + ' / ' + q.alt + '\nเขียนคำอธิบายแบบใหม่ให้เด็กเข้าใจ';
    run.aiText = 'ครูกำลังคิดวิธีอธิบายใหม่…'; render();
    try { const res = await sampleNS(prompt, { modelTier: 'quick', cache: false }); if (ui.run !== run) return; run.aiText = (res.text || '').trim().slice(0, 600) || q.alt; render(); Voice.speak(run.aiText, 'th'); }
    catch (e) { if (ui.run !== run) return; run.aiText = 'ตอนนี้ครู AI ออนไลน์ไม่ได้ ลองใช้วิธีนี้นะคะ: ' + q.alt; if (e && e.code === 'not_granted') sampleNS = null; render(); }
  }

  // =====================================================================
  //                              PARENT MODE
  // =====================================================================
  function renderParentGate() {
    const s = S(); const setting = !s.settings.pinHash; ui.pinBuf = ui.pinBuf || '';
    app.innerHTML = '<div class="card" style="max-width:460px;margin:20px auto;text-align:center"><h2>' + (setting ? 'ตั้งรหัส PIN ผู้ปกครอง' : 'โหมดผู้ปกครอง') + '</h2><p class="muted">' + (setting ? 'ตั้งรหัส 4 หลัก' : 'กรอกรหัส PIN 4 หลัก') + '</p><div class="dots">' + [0, 1, 2, 3].map(i => '<i class="' + (ui.pinBuf.length > i ? 'f' : '') + '"></i>').join('') + '</div><div class="pinpad">' + [1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => '<button data-act="pin" data-k="' + n + '">' + n + '</button>').join('') + '<button data-act="pin" data-k="del" aria-label="ลบ">⌫</button><button data-act="pin" data-k="0">0</button><button data-act="home" aria-label="ยกเลิก">✕</button></div>' + (setting ? '' : '<p style="margin-top:14px"><button class="btn sm ghost" data-act="forgotPin">ลืม PIN</button></p>') + '</div>';
  }
  async function pinKey(k) {
    if (k === 'del') ui.pinBuf = ui.pinBuf.slice(0, -1); else if (ui.pinBuf.length < 4) ui.pinBuf += k;
    if (ui.pinBuf.length === 4) {
      const s = S(); const h = await E.hashPin(ui.pinBuf); ui.pinBuf = '';
      if (!s.settings.pinHash) { s.settings.pinHash = h; s.settings.updatedAt = Date.now(); E.save(); ui.parentOK = true; }
      else if (h === s.settings.pinHash) ui.parentOK = true; else toast('รหัสไม่ถูกต้อง');
    }
    render();
  }
  function renderParent() {
    if (!ui.parentOK) return renderParentGate();
    const tabs = [['dash', 'Dashboard'], ['report', 'รายงานผล'], ['skills', 'จุดแข็ง/จุดอ่อน'], ['history', 'ประวัติการเรียน'], ['plan', 'ตารางเรียน'], ['advice', 'คำแนะนำการสอนลูก'], ['settings', 'ตั้งค่าระบบ']];
    let body = '';
    try { body = ({ dash: pDash, report: pReport, skills: pSkills, history: pHistory, plan: pPlan, advice: pAdvice, settings: pSettings })[ui.ptab](); } catch (e) { body = '<div class="card">เกิดข้อผิดพลาด: ' + esc(e.message) + '</div>'; }
    app.innerHTML = '<div class="row" style="justify-content:space-between"><h1>โหมดผู้ปกครอง</h1><button class="btn sm ghost" data-act="lockParent">ล็อกและกลับโหมดนักเรียน</button></div><div class="tabs" role="tablist">' + tabs.map(t => '<button role="tab" class="' + (ui.ptab === t[0] ? 'on' : '') + '" data-act="ptab" data-id="' + t[0] + '">' + t[1] + '</button>').join('') + '</div>' + body;
    if (ui.ptab === 'settings') bindSettings();
  }
  const kpi = (v, l) => '<div class="card kpi"><b>' + v + '</b><span>' + l + '</span></div>';
  const dimRows = d => [['ความรู้ (Knowledge)', d.knowledge], ['ความถูกต้อง (Accuracy)', d.accuracy], ['ความคล่อง (Speed)', d.speed], ['การคิดวิเคราะห์ (Reasoning)', d.reasoning], ['ความจำ (Retention)', d.retention]].map(([l, v]) => '<div class="dim"><span class="small">' + l + '</span><div class="bar"><i style="width:' + (v || 0) + '%"></i></div><b>' + (v === null ? '–' : v + '%') + '</b></div>').join('');
  function pDash() {
    const r = E.report(1); const s = S();
    const wrongToday = r.attempts.filter(a => !a.correct && a.mode !== 'speak').slice(-8).reverse();
    const subjToday = Array.from(new Set(r.attempts.map(a => SP.SK[a.skill].subj))).map(x => subjOf(x).name);
    const understood = r.perSkill.filter(x => x.n > 0 && x.p >= 0.75); const need = r.perSkill.filter(x => x.n > 0 && x.p < 0.6);
    return '<div class="kpis">' + kpi(r.minutes, 'นาทีที่เรียนวันนี้') + kpi(r.overall.n, 'ข้อที่ทำวันนี้') + kpi(r.overall.correct, 'ข้อที่ตอบถูก') + kpi(r.overall.accuracy === null ? '–' : r.overall.accuracy + '%', 'ความแม่นยำ') + '</div>' +
      '<div class="grid g2" style="margin-top:14px"><div class="card"><h2>รายงานประจำวัน</h2><p><b>วิชาที่เรียน:</b> ' + (subjToday.join(', ') || 'ยังไม่ได้เรียน') + '</p><p><b>เรื่องที่เข้าใจแล้ว:</b> ' + (understood.map(x => esc(x.name)).join(', ') || '–') + '</p><p><b>เรื่องที่ยังต้องฝึก:</b> ' + (need.map(x => esc(x.name)).join(', ') || '–') + '</p></div>' +
      '<div class="card"><h2>ข้อที่ตอบผิดวันนี้</h2>' + (wrongToday.length ? '<ul class="small">' + wrongToday.map(a => { const q = E.makeQuestion(a.skill, a.seed, a.level); return '<li><b>' + esc(SP.SK[a.skill].name) + ':</b> ' + esc(q.prompt.replace(/\n/g, ' ').slice(0, 70)) + ' <span class="muted">(เฉลย: ' + esc(String(q.type === 'mc' ? (q.choices[q.answer].t || 'ภาพ') : q.type === 'order' ? q.answer.join(q.join) : q.answer)) + ')</span></li>'; }).join('') + '</ul>' : '<p class="muted">ไม่มี</p>') + '</div></div>' +
      '<div class="card" style="margin-top:14px"><h2>สถานะระบบ</h2><p class="small">ที่เก็บข้อมูล: ' + (E.storageOK() ? 'บันทึกในเครื่องแล้ว' : '⚠️ เบราว์เซอร์นี้ไม่อนุญาตให้บันทึก กรุณาสำรองข้อมูลจากหน้าตั้งค่า') + ' · ซิงก์: ' + syncLabel() + ' · การประเมินเริ่มต้น: ' + (s.meta.assessmentDone ? 'ทำแล้ว' : 'ยังไม่ได้ทำ') + '</p></div>';
  }
  function syncLabel() { const st = E.Sync.status; return st === 'synced' ? 'ซิงก์ล่าสุด ' + fmtDate(S().meta.lastSync) : st === 'offline' ? 'ออฟไลน์ (จะซิงก์เมื่อกลับมาออนไลน์)' : st === 'ready' ? 'พร้อมซิงก์' : 'เก็บเฉพาะในเครื่องนี้'; }
  function pReport() {
    const d = ui.rdays; const r = E.report(d);
    const cols = r.trend.map(t => '<div class="' + (t.acc === null ? 'none' : '') + '" style="height:' + (t.acc === null ? 2 : Math.max(4, t.acc)) + '%" title="' + t.date + ': ' + (t.acc === null ? 'ไม่ได้เรียน' : t.acc + '% จาก ' + t.n + ' ข้อ') + '"></div>').join('');
    const labels = r.trend.map((t, i) => '<span>' + (d <= 7 || i % 5 === 0 ? t.date.slice(8) : '') + '</span>').join('');
    return '<div class="row" style="margin-bottom:12px"><button class="btn sm ' + (d === 7 ? '' : 'ghost') + '" data-act="rdays" data-d="7">รายสัปดาห์</button><button class="btn sm ' + (d === 30 ? '' : 'ghost') + '" data-act="rdays" data-d="30">รายเดือน</button></div>' +
      '<div class="kpis">' + kpi(r.minutes, 'นาทีที่เรียน') + kpi(r.overall.n, 'ข้อที่ทำ') + kpi(r.overall.accuracy === null ? '–' : r.overall.accuracy + '%', 'ความแม่นยำ') + kpi(r.exams.length, 'ครั้งที่สอบ') + '</div>' +
      '<div class="grid g2" style="margin-top:14px"><div class="card"><h2>5 มิติการประเมิน</h2>' + dimRows(r.overall) + '<p class="small muted">Speed = สัดส่วนข้อที่ตอบถูกภายในเวลามาตรฐาน · Retention = ความถูกต้องเมื่อกลับมาทำหลังผ่านไปอย่างน้อย 1 วัน (' + r.overall.retentionN + ' ข้อ)</p></div>' +
      '<div class="card"><h2>แนวโน้มความแม่นยำรายวัน</h2><div class="cols" role="img" aria-label="กราฟความแม่นยำรายวัน">' + cols + '</div><div class="colx">' + labels + '</div><p class="small muted">แท่งสีเทา = วันที่ไม่ได้เรียน</p></div></div>' +
      '<div class="card" style="margin-top:14px"><h2>คะแนนรายวิชา</h2><div class="scroll"><table class="stack"><thead><tr><th>วิชา</th><th class="n">ข้อ</th><th class="n">ถูก</th><th class="n">ความรู้</th><th class="n">ความคล่อง</th><th class="n">คิดวิเคราะห์</th><th class="n">ความจำ</th></tr></thead><tbody>' + SP.SUBJECTS.map(x => { const b = r.bySubj[x.id]; const f = v => v === null ? '–' : v + '%'; return '<tr><td><b>' + x.name + '</b></td><td class="n">' + b.n + '</td><td class="n">' + f(b.accuracy) + '</td><td class="n">' + f(b.knowledge) + '</td><td class="n">' + f(b.speed) + '</td><td class="n">' + f(b.reasoning) + '</td><td class="n">' + f(b.retention) + '</td></tr>'; }).join('') + '</tbody></table></div></div>' +
      '<div class="grid g2" style="margin-top:14px"><div class="card"><h2>จุดแข็ง</h2>' + (r.strengths.length ? '<ul>' + r.strengths.map(x => '<li>' + esc(x.name) + ' <span class="muted small">(' + x.correct + '/' + x.n + ')</span></li>').join('') + '</ul>' : '<p class="muted">ยังมีข้อมูลไม่พอ</p>') + '</div><div class="card"><h2>จุดที่ควรพัฒนา</h2>' + (r.weak.length || r.slow.length ? '<ul>' + r.weak.map(x => '<li>' + esc(x.name) + ' <span class="muted small">(' + x.correct + '/' + x.n + ')</span></li>').join('') + r.slow.map(x => '<li>' + esc(x.name) + ' <span class="muted small">(ถูกแต่ยังช้า)</span></li>').join('') + '</ul>' : '<p class="muted">ยังไม่พบ</p>') + '<h3>ข้อผิดพลาดที่เกิดซ้ำ</h3>' + (r.repeated.length ? '<ul class="small">' + r.repeated.map(x => '<li>' + esc(x.name) + ' ผิด ' + x.wrong + ' ครั้ง' + (x.top ? ' — ' + esc(x.top[0]) : '') + '</li>').join('') + '</ul>' : '<p class="muted small">ไม่มี</p>') + '</div></div>';
  }
  function pSkills() {
    const { skills } = E.derive(); const r = E.report(30);
    return SP.SUBJECTS.map(x => '<div class="card" style="margin-bottom:14px"><h2 style="color:' + x.color + '">' + x.name + '</h2><div class="scroll"><table class="stack"><thead><tr><th>ทักษะ</th><th>หมวด</th><th>ระดับ</th><th class="n">ความเข้าใจ</th><th class="n">ทำแล้ว</th><th>หมายเหตุ</th></tr></thead><tbody>' + SP.SKILLS.filter(k => k.subj === x.id).map(k => { const st = skills[k.id]; const ps = r.perSkill.find(p => p.id === k.id); const note = !st.n ? 'ยังไม่เริ่ม' : st.guess >= 2 ? 'อาจมีการเดา รอยืนยัน' : ps.slow ? 'ถูกแต่ยังช้า' : st.p >= 0.75 ? 'เข้าใจดี' : st.p < 0.45 ? 'ต้องฝึกพื้นฐาน' : 'กำลังพัฒนา'; return '<tr><td>' + esc(k.name) + '</td><td class="small">' + esc(k.cat) + '</td><td>' + stageBadge(st) + '</td><td class="n">' + (st.n ? Math.round(st.p * 100) + '%' : '–') + '</td><td class="n">' + st.n + '</td><td class="small">' + note + '</td></tr>'; }).join('') + '</tbody></table></div></div>').join('');
  }
  function pHistory() {
    const s = S(); const sess = s.sessions.slice().sort((a, b) => b.start - a.start).slice(0, 40);
    const modeName = { practice: 'ฝึก', assess: 'ประเมิน', exam: 'สอบ', timed: 'ฝึกจับเวลา' };
    return '<div class="card"><h2>ประวัติการเรียน (40 ครั้งล่าสุด)</h2>' + (sess.length ? '<div class="scroll"><table class="stack"><thead><tr><th>เวลา</th><th>กิจกรรม</th><th>ประเภท</th><th class="n">ข้อ</th><th class="n">ถูก</th><th class="n">นาที</th></tr></thead><tbody>' + sess.map(x => '<tr><td>' + fmtDate(x.start) + '</td><td>' + esc(x.title || '-') + '</td><td>' + (modeName[x.mode] || x.mode) + (x.complete ? '' : ' <span class="pill">ไม่จบ</span>') + '</td><td class="n">' + x.n + '</td><td class="n">' + x.correct + '</td><td class="n">' + Math.round(((x.end || x.start) - x.start) / 60000) + '</td></tr>').join('') + '</tbody></table></div>' : '<p class="muted">ยังไม่มีประวัติ</p>') + '</div>' +
      '<div class="card" style="margin-top:14px"><h2>ประวัติการสอบ</h2>' + (s.exams.length ? '<table class="stack"><thead><tr><th>วันที่</th><th>ชุด</th><th class="n">คะแนน</th><th class="n">เวลา</th></tr></thead><tbody>' + s.exams.slice().sort((a, b) => b.ts - a.ts).map(e => '<tr><td>' + fmtDate(e.ts) + '</td><td>' + esc(e.name) + (e.auto ? ' (หมดเวลา)' : '') + '</td><td class="n">' + e.score + '/' + e.total + '</td><td class="n">' + fmtTime(e.durationSec) + '</td></tr>').join('') + '</tbody></table>' : '<p class="muted">ยังไม่เคยสอบ</p>') + '</div>';
  }
  function pPlan() {
    const s = S(); const wk = E.weekPlan(); const days = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์'];
    return '<div class="card"><h2>ตั้งค่าตารางเรียน</h2><div class="row"><label style="display:flex;gap:8px;align-items:center;margin:0"><input type="checkbox" id="holiday" style="width:26px;min-height:26px" ' + (s.settings.holiday ? 'checked' : '') + ' data-act="setHoliday"> โหมดปิดเทอม (90–130 นาที/วัน แบ่งช่วงสั้น ๆ)</label></div><p class="small muted">วันปกติ: เช้า ' + s.settings.morning + ' นาที + เย็น ' + s.settings.evening + ' นาที · ปิดเทอม: ' + s.settings.holidayMinutes + ' นาที</p>' + (s.settings.holiday ? '<label for="hmin">เวลาเรียนช่วงปิดเทอม (นาที/วัน)</label><input id="hmin" type="number" min="90" max="130" step="10" value="' + s.settings.holidayMinutes + '" data-act="setHmin">' : '') + '</div>' +
      '<div class="grid g2" style="margin-top:14px">' + wk.map(p => '<div class="card"><h3>' + days[new Date(p.date + 'T12:00:00').getDay()] + ' ' + p.date.slice(8) + '/' + p.date.slice(5, 7) + ' <span class="pill">' + p.minutes + ' นาที</span></h3><ul class="small">' + p.blocks.map(b => '<li>' + b.part + ' · <b>' + subjOf(b.subj).name + '</b>: ' + esc(SP.SK[b.skill].name) + (b.done ? ' ✅' : '') + '</li>').join('') + '</ul></div>').join('') + '</div><p class="small muted" style="margin-top:10px">ตารางสร้างอัตโนมัติจากผลการเรียน: วิชาหลัก (คณิต ไทย อังกฤษ) ทุกวัน หมุนเวียนวิทยาศาสตร์ เชาวน์ ความรู้รอบตัว และ MEP 4 วันต่อสัปดาห์ เรื่องที่ถึงรอบทบทวนจะถูกจัดเข้าตารางก่อน</p>';
  }
  function pAdvice() {
    const r = E.report(ui.rdays); const ins = E.insight(r);
    return '<div class="row" style="margin-bottom:12px"><button class="btn sm ' + (ui.rdays === 7 ? '' : 'ghost') + '" data-act="rdays" data-d="7">7 วัน</button><button class="btn sm ' + (ui.rdays === 30 ? '' : 'ghost') + '" data-act="rdays" data-d="30">30 วัน</button></div>' +
      '<div class="grid g2"><div class="card"><h2>สิ่งที่ระบบสังเกตได้ (ข้อเท็จจริง)</h2>' + ins.facts.map(f => '<div class="fact">' + esc(f) + '</div>').join('') + '</div><div class="card"><h2>ข้อสันนิษฐาน (ควรสังเกตเพิ่ม)</h2>' + (ins.hyp.length ? ins.hyp.map(f => '<div class="hyp">' + esc(f) + '</div>').join('') : '<p class="muted">ยังไม่มี</p>') + '</div></div>' +
      '<h2 style="margin-top:18px">Parent-Child Learning Bridge</h2>' + (ins.recs.length ? '<div class="grid g2">' + ins.recs.map(x => '<div class="card"><h3>หัวข้อ: ' + esc(x.name) + '</h3><p><b>สิ่งที่พบ:</b> ' + esc(x.finding) + '</p><p><b>ควรสอนอย่างไร:</b> ' + esc(x.teach) + '</p><p><b>กิจกรรมเสริม:</b> ' + esc(x.activity) + '</p><p><b>ตัวอย่างคำถามชวนคุย:</b> ' + esc(x.ask) + '</p><p class="small muted">วิธีพูดคุย: ชมความพยายาม ("หนูตั้งใจคิดมากเลย") ไม่เปรียบเทียบกับคนอื่น และให้เวลาคิดโดยไม่เร่ง</p></div>').join('') + '</div>' : '<p class="muted">ให้ลูกเรียนสักระยะ ระบบจะสรุปคำแนะนำให้</p>') +
      '<p class="small muted" style="margin-top:12px">' + esc(ins.note) + '</p><p class="small muted">เนื้อหาในแอปอ้างอิงหลักสูตรเตรียมสอบเข้า ป.1 ทั่วไป ไม่ใช่ข้อสอบจริงของโรงเรียนอนุบาลยโสธร</p>';
  }
  function pSettings() {
    const s = S();
    return '<div class="grid g2"><div class="card"><h2>ทั่วไป</h2><label for="sname">ชื่อเล่นนักเรียน</label><input id="sname" value="' + esc(s.profile.name) + '" maxlength="20"><label style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="ssound" style="width:26px;min-height:26px" ' + (s.settings.sound ? 'checked' : '') + '> เปิดเสียงครู</label><label for="srate">ความเร็วเสียง</label><select id="srate">' + [[0.7, 'ช้ามาก'], [0.85, 'ช้า (แนะนำ)'], [1, 'ปกติ']].map(o => '<option value="' + o[0] + '" ' + (+s.settings.rate === o[0] ? 'selected' : '') + '>' + o[1] + '</option>').join('') + '</select><label style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="smep" style="width:26px;min-height:26px" ' + (s.settings.mepOn !== false ? 'checked' : '') + '> เปิดหลักสูตร MEP</label><div class="row" style="margin-top:10px"><button class="btn sm" id="saveGen">บันทึก</button><button class="btn sm ghost" data-act="testVoice">ทดสอบเสียง</button></div><p class="small muted" id="voiceInfo"></p></div>' +
      '<div class="card"><h2>รหัส PIN</h2><label for="npin">PIN ใหม่ 4 หลัก</label><input id="npin" inputmode="numeric" maxlength="4" autocomplete="off"><button class="btn sm" id="savePin" style="margin-top:10px">เปลี่ยน PIN</button></div>' +
      '<div class="card"><h2>สำรองและกู้คืนข้อมูล</h2><p class="small muted">คัดลอกข้อมูลสำรองไปเก็บไว้ (เช่น วางในโน้ตหรืออีเมลถึงตัวเอง) และนำกลับมาวางเพื่อกู้คืน</p><div class="row"><button class="btn sm" id="copyBk">คัดลอกข้อมูลสำรอง</button><button class="btn sm ghost" id="dlBk">ดาวน์โหลดไฟล์สำรอง</button></div><label for="bkText">วางข้อมูลสำรอง หรือเลือกไฟล์ .json</label><textarea id="bkText" rows="3" placeholder="{...}"></textarea><input type="file" id="bkFile" accept=".json,application/json" style="margin-top:8px"><div class="row" style="margin-top:10px"><button class="btn sm" id="mergeBk">รวมกับข้อมูลเดิม</button><button class="btn sm coral" id="replaceBk">แทนที่ทั้งหมด</button></div></div>' +
      '<div class="card"><h2>ซิงก์และออฟไลน์</h2><p>สถานะ: ' + syncLabel() + '</p><p class="small muted">ทุกคำตอบถูกบันทึกลงเครื่องทันที ถ้าอินเทอร์เน็ตหลุดข้อมูลจะไม่หาย และจะซิงก์อัตโนมัติเมื่อกลับมาออนไลน์ การซิงก์ใช้การรวมแบบไม่ซ้ำ (แต่ละคำตอบมีรหัสเฉพาะ) จึงไม่เกิดข้อมูลซ้ำหรือทับกัน</p><button class="btn sm ghost" data-act="syncNow">ซิงก์ตอนนี้</button><h3 style="margin-top:16px">ล้างข้อมูล</h3><p class="small muted">พิมพ์คำว่า ลบข้อมูล เพื่อยืนยัน (แนะนำให้สำรองก่อน)</p><input id="resetTxt"><button class="btn sm coral" id="resetBtn" style="margin-top:8px">ล้างข้อมูลการเรียนทั้งหมด</button></div></div>';
  }
  function bindSettings() {
    const s = S(); const vi = $('#voiceInfo'); if (vi) { const th = Voice.pickVoice('th'), en = Voice.pickVoice('en'); vi.textContent = 'เสียงไทย: ' + (th ? th.name : 'ไม่พบในอุปกรณ์นี้') + ' · เสียงอังกฤษ: ' + (en ? en.name : 'ไม่พบ') + (Voice.claudeTts ? ' · มีเสียงสำรองจาก Claude' : ''); }
    $('#saveGen').onclick = () => { s.profile.name = $('#sname').value.trim() || s.profile.name; s.settings.sound = $('#ssound').checked; s.settings.rate = +$('#srate').value; s.settings.mepOn = $('#smep').checked; s.settings.updatedAt = Date.now(); E.save(); toast('บันทึกแล้ว'); render(); };
    $('#savePin').onclick = async () => { const p = $('#npin').value.trim(); if (!/^\d{4}$/.test(p)) return toast('PIN ต้องเป็นตัวเลข 4 หลัก'); s.settings.pinHash = await E.hashPin(p); s.settings.updatedAt = Date.now(); E.save(); toast('เปลี่ยน PIN แล้ว'); $('#npin').value = ''; };
    $('#copyBk').onclick = async () => { try { await navigator.clipboard.writeText(E.exportJSON()); toast('คัดลอกแล้ว'); } catch (e) { $('#bkText').value = E.exportJSON(); $('#bkText').select(); toast('คัดลอกข้อความในช่องด้านล่างได้เลย'); } };
    $('#dlBk').onclick = async () => { const name = 'smartprep-backup-' + today() + '.json'; try { const dl = window.claude && await window.claude.use('downloads'); if (dl) { await dl.save(new Blob([E.exportJSON()], { type: 'application/json' }), name); return; } } catch (e) { } try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([E.exportJSON()], { type: 'application/json' })); a.download = name; a.click(); } catch (e) { toast('ดาวน์โหลดไม่ได้ในหน้านี้ ใช้ปุ่มคัดลอกแทน'); } };
    $('#bkFile').onchange = e => { const f = e.target.files[0]; if (!f) return; const rd = new FileReader(); rd.onload = () => { $('#bkText').value = rd.result; toast('อ่านไฟล์แล้ว กดรวมหรือแทนที่'); }; rd.readAsText(f); };
    const imp = merge => { try { E.importJSON($('#bkText').value, merge); toast(merge ? 'รวมข้อมูลแล้ว' : 'กู้คืนข้อมูลแล้ว'); render(); } catch (e) { toast('ข้อมูลไม่ถูกต้อง: ' + e.message); } };
    $('#mergeBk').onclick = () => imp(true); $('#replaceBk').onclick = () => imp(false);
    $('#resetBtn').onclick = () => { if ($('#resetTxt').value.trim() !== 'ลบข้อมูล') return toast('พิมพ์ "ลบข้อมูล" เพื่อยืนยัน'); const keep = { name: s.profile.name, pin: s.settings.pinHash }; const b = E.blank(); b.profile.name = keep.name; b.settings.pinHash = keep.pin; E.replaceAll(b); toast('ล้างข้อมูลแล้ว (ข้อมูลที่ซิงก์ไว้ในบัญชีจะยังอยู่จนกว่าจะซิงก์ใหม่)'); render(); };
  }

  // =====================================================================
  //                              ACTIONS
  // =====================================================================
  const A = {
    home: () => { ui.lessonSubj = null; setView('home'); },
    lessons: () => setView('lessons'), practice: () => setView('practice'), exam: () => setView('exam'), review: () => setView('review'), rewards: () => setView('rewards'),
    parent: () => { ui.pinBuf = ''; setView('parent'); },
    lockParent: () => { ui.parentOK = false; setView('home'); },
    toggleSound: () => { const s = S(); s.settings.sound = !s.settings.sound; s.settings.updatedAt = Date.now(); E.save(); if (!s.settings.sound) Voice.stop(); updateTop(); toast(s.settings.sound ? 'เปิดเสียงแล้ว' : 'ปิดเสียงแล้ว'); },
    say: el => Voice.speak(el.dataset.t, el.dataset.l, true),
    lessonSubj: el => { ui.lessonSubj = el.dataset.id || null; setView('lessons'); },
    openLesson: el => { ui.lessonSkill = el.dataset.id; setView('lesson'); },
    practiceSkill: el => { const id = el.dataset.id; const items = E.buildPractice({ skill: id, n: +el.dataset.n || 6, level: el.dataset.l ? +el.dataset.l : undefined }); startRun({ kind: 'practice', title: 'ฝึก: ' + SP.SK[id].name, items }); },
    practiceSubj: el => { const sj = el.dataset.id; startRun({ kind: 'practice', title: 'ฝึก' + subjOf(sj).name, items: E.buildPractice({ subj: sj, n: 8 }) }); },
    smart: () => startRun({ kind: 'practice', title: 'ชุดฝึกที่ครูแนะนำ', items: E.buildPractice({ n: 8 }) }),
    assess: () => startRun({ kind: 'assess', title: 'เกมประเมินความรู้เริ่มต้น', items: E.assessmentItems() }),
    planBlock: el => { const plan = E.planFor(today()); const b = plan.blocks.find(x => x.id === el.dataset.id); if (!b) return; const items = E.buildPractice({ skill: b.skill, n: b.n, level: b.level }); items.forEach(it => it.why = b.reason); startRun({ kind: 'practice', title: 'ตารางเรียน: ' + SP.SK[b.skill].name, items, planBlock: b.id }); },
    reviewWrong: () => { const items = E.buildReview(10); if (!items.length) return toast('ยังไม่มีข้อที่ต้องทบทวน'); startRun({ kind: 'practice', title: 'ทบทวนข้อที่เคยผิด', items }); },
    reviewDue: () => { const { skills } = E.derive(); const now = Date.now(); const due = SP.SKILLS.filter(k => skills[k.id].n && skills[k.id].due <= now && skills[k.id].p >= 0.6).slice(0, 4); const items = []; due.forEach(k => { for (let i = 0; i < 2; i++) items.push({ skill: k.id, seed: E.newSeed(), level: E.levelOf(skills[k.id]), why: 'ถึงรอบทบทวนความจำ' }); }); startRun({ kind: 'practice', title: 'ทบทวนความจำ', items }); },
    exam: el => {
      if (!el.dataset.k) return setView('exam');
      const k = el.dataset.k; if (k === 'practice') return A.smart();
      const items = E.examItems(k, el.dataset.s); if (!items) return toast('ยังไม่มีข้อที่เคยผิด');
      const cfg = E.EXAMS[k]; const title = cfg.name + (el.dataset.s ? ' ' + subjOf(el.dataset.s).name : '');
      const go = () => { closeModal(); startRun(k === 'timed' ? { kind: 'timed', title, items, perQ: cfg.perQ, examKind: k } : { kind: 'exam', title, items, sec: cfg.sec, examKind: k }); };
      const m = modal('<h2>' + esc(title) + '</h2><p>' + items.length + ' ข้อ · ' + (k === 'timed' ? 'ข้อละ ' + cfg.perQ + ' วินาที' : 'เวลา ' + Math.round(cfg.sec / 60) + ' นาที') + '</p><p class="muted">โหมดสอบจะไม่บอกคำตอบระหว่างทำ เมื่อหมดเวลาระบบจะส่งข้อสอบอัตโนมัติ ทำเท่าที่ทำได้นะคะ</p><div class="row"><button class="btn sun" id="goExam">เริ่มสอบ</button><button class="btn ghost" data-act="closeModal">ยกเลิก</button></div>');
      m.querySelector('#goExam').onclick = go;
    },
    showExam: el => { const ex = S().exams.find(e => e.id === el.dataset.id); if (ex) { ui.examResult = { kind: 'exam', exam: ex }; setView('result'); } },
    explainItem: el => explainExamItem(+el.dataset.i),
    reviewExam: () => { const ex = ui.examResult.exam; const items = ex.items.filter(a => !a.correct).map(a => ({ skill: a.skill, seed: a.seed, level: a.level, review: true })); startRun({ kind: 'practice', title: 'ฝึกข้อที่ผิดจากการสอบ', items }); },
    choose: el => { const run = ui.run; if (!run) return; const i = +el.dataset.i; if (run.kind === 'exam') { run.sel = i; return render(); } if (run.kind === 'timed') return submitExamAnswer(i); if ((run.disabled || []).includes(i)) return; answer(i); },
    examNext: () => { const run = ui.run; submitExamAnswer(run.sel); },
    examPrev: () => { const run = ui.run; if (run.i === 0) return; if (run.sel !== null && run.sel !== undefined) run.answers[run.i] = { given: run.sel, ms: Date.now() - run.qStart, correct: E.checkAnswer(run.q, run.sel), skill: run.q.skill, seed: run.q.seed, level: run.q.level, answered: true }; run.i--; loadQuestion(); render(); },
    key: el => { const run = ui.run; const k = el.dataset.k; if (k === 'del') run.input = run.input.slice(0, -1); else if (k === 'ok') { if (run.input === '') return; return run.kind === 'exam' || run.kind === 'timed' ? submitExamAnswer(+run.input) : answer(+run.input); } else if (run.input.length < 3) run.input += k; const ib = $('#inbox'); if (ib) ib.textContent = run.input || '?'; },
    order: el => { const run = ui.run; const i = +el.dataset.i; if (!run.order.includes(i)) run.order.push(i); render(); },
    unorder: el => { const run = ui.run; run.order.splice(+el.dataset.k, 1); render(); },
    orderClear: () => { ui.run.order = []; render(); },
    orderCheck: () => { const run = ui.run; const q = run.q; const given = run.order.map(i => q.tiles[i]); if (run.kind === 'exam' || run.kind === 'timed') return submitExamAnswer(given); answer(given); },
    mL: el => { ui.run.matchSel = +el.dataset.i; render(); },
    mR: el => { const run = ui.run; const q = run.q; if (run.matchSel === null || run.matchSel === undefined) return toast('แตะภาพด้านซ้ายก่อนนะคะ'); const r = +el.dataset.i; if (r === run.matchSel) { run.matchDone.push(r); run.matchSel = null; Voice.speak(pick(['ถูกต้อง', 'เก่งมาก', 'ใช่แล้ว']), 'th'); if (run.matchDone.length === q.pairs.length) { if (run.kind === 'exam' || run.kind === 'timed') return submitExamAnswer(run.matchBad === 0 ? true : false); run.tries = run.matchBad ? 1 : 0; run.hint = run.matchBad > 0; record(run.matchBad === 0, Date.now() - run.qStart, true, run.matchBad > 0); run.phase = 'done'; run.tutor = { msg: run.matchBad === 0 ? pick(PRAISE) : 'จับคู่ครบแล้ว! หนูไม่ยอมแพ้ เก่งมาก', cls: 'ok', next: true }; } render(); } else { run.matchBad++; el.classList.add('bad'); setTimeout(() => el.classList.remove('bad'), 400); if (run.matchBad === 2 && run.kind !== 'exam') { run.tutor = { msg: pick(RETRY), hint: true }; render(); } } },
    spoke: () => { const run = ui.run; record(true, Date.now() - run.qStart, true); run.phase = 'done'; run.tutor = { msg: 'เก่งมาก! หนูกล้าพูดภาษาอังกฤษแล้ว', cls: 'ok', next: true }; render(); Voice.speak('Great job!', 'en'); },
    hint: () => { const run = ui.run; run.hint = true; run.tutor = { msg: 'นี่คือคำใบ้ของครูนะคะ', hint: true }; render(); Voice.speak(run.q.hint, 'th'); },
    next: () => { if (ui.run.kind === 'assess' || !ui.run.tutor || !ui.run.tutor.similar) return nextQuestion(false); nextQuestion(false); },
    similar: () => nextQuestion(true),
    askAI: () => askAI(),
    quitRun: () => { const run = ui.run; if (run && (run.kind === 'exam' || run.kind === 'timed')) { const m = modal('<h2>ออกจากห้องสอบ?</h2><p>ระบบจะส่งข้อสอบตามที่ทำไว้</p><div class="row"><button class="btn coral" id="qx">ส่งข้อสอบและออก</button><button class="btn ghost" data-act="closeModal">ทำต่อ</button></div>'); m.querySelector('#qx').onclick = () => { closeModal(); finishExam(false); }; return; } if (run && run.results.length) { E.recordSession({ id: run.sessionId, start: run.start, end: Date.now(), mode: run.kind, title: run.title, planBlock: run.planBlock || null, n: run.results.length, correct: run.results.filter(r => r.correct).length, complete: false }); } ui.run = null; setView('home'); },
    takeBreak: () => { closeModal(); const run = ui.run; if (run) { finishPractice(); } },
    closeModal: () => closeModal(),
    ptab: el => { ui.ptab = el.dataset.id; render(); },
    rdays: el => { ui.rdays = +el.dataset.d; render(); },
    pin: el => pinKey(el.dataset.k),
    forgotPin: () => { const a = 6 + Math.floor(Math.random() * 7), b = 11 + Math.floor(Math.random() * 8); const m = modal('<h2>ลืม PIN</h2><p>สำหรับผู้ใหญ่: ' + a + ' × ' + b + ' = ?</p><input id="fp" inputmode="numeric"><div class="row" style="margin-top:10px"><button class="btn" id="fpok">ยืนยันและตั้ง PIN ใหม่</button><button class="btn ghost" data-act="closeModal">ยกเลิก</button></div>'); m.querySelector('#fpok').onclick = () => { if (+m.querySelector('#fp').value === a * b) { const s = S(); s.settings.pinHash = ''; s.settings.updatedAt = Date.now(); E.save(); closeModal(); render(); toast('ตั้ง PIN ใหม่ได้เลย'); } else toast('คำตอบไม่ถูกต้อง'); }; },
    setHoliday: el => { const s = S(); s.settings.holiday = el.checked; s.settings.updatedAt = Date.now(); E.save(); render(); },
    testVoice: () => { Voice.speak('สวัสดีค่ะ ครูใบเตยพร้อมสอนแล้วค่ะ', 'th', true); setTimeout(() => Voice.speak('Hello! Let us learn English together.', 'en', true), 3500); },
    syncNow: async () => { if (E.Sync.status === 'local') return toast('ซิงก์ได้เมื่อเปิดผ่าน Claude และออนไลน์'); await E.syncNow(); toast(syncLabel()); render(); }
  };
  document.addEventListener('click', e => {
    const el = e.target.closest('[data-act]'); if (!el) return; const act = el.dataset.act; if (!A[act]) return;
    if (el.tagName === 'INPUT') { A[act](el); return; }
    e.preventDefault(); if (el.closest('.ch') && act === 'say') e.stopPropagation();
    A[act](el);
  });
  document.addEventListener('change', e => { if (e.target.id === 'hmin') { const s = S(); s.settings.holidayMinutes = Math.max(90, Math.min(130, +e.target.value || 110)); s.settings.updatedAt = Date.now(); E.save(); render(); } });
  document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.classList && e.target.classList.contains('ch')) { e.preventDefault(); A.choose(e.target); } });
  window.addEventListener('online', updateTop); window.addEventListener('offline', updateTop);
  document.addEventListener('visibilitychange', () => { if (document.hidden) Voice.stop(); });

  // ---------------- boot ----------------
  function resumeRun() {
    try {
      const raw = localStorage.getItem(RUN_KEY); if (!raw) return false; const run = JSON.parse(raw);
      if (run.kind === 'exam' && run.deadline < Date.now()) { ui.run = run; loadQuestion(); finishExam(true); return true; }
      ui.run = run; loadQuestion(); ui.view = 'run'; toast('กลับมาทำข้อสอบต่อจากที่ค้างไว้'); return true;
    } catch (e) { return false; }
  }
  Voice.init();
  if (!resumeRun()) ui.view = 'home';
  render();
  E.onChange(k => { if (k === 'sync') updateTop(); });
  E.syncInit().then(() => { updateTop(); if (E.Sync.status === 'synced' && ui.view === 'home') render(); });
  if (window.claude && window.claude.use) window.claude.use('sample').then(s => { sampleNS = s; }).catch(() => { });
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost') && !window.claude) { navigator.serviceWorker.register('sw.js').catch(() => { }); }
  // test hook
  window.__SP_UI = { ui, A, render, answer, finishExam };
}
