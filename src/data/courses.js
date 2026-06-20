/**
 * ============================================================
 * 📚  COURSE CONFIG — v4.0 (ตาม PPACT Framework ฉบับ Final)
 * ============================================================
 * อ้างอิงจาก: "เอกสารมาตรฐานหลักสูตร Live Commerce Academy
 * (CREATR365) ฉบับปรับปรุง" — โครงสร้าง 3 ชั้น / 5 คอร์ส:
 *
 *   ชั้นที่ 1 ไลฟ์ให้เป็น        → MAGNET (ฟรี), FOUNDATION
 *   ชั้นที่ 2 ไลฟ์ให้ขายได้      → SIGNAL (online), STAGE (onsite 1 วัน)
 *   ชั้นที่ 3 ไลฟ์ให้วัดผล/ทำซ้ำ → SIGNAL Module 5, STAGE Part 3,
 *                                   ARCHITECT (onsite 2 วัน)
 *
 * หมายเหตุการรวมคอร์ส (6 → 5 คอร์ส):
 *   - MICRO_EXPRESS เดิม ถูกแทนที่ด้วย MAGNET (ฟรี/นำเข้า) + FOUNDATION
 *   - MATRIX เดิม (Data/KPI) ถูกรวมเข้าเป็น Module 5 ของ SIGNAL
 *   - BLUEPRINT + FRONTIER เดิม ถูกรวมเป็นคอร์สเดียว: ARCHITECT (2 วัน)
 *   - SIGNAL, STAGE คงรหัส/ชื่อเดิม เพราะโครงสร้างใกล้เคียงฉบับ Final อยู่แล้ว
 *
 * ทุก lesson มี field `qg` ที่ชี้ไปยังกลุ่มคำถามใน QUIZ_BANK (src/data/quizBank.js)
 * — Quiz Engine เดิมไม่ต้องแก้ เพราะระบบดึงข้อสอบจาก qg อยู่แล้ว ไม่ผูกกับชื่อคอร์ส
 * ============================================================
 */
