# Test Report — SMART PREP P.1 + MEP

วันที่ทดสอบ: 11 ธันวาคม 2026 · ทดสอบจริงด้วยสคริปต์อัตโนมัติ (ผลด้านล่างคัดลอกจากผลการรันจริง)

## สรุป

| ชุดทดสอบ | ผล |
|---|---|
| ตรวจเนื้อหาและเฉลยอัตโนมัติ (tests/validate.js) | ผ่าน |
| ซิงก์/ออฟไลน์/สำรองข้อมูล (tests/sync.test.js) | ผ่าน 11/11 |
| ทดสอบในเบราว์เซอร์ iPad mini / โทรศัพท์ / คอมพิวเตอร์ / ออฟไลน์ (tests/e2e.py) | ผ่าน 113/113 |

## 1. เนื้อหาและเฉลย

```
Adaptive prereq redirect OK: ตอบ "CVC words & blending" ผิดติดกันหลายข้อ และพื้นฐาน "Letter sounds (beginning sounds)" ยังไม่แน่น จึงกลับไปฝึกพื้นฐานก่อน
Adaptive fluency OK: ตอบถูกเป็นส่วนใหญ่แต่ยังใช้เวลานาน ฝึกให้คล่องขึ้นโดยไม่เร่ง
Guess detection OK: มีคำตอบที่ถูกแต่ตอบเร็วมาก อาจเป็นการเดา จึงทดสอบซ้ำเพื่อยืนยันความเข้าใจ
Skills: 83  Questions checked: 99600  Distinct questions: 13934
Distinct by subject: {"ma":7001,"iq":3404,"th":541,"en":1709,"sc":120,"gk":100,"mep":1059}
Per skill: ma.count=229 ma.recog=264 ma.compare=505 ma.sign=633 ma.add=781 ma.sub=791 ma.missing=628 ma.pattern=510 ma.seq=238 ma.word=1195 ma.shape=23 ma.measure=44 ma.time=48 ma.money=291 ma.mult=96 ma.logic=725 iq.pattern=446 iq.odd=42 iq.classify=42 iq.analogy=10 iq.spatial=1041 iq.matching=1115 iq.problem=301 iq.diff=347 iq.numseq=60 th.cons=130 th.vowel=20 th.tone=18 th.blend=18 th.read=72 th.spell=16 th.final=86 th.cluster=11 th.leading=11 th.syn=10 th.ant=44 th.sentence=12 th.comp=11 th.order=10 th.dict=12 th.fill=12 th.usage=48 en.alpha=50 en.case=1170 en.sound=34 en.cvc=90 en.vowel=43 en.endsound=60 en.sight=34 en.vocab=138 en.expr=12 en.grammar=12 en.sentence=9 en.order=8 en.read=11 en.listen=16 en.speak=10 en.qa=12 sc.living=12 sc.plant=14 sc.animal=15 sc.body=15 sc.food=14 sc.matter=14 sc.material=12 sc.nature=13 sc.observe=11 gk.family=11 gk.job=14 gk.place=13 gk.travel=12 gk.safety=12 gk.manners=13 gk.hygiene=13 gk.thai=12 mep.math=304 mep.sci=14 mep.vocab=98 mep.read=11 mep.listen=10 mep.grammar=12 mep.conv=8 mep.reason=602
ALL CHECKS PASSED
```

## 2. ซิงก์และความปลอดภัยของข้อมูล

```
PASS device A synced to cloud
PASS device B pulled A's attempts and kept its own (3 total)
PASS device A now has B's attempt (3 total)
PASS repeated syncs create no duplicates
PASS offline: sync deferred, attempt kept locally
PASS offline: day marked dirty for later upload
PASS back online: offline attempt reaches other device
PASS concurrent writes on same day merge without overwriting (6 each)
PASS settings: newer change wins on other device
PASS backup → restore on a fresh device
PASS merge-restore of same backup adds no duplicates
ALL SYNC TESTS PASSED
```

## 3. ทดสอบการใช้งานจริงในเบราว์เซอร์ (Chromium ผ่าน Playwright)

อุปกรณ์จำลอง: iPad mini 768×1024 (จอสัมผัส, UA Safari iPadOS), โทรศัพท์ 390×844 (จอสัมผัส), คอมพิวเตอร์ 1280×800 และโหมดออฟไลน์ (Service Worker, ตัดเครือข่ายจริง)

