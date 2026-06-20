#!/usr/bin/env node
/**
 * ============================================================
 * build-quiz-bank.mjs
 * ============================================================
 * อ่าน "Creatr365_Master_Database - Quiz_Bank.csv" (ฐานข้อมูลต้นทาง
 * เพียงไฟล์เดียว) แล้วสร้าง src/data/quizBank.js ที่แอปใช้จริง
 *
 * ทำไมต้องมีสคริปต์นี้:
 *  - เดิมไฟล์ CSV (115 ข้อ) กับก้อนข้อมูลที่ฝังในตัวแอป (81 ข้อ) ไม่ตรงกัน
 *    ทำให้แก้ข้อสอบใน CSV แล้วแอปไม่อัปเดตตาม (ความเสี่ยงข้อมูลเพี้ยน)
 *  - สคริปต์นี้ทำให้ CSV เป็นความจริงหนึ่งเดียว (Single Source of Truth):
 *    แก้ข้อสอบที่ CSV → รัน `npm run build:quiz` → ได้ไฟล์ข้อมูลใหม่ทันที
 *  - เก็บเฉพาะข้อที่ระบบตรวจอัตโนมัติได้ (MCQ, True_False) ข้อแบบ
 *    Short_Answer / Practical จะถูกข้าม เพราะ Quiz Engine ปัจจุบัน
 *    ออกแบบมาสำหรับให้คะแนนแบบเลือกตอบเท่านั้น (กันความซับซ้อนที่ไม่จำเป็น)
 *  - รวมข้อ "Diagnostic" phase (1 ข้อ/QG ที่มีอยู่แล้วใน CSV แต่ไม่เคยถูกใช้)
 *    เข้ามาด้วย เพื่อให้แบบประเมินวินิจฉัยท้ายคอร์สมีข้อที่ออกแบบมา
 *    สำหรับงานนี้โดยเฉพาะ แทนที่จะสุ่มเอาจาก Pre/Post เท่านั้น
 *  - รีแมป Recommended_Course จากชื่อคอร์สเก่า (6 คอร์ส) → ชื่อคอร์สใหม่
 *    ตามโครงสร้าง 3 ชั้น/5 คอร์สใน PPACT Framework ฉบับ Final
 *
 * วิธีใช้:
 *   node scripts/build-quiz-bank.mjs
 *   (หรือ npm run build:quiz)
 * ============================================================
 */
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CSV_PATH = path.join(__dirname, "..", "Creatr365_Master_Database - Quiz_Bank.csv");
const OUT_PATH = path.join(__dirname, "..", "src", "data", "quizBank.js");

// ── ตัวรีแมปชื่อคอร์สเก่า → ใหม่ (ตามเอกสาร PPACT Framework ฉบับ Final) ──
// เหตุผลของการ merge:
//   MICRO EXPRESS → FOUNDATION   (คอร์สตั้งไข่ ปรับเป็น Low Ticket ชั้นที่ 1)
//   MATRIX        → SIGNAL       (เนื้อหา Data/KPI ย้ายไปเป็น Module 5 ของ SIGNAL)
//   BLUEPRINT     → ARCHITECT    (รวมกับ FRONTIER เป็นคอร์ส 2 วันเดียว)
//   FRONTIER      → ARCHITECT
//   SIGNAL, STAGE คงชื่อเดิม (โครงสร้างเดิมตรงกับฉบับ Final อยู่แล้ว)
const COURSE_RENAME = {
  "MICRO EXPRESS": "FOUNDATION",
  "MATRIX": "SIGNAL",
  "BLUEPRINT": "ARCHITECT",
  "FRONTIER": "ARCHITECT",
  "SIGNAL": "SIGNAL",
  "STAGE": "STAGE",
};

function remapRec(raw) {
  if (!raw) return "";
  const out = new Set();
  raw.split(",").map(s => s.trim()).filter(Boolean).forEach(name => {
    out.add(COURSE_RENAME[name] || name);
  });
  return [...out].join(",");
}

// ── CSV parser เล็กๆ ที่รองรับฟิลด์ใส่ quote / comma / newline ในเซลล์ ──
function parseCSV(text) {
  const rows = [];
  let row = [], field = "", inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i], next = text[i + 1];
    if (inQuotes) {
      if (c === '"' && next === '"') { field += '"'; i++; }
      else if (c === '"') { inQuotes = false; }
      else { field += c; }
    } else {
      if (c === '"') inQuotes = true;
      else if (c === ',') { row.push(field); field = ""; }
      else if (c === '\r') { /* skip */ }
      else if (c === '\n') { row.push(field); rows.push(row); row = []; field = ""; }
      else field += c;
    }
  }
  if (field.length || row.length) { row.push(field); rows.push(row); }
  return rows.filter(r => r.length > 1 || r[0] !== "");
}

function main() {
  const raw = readFileSync(CSV_PATH, "utf-8").replace(/^\uFEFF/, "");
  const rows = parseCSV(raw);
  const header = rows[0];
  const idx = name => header.indexOf(name);

  const col = {
    id: idx("Q_ID"), qg: idx("QG"), phase: idx("Phase"),
    type: idx("Question_Type"), q: idx("Question"),
    a: idx("Choice_A"), b: idx("Choice_B"), c: idx("Choice_C"), d: idx("Choice_D"),
    ans: idx("Answer"), exp: idx("Answer_Explain"),
    rec: idx("Recommended_Course"), lvl: idx("Progression_Level"),
  };

  const GRADABLE = new Set(["MCQ", "True_False"]);
  const out = [];
  let skipped = 0;

  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    if (!r || !r[col.id]) continue;
    const type = r[col.type];
    if (!GRADABLE.has(type)) { skipped++; continue; }

    out.push({
      id: r[col.id],
      qg: r[col.qg],
      phase: r[col.phase],
      type,
      q: r[col.q],
      a: r[col.a] || "",
      b: r[col.b] || "",
      c: r[col.c] || "",
      d: r[col.d] || "",
      ans: r[col.ans],
      exp: r[col.exp] || "",
      rec: remapRec(r[col.rec]),
      lvl: r[col.lvl] || "",
    });
  }

  const banner =
`/**
 * ⚠️ ไฟล์นี้ถูกสร้างอัตโนมัติจาก
 *    "Creatr365_Master_Database - Quiz_Bank.csv"
 *    ห้ามแก้ไขตรงนี้ตรงๆ — ไปแก้ที่ไฟล์ CSV แล้วรัน:
 *      npm run build:quiz
 *
 * จำนวนข้อ (เฉพาะ MCQ + True_False ที่ระบบตรวจอัตโนมัติได้): ${out.length}
 * ข้ามไป (Short_Answer / Practical ที่ยังไม่รองรับ): ${skipped}
 * สร้างเมื่อ: ${new Date().toISOString()}
 */
`;

  const body = `export const QUIZ_BANK = ${JSON.stringify(out)};\n`;
  writeFileSync(OUT_PATH, banner + body, "utf-8");

  console.log(`✓ เขียน ${OUT_PATH}`);
  console.log(`  รวม ${out.length} ข้อ (ตรวจอัตโนมัติได้) | ข้าม ${skipped} ข้อ (Short_Answer/Practical)`);

  const byQG = {};
  out.forEach(q => { byQG[q.qg] = (byQG[q.qg] || 0) + 1; });
  console.log("  แยกตาม QG:", byQG);
}

main();