export const COURSES = {
  MAGNET: {
    id: "MAGNET", name: "MAGNET", badge: "FREE", type: "online",
    duration: "1 ชั่วโมง",
    desc: "Live Commerce Blueprint — ปูพื้นฐานภาพรวม เริ่มไลฟ์ขายของได้จริงใน 1 ชั่วโมง",
    pretestQGs: [], pretestCount: 0, // คอร์สฟรี ไม่มี pre-test กันความซับซ้อนเกินจำเป็น
    lessons: [
      { id:"MG01", name:"Essentials & Definition",   dur:"15 นาที", url:"https://www.youtube.com/embed/QbuyU8EGMjU?si=npNmAGbOt4I0Almb", qg:"QG-01" },
      { id:"MG02", name:"Setup — อุปกรณ์ที่ต้องใช้จริง", dur:"15 นาที", url:"https://www.youtube.com/embed/QbuyU8EGMjU?si=npNmAGbOt4I0Almb", qg:"QG-06" },
      { id:"MG03", name:"Planning & Execution (5 ขั้นตอน)", dur:"10 นาที", url:"https://www.youtube.com/embed/QbuyU8EGMjU?si=npNmAGbOt4I0Almb", qg:"QG-01" },
      { id:"MG04", name:"Inspiration — กรณีศึกษา Taobao/Amazon Live", dur:"10 นาที", url:"https://www.youtube.com/embed/QbuyU8EGMjU?si=npNmAGbOt4I0Almb", qg:null },
      { id:"MG05", name:"Evaluation — ตัวชี้วัดพื้นฐาน",  dur:"10 นาที", url:"https://www.youtube.com/embed/QbuyU8EGMjU?si=npNmAGbOt4I0Almb", qg:"QG-05" },
    ],
    // ไม่มีแบบฟอร์มส่งงาน — เป้าหมายคือ Lead Gen ไม่ใช่ประเมินผล
    submission: { enabled: false, rubric:null, label:"" },
  },

  FOUNDATION: {
    id: "FOUNDATION", name: "FOUNDATION", badge: "STARTER", type: "online",
    duration: "2.5 ชั่วโมง",
    desc: "Live Commerce Intensive — ตั้งไข่สู่อาชีพ Host พร้อม Portfolio/EPK ไปยื่นเสนอแบรนด์ได้ทันที",
    pretestQGs: ["QG-06"], pretestCount: 5,
    lessons: [
      { id:"F01", name:"Mindset & Fundamentals",   dur:"45 นาที", url:"https://www.youtube.com/embed/QbuyU8EGMjU?si=npNmAGbOt4I0Almb", qg:"QG-06" },
      { id:"F02", name:"The Core PPACT (ภาพรวม)",  dur:"45 นาที", url:"https://www.youtube.com/embed/QbuyU8EGMjU?si=npNmAGbOt4I0Almb", qg:"QG-04" },
      { id:"F03", name:"Portfolio & EPK",           dur:"60 นาที", url:"https://www.youtube.com/embed/QbuyU8EGMjU?si=npNmAGbOt4I0Almb", qg:"QG-06" },
    ],
    submission: { enabled: true, rubric:"RUB-11", label:"ส่ง Portfolio & EPK Draft (Checklist 10 ข้อ)" },
  },

  SIGNAL: {
    id: "SIGNAL", name: "SIGNAL", badge: "CORE", type: "online",
    duration: "9 ชั่วโมง",
    desc: "The Conversion Host — เปลี่ยนคนพูดเก่งให้ปิดการขายได้ด้วย Data และจิตวิทยา",
    pretestQGs: ["QG-01","QG-03","QG-04"], pretestCount: 15,
    lessons: [
      { id:"SG01", name:"PPACT Foundation & Trust Architecture (T)", dur:"45 นาที", url:"https://www.youtube.com/embed/QbuyU8EGMjU?si=npNmAGbOt4I0Almb", qg:"QG-03" },
      { id:"SG02", name:"Presence & Hook (P)",                       dur:"60 นาที", url:"https://www.youtube.com/embed/QbuyU8EGMjU?si=npNmAGbOt4I0Almb", qg:"QG-01" },
      { id:"SG03", name:"Psychology of Persuasion (P)",              dur:"60 นาที", url:"https://www.youtube.com/embed/QbuyU8EGMjU?si=npNmAGbOt4I0Almb", qg:"QG-04" },
      { id:"SG04", name:"Communication & Sales Flow (C)",            dur:"45 นาที", url:"https://www.youtube.com/embed/QbuyU8EGMjU?si=npNmAGbOt4I0Almb", qg:"QG-04" },
      { id:"SG05", name:"Efficiency & System (Cross-PPACT)",         dur:"60 นาที", url:"https://www.youtube.com/embed/QbuyU8EGMjU?si=npNmAGbOt4I0Almb", qg:"QG-05" },
    ],
    submission: { enabled: true, rubric:"RUB-01", label:"ส่ง Hook Video 30-45 วินาที" },
  },

  STAGE: {
    id: "STAGE", name: "STAGE", badge: "INTENSIVE LAB", type: "onsite",
    duration: "7 ชั่วโมง (1 วัน)",
    desc: "The Signature Intensive Lab — ห้องจำลองสถานการณ์จริง คุมหน้ากล้องและ Data แบบเรียลไทม์",
    pretestQGs: [], pretestCount: 0, // Trainer ประเมินหน้างาน
    lessons: [
      { id:"ST1", name:"Vocal Engine & Eye-line Discipline",  dur:"09:00-10:30", url:null, qg:"QG-03", sessionCode:true },
      { id:"ST2", name:"The Hook Factory & ASBC Demo",        dur:"10:30-12:00", url:null, qg:"QG-01", sessionCode:true },
      { id:"ST3", name:"Real-Time Dashboard Tuning (15-5-3)", dur:"13:00-14:30", url:null, qg:"QG-05", sessionCode:true },
      { id:"ST4", name:"Crisis Improv Lab (Yes-And)",         dur:"14:30-15:30", url:null, qg:"QG-04", sessionCode:true },
      { id:"ST5", name:"Live Simulation & KPI Evaluation",    dur:"15:30-17:00", url:null, qg:"QG-05", sessionCode:true },
    ],
    submission: { enabled: false, rubric:null, label:"" },
  },

  ARCHITECT: {
    id: "ARCHITECT", name: "ARCHITECT", badge: "MASTERCLASS", type: "onsite",
    duration: "16 ชั่วโมง (2 วัน)",
    desc: "The Brand Host Architect Masterclass — วางระบบสตูดิโอ ทีม และ P&L ให้ธุรกิจรันได้เองแบบไม่พึ่งโฮสต์คนเดียว",
    pretestQGs: ["QG-06","QG-07"], pretestCount: 10,
    lessons: [
      { id:"AR1", name:"5 Hidden Souls (Host Archetype)",            dur:"วัน 1 · 09:00-10:30", url:null, qg:"QG-06", sessionCode:true, day:1 },
      { id:"AR2", name:"Brand CI 4 มิติ สู่ความพรีเมี่ยม",            dur:"วัน 1 · 10:30-12:00", url:null, qg:"QG-06", sessionCode:true, day:1 },
      { id:"AR3", name:"Advanced Live Commerce Business Model",       dur:"วัน 1 · 13:00-15:00", url:null, qg:"QG-07", sessionCode:true, day:1 },
      { id:"AR4", name:"Legal Framework & Multi-Channel Contract",    dur:"วัน 1 · 15:00-17:00", url:null, qg:"QG-07", sessionCode:true, day:1 },
      { id:"AR5", name:"Multi-Camera Production Architecture",        dur:"วัน 2 · 09:00-10:30", url:null, qg:"QG-06", sessionCode:true, day:2 },
      { id:"AR6", name:"Team Production System & Hand Signals",       dur:"วัน 2 · 10:30-12:00", url:null, qg:"QG-06", sessionCode:true, day:2 },
      { id:"AR7", name:"P&L Mastery & Live Unit Economics",           dur:"วัน 2 · 13:00-15:30", url:null, qg:"QG-07", sessionCode:true, day:2 },
      { id:"AR8", name:"Global Market Intel & Scaling Strategy",      dur:"วัน 2 · 15:30-17:00", url:null, qg:"QG-07", sessionCode:true, day:2 },
    ],
    // ใบรับรองคอร์สนี้ประเมินจาก "การส่งแผนโครงสร้างธุรกิจ" ตามเอกสาร Section 5
    submission: { enabled: true, rubric:"RUB-12", label:"ส่งแผนโครงสร้างธุรกิจ (Business Structure Plan)" },
  },
};

// ลำดับคอร์สตาม Customer Journey จริง (ใช้แนะนำ "คอร์สถัดไปที่ซื้อแล้ว")
export const COURSE_ORDER = ["MAGNET", "FOUNDATION", "SIGNAL", "STAGE", "ARCHITECT"];