| ผล | รายการทดสอบ |
|---|---|
| ✅ ผ่าน | [ipad-mini] app opens (welcome screen) |
| ✅ ผ่าน | [ipad-mini] no horizontal overflow on welcome |
| ✅ ผ่าน | [ipad-mini] onboarding → Student Mode home |
| ✅ ผ่าน | [ipad-mini] every home button has a handler |
| ✅ ผ่าน | [ipad-mini] initial assessment completes (66 items, adaptive) |
| ✅ ผ่าน | [ipad-mini] assessment flag saved |
| ✅ ผ่าน | [ipad-mini] daily plan shows blocks |
| ✅ ผ่าน | [ipad-mini] 1st wrong → no "Wrong" only; hint + retry offered |
| ✅ ผ่าน | [ipad-mini] 2nd wrong → step-by-step explanation + correct answer |
| ✅ ผ่าน | [ipad-mini] similar-question button offered |
| ✅ ผ่าน | [ipad-mini] similar question uses same skill |
| ✅ ผ่าน | [ipad-mini] failing similar → different explanation (not repeated) |
| ✅ ผ่าน | [ipad-mini] Thai voice requested |
| ✅ ผ่าน | [ipad-mini] English voice requested |
| ✅ ผ่าน | [ipad-mini] every lesson in all 7 subjects opens |
| ✅ ผ่าน | [ipad-mini] exercises work in every subject |
| ✅ ผ่าน | [ipad-mini] exam countdown runs |
| ✅ ผ่าน | [ipad-mini] exam resumes after reload (no data loss) |
| ✅ ผ่าน | [ipad-mini] time up → exam auto-submitted |
| ✅ ผ่าน | [ipad-mini] score & per-question time saved |
| ✅ ผ่าน | [ipad-mini] exam explanation modal |
| ✅ ผ่าน | [ipad-mini] timed practice: question auto-advances at 0s |
| ✅ ผ่าน | [ipad-mini] full exam starts (30 items) |
| ✅ ผ่าน | [ipad-mini] mep exam starts (15 items) |
| ✅ ผ่าน | [ipad-mini] review exam starts (10 items) |
| ✅ ผ่าน | [ipad-mini] exam history listed |
| ✅ ผ่าน | [ipad-mini] review of wrong answers starts |
| ✅ ผ่าน | [ipad-mini] rewards page |
| ✅ ผ่าน | [ipad-mini] wrong PIN rejected |
| ✅ ผ่าน | [ipad-mini] all Parent Mode tabs render, all buttons wired |
| ✅ ผ่าน | [ipad-mini] parent report separates facts vs assumptions |
| ✅ ผ่าน | [ipad-mini] no diagnosis claims (ADHD) |
| ✅ ผ่าน | [ipad-mini] monthly report |
| ✅ ผ่าน | [ipad-mini] child cannot open parent mode without PIN |
| ✅ ผ่าน | [ipad-mini] no JS errors |
| ✅ ผ่าน | [ipad-mini] no horizontal overflow on home |
| ✅ ผ่าน | [phone] app opens (welcome screen) |
| ✅ ผ่าน | [phone] no horizontal overflow on welcome |
| ✅ ผ่าน | [phone] onboarding → Student Mode home |
| ✅ ผ่าน | [phone] every home button has a handler |
| ✅ ผ่าน | [phone] initial assessment completes (66 items, adaptive) |
| ✅ ผ่าน | [phone] assessment flag saved |
| ✅ ผ่าน | [phone] daily plan shows blocks |
| ✅ ผ่าน | [phone] 1st wrong → no "Wrong" only; hint + retry offered |
| ✅ ผ่าน | [phone] 2nd wrong → step-by-step explanation + correct answer |
| ✅ ผ่าน | [phone] similar-question button offered |
| ✅ ผ่าน | [phone] similar question uses same skill |
| ✅ ผ่าน | [phone] failing similar → different explanation (not repeated) |
| ✅ ผ่าน | [phone] Thai voice requested |
| ✅ ผ่าน | [phone] English voice requested |
| ✅ ผ่าน | [phone] every lesson in all 7 subjects opens |
| ✅ ผ่าน | [phone] exercises work in every subject |
| ✅ ผ่าน | [phone] exam countdown runs |
| ✅ ผ่าน | [phone] exam resumes after reload (no data loss) |
| ✅ ผ่าน | [phone] time up → exam auto-submitted |
| ✅ ผ่าน | [phone] score & per-question time saved |
| ✅ ผ่าน | [phone] exam explanation modal |
| ✅ ผ่าน | [phone] timed practice: question auto-advances at 0s |
| ✅ ผ่าน | [phone] full exam starts (30 items) |
| ✅ ผ่าน | [phone] mep exam starts (15 items) |
| ✅ ผ่าน | [phone] review exam starts (10 items) |
| ✅ ผ่าน | [phone] exam history listed |
| ✅ ผ่าน | [phone] review of wrong answers starts |
| ✅ ผ่าน | [phone] rewards page |
| ✅ ผ่าน | [phone] wrong PIN rejected |
| ✅ ผ่าน | [phone] all Parent Mode tabs render, all buttons wired |
| ✅ ผ่าน | [phone] parent report separates facts vs assumptions |
| ✅ ผ่าน | [phone] no diagnosis claims (ADHD) |
| ✅ ผ่าน | [phone] monthly report |
| ✅ ผ่าน | [phone] child cannot open parent mode without PIN |
| ✅ ผ่าน | [phone] no JS errors |
| ✅ ผ่าน | [phone] no horizontal overflow on home |
| ✅ ผ่าน | [desktop] app opens (welcome screen) |
| ✅ ผ่าน | [desktop] no horizontal overflow on welcome |
| ✅ ผ่าน | [desktop] onboarding → Student Mode home |
| ✅ ผ่าน | [desktop] every home button has a handler |
| ✅ ผ่าน | [desktop] initial assessment completes (66 items, adaptive) |
| ✅ ผ่าน | [desktop] assessment flag saved |
| ✅ ผ่าน | [desktop] daily plan shows blocks |
| ✅ ผ่าน | [desktop] 1st wrong → no "Wrong" only; hint + retry offered |
| ✅ ผ่าน | [desktop] 2nd wrong → step-by-step explanation + correct answer |
| ✅ ผ่าน | [desktop] similar-question button offered |
| ✅ ผ่าน | [desktop] similar question uses same skill |
| ✅ ผ่าน | [desktop] failing similar → different explanation (not repeated) |
| ✅ ผ่าน | [desktop] Thai voice requested |
| ✅ ผ่าน | [desktop] English voice requested |
| ✅ ผ่าน | [desktop] every lesson in all 7 subjects opens |
| ✅ ผ่าน | [desktop] exercises work in every subject |
| ✅ ผ่าน | [desktop] exam countdown runs |
| ✅ ผ่าน | [desktop] exam resumes after reload (no data loss) |
| ✅ ผ่าน | [desktop] time up → exam auto-submitted |
| ✅ ผ่าน | [desktop] score & per-question time saved |
| ✅ ผ่าน | [desktop] exam explanation modal |
| ✅ ผ่าน | [desktop] timed practice: question auto-advances at 0s |
| ✅ ผ่าน | [desktop] full exam starts (30 items) |
| ✅ ผ่าน | [desktop] mep exam starts (15 items) |
| ✅ ผ่าน | [desktop] review exam starts (10 items) |
| ✅ ผ่าน | [desktop] exam history listed |
| ✅ ผ่าน | [desktop] review of wrong answers starts |
| ✅ ผ่าน | [desktop] rewards page |
| ✅ ผ่าน | [desktop] wrong PIN rejected |
| ✅ ผ่าน | [desktop] all Parent Mode tabs render, all buttons wired |
| ✅ ผ่าน | [desktop] parent report separates facts vs assumptions |
| ✅ ผ่าน | [desktop] no diagnosis claims (ADHD) |
| ✅ ผ่าน | [desktop] monthly report |
| ✅ ผ่าน | [desktop] child cannot open parent mode without PIN |
| ✅ ผ่าน | [desktop] no JS errors |
| ✅ ผ่าน | [desktop] no horizontal overflow on home |
| ✅ ผ่าน | [offline] app loads with no internet (service worker) |
| ✅ ผ่าน | [offline] status shows ออฟไลน์ |
| ✅ ผ่าน | [offline] exam + timer + auto-submit work offline |
| ✅ ผ่าน | [offline] answers persist across reload while offline |
| ✅ ผ่าน | [offline] back online detected |

