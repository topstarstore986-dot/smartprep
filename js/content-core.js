/* SMART PREP P.1 + MEP — Content core: helpers, subjects, generators.
   Every question is produced from (skillId, seed) so it can be regenerated
   exactly (wrong-answer bank, review exams, offline) without storing it. */
(function (G) {
  'use strict';
  // ---------- seeded RNG + helpers ----------
  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const ri = (r, a, b) => a + Math.floor(r() * (b - a + 1));
  const pick = (r, arr) => arr[Math.floor(r() * arr.length)];
  function shuffle(r, arr) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  function sample(r, arr, n) { return shuffle(r, arr).slice(0, n); }
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // Build a multiple-choice question: correct item + distractors, shuffled.
  // Items are {t, pic?, say?} or strings. answer = index after shuffle.
  function mc(r, correct, distractors, q) {
    const norm = x => (typeof x === 'object' ? x : { t: String(x) });
    const c = norm(correct);
    const seen = new Set([c.t + '|' + (c.pic || '')]);
    const ds = [];
    for (const d of distractors.map(norm)) { const k = d.t + '|' + (d.pic || ''); if (!seen.has(k)) { seen.add(k); ds.push(d); } }
    const all = shuffle(r, [c].concat(ds));
    q.type = q.type || 'mc';
    q.choices = all;
    q.answer = all.indexOf(c);
    return q;
  }
  // numeric distractors near the answer (distinct, within [min,max])
  function nearNums(r, ans, n, min, max, spread) {
    spread = spread || 3; const out = new Set();
    const cand = [ans - 1, ans + 1, ans - 2, ans + 2, ans + 10, ans - 10];
    for (const c of cand) if (out.size < n && c >= min && c <= max && c !== ans && r() < 0.8) out.add(c);
    let guard = 0;
    while (out.size < n && guard++ < 200) { const c = ans + ri(r, -spread, spread) * (guard > 50 ? 2 : 1); if (c >= min && c <= max && c !== ans) out.add(c); }
    let fill = min; while (out.size < n) { if (fill !== ans) out.add(fill); fill++; }
    return Array.from(out);
  }
  // picture helpers
  const rep = (em, n) => '<div class="emgrid">' + Array.from({ length: n }, () => '<span class="em">' + em + '</span>').join('') + '</div>';
  const big = em => '<div class="embig">' + em + '</div>';
  const TH_DIG = '๐๑๒๓๔๕๖๗๘๙';
  const thDigits = n => String(n).replace(/\d/g, d => TH_DIG[d]);
  const ONES = ['ศูนย์', 'หนึ่ง', 'สอง', 'สาม', 'สี่', 'ห้า', 'หก', 'เจ็ด', 'แปด', 'เก้า'];
  function thaiWord(n) {
    if (n === 100) return 'หนึ่งร้อย';
    if (n < 10) return ONES[n];
    const t = Math.floor(n / 10), o = n % 10;
    const tens = t === 1 ? 'สิบ' : t === 2 ? 'ยี่สิบ' : ONES[t] + 'สิบ';
    return tens + (o === 0 ? '' : o === 1 ? 'เอ็ด' : ONES[o]);
  }
  const EN_NUM = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];

  // ---------- SVG pictures ----------
  const COLORS = { red: '#e5484d', blue: '#2f6fe4', yellow: '#f5b700', green: '#2e9d57', orange: '#f07f22', purple: '#8e4ec6', pink: '#e8579b', brown: '#8a5a32', black: '#222', white: '#fff' };
  function shapeSVG(name, color, size) {
    size = size || 90; const c = COLORS[color] || color || '#2f6fe4';
    const s = 'fill="' + c + '" stroke="#1b2a4a" stroke-width="3"';
    const body = {
      circle: '<circle cx="50" cy="50" r="40" ' + s + '/>',
      square: '<rect x="12" y="12" width="76" height="76" ' + s + '/>',
      triangle: '<polygon points="50,8 92,88 8,88" ' + s + '/>',
      rectangle: '<rect x="4" y="26" width="92" height="48" ' + s + '/>',
      oval: '<ellipse cx="50" cy="50" rx="44" ry="28" ' + s + '/>',
      star: '<polygon points="50,6 61,38 95,38 67,58 78,92 50,71 22,92 33,58 5,38 39,38" ' + s + '/>',
      heart: '<path d="M50 88 C10 60 4 36 22 22 C36 12 48 22 50 30 C52 22 64 12 78 22 C96 36 90 60 50 88Z" ' + s + '/>',
      diamond: '<polygon points="50,6 92,50 50,94 8,50" ' + s + '/>',
      pentagon: '<polygon points="50,6 94,38 77,92 23,92 6,38" ' + s + '/>',
      hexagon: '<polygon points="27,10 73,10 96,50 73,90 27,90 4,50" ' + s + '/>'
    }[name];
    return '<svg class="shp" viewBox="0 0 100 100" width="' + size + '" height="' + size + '" role="img" aria-label="' + name + '">' + body + '</svg>';
  }
  function clockSVG(h, m) {
    const ticks = Array.from({ length: 12 }, (_, i) => { const a = i * 30 * Math.PI / 180; const x = 50 + 36 * Math.sin(a), y = 50 - 36 * Math.cos(a); return '<text x="' + x.toFixed(1) + '" y="' + (y + 4).toFixed(1) + '" font-size="9" text-anchor="middle" fill="#1b2a4a" font-family="sans-serif">' + (i === 0 ? 12 : i) + '</text>'; }).join('');
    const ma = m * 6 * Math.PI / 180, ha = ((h % 12) * 30 + m * 0.5) * Math.PI / 180;
    return '<svg class="clock" viewBox="0 0 100 100" width="160" height="160" role="img" aria-label="clock"><circle cx="50" cy="50" r="46" fill="#fff" stroke="#1b2a4a" stroke-width="3"/>' + ticks +
      '<line x1="50" y1="50" x2="' + (50 + 22 * Math.sin(ha)).toFixed(1) + '" y2="' + (50 - 22 * Math.cos(ha)).toFixed(1) + '" stroke="#e5484d" stroke-width="4.5" stroke-linecap="round"/>' +
      '<line x1="50" y1="50" x2="' + (50 + 32 * Math.sin(ma)).toFixed(1) + '" y2="' + (50 - 32 * Math.cos(ma)).toFixed(1) + '" stroke="#2f6fe4" stroke-width="3" stroke-linecap="round"/><circle cx="50" cy="50" r="3" fill="#1b2a4a"/></svg>';
  }
  function moneySVG(v) {
    if (v >= 20) {
      const col = { 20: '#3d9a5b', 50: '#2f6fe4', 100: '#e5484d' }[v];
      return '<svg class="note" viewBox="0 0 120 60" width="96" height="48" role="img" aria-label="ธนบัตร ' + v + ' บาท"><rect x="2" y="2" width="116" height="56" rx="6" fill="' + col + '" stroke="#1b2a4a" stroke-width="2"/><text x="60" y="40" font-size="24" font-weight="700" text-anchor="middle" fill="#fff" font-family="sans-serif">' + v + '</text></svg>';
    }
    const col = v === 10 ? '#d9a520' : '#b8bec7';
    return '<svg class="coin" viewBox="0 0 60 60" width="52" height="52" role="img" aria-label="เหรียญ ' + v + ' บาท"><circle cx="30" cy="30" r="27" fill="' + col + '" stroke="#1b2a4a" stroke-width="2"/><text x="30" y="38" font-size="22" font-weight="700" text-anchor="middle" fill="#1b2a4a" font-family="sans-serif">' + v + '</text></svg>';
  }
  function barsSVG(lens, colors) {
    const h = lens.length * 34 + 6;
    return '<svg class="bars" viewBox="0 0 220 ' + h + '" width="260" height="' + (h * 260 / 220).toFixed(0) + '" role="img" aria-label="bars">' + lens.map((L, i) =>
      '<rect x="30" y="' + (6 + i * 34) + '" width="' + (L * 18) + '" height="22" rx="8" fill="' + colors[i] + '" stroke="#1b2a4a" stroke-width="2"/><text x="10" y="' + (22 + i * 34) + '" font-size="16" font-family="sans-serif" fill="#1b2a4a">' + 'ABCD'[i] + '</text>').join('') + '</svg>';
  }

  // ---------- subjects / categories ----------
  const SUBJECTS = [
    { id: 'th', name: 'ภาษาไทย', en: 'Thai', color: '#e5484d' },
    { id: 'en', name: 'ภาษาอังกฤษ', en: 'English', color: '#2f6fe4' },
    { id: 'ma', name: 'คณิตศาสตร์', en: 'Math', color: '#f07f22' },
    { id: 'sc', name: 'วิทยาศาสตร์', en: 'Science', color: '#2e9d57' },
    { id: 'iq', name: 'เชาวน์ปัญญา', en: 'Reasoning', color: '#8e4ec6' },
    { id: 'gk', name: 'ความรู้รอบตัว', en: 'General', color: '#d9a520' },
    { id: 'mep', name: 'MEP', en: 'Mini English Program', color: '#0f8b8d' }
  ];
  const SKILLS = [];
  const SK = {};
  // def(id, subj, cat, name, opts)  opts: {gen, prereq, expect, tags, mode}
  function def(id, subj, cat, name, o) {
    const s = Object.assign({ id, subj, cat, name, prereq: [], expect: 20, tags: [] }, o);
    SKILLS.push(s); SK[id] = s; return s;
  }
  // levels: 1 Foundation, 2 Developing, 3 Advanced (4 = exam simulation uses 2–3 under time)

  // ===================== MATH =====================
  const OBJ = [['🍎', 'แอปเปิล', 'ผล'], ['🍌', 'กล้วย', 'ผล'], ['⭐', 'ดาว', 'ดวง'], ['🐟', 'ปลา', 'ตัว'], ['🐤', 'ลูกเจี๊ยบ', 'ตัว'], ['🎈', 'ลูกโป่ง', 'ลูก'], ['🚗', 'รถ', 'คัน'], ['🌸', 'ดอกไม้', 'ดอก'], ['✏️', 'ดินสอ', 'แท่ง'], ['🍬', 'ลูกอม', 'เม็ด'], ['🐞', 'เต่าทอง', 'ตัว'], ['⚽', 'ลูกบอล', 'ลูก']];
  const KIDS = ['น้องมะลิ', 'น้องต้นกล้า', 'น้องข้าวหอม', 'น้องภูผา', 'น้องใบบัว', 'น้องธาม', 'น้องน้ำใส', 'น้องกาย'];
  const rangeFor = L => (L === 1 ? 10 : L === 2 ? 20 : 99);

  def('ma.count', 'ma', 'จำนวนและการนับ', 'การนับจำนวน', { expect: 15, gen(r, L) {
    const [em, nm, cl] = pick(r, OBJ); const n = ri(r, L === 1 ? 1 : 6, L === 1 ? 10 : L === 2 ? 15 : 20);
    return mc(r, n, nearNums(r, n, 3, 1, 25, 2), { prompt: 'นับดูนะ มี' + nm + 'กี่' + cl, say: ['นับดูนะคะ มี' + nm + 'กี่' + cl, 'th'], pic: rep(em, n),
      hint: 'แตะ' + nm + 'ทีละ' + cl + ' แล้วนับ หนึ่ง สอง สาม ... ไปเรื่อย ๆ', steps: ['ชี้ทีละ' + cl + ' จากซ้ายไปขวา แถวบนก่อน', 'นับ: ' + Array.from({ length: n }, (_, i) => i + 1).join(', '), 'ตัวสุดท้ายที่นับคือ ' + n], explain: 'มี' + nm + 'ทั้งหมด ' + n + ' ' + cl, alt: 'ลองแบ่งเป็นกลุ่มละ 5 ก่อน แล้วนับต่อ จะนับง่ายขึ้นและไม่หลงค่ะ', mis: { [n - 1]: 'อาจจะนับข้ามไป 1 ' + cl, [n + 1]: 'อาจจะนับซ้ำไป 1 ' + cl } });
  } });
  def('ma.recog', 'ma', 'จำนวนและการนับ', 'การรู้จักตัวเลข (ไทย/อารบิก/คำอ่าน)', { expect: 12, gen(r, L) {
    const n = ri(r, L === 1 ? 0 : L === 2 ? 11 : 21, L === 1 ? 10 : L === 2 ? 30 : 100); const k = ri(r, 0, 2);
    const ds = nearNums(r, n, 3, 0, 100, 4);
    if (k === 0) return mc(r, String(n), ds.map(String), { prompt: 'เลขไทย ' + thDigits(n) + ' ตรงกับเลขใด', pic: big(thDigits(n)), say: ['เลขไทยนี้ ตรงกับเลขใดคะ', 'th'], hint: 'เทียบเลขไทยทีละหลักนะ ๑=1, ๒=2, ๓=3 ...', steps: ['เลขไทย ' + thDigits(n) + ' อ่านว่า ' + thaiWord(n), 'เขียนเป็นเลขอารบิกได้ ' + n], explain: thDigits(n) + ' = ' + n + ' อ่านว่า "' + thaiWord(n) + '"', alt: 'ท่องคู่กัน: ๑-1 ๒-2 ๓-3 ๔-4 ๕-5 ๖-6 ๗-7 ๘-8 ๙-9 ๐-0' });
    if (k === 1) return mc(r, String(n), ds.map(String), { prompt: 'คำว่า "' + thaiWord(n) + '" คือเลขใด', say: [thaiWord(n) + ' คือเลขใดคะ', 'th'], hint: 'ฟังเสียงหลักสิบก่อน แล้วค่อยฟังหลักหน่วย', steps: ['"' + thaiWord(n) + '"', 'เขียนเป็นตัวเลขได้ ' + n], explain: '"' + thaiWord(n) + '" เขียนเป็นตัวเลข ' + n + ' หรือเลขไทย ' + thDigits(n), alt: 'คำว่า "สิบ" คือหลักสิบ เช่น ยี่สิบ = 2 สิบ = 20 ค่ะ' });
    return mc(r, thaiWord(n), ds.map(thaiWord), { prompt: 'เลข ' + n + ' อ่านว่าอะไร', pic: big(String(n)), say: ['เลขนี้อ่านว่าอะไรคะ', 'th'], hint: 'อ่านหลักสิบก่อน แล้วอ่านหลักหน่วย', steps: [n + ' อ่านว่า ' + thaiWord(n)], explain: n + ' อ่านว่า "' + thaiWord(n) + '"', alt: 'ถ้าหลักหน่วยเป็น 1 และมีหลักสิบ เราอ่านว่า "เอ็ด" เช่น 21 ยี่สิบเอ็ด' });
  } });
  def('ma.compare', 'ma', 'การเปรียบเทียบจำนวน', 'การเปรียบเทียบจำนวน', { prereq: ['ma.count'], expect: 15, gen(r, L) {
    if (L === 1) {
      const [em, nm, cl] = pick(r, OBJ); let a = ri(r, 1, 9), b = ri(r, 1, 9); while (b === a) b = ri(r, 1, 9);
      const more = r() < 0.5; const ans = (more ? a > b : a < b) ? 'กลุ่ม A' : 'กลุ่ม B';
      return mc(r, ans, [ans === 'กลุ่ม A' ? 'กลุ่ม B' : 'กลุ่ม A'], { prompt: 'กลุ่มไหนมี' + nm + (more ? 'มากกว่า' : 'น้อยกว่า'), pic: '<div class="grp"><b>A</b>' + rep(em, a) + '</div><div class="grp"><b>B</b>' + rep(em, b) + '</div>', say: ['กลุ่มไหนมี' + nm + (more ? 'มากกว่า' : 'น้อยกว่า') + 'คะ', 'th'], hint: 'นับแต่ละกลุ่มก่อน แล้วเทียบกัน', steps: ['กลุ่ม A มี ' + a + ' ' + cl, 'กลุ่ม B มี ' + b + ' ' + cl, a + (a > b ? ' มากกว่า ' : ' น้อยกว่า ') + b], explain: ans + ' มี' + nm + (more ? 'มากกว่า' : 'น้อยกว่า') + 'ค่ะ', alt: 'จับคู่ทีละ 1 ต่อ 1 กลุ่มที่มีของเหลือแสดงว่ามากกว่า' });
    }
    const max = L === 2 ? 50 : 100; let a = ri(r, 1, max), b = ri(r, 1, max); while (b === a) b = ri(r, 1, max);
    const c = ri(r, 1, max); const nums = Array.from(new Set([a, b, c]));
    const big1 = r() < 0.5; const ans = big1 ? Math.max(...nums) : Math.min(...nums);
    return mc(r, String(ans), nums.filter(x => x !== ans).map(String), { prompt: 'เลขใด' + (big1 ? 'มากที่สุด' : 'น้อยที่สุด'), say: ['เลขใด' + (big1 ? 'มากที่สุด' : 'น้อยที่สุด') + 'คะ', 'th'], hint: 'ดูหลักสิบก่อน ถ้าหลักสิบเท่ากันค่อยดูหลักหน่วย', steps: ['เทียบหลักสิบของแต่ละจำนวน', 'จำนวนที่หลักสิบ' + (big1 ? 'มาก' : 'น้อย') + 'กว่า จะ' + (big1 ? 'มาก' : 'น้อย') + 'กว่า', 'คำตอบคือ ' + ans], explain: ans + ' ' + (big1 ? 'มากที่สุด' : 'น้อยที่สุด') + 'ในกลุ่มนี้', alt: 'นึกถึงเส้นจำนวน เลขที่อยู่ทางขวามากกว่าเลขที่อยู่ทางซ้ายเสมอ' });
  } });
  def('ma.sign', 'ma', 'การเปรียบเทียบจำนวน', 'เครื่องหมาย > < =', { prereq: ['ma.compare'], expect: 15, gen(r, L) {
    const max = rangeFor(L); const a = ri(r, 0, max); const b = r() < 0.2 ? a : ri(r, 0, max);
    const ans = a > b ? '>' : a < b ? '<' : '=';
    return mc(r, ans, ['>', '<', '='].filter(x => x !== ans), { prompt: a + ' ◻ ' + b + '  ควรเติมเครื่องหมายใด', say: ['เติมเครื่องหมายใดคะ', 'th'], hint: 'ปากของเครื่องหมาย > < จะอ้าหาเลขที่มากกว่าเสมอ', steps: ['เทียบ ' + a + ' กับ ' + b, a === b ? 'สองจำนวนเท่ากัน ใช้ =' : (a > b ? a + ' มากกว่า ' + b + ' ใช้ >' : a + ' น้อยกว่า ' + b + ' ใช้ <')], explain: a + ' ' + ans + ' ' + b, alt: 'นึกว่าเครื่องหมายเป็นปากจระเข้หิว มันจะอ้าปากกินเลขที่มากกว่าค่ะ', mis: { '>': 'ลองดูอีกทีนะ ปาก > อ้าไปทางซ้าย แปลว่าเลขซ้ายมากกว่า', '<': 'ปาก < อ้าไปทางขวา แปลว่าเลขขวามากกว่า' } });
  } });
  function addGen(r, L, inputMode) {
    let a, b;
    if (L === 1) { a = ri(r, 0, 9); b = ri(r, 0, 10 - a); }
    else if (L === 2) { a = ri(r, 3, 15); b = ri(r, 1, 20 - a); }
    else { a = ri(r, 10, 69); b = ri(r, 1, 99 - a); if (r() < 0.6) { b = ri(r, 1, 9) + 10 * ri(r, 0, Math.max(0, 8 - Math.floor(a / 10))); if (a + b > 99) b = 99 - a; } }
    const s = a + b; const [em, nm, cl] = pick(r, OBJ);
    const q = { prompt: a + ' + ' + b + ' = ?', say: [a + ' บวก ' + b + ' เท่ากับเท่าไรคะ', 'th'], pic: L === 1 ? '<div class="grp">' + rep(em, a) + '</div><div class="op">+</div><div class="grp">' + rep(em, b) + '</div>' : '',
      hint: L === 3 ? 'บวกหลักหน่วยก่อน แล้วค่อยบวกหลักสิบ' : 'เริ่มจากเลขที่มากกว่า แล้วนับต่อไปอีก ' + Math.min(a, b) + ' จำนวน',
      steps: L === 3 ? ['หลักหน่วย: ' + (a % 10) + ' + ' + (b % 10) + ' = ' + (a % 10 + b % 10), 'หลักสิบ: ' + Math.floor(a / 10) + '0 + ' + Math.floor(b / 10) + '0' + (a % 10 + b % 10 >= 10 ? ' และทด 1 สิบ' : ''), 'รวมได้ ' + s] :
        ['เริ่มที่ ' + Math.max(a, b), 'นับต่ออีก ' + Math.min(a, b) + ': ' + (Math.min(a, b) ? Array.from({ length: Math.min(a, b) }, (_, i) => Math.max(a, b) + i + 1).join(', ') : '(ไม่ต้องนับเพิ่ม)'), 'ดังนั้น ' + a + ' + ' + b + ' = ' + s],
      explain: a + ' + ' + b + ' = ' + s, alt: L === 3 ? 'ลองแยกเป็นสิบกับหน่วย เช่น ' + a + ' = ' + Math.floor(a / 10) * 10 + ' + ' + a % 10 + ' แล้วรวมทีละส่วน' : 'ลองใช้นิ้วมือ ชู ' + a + ' นิ้ว แล้วชูเพิ่มอีก ' + b + ' นิ้ว นับนิ้วทั้งหมดค่ะ',
      mis: { [s - 1]: 'เกือบถูกแล้ว! อาจนับเริ่มที่ตัวเลขเดิมซ้ำ ลองนับต่อจากเลขถัดไปนะ', [s + 1]: 'เกือบถูกแล้ว! อาจนับเกินไป 1', [Math.abs(a - b)]: 'โจทย์นี้เป็นการบวก (+) ไม่ใช่การลบนะคะ' }, expect: L === 3 ? 30 : 15 };
    if (inputMode) { q.type = 'input'; q.answer = s; return q; }
    return mc(r, s, nearNums(r, s, 3, 0, 120, 3), q);
  }
  def('ma.add', 'ma', 'การบวก', 'การบวก', { prereq: ['ma.count'], expect: 18, gen(r, L) { return addGen(r, L, r() < 0.4); } });
  function subGen(r, L, inputMode) {
    let a, b;
    if (L === 1) { a = ri(r, 1, 10); b = ri(r, 0, a); } else if (L === 2) { a = ri(r, 10, 20); b = ri(r, 1, a); } else { a = ri(r, 20, 99); b = ri(r, 1, a); if (r() < 0.6) b = Math.min(a, (a % 10 >= 1 ? ri(r, 0, a % 10) : 0) + 10 * ri(r, 0, Math.floor(a / 10) - 1)); }
    const d = a - b; const [em, nm, cl] = pick(r, OBJ);
    const q = { prompt: a + ' − ' + b + ' = ?', say: [a + ' ลบ ' + b + ' เท่ากับเท่าไรคะ', 'th'], pic: L === 1 ? '<div class="grp">' + rep(em, d) + Array.from({ length: b }, () => '<span class="em gone">' + em + '</span>').join('') + '</div>' : '',
      hint: L === 1 ? 'มี ' + a + ' หยิบออกไป ' + b + ' ดูว่าเหลือกี่อัน' : 'นับถอยหลังจาก ' + a + ' ไป ' + b + ' จำนวน หรือคิดว่า ' + b + ' บวกอะไรได้ ' + a,
      steps: L === 3 ? ['หลักหน่วย: ' + (a % 10) + ' − ' + (b % 10) + (a % 10 < b % 10 ? ' (ไม่พอ ต้องขอยืม 1 สิบ)' : ' = ' + (a % 10 - b % 10)), 'หลักสิบ: ลบกันต่อ', 'ได้ ' + d] : ['เริ่มที่ ' + a, 'นับถอยหลัง ' + b + ' ครั้ง: ' + (b ? Array.from({ length: b }, (_, i) => a - i - 1).join(', ') : '(ไม่ต้องนับ)'), 'เหลือ ' + d],
      explain: a + ' − ' + b + ' = ' + d + ' (ตรวจกลับ: ' + d + ' + ' + b + ' = ' + a + ')', alt: 'คิดแบบบวกกลับ: ' + b + ' ต้องบวกเพิ่มอีกเท่าไรถึงจะได้ ' + a + ' คำตอบคือ ' + d,
      mis: { [a + b]: 'โจทย์นี้เป็นการลบ (−) ไม่ใช่การบวกนะคะ ลบแล้วจะได้น้อยลง', [d + 1]: 'เกือบแล้ว! ลองนับถอยหลังอีกครั้งช้า ๆ', [d - 1]: 'เกือบแล้ว! อาจนับถอยหลังเกินไป 1' }, expect: L === 3 ? 30 : 15 };
    if (inputMode) { q.type = 'input'; q.answer = d; return q; }
    return mc(r, d, nearNums(r, d, 3, 0, 120, 3), q);
  }
  def('ma.sub', 'ma', 'การลบ', 'การลบ', { prereq: ['ma.add'], expect: 20, gen(r, L) { return subGen(r, L, r() < 0.4); } });
  def('ma.missing', 'ma', 'การบวก', 'หาจำนวนที่หายไป', { prereq: ['ma.add', 'ma.sub'], expect: 25, tags: ['reason'], gen(r, L) {
    const max = rangeFor(L); const c = ri(r, 2, max); const a = ri(r, 0, c); const b = c - a; const k = r() < 0.5;
    const ans = k ? b : a;
    return mc(r, ans, nearNums(r, ans, 3, 0, 100, 3), { prompt: k ? a + ' + ◻ = ' + c : '◻ + ' + b + ' = ' + c, say: ['จำนวนที่หายไปคือเท่าไรคะ', 'th'], hint: 'ถามตัวเองว่า ' + (k ? a : b) + ' ต้องเพิ่มอีกเท่าไรถึงจะเป็น ' + c, steps: ['เอา ' + c + ' − ' + (k ? a : b), '= ' + ans, 'ตรวจ: ' + a + ' + ' + b + ' = ' + c], explain: 'จำนวนที่หายไปคือ ' + ans, alt: 'เริ่มที่ ' + (k ? a : b) + ' แล้วนับขึ้นไปจนถึง ' + c + ' นับว่านับไปกี่ครั้ง', mis: { [c]: 'ช่องว่างไม่ใช่ผลรวม ลองหาว่าต้องเติมเท่าไรนะ', [a + c]: 'ลองใหม่นะ ถ้าเติมเลขนี้ผลรวมจะเกิน ' + c } });
  } });
  def('ma.pattern', 'ma', 'แบบรูปและลำดับ', 'แบบรูปของจำนวน', { prereq: ['ma.count'], expect: 25, tags: ['reason'], gen(r, L) {
    const step = L === 1 ? pick(r, [1, 2]) : L === 2 ? pick(r, [2, 5, 10, -1, -2]) : pick(r, [3, 4, 5, 10, -5, -10, -3]);
    const start = step > 0 ? ri(r, 0, 20) : ri(r, Math.abs(step) * 4 + 1, Math.abs(step) * 4 + 40); const seq = Array.from({ length: 5 }, (_, i) => start + i * step);
    const pos = L === 1 ? 4 : ri(r, 2, 4); const ans = seq[pos]; const shown = seq.map((x, i) => (i === pos ? '◻' : x)).join(', ');
    const q = { type: 'input', answer: ans, prompt: 'เติมตัวเลขในช่องว่าง: ' + shown, say: ['เติมตัวเลขที่หายไปคะ', 'th'], hint: 'ดูว่าแต่ละตัว' + (step > 0 ? 'เพิ่มขึ้น' : 'ลดลง') + 'ทีละเท่าไร', steps: ['ดูคู่ที่อยู่ติดกัน: ' + seq[0] + ' → ' + seq[1] + ' ' + (step > 0 ? 'เพิ่ม' : 'ลด') + 'ทีละ ' + Math.abs(step), 'ดังนั้นช่องว่างคือ ' + ans], explain: 'แบบรูปนี้' + (step > 0 ? 'เพิ่มขึ้น' : 'ลดลง') + 'ทีละ ' + Math.abs(step) + ' คำตอบคือ ' + ans, alt: 'ลองกระโดดบนเส้นจำนวน กระโดดครั้งละ ' + Math.abs(step) + ' ช่อง' };
    return q;
  } });
  def('ma.seq', 'ma', 'แบบรูปและลำดับ', 'ก่อน หลัง ระหว่าง', { prereq: ['ma.count'], expect: 12, gen(r, L) {
    const max = rangeFor(L); const n = ri(r, 2, Math.min(98, max)); const k = ri(r, 0, 2);
    const t = ['อยู่ก่อน ' + n, 'อยู่หลัง ' + n, 'อยู่ระหว่าง ' + (n - 1) + ' กับ ' + (n + 1)][k]; const ans = [n - 1, n + 1, n][k];
    return mc(r, ans, nearNums(r, ans, 3, 0, 100, 2), { prompt: 'จำนวนใด' + t, say: ['จำนวนใด' + t + 'คะ', 'th'], hint: k === 0 ? 'ก่อน = น้อยกว่า 1' : k === 1 ? 'หลัง = มากกว่า 1' : 'ระหว่าง = อยู่ตรงกลาง', steps: ['นับ: ' + (n - 1) + ', ' + n + ', ' + (n + 1), 'คำตอบคือ ' + ans], explain: 'จำนวนที่' + t + ' คือ ' + ans, alt: 'นึกถึงบ้านเลขที่เรียงกัน บ้านที่อยู่ก่อนจะน้อยกว่า 1 บ้านที่อยู่หลังจะมากกว่า 1' });
  } });
  const WP_ADD = [
    (n, a, b, o) => [n + 'มี' + o[1] + ' ' + a + ' ' + o[2] + ' แม่ให้อีก ' + b + ' ' + o[2] + ' ตอนนี้' + n + 'มี' + o[1] + 'กี่' + o[2]],
    (n, a, b, o) => ['ในตะกร้ามี' + o[1] + ' ' + a + ' ' + o[2] + ' ' + n + 'ใส่เพิ่ม ' + b + ' ' + o[2] + ' ในตะกร้ามี' + o[1] + 'ทั้งหมดกี่' + o[2]],
    (n, a, b, o) => [n + 'เก็บ' + o[1] + 'ได้ตอนเช้า ' + a + ' ' + o[2] + ' ตอนเย็นอีก ' + b + ' ' + o[2] + ' รวมเก็บได้กี่' + o[2]]
  ];
  const WP_SUB = [
    (n, a, b, o) => [n + 'มี' + o[1] + ' ' + a + ' ' + o[2] + ' แบ่งให้เพื่อน ' + b + ' ' + o[2] + ' เหลือกี่' + o[2]],
    (n, a, b, o) => ['บนโต๊ะมี' + o[1] + ' ' + a + ' ' + o[2] + ' ' + n + 'หยิบไป ' + b + ' ' + o[2] + ' เหลือบนโต๊ะกี่' + o[2]],
    (n, a, b, o) => [n + 'มี' + o[1] + ' ' + a + ' ' + o[2] + ' หายไป ' + b + ' ' + o[2] + ' ยังเหลืออยู่กี่' + o[2]]
  ];
  def('ma.word', 'ma', 'โจทย์ปัญหา', 'โจทย์ปัญหาการบวกลบ', { prereq: ['ma.add', 'ma.sub'], expect: 40, tags: ['reason'], gen(r, L) {
    const o = pick(r, OBJ.filter(x => x[0] !== '🚗')); const n = pick(r, KIDS); const add = r() < 0.5; const max = rangeFor(L) === 99 ? 50 : rangeFor(L);
    let a, b, ans; if (add) { a = ri(r, 1, max - 1); b = ri(r, 1, max - a); ans = a + b; } else { a = ri(r, 2, max); b = ri(r, 1, a - 1); ans = a - b; }
    const text = (add ? pick(r, WP_ADD) : pick(r, WP_SUB))(n, a, b, o)[0];
    return mc(r, ans, (add ? [] : [a + b]).concat(nearNums(r, ans, 3, 0, 100, 3)).slice(0, 3), { prompt: text, say: [text, 'th'], pic: max <= 10 ? '<div class="grp">' + rep(o[0], a) + '</div>' : big(o[0]), hint: add ? 'คำว่า "ให้อีก/เพิ่ม/รวม" แปลว่าเอามารวมกัน ใช้การบวก' : 'คำว่า "แบ่งให้/หยิบไป/เหลือ" แปลว่าน้อยลง ใช้การลบ', steps: ['สิ่งที่รู้: ' + a + ' ' + o[2] + ' และ ' + b + ' ' + o[2], add ? 'จำนวนเพิ่มขึ้น → ใช้การบวก' : 'จำนวนลดลง → ใช้การลบ', a + (add ? ' + ' : ' − ') + b + ' = ' + ans], explain: 'คำตอบคือ ' + ans + ' ' + o[2], alt: 'ลองวาดวงกลมแทน' + o[1] + ' ' + a + ' วง แล้ว' + (add ? 'วาดเพิ่ม ' : 'ขีดฆ่าออก ') + b + ' วง นับวงที่' + (add ? 'มีทั้งหมด' : 'เหลือ'), mis: add ? { [Math.abs(a - b)]: 'โจทย์นี้มีของเพิ่มขึ้น ลองใช้การบวกนะคะ' } : { [a + b]: 'โจทย์นี้มีของลดลง ลองใช้การลบนะคะ' } });
  } });
  const SHAPES_TH = { circle: 'วงกลม', square: 'สี่เหลี่ยมจัตุรัส', triangle: 'สามเหลี่ยม', rectangle: 'สี่เหลี่ยมผืนผ้า', oval: 'วงรี', star: 'ดาว', heart: 'หัวใจ', diamond: 'สี่เหลี่ยมขนมเปียกปูน', pentagon: 'ห้าเหลี่ยม', hexagon: 'หกเหลี่ยม' };
  const SIDES = { triangle: 3, square: 4, rectangle: 4, diamond: 4, pentagon: 5, hexagon: 6, circle: 0, oval: 0 };
  const REAL_SHAPES = [['⚽', 'circle', 'ลูกบอล'], ['🕐', 'circle', 'นาฬิกา'], ['🍕', 'triangle', 'พิซซ่า 1 ชิ้น'], ['🚪', 'rectangle', 'ประตู'], ['📺', 'rectangle', 'โทรทัศน์'], ['🎲', 'square', 'ลูกเต๋า (ด้านหนึ่ง)'], ['🥚', 'oval', 'ไข่'], ['🍩', 'circle', 'โดนัท']];
  def('ma.shape', 'ma', 'เรขาคณิต', 'รูปทรงและรูปเรขาคณิต', { expect: 15, gen(r, L) {
    const basic = L === 1 ? ['circle', 'square', 'triangle', 'rectangle', 'star', 'heart'] : ['circle', 'square', 'triangle', 'rectangle', 'oval', 'diamond', 'pentagon', 'hexagon'];
    const k = L === 1 ? ri(r, 0, 1) : ri(r, 0, 2);
    if (k === 0) { const s = pick(r, basic); const col = pick(r, ['red', 'blue', 'yellow', 'green', 'purple']); return mc(r, SHAPES_TH[s], sample(r, basic.filter(x => x !== s), 3).map(x => SHAPES_TH[x]), { prompt: 'รูปนี้คือรูปอะไร', pic: shapeSVG(s, col, 120), say: ['รูปนี้คือรูปอะไรคะ', 'th'], hint: 'นับด้านและมุมของรูปดูนะ', steps: ['ดูขอบของรูป', SIDES[s] ? 'มี ' + SIDES[s] + ' ด้าน' : 'ขอบโค้ง ไม่มีมุม', 'คือ' + SHAPES_TH[s]], explain: 'รูปนี้คือ' + SHAPES_TH[s], alt: 'ลองใช้นิ้วลากไปตามขอบรูป นับว่าต้องเลี้ยวกี่ครั้ง' }); }
    if (k === 1) { const it = pick(r, REAL_SHAPES); return mc(r, { t: SHAPES_TH[it[1]], pic: shapeSVG(it[1], 'yellow', 56) }, sample(r, ['circle', 'square', 'triangle', 'rectangle', 'oval'].filter(x => x !== it[1]), 3).map(x => ({ t: SHAPES_TH[x], pic: shapeSVG(x, 'yellow', 56) })), { prompt: it[2] + ' มีรูปร่างคล้ายรูปใด', pic: big(it[0]), say: [it[2] + ' มีรูปร่างคล้ายรูปใดคะ', 'th'], hint: 'มองขอบนอกของ' + it[2], steps: ['ดูขอบของ' + it[2], 'คล้าย' + SHAPES_TH[it[1]]], explain: it[2] + ' มีรูปร่างคล้าย' + SHAPES_TH[it[1]], alt: 'ลองนึกภาพวาดเส้นรอบ' + it[2] + ' จะได้รูปอะไร' }); }
    const s = pick(r, ['triangle', 'square', 'rectangle', 'pentagon', 'hexagon']); const n = SIDES[s];
    return mc(r, n, [3, 4, 5, 6, 0].filter(x => x !== n).slice(0, 3), { prompt: 'รูปนี้มีกี่ด้าน', pic: shapeSVG(s, 'green', 120), say: ['รูปนี้มีกี่ด้านคะ', 'th'], hint: 'ด้าน คือเส้นตรงที่เป็นขอบของรูป นับทีละเส้น', steps: ['นับเส้นตรงรอบรูป', 'ได้ ' + n + ' ด้าน'], explain: SHAPES_TH[s] + 'มี ' + n + ' ด้าน และ ' + n + ' มุม', alt: 'ทำเครื่องหมายที่ด้านแรกที่นับ แล้วนับวนไปจนกลับมาที่เดิม' });
  } });
  const HEAVY = [['🐘', 'ช้าง', '🐜', 'มด'], ['🚗', 'รถยนต์', '🚲', 'จักรยาน'], ['🍉', 'แตงโม', '🍒', 'เชอร์รี'], ['🪨', 'ก้อนหิน', '🪶', 'ขนนก'], ['🐄', 'วัว', '🐔', 'ไก่'], ['📚', 'หนังสือหลายเล่ม', '📄', 'กระดาษแผ่นเดียว']];
  def('ma.measure', 'ma', 'การวัด', 'การวัดความยาวและน้ำหนัก', { expect: 18, gen(r, L) {
    const k = ri(r, 0, 2);
    if (k === 0) { const n = 3; const lens = sample(r, [3, 5, 7, 9, 10, 4, 6], n); const want = r() < 0.5; const target = want ? Math.max(...lens) : Math.min(...lens); const ans = 'ABC'[lens.indexOf(target)];
      return mc(r, 'ดินสอ ' + ans, ['A', 'B', 'C'].filter(x => x !== ans).map(x => 'ดินสอ ' + x), { prompt: 'ดินสอแท่งใด' + (want ? 'ยาวที่สุด' : 'สั้นที่สุด'), pic: barsSVG(lens, ['#f5b700', '#2f6fe4', '#e5484d']), say: ['ดินสอแท่งใด' + (want ? 'ยาวที่สุด' : 'สั้นที่สุด') + 'คะ', 'th'], hint: 'ทุกแท่งเริ่มที่เส้นเดียวกัน ดูว่าแท่งไหนไปไกลที่สุด', steps: ['ดูปลายด้านขวาของแต่ละแท่ง', 'แท่ง ' + ans + (want ? ' ยาวไปไกลที่สุด' : ' สั้นที่สุด')], explain: 'ดินสอ ' + ans + ' ' + (want ? 'ยาวที่สุด' : 'สั้นที่สุด'), alt: 'เวลาเทียบความยาว ต้องวางปลายด้านหนึ่งให้ตรงกันก่อนเสมอ' }); }
    if (k === 1) { const h = pick(r, HEAVY); const heavy = r() < 0.5; const ans = heavy ? h[1] : h[3];
      return mc(r, { t: ans, pic: big(heavy ? h[0] : h[2]) }, [{ t: heavy ? h[3] : h[1], pic: big(heavy ? h[2] : h[0]) }], { prompt: 'สิ่งใด' + (heavy ? 'หนักกว่า' : 'เบากว่า'), say: ['สิ่งใด' + (heavy ? 'หนักกว่า' : 'เบากว่า') + 'คะ', 'th'], hint: 'นึกว่าถ้าต้องยกเอง อันไหนยกยากกว่า', steps: [h[1] + 'หนักกว่า' + h[3]], explain: (heavy ? h[1] + 'หนักกว่า' + h[3] : h[3] + 'เบากว่า' + h[1]), alt: 'ถ้าวางบนตาชั่งสองแขน ข้างที่หนักกว่าจะต่ำลง' }); }
    const n = ri(r, 2, L === 1 ? 6 : 10);
    return mc(r, n, nearNums(r, n, 3, 1, 12, 2), { prompt: 'ริบบิ้นยาวเท่ากับบล็อกกี่ก้อน', pic: '<div class="ruler"><div class="rib" style="width:' + n * 34 + 'px"></div><div class="blocks">' + Array.from({ length: n }, () => '<i></i>').join('') + '</div></div>', say: ['ริบบิ้นยาวเท่ากับบล็อกกี่ก้อนคะ', 'th'], hint: 'นับบล็อกที่อยู่ใต้ริบบิ้น', steps: ['นับบล็อกทีละก้อน', 'ได้ ' + n + ' ก้อน'], explain: 'ริบบิ้นยาว ' + n + ' บล็อก', alt: 'บล็อกแต่ละก้อนยาวเท่ากัน จึงใช้วัดความยาวได้' });
  } });
  def('ma.time', 'ma', 'เวลา', 'การดูเวลา', { expect: 25, gen(r, L) {
    const h = ri(r, 1, 12); const m = L === 1 ? 0 : L === 2 ? pick(r, [0, 30]) : pick(r, [0, 15, 30, 45]);
    const f = (hh, mm) => hh + ':' + (mm < 10 ? '0' : '') + mm; const ans = f(h, m);
    const ds = [f(h % 12 + 1, m), f(m === 0 ? h : h, (m + 30) % 60), f((h + 10) % 12 + 1, m), f(m / 5 || 12, h * 5 % 60)].filter(x => x !== ans);
    return mc(r, ans, ds.slice(0, 3), { prompt: 'นาฬิกาบอกเวลาเท่าไร', pic: clockSVG(h, m), say: ['นาฬิกาบอกเวลาเท่าไรคะ', 'th'], hint: 'เข็มสั้น (สีแดง) บอกชั่วโมง เข็มยาว (สีฟ้า) บอกนาที', steps: ['เข็มสั้นชี้ที่ ' + h + (m >= 30 ? ' (เลยมาครึ่งทาง)' : ''), m === 0 ? 'เข็มยาวชี้ที่ 12 แปลว่าตรงชั่วโมง' : 'เข็มยาวชี้ที่ ' + (m / 5) + ' แปลว่า ' + m + ' นาที', 'เวลา ' + ans], explain: 'เวลา ' + ans + (m === 0 ? ' (' + h + ' นาฬิกาตรง)' : m === 30 ? ' (' + h + ' นาฬิกาครึ่ง)' : ''), alt: 'เข็มยาวเดินหนึ่งตัวเลข = 5 นาที ถ้าชี้ที่ 6 คือ 30 นาที หรือครึ่งชั่วโมง' });
  } });
  def('ma.money', 'ma', 'เงิน', 'เงินเหรียญและธนบัตร', { prereq: ['ma.add'], expect: 30, gen(r, L) {
    if (L === 3 && r() < 0.5) { const have = pick(r, [20, 50, 100]); const cost = ri(r, 5, have - 1); const it = pick(r, ['ขนม', 'นม', 'สมุด', 'ดินสอสี', 'ไอศกรีม']); const ans = have - cost;
      return mc(r, ans, nearNums(r, ans, 3, 0, 100, 3), { prompt: 'มีเงิน ' + have + ' บาท ซื้อ' + it + ' ' + cost + ' บาท จะได้เงินทอนกี่บาท', pic: moneySVG(have), say: ['มีเงิน ' + have + ' บาท ซื้อ' + it + ' ' + cost + ' บาท จะได้เงินทอนกี่บาทคะ', 'th'], hint: 'เงินทอน = เงินที่มี − ราคาของ', steps: [have + ' − ' + cost, '= ' + ans + ' บาท'], explain: 'ได้เงินทอน ' + ans + ' บาท', alt: 'นับต่อจาก ' + cost + ' ขึ้นไปจนถึง ' + have + ' ว่าต้องนับเพิ่มอีกเท่าไร', mis: { [have + cost]: 'เงินทอนต้องน้อยกว่าเงินที่มีนะคะ ลองใช้การลบ' } }); }
    const pool = L === 1 ? [1, 2, 5] : L === 2 ? [1, 2, 5, 10] : [1, 5, 10, 20, 50]; const n = L === 1 ? ri(r, 2, 3) : ri(r, 2, 4);
    const coins = Array.from({ length: n }, () => pick(r, pool)).sort((a, b) => b - a); const s = coins.reduce((a, b) => a + b, 0);
    return mc(r, s, nearNums(r, s, 3, 1, 200, 4), { prompt: 'รวมเป็นเงินกี่บาท', pic: '<div class="money">' + coins.map(moneySVG).join('') + '</div>', say: ['รวมเป็นเงินกี่บาทคะ', 'th'], hint: 'เริ่มจากเหรียญหรือธนบัตรที่มีค่ามากที่สุดก่อน แล้วบวกเพิ่มทีละอัน', steps: coins.map((c, i) => (i === 0 ? 'เริ่ม ' + c : '+ ' + c + ' = ' + coins.slice(0, i + 1).reduce((a, b) => a + b, 0))), explain: coins.join(' + ') + ' = ' + s + ' บาท', alt: 'ตัวเลขบนเหรียญบอกค่าของเหรียญ ไม่ใช่จำนวนเหรียญ เช่น เหรียญ 5 หนึ่งเหรียญ = 5 บาท', mis: { [n]: 'นั่นคือจำนวนเหรียญ ลองรวมค่าที่เขียนบนเหรียญนะคะ' } });
  } });
  def('ma.mult', 'ma', 'การคูณเบื้องต้น', 'แนวคิดการคูณ (กลุ่มเท่า ๆ กัน)', { prereq: ['ma.add'], expect: 30, tags: ['reason'], gen(r, L) {
    const g = ri(r, 2, L === 1 ? 3 : L === 2 ? 4 : 5), e = ri(r, 2, L === 1 ? 3 : 5); const o = pick(r, OBJ.slice(0, 6)); const ans = g * e;
    return mc(r, ans, [g + e].concat(nearNums(r, ans, 3, 1, 30, 3)).filter(x => x !== ans).slice(0, 3), { prompt: 'มีจาน ' + g + ' ใบ ใบละ ' + e + ' ' + o[2] + ' รวมมี' + o[1] + 'กี่' + o[2], pic: '<div class="plates">' + Array.from({ length: g }, () => '<div class="plate">' + rep(o[0], e) + '</div>').join('') + '</div>', say: ['มีจาน ' + g + ' ใบ ใบละ ' + e + ' ' + o[2] + ' รวมมี' + o[1] + 'กี่' + o[2] + 'คะ', 'th'], hint: 'บวก ' + e + ' ซ้ำกัน ' + g + ' ครั้ง', steps: [Array(g).fill(e).join(' + '), '= ' + ans], explain: e + ' + ... (' + g + ' ครั้ง) = ' + ans + ' หรือ ' + g + ' × ' + e + ' = ' + ans, alt: 'นับทีละกลุ่มแบบกระโดด: ' + Array.from({ length: g }, (_, i) => (i + 1) * e).join(', '), mis: { [g + e]: 'จำนวนจานบวกจำนวนผลไม่ใช่คำตอบนะคะ ต้องนับของในทุกจาน' } });
  } });
  const LOGIC = ['🍎', '🍌', '🍇', '⭐', '🐟', '🌸'];
  def('ma.logic', 'ma', 'คณิตศาสตร์เชิงตรรกะ', 'สมการภาพ (คณิตเชิงตรรกะ)', { prereq: ['ma.add', 'ma.mult'], expect: 45, tags: ['reason'], gen(r, L) {
    const [x, y] = sample(r, LOGIC, 2); const vx = ri(r, 1, L === 1 ? 4 : 6), vy = ri(r, 1, L === 1 ? 4 : 8);
    if (L === 1) { const n = 2; return mc(r, vx, [vx * n].concat(nearNums(r, vx, 3, 0, 20, 2)).slice(0, 3), { prompt: x + ' + ' + x + ' = ' + vx * n + '   ดังนั้น ' + x + ' = ?', say: ['ภาพนี้มีค่าเท่าไรคะ', 'th'], hint: 'ภาพที่เหมือนกันมีค่าเท่ากัน', steps: ['สองภาพรวมกันได้ ' + vx * n, 'แบ่งเป็นสองส่วนเท่า ๆ กัน', 'ได้ส่วนละ ' + vx], explain: x + ' = ' + vx + ' เพราะ ' + vx + ' + ' + vx + ' = ' + vx * 2, alt: 'ลองเดา: ถ้า ' + x + ' = 1 จะได้ 2 ... ลองเพิ่มไปเรื่อย ๆ จนได้ ' + vx * 2 }); }
    const k = L === 2 ? 2 : 3;
    return mc(r, vy, nearNums(r, vy, 3, 0, 30, 2), { prompt: Array(k).fill(x).join(' + ') + ' = ' + vx * k + '\n' + x + ' + ' + y + ' = ' + (vx + vy) + '\n' + y + ' = ?', say: ['ภาพที่สองมีค่าเท่าไรคะ', 'th'], hint: 'หาค่าของ ' + x + ' จากบรรทัดแรกก่อน', steps: [x + ' = ' + vx + ' (เพราะ ' + Array(k).fill(vx).join(' + ') + ' = ' + vx * k + ')', vx + ' + ' + y + ' = ' + (vx + vy), y + ' = ' + (vx + vy) + ' − ' + vx + ' = ' + vy], explain: y + ' = ' + vy, alt: 'แก้ทีละบรรทัด เหมือนไขปริศนา บรรทัดแรกให้คำใบ้สำหรับบรรทัดที่สอง' });
  } });

  // ===================== REASONING (iq) =====================
  const PAT_SET = [['🔴', '🔵', '🟡', '🟢'], ['🍎', '🍌', '🍇', '🍓'], ['🐱', '🐶', '🐰', '🐻'], ['⭐', '🌙', '☀️', '☁️'], ['▲', '■', '●', '◆']];
  def('iq.pattern', 'iq', 'แบบรูป', 'แบบรูปภาพ (อะไรต่อไป)', { expect: 20, tags: ['reason'], gen(r, L) {
    const set = pick(r, PAT_SET); const unitLen = L === 1 ? 2 : L === 2 ? pick(r, [3, 2]) : 3;
    const unit = L === 3 ? pick(r, [[0, 0, 1], [0, 1, 1], [0, 1, 2], [0, 1, 2, 1]]) : unitLen === 2 ? [0, 1] : pick(r, [[0, 1, 2], [0, 0, 1]]);
    const sym = sample(r, set, 3); const len = unit.length * 2 + ri(r, 1, unit.length - 1 || 1); const seq = Array.from({ length: len + 1 }, (_, i) => sym[unit[i % unit.length]]);
    const ans = seq[len];
    return mc(r, { t: '', pic: big(ans), say: '' }, set.filter(x => x !== ans).slice(0, 3).map(x => ({ t: '', pic: big(x) })), { prompt: 'ภาพต่อไปคืออะไร', pic: '<div class="seq">' + seq.slice(0, len).map(s => '<span class="em">' + s + '</span>').join('') + '<span class="em q">?</span></div>', say: ['ภาพต่อไปคืออะไรคะ', 'th'], hint: 'หาชุดที่ซ้ำกัน แล้ววนต่อ', steps: ['ชุดที่ซ้ำคือ ' + unit.map(i => sym[i]).join(' '), 'วนต่อไปจะได้ ' + ans], explain: 'แบบรูปซ้ำทีละชุด (' + unit.map(i => sym[i]).join(' ') + ') ภาพต่อไปจึงเป็น ' + ans, alt: 'ลองอ่านออกเสียงเป็นจังหวะ เช่น "แดง ฟ้า แดง ฟ้า" จะได้ยินว่าอะไรมาต่อ' });
  } });
  const CATS = [['สัตว์', ['🐶', '🐱', '🐮', '🐷', '🐸', '🐵', '🐔', '🐟']], ['ผลไม้', ['🍎', '🍌', '🍇', '🍉', '🍍', '🍓', '🥭', '🍊']], ['ยานพาหนะ', ['🚗', '🚌', '🚲', '✈️', '🚂', '🚢', '🛵', '🚁']], ['เครื่องเขียน', ['✏️', '🖍️', '📏', '📒', '✂️', '🖊️']], ['เสื้อผ้า', ['👕', '👖', '👗', '🧦', '🧢', '👟']], ['ผัก', ['🥕', '🥦', '🌽', '🥒', '🍆', '🥬']]];
  def('iq.odd', 'iq', 'การจัดประเภท', 'ภาพใดไม่เข้าพวก', { expect: 20, tags: ['reason'], gen(r, L) {
    const [a, b] = sample(r, CATS, 2); const ins = sample(r, a[1], 3); const odd = pick(r, b[1]);
    return mc(r, { t: '', pic: big(odd) }, ins.map(x => ({ t: '', pic: big(x) })), { prompt: 'ภาพใดไม่เข้าพวก', say: ['ภาพใดไม่เข้าพวกคะ', 'th'], hint: 'ดูว่าสามภาพเป็นพวกเดียวกันอย่างไร', steps: ['สามภาพเป็น' + a[0], odd + ' เป็น' + b[0]], explain: odd + ' ไม่เข้าพวก เพราะเป็น' + b[0] + ' ส่วนภาพอื่นเป็น' + a[0], alt: 'ลองตั้งชื่อกลุ่มให้แต่ละภาพ ภาพที่ชื่อกลุ่มไม่เหมือนเพื่อนคือคำตอบ' });
  } });
  def('iq.classify', 'iq', 'การจัดประเภท', 'จัดเข้ากลุ่ม', { expect: 18, tags: ['reason'], gen(r, L) {
    const cats = sample(r, CATS, 4); const target = cats[0]; const item = pick(r, target[1]);
    return mc(r, target[0], cats.slice(1).map(c => c[0]), { prompt: 'ภาพนี้อยู่ในกลุ่มใด', pic: big(item), say: ['ภาพนี้อยู่ในกลุ่มใดคะ', 'th'], hint: 'นึกว่าเราใช้ หรือพบสิ่งนี้ที่ไหน', steps: [item + ' เป็น' + target[0]], explain: item + ' อยู่ในกลุ่ม' + target[0], alt: 'ลองนึกถึงสิ่งอื่นที่เหมือนกันกับภาพนี้ แล้วตั้งชื่อกลุ่ม' });
  } });
  const ANALOG = [['🐦', 'รัง', '🐝', 'รังผึ้ง', ['ทะเล', 'ถ้ำ', 'ต้นไม้']], ['🐟', 'น้ำ', '🐦', 'ท้องฟ้า', ['ดิน', 'ไฟ', 'ทราย']], ['👟', 'เท้า', '🧤', 'มือ', ['หัว', 'ตา', 'หู']], ['☀️', 'กลางวัน', '🌙', 'กลางคืน', ['ตอนเช้า', 'ฤดูร้อน', 'วันหยุด']], ['🐄', 'นม', '🐔', 'ไข่', ['ขน', 'ข้าว', 'น้ำผึ้ง']], ['✏️', 'เขียน', '✂️', 'ตัด', ['ลบ', 'วาด', 'อ่าน']], ['👩‍🍳', 'ทำอาหาร', '👨‍⚕️', 'รักษาคนป่วย', ['สอนหนังสือ', 'ขับรถ', 'ปลูกผัก']], ['🧊', 'เย็น', '🔥', 'ร้อน', ['เปียก', 'แข็ง', 'นุ่ม']], ['🐱', 'ลูกแมว', '🐶', 'ลูกสุนัข', ['ลูกไก่', 'ลูกเป็ด', 'ลูกวัว']], ['👁️', 'มองเห็น', '👂', 'ได้ยิน', ['ดมกลิ่น', 'รับรส', 'สัมผัส']]];
  def('iq.analogy', 'iq', 'การคิดเชิงเหตุผล', 'อุปมาอุปไมย (คู่ความสัมพันธ์)', { expect: 30, tags: ['reason'], gen(r, L) {
    const a = pick(r, ANALOG);
    return mc(r, a[3], a[4], { prompt: a[0] + ' คู่กับ ' + a[1] + '\n' + a[2] + ' คู่กับ ?', say: [a[0] + ' คู่กับ ' + a[1] + ' แล้ว ' + 'ภาพที่สอง คู่กับอะไรคะ', 'th'], hint: 'ดูว่าคู่แรกเกี่ยวข้องกันอย่างไร แล้วใช้ความสัมพันธ์เดียวกัน', steps: ['คู่แรก: ' + a[0] + ' → ' + a[1], 'ความสัมพันธ์แบบเดียวกัน: ' + a[2] + ' → ' + a[3]], explain: a[2] + ' คู่กับ ' + a[3] + ' เหมือนที่ ' + a[0] + ' คู่กับ ' + a[1], alt: 'ลองพูดเป็นประโยค: "' + a[0] + ' ... ' + a[1] + '" แล้วเปลี่ยนเป็นภาพที่สอง' });
  } });
  def('iq.spatial', 'iq', 'มิติสัมพันธ์', 'มิติสัมพันธ์และตำแหน่ง', { expect: 25, tags: ['reason'], gen(r, L) {
    const items = sample(r, ['🐱', '🐶', '🐰', '🐻', '🐸', '🐵'], L === 1 ? 3 : 5); const i = ri(r, 0, items.length - 1);
    const k = ri(r, 0, 2);
    if (k === 0) { const q = r() < 0.5; const tgt = q ? 0 : items.length - 1; return mc(r, { t: '', pic: big(items[tgt]) }, items.filter((_, j) => j !== tgt).slice(0, 3).map(x => ({ t: '', pic: big(x) })), { prompt: 'สัตว์ตัวใดอยู่' + (q ? 'ซ้ายสุด' : 'ขวาสุด'), pic: '<div class="seq">' + items.map(s => '<span class="em">' + s + '</span>').join('') + '</div>', say: ['สัตว์ตัวใดอยู่' + (q ? 'ซ้ายสุด' : 'ขวาสุด') + 'คะ', 'th'], hint: 'มือที่หนูใช้จับช้อนส่วนใหญ่คือมือขวา อีกข้างคือซ้าย', steps: [(q ? 'ซ้ายสุด' : 'ขวาสุด') + ' คือ ' + items[tgt]], explain: items[tgt] + ' อยู่' + (q ? 'ซ้ายสุด' : 'ขวาสุด'), alt: 'ยกมือซ้ายขึ้น แล้วชี้ไปทางเดียวกับมือซ้าย ตัวที่อยู่ปลายสุดทางนั้นคือซ้ายสุด' }); }
    if (k === 1 && items.length >= 3) { const j = ri(r, 1, items.length - 2); return mc(r, { t: '', pic: big(items[j]) }, items.filter((_, x) => x !== j).slice(0, 3).map(x => ({ t: '', pic: big(x) })), { prompt: 'สัตว์ตัวใดอยู่ระหว่าง ' + items[j - 1] + ' กับ ' + items[j + 1], pic: '<div class="seq">' + items.map(s => '<span class="em">' + s + '</span>').join('') + '</div>', say: ['สัตว์ตัวใดอยู่ตรงกลางระหว่างสองตัวนี้คะ', 'th'], hint: 'หาตัวที่อยู่ติดกับทั้งสองตัว', steps: ['ตัวที่อยู่ระหว่างคือ ' + items[j]], explain: items[j] + ' อยู่ระหว่าง ' + items[j - 1] + ' กับ ' + items[j + 1], alt: 'ระหว่าง แปลว่าอยู่ตรงกลาง มีเพื่อนสองข้าง' }); }
    const n = ri(r, 1, items.length); return mc(r, { t: '', pic: big(items[n - 1]) }, items.filter((_, x) => x !== n - 1).slice(0, 3).map(x => ({ t: '', pic: big(x) })), { prompt: 'นับจากซ้าย ตัวที่ ' + n + ' คือตัวใด', pic: '<div class="seq">' + items.map(s => '<span class="em">' + s + '</span>').join('') + '</div>', say: ['นับจากซ้าย ตัวที่ ' + n + ' คือตัวใดคะ', 'th'], hint: 'เริ่มนับ 1 จากตัวซ้ายสุด', steps: ['นับ 1 ถึง ' + n + ' จากซ้าย', 'ได้ ' + items[n - 1]], explain: 'ตัวที่ ' + n + ' จากซ้ายคือ ' + items[n - 1], alt: 'ชี้นิ้วทีละตัวพร้อมนับออกเสียง' });
  } });
  def('iq.matching', 'iq', 'การจับคู่', 'จับคู่สิ่งที่สัมพันธ์กัน', { expect: 40, tags: ['reason'], gen(r, L) {
    const pairs = sample(r, [['🐄', '🥛'], ['🐔', '🥚'], ['🐝', '🍯'], ['🌧️', '☂️'], ['🦷', '🪥'], ['⚽', '🥅'], ['✏️', '📒'], ['🔑', '🔒'], ['🐒', '🍌'], ['🐰', '🥕'], ['☀️', '🕶️'], ['🧦', '👟']], L === 1 ? 3 : 4);
    return { type: 'match', pairs, prompt: 'จับคู่ภาพที่เกี่ยวข้องกัน', say: ['จับคู่ภาพที่เกี่ยวข้องกันนะคะ แตะภาพซ้าย แล้วแตะภาพขวาที่เป็นคู่กัน', 'th'], hint: 'คิดว่าแต่ละสิ่งใช้คู่กับอะไร หรือได้อะไรจากมัน', steps: pairs.map(p => p[0] + ' คู่กับ ' + p[1]), explain: pairs.map(p => p[0] + '–' + p[1]).join('  '), alt: 'เริ่มจากคู่ที่หนูมั่นใจที่สุดก่อน แล้วค่อยจับคู่ที่เหลือ' };
  } });
  def('iq.problem', 'iq', 'การแก้ปัญหา', 'แก้ปัญหาเชิงเหตุผล', { expect: 40, tags: ['reason'], gen(r, L) {
    const P = [
      () => { const n = pick(r, KIDS), m = pick(r, KIDS.filter(x => x !== n)), o = pick(r, KIDS.filter(x => x !== n && x !== m)); return [n + 'สูงกว่า' + m + ' ' + m + 'สูงกว่า' + o + ' ใครสูงที่สุด', n, [m, o], [n + ' > ' + m + ' > ' + o, 'ดังนั้น' + n + 'สูงที่สุด']]; },
      () => { const n = pick(r, KIDS), m = pick(r, KIDS.filter(x => x !== n)), o = pick(r, KIDS.filter(x => x !== n && x !== m)); return [n + 'มาถึงโรงเรียนก่อน' + m + ' ' + o + 'มาถึงหลัง' + m + ' ใครมาถึงคนสุดท้าย', o, [n, m], ['ลำดับการมาถึง: ' + n + ' → ' + m + ' → ' + o, o + 'มาคนสุดท้าย']]; },
      () => { const t = ri(r, 3, 6); return ['มีเก้าอี้ ' + t + ' ตัว มีเด็ก ' + (t + 2) + ' คน เด็กกี่คนไม่มีเก้าอี้นั่ง', '2', ['1', '3', String(t)], ['เด็ก ' + (t + 2) + ' คน เก้าอี้ ' + t + ' ตัว', (t + 2) + ' − ' + t + ' = 2']]; },
      () => { const leg = pick(r, [['ไก่', 2], ['แมว', 4], ['สุนัข', 4], ['เป็ด', 2]]); const n = ri(r, 2, 3); return [leg[0] + ' ' + n + ' ตัว มีขารวมกันกี่ขา', String(leg[1] * n), [String(leg[1] * n + 2), String(n), String(leg[1] + n)], [leg[0] + '1 ตัวมี ' + leg[1] + ' ขา', Array(n).fill(leg[1]).join(' + ') + ' = ' + leg[1] * n]]; },
      () => ['วันนี้วันจันทร์ พรุ่งนี้วันอะไร', 'วันอังคาร', ['วันอาทิตย์', 'วันพุธ', 'วันศุกร์'], ['ลำดับวัน: อาทิตย์ จันทร์ อังคาร พุธ ...', 'หลังวันจันทร์คือวันอังคาร']],
      () => ['เมื่อวานเป็นวันศุกร์ วันนี้วันอะไร', 'วันเสาร์', ['วันพฤหัสบดี', 'วันอาทิตย์', 'วันจันทร์'], ['เมื่อวาน = ศุกร์', 'วันถัดจากศุกร์คือเสาร์']]
    ];
    const [t, a, d, st] = pick(r, P)();
    return mc(r, a, d, { prompt: t, say: [t, 'th'], hint: 'ค่อย ๆ อ่านทีละประโยค แล้ววาดภาพหรือเรียงลำดับในใจ', steps: st, explain: 'คำตอบคือ ' + a, alt: 'ลองใช้ของจริงแทนคนหรือสิ่งของในโจทย์ แล้วจัดเรียงดู' });
  } });
  def('iq.diff', 'iq', 'ความเหมือนและความต่าง', 'ความเหมือนและความต่าง', { expect: 20, tags: ['reason'], gen(r, L) {
    const base = pick(r, ['🐱', '🍎', '⭐', '🚗', '🌸', '🐟']); const other = pick(r, ['🐶', '🍊', '🌙', '🚌', '🌻', '🐠'].filter(x => x !== base));
    const n = L === 1 ? 4 : 6; const pos = ri(r, 0, n - 1); const row = Array.from({ length: n }, (_, i) => (i === pos ? other : base));
    return mc(r, String(pos + 1), Array.from({ length: n }, (_, i) => String(i + 1)).filter(x => x !== String(pos + 1)).slice(0, 3), { prompt: 'ภาพที่เท่าไร (นับจากซ้าย) ไม่เหมือนภาพอื่น', pic: '<div class="seq">' + row.map((s, i) => '<span class="em"><small>' + (i + 1) + '</small>' + s + '</span>').join('') + '</div>', say: ['ภาพที่เท่าไรไม่เหมือนภาพอื่นคะ', 'th'], hint: 'ดูทีละภาพ เทียบกับภาพข้าง ๆ', steps: ['ภาพส่วนใหญ่คือ ' + base, 'ภาพที่ ' + (pos + 1) + ' คือ ' + other], explain: 'ภาพที่ ' + (pos + 1) + ' ไม่เหมือนเพื่อน', alt: 'ปิดตาครึ่งหนึ่งแล้วมองทั้งแถว ภาพที่สะดุดตาคือภาพที่ต่าง' });
  } });
  def('iq.numseq', 'iq', 'แบบรูป', 'อนุกรมตัวเลขและรูปร่าง', { expect: 30, tags: ['reason'], gen(r, L) {
    if (r() < 0.5) { const s = sample(r, ['circle', 'square', 'triangle', 'star', 'heart'], 3); const cols = ['red', 'blue', 'yellow']; const unit = L === 1 ? [0, 1] : [0, 1, 2]; const seq = Array.from({ length: unit.length * 2 + 1 }, (_, i) => unit[i % unit.length]); const ans = seq[seq.length - 1];
      return mc(r, { t: '', pic: shapeSVG(s[ans], cols[ans], 60) }, [0, 1, 2].filter(x => x !== ans).map(x => ({ t: '', pic: shapeSVG(s[x], cols[x], 60) })).concat([{ t: '', pic: shapeSVG(s[ans], cols[(ans + 1) % 3], 60) }]), { prompt: 'รูปต่อไปคือรูปใด', pic: '<div class="seq">' + seq.slice(0, -1).map(i => shapeSVG(s[i], cols[i], 46)).join('') + '<span class="em q">?</span></div>', say: ['รูปต่อไปคือรูปใดคะ', 'th'], hint: 'ดูทั้งรูปร่างและสีให้ตรงกัน', steps: ['ชุดที่ซ้ำ: ' + unit.map(i => SHAPES_TH[s[i]]).join(' → '), 'รูปต่อไปคือ' + SHAPES_TH[s[ans]] + 'สี' + { red: 'แดง', blue: 'น้ำเงิน', yellow: 'เหลือง' }[cols[ans]]], explain: 'แบบรูปวนซ้ำ จึงได้' + SHAPES_TH[s[ans]], alt: 'แตะทีละรูปและพูดชื่อรูปออกมา จะเห็นจังหวะที่ซ้ำ' }); }
    const st = L === 3 ? pick(r, [3, 4, 5]) : 2; const a0 = ri(r, 1, 10); const seq = [0, 1, 2, 3].map(i => a0 + i * st); const ans = a0 + 4 * st;
    return mc(r, ans, nearNums(r, ans, 3, 0, 60, 3), { prompt: seq.join(', ') + ', ?', say: ['จำนวนต่อไปคืออะไรคะ', 'th'], hint: 'ตัวถัดไปเพิ่มขึ้นทีละเท่าไร', steps: ['เพิ่มทีละ ' + st, seq[3] + ' + ' + st + ' = ' + ans], explain: 'จำนวนต่อไปคือ ' + ans, alt: 'เขียนจำนวนที่เพิ่มไว้ใต้ช่องว่างระหว่างแต่ละตัว' });
  } });

  G.SP = { rng, ri, pick, shuffle, sample, mc, nearNums, rep, big, esc, thDigits, thaiWord, EN_NUM, shapeSVG, clockSVG, moneySVG, COLORS, SUBJECTS, SKILLS, SK, def, OBJ, KIDS, CATS };
})(typeof window !== 'undefined' ? window : globalThis);
