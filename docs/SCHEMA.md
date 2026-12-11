# Database Schema

## A. ฐานข้อมูลเนื้อหา (Content Database) — `js/content-*.js`
| เอนทิตี | โครงสร้าง |
|---|---|
| Subject | `{ id: 'th'|'en'|'ma'|'sc'|'iq'|'gk'|'mep', name, en, color }` |
| Topic (หมวด) | ฟิลด์ `cat` ของ Skill |
| Lesson / Learning Objective / Skill | `{ id:'ma.add', subj, cat, name, prereq:[skillId], expect:วินาที, tags:['reason'], gen(r, level), bank?:rows, practiceOnly? }` |
| Question Difficulty | level 1 Foundation, 2 Developing, 3 Advanced; Level 4 Exam Simulation = ระดับ 2–3 ภายใต้เวลาจำกัด |
| Question (สร้างจาก skill+seed+level) | `{ skill, seed, level, subj, type:'mc'|'input'|'order'|'match'|'speak', prompt, say:[text, 'th'|'en'], pic(HTML/SVG), passage?, choices:[{t, pic?, say?}], answer, tiles?, pairs?, phrase?, expect }` |
| Answer | `answer` (index / ตัวเลข / ลำดับคำ / คู่) ตรวจด้วย `Engine.checkAnswer` |
| Explanation | `explain` (เหตุผล), `steps[]` (ทีละขั้น), `alt` (อธิบายวิธีที่ 2), `mis{คำตอบผิด: ความเข้าใจผิดที่อาจเกิด}` |
| Hint | `hint` |
| Bank row | `[level, question, correct, "d1|d2|d3", explanation, picture?, hint?]` |
| Audio Assets | เสียงสร้างจากข้อความ `say` ด้วยเสียงในเครื่อง (ออฟไลน์) หรือ Claude TTS (สำรอง) |

## B. ข้อมูลการเรียน — localStorage key `smartprep.v1` (และซิงก์ในแบบ Artifact)
```jsonc
{
  "v": 1,
  "profile":  { "name": "มะลิ", "created": 1765400000000 },              // Students
  "settings": { "sound": true, "rate": 0.85, "holiday": false, "morning": 20, "evening": 30,
                "holidayMinutes": 110, "pinHash": "<sha256>", "mepOn": true, "updatedAt": 0 }, // Parents / settings
  "attempts": [ {                                                          // Student Answers + Learning History
      "id": "uid", "ts": 0, "skill": "ma.add", "seed": 123, "level": 1,
      "correct": true, "ms": 5400, "expect": 18, "tries": 1, "hint": false,
      "mode": "practice|assess|exam|timed|speak", "review": false, "similar": false,
      "recovered": false, "misKey": "ข้อความความเข้าใจผิด", "session": "sessionId" } ],
  "sessions": [ { "id", "start", "end", "mode", "title", "planBlock", "n", "correct", "complete" } ],  // Learning sessions
  "exams": [ { "id", "ts", "kind": "timed|subject|full|mep|review", "name", "total", "score",
               "durationSec", "auto": false,
               "items": [ { "skill", "seed", "level", "given", "correct", "ms", "answered" } ] } ],     // Exams + Exam Sessions
  "meta": { "assessmentDone": true, "lastSync": 0, "dirtyDays": ["2026-12-11"] }                       // Sync Records
}
```
ข้อสอบที่ทำค้าง: localStorage `smartprep.run` (มี `deadline` เวลาจริง)

## C. ข้อมูลที่คำนวณ (ไม่เก็บ — derive จาก attempts ทุกครั้ง)
| เอนทิตี | ที่มา |
|---|---|
| Skill Mastery | `p` (ความน่าจะเป็นที่เข้าใจ, Bayesian-style update ถ่วงตามระดับ คำใบ้ จำนวนครั้ง และการเดา) |
| Assessment Results | 5 มิติใน `Engine.dims()` |
| Weakness Analysis | `report().weak / slow / repeated`, `mis` นับตามความเข้าใจผิด |
| Adaptive Recommendations | `Engine.recommend()` → `{skill, level, kind: prereq|confirm|review|weak|fluency|continue|new|maintain, reason}` |
| Spaced repetition | `box` (0–5) → ทบทวนหลัง 1, 2, 4, 7, 14, 30 วัน |
| Daily Learning Plans | `Engine.planFor(date)`, `weekPlan()` |
| Parent Reports | `report(days)` + `insight()` (facts / hypotheses / recommendations) |
| Wrong-answer bank | รายการที่คำตอบล่าสุดยังผิด |

## D. ข้อมูลบนคลาวด์ (แบบ Artifact)
```
data/users/<userId>/settings          settings (last-writer-wins ตาม updatedAt)
data/users/<userId>/day-YYYY-MM-DD    { attempts:[], sessions:[], exams:[] }  รวมแบบ union ด้วย id
```
Offline Content: ทั้งแอปและเนื้อหาเป็นไฟล์ static (แบบโฮสต์เองถูก cache โดย `sw.js`)