## 4. เทียบกับรายการทดสอบขั้นต่ำ (PART 21)

| # | รายการ | ผล | หลักฐาน |
|---|---|---|---|
| 1 | เปิดแอปบน iPad mini | ผ่าน (จำลอง) | e2e [ipad-mini] — ยังไม่ได้ทดสอบบนเครื่อง iPad จริง |
| 2 | ใช้งานบนโทรศัพท์ | ผ่าน (จำลอง) | e2e [phone] |
| 3 | ใช้งานบนคอมพิวเตอร์ | ผ่าน | e2e [desktop] |
| 4 | Student Mode | ผ่าน | ประเมิน/ตาราง/บทเรียน/ฝึก/ทบทวน/รางวัล |
| 5 | Parent Mode | ผ่าน | ทุกแท็บ + PIN |
| 6 | เปิดบทเรียนได้ทุกวิชา | ผ่าน | เปิดครบทั้ง 83 บทเรียน 7 หมวด |
| 7 | ทำแบบฝึกหัดได้ | ผ่าน | ทุกวิชา |
| 8 | ตรวจคำตอบถูกต้อง | ผ่าน | validate ~99,600 โจทย์ |
| 9 | เฉลยอธิบายได้ | ผ่าน | ทีละขั้น/อธิบายแบบที่ 2/modal เฉลยข้อสอบ |
| 10 | ระบบจับเวลาทำงานจริง | ผ่าน | countdown เดิน, จับเวลารายข้อ |
| 11 | หมดเวลาส่งอัตโนมัติ | ผ่าน | สอบรายวิชา + Timed practice |
| 12 | คะแนนบันทึกถูกต้อง | ผ่าน | score/เวลารายข้อ |
| 13 | ประวัติการสอบเรียกดูได้ | ผ่าน |  |
| 14 | รายงานผู้ปกครอง | ผ่าน | รายวัน/สัปดาห์/เดือน/insight |
| 15 | Adaptive Learning | ผ่าน | prereq redirect, fluency, guess check, SRS |
| 16 | Offline Mode | ผ่าน (แบบโฮสต์เอง) | แบบ Artifact: โหลดครั้งแรกต้องออนไลน์ (ข้อจำกัดของแพลตฟอร์ม) |
| 17 | ซิงก์เมื่อกลับมาออนไลน์ | ผ่าน (fake db) | ทดสอบกับฐานข้อมูลจำลอง ยังไม่ได้ทดสอบกับฐานข้อมูล Claude จริงในหลายเครื่อง |
| 18 | ข้อมูลไม่หายเมื่อเน็ตหลุด | ผ่าน | reload ขณะออฟไลน์ + resume ข้อสอบ |
| 19 | เสียงไทยและอังกฤษ | ผ่านบางส่วน | ยืนยันว่าแอปเรียกเสียง th-TH / en-US ถูกต้อง แต่เบราว์เซอร์ทดสอบไม่มีลำโพง/เสียงจริง ต้องฟังบน iPad |
| 20 | ไม่มีปุ่มที่กดแล้วไม่ทำงาน | ผ่าน | ตรวจทุก data-act มี handler |
| 21 | ไม่มีหน้า Placeholder | ผ่าน |  |
| 22 | ไม่มีเฉลยผิดจากการตรวจอัตโนมัติ | ผ่าน | validate.js |

## 5. สิ่งที่ยังไม่ได้ทดสอบ / ข้อจำกัดที่ทราบ

- ยังไม่ได้ทดสอบบน iPad mini เครื่องจริงและ Safari จริง (ทดสอบด้วย Chromium จำลองขนาดจอ/จอสัมผัส)
- คุณภาพเสียงขึ้นกับเสียงที่ติดตั้งในเครื่อง ต้องฟังจริง
- การซิงก์ผ่านฐานข้อมูล Claude ทดสอบด้วยฐานข้อมูลจำลองที่ทำงานแบบเดียวกัน ควรทดลองเปิด 2 เครื่องจริง
- ปุ่ม "ให้ครู AI อธิบายแบบใหม่" ต้องออนไลน์ในแบบ Artifact และยังไม่ได้ทดสอบกับบริการจริงในสภาพแวดล้อมนี้
- การฝึกพูด (Speaking) ใช้วิธีฟังแล้วพูดตาม ให้ผู้ปกครองช่วยฟัง เพราะหน้า artifact ใช้ไมโครโฟนไม่ได้ จึงไม่ได้ให้คะแนนการออกเสียงอัตโนมัติ
- เนื้อหาเขียนเองตรวจโดยสคริปต์ (โครงสร้าง/คณิต) และผู้พัฒนา ควรให้ครูอนุบาลตรวจทานภาษาไทยอีกรอบก่อนใช้งานจริงจัง
