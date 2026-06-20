/**
 * ============================================================
 * CREATR365 LMS — v3.0 | May 2026
 * ============================================================
 * FLOW ที่ถูกต้อง (ตามที่ตกลงกัน):
 *   Login → Dashboard (คอร์สที่ซื้อ) → Pre-test (baseline)
 *   → ดูคลิปบทที่ 1 → KC Quiz ≥70% → unlock บทที่ 2
 *   → ดูคลิปบทที่ N → KC Quiz → จบคอร์ส
 *   → Results: Radar 5 มิติ + Host Level + แนะนำคอร์ส (max 3)
 *
 * สิ่งที่ตัดออก: Standalone Diagnostic Screen, Peer Review,
 *   Live Section, Short Answer, Post-test Delta logic
 * ============================================================
 */

import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import {
  RadarChart, Radar, PolarGrid, PolarAngleAxis,
  PolarRadiusAxis, ResponsiveContainer, Tooltip,
} from "recharts";
import { COURSES, COURSE_ORDER } from "./data/courses";
import { QUIZ_BANK } from "./data/quizBank";
import { getCertificateLevel, CERTIFICATES } from "./data/certificates";

// ============================================================
// ⚙️  CONFIG
// ============================================================
const APPS_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbwYnuFfq6E3GsU0fYznj9jrdM6hl3736ET1i3k4iZGCK5-2fyRTjF9ANHaAYdtIgV6XJQ/exec";

const IMG = {
  favicon: "https://ik.imagekit.io/ideas365logo/creatr365_favicon.png?updatedAt=1778430978942",
  center: "https://ik.imagekit.io/ideas365logo/creatr365_center.png?updatedAt=1778430978987",
  concept: "https://ik.imagekit.io/ideas365logo/creatr365_concept_center.png?updatedAt=1778430978985",
};
// ↑ ใส่ URL จาก Apps Script v2 ที่ Deploy แล้ว

const CFG = {
  passThreshold:   70,   // % เกณฑ์ผ่าน KC Quiz ทุกคอร์ส
  upsellGuard:     80,   // % ถ้าสูงกว่านี้ ไม่แนะนำคอร์สซ้ำ
  retakeDays:      30,   // วันที่ retake ได้โดยไม่ต้องดูคลิปใหม่
  maxWatchCount:   5,    // ดูซ้ำได้สูงสุดกี่ครั้งก่อนแจ้ง
  useApi:          true,
};


// COURSES, COURSE_ORDER imported from ./data/courses.js (single source of truth)


// Radar 5 มิติ
const RADAR_DIMS = [
  { key:"hook",   label:"Hook & FOMO",   qgs:["QG-01","QG-02"] },
  { key:"voice",  label:"เสียง/กล้อง",  qgs:["QG-03"] },
  { key:"psych",  label:"จิตวิทยา",     qgs:["QG-04"] },
  { key:"data",   label:"Data & KPI",   qgs:["QG-05"] },
  { key:"brand",  label:"Brand/ธุรกิจ", qgs:["QG-06","QG-07"] },
];

const HOST_LEVELS = [
  { min:0,  max:40,  label:"เริ่มต้น",          badge:"STARTER" },
  { min:40, max:60,  label:"กำลังพัฒนา",        badge:"DEVELOPING" },
  { min:60, max:75,  label:"มั่นใจหน้ากล้อง",   badge:"COMPETENT" },
  { min:75, max:90,  label:"มาตรฐานมืออาชีพ",  badge:"PROFICIENT" },
  { min:90, max:101, label:"Thought Leader",     badge:"MASTER" },
];

// QUIZ_BANK imported from ./data/quizBank.js (generated from the master CSV)

// ============================================================
// 🧮  SCORING ENGINE
// ============================================================

/**
 * Deterministic shuffle ด้วย Linear Congruential Generator
 * ให้แต่ละ lesson ได้ข้อสอบต่างกัน แม้จะอยู่ใน QG เดียวกัน
 */
function seededShuffle(arr, seed) {
  const result = [...arr];
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (Math.imul(h, 31) + seed.charCodeAt(i)) >>> 0;
  for (let i = result.length - 1; i > 0; i--) {
    h = (Math.imul(h, 1664525) + 1013904223) >>> 0;
    const j = h % (i + 1);
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function getQsByQG(qgs, phase, count) {
  let pool = QUIZ_BANK.filter(q => qgs.includes(q.qg) && q.phase === phase);
  return count ? pool.slice(0, count) : pool;
}

/**
 * ดึงข้อสอบ KC สำหรับแต่ละบท:
 * - ใช้ทุก phase (Pre + During + Post) เพื่อให้มีข้อเยอะพอ
 * - Shuffle ด้วย lesson.id เป็น seed → แต่ละบทได้ข้อต่างกัน
 *   แม้จะมี QG เดียวกัน (เช่น M01,M02,M03 ล้วนเป็น QG-01)
 */
function getLessonQuiz(lesson) {
  const pool = QUIZ_BANK.filter(q => q.qg === lesson.qg);
  if (!pool.length) return [];
  const shuffled = seededShuffle(pool, lesson.id);
  return shuffled.slice(0, Math.min(5, shuffled.length));
}

/**
 * ดึงข้อสอบวินิจฉัยรวม (บทสุดท้าย):
 * 1) เอาข้อ phase:"Diagnostic" ก่อนเสมอ (ออกแบบมาเฉพาะ 1 ข้อ/QG ในฐานข้อมูล)
 *    เพื่อรับประกันว่าทุกมิติของคอร์สถูกวัดผลจริง ไม่ขึ้นกับดวงจากการสุ่ม
 * 2) เติมที่เหลือ (สูงสุด 15 ข้อ) ด้วย Pre/During/Post แบบกระจาย QG เหมือนเดิม
 */
function getDiagnosticQuiz(course) {
  const uniqueQGs = [...new Set(course.lessons.map(l => l.qg).filter(Boolean))];
  if (!uniqueQGs.length) return [];

  const diagByQG = new Map(
    QUIZ_BANK.filter(q => uniqueQGs.includes(q.qg) && q.phase === "Diagnostic").map(q => [q.qg, q])
  );
  const picked = uniqueQGs.map(qg => diagByQG.get(qg)).filter(Boolean);

  const remaining = 15 - picked.length;
  if (remaining > 0) {
    const pool = QUIZ_BANK.filter(q => uniqueQGs.includes(q.qg) && q.phase !== "Diagnostic");
    const shuffled = seededShuffle(pool, course.id + "_diag");
    const byQG = {};
    shuffled.forEach(q => { if (!byQG[q.qg]) byQG[q.qg] = []; byQG[q.qg].push(q); });
    const max = Math.ceil(remaining / uniqueQGs.length);
    uniqueQGs.forEach(qg => picked.push(...(byQG[qg] || []).slice(0, max)));
  }
  return picked.slice(0, 15);
}

function calcScore(answers, questions) {
  let correct = 0;
  questions.forEach(q => { if (answers[q.id] === q.ans) correct++; });
  const pct = questions.length ? Math.round((correct / questions.length) * 100) : 0;
  return { correct, total: questions.length, pct };
}

function buildRadar(lessonScores) {
  // lessonScores: { [lessonId]: { qg, pct } }
  const qgScores = {};
  Object.values(lessonScores).forEach(({ qg, pct }) => {
    if (!qgScores[qg]) qgScores[qg] = [];
    qgScores[qg].push(pct);
  });
  return RADAR_DIMS.map(d => {
    const vals = d.qgs.flatMap(qg => qgScores[qg] || [0]);
    const avg = vals.length ? Math.round(vals.reduce((a,b)=>a+b,0)/vals.length) : 0;
    return { dim:d.key, label:d.label, value:avg };
  });
}

function getHostLevel(overall) {
  return HOST_LEVELS.find(l => overall >= l.min && overall < l.max) || HOST_LEVELS[HOST_LEVELS.length-1];
}

function getRecommendations(lessonScores, enrolledCourses = []) {
  const qgScores = {};
  Object.values(lessonScores).forEach(({ qg, pct }) => {
    if (!qgScores[qg] || pct < qgScores[qg]) qgScores[qg] = pct;
  });
  const recs = new Map();
  Object.entries(qgScores).forEach(([qg, pct]) => {
    if (pct >= CFG.upsellGuard) return;
    QUIZ_BANK.filter(q => q.qg === qg && q.rec).forEach(q => {
      q.rec.split(",").map(r=>r.trim()).filter(Boolean).forEach(c => {
        if (!enrolledCourses.includes(c)) {
          recs.set(c, Math.max(recs.get(c)||0, CFG.upsellGuard - pct));
        }
      });
    });
  });
  return [...recs.entries()].sort((a,b)=>b[1]-a[1]).slice(0,3).map(([c])=>c);
}

// ============================================================
// 🌐  API CLIENT
// ============================================================
async function api(params) {
  if (!CFG.useApi || APPS_SCRIPT_URL.startsWith("REPLACE")) return null;
  try {
    const url = new URL(APPS_SCRIPT_URL);
    Object.entries(params).forEach(([k,v]) => url.searchParams.set(k, String(v)));
    const res = await fetch(url.toString(), { method:"GET", redirect:"follow" });
    return JSON.parse(await res.text());
  } catch(e) { console.error("[API]", e); return null; }
}

const apiGetStudent   = sid         => api({ action:"get_student", sid });
const apiGetEnroll    = sid         => api({ action:"get_enrollment", sid });
const apiSaveProgress = (sid,c,l,s) => api({ action:"save_progress", sid, course:c, lesson:l, status:s });
const apiSaveScore    = (sid,c,qt,qg,raw,total,pct,passed) =>
  api({ action:"save_score", sid, course:c, quiz_type:qt, qg:qg||"", raw, total, pct, passed });
const apiSaveWatch    = (sid,c,l,secs,count) =>
  api({ action:"save_progress", sid, course:c, lesson:l, status:"watching", watch_seconds:secs, watch_count:count });
const apiSaveSubmit   = (sid,c,rubric,sub_type,url) =>
  api({ action:"save_submission", sid, course:c, rubric_id:rubric||"", sub_type, url });
const apiUnlockSession= (sid,c,sr,code) =>
  api({ action:"unlock_session", sid, course:c, session_ref:sr, code });

// ============================================================
// 🎨  STYLES — Mono-tone
// ============================================================
const S = {
  page:    { minHeight:"100vh", background:"#F8F8F8", fontFamily:"'Sarabun', Arial, sans-serif", color:"#111",
             userSelect:"none", WebkitUserSelect:"none", MozUserSelect:"none" },
  wrap:    { maxWidth:820, margin:"0 auto", padding:"0 16px 60px" },
  card:    { background:"#fff", border:"1px solid #E0E0E0", borderRadius:3, padding:"20px 24px", marginBottom:10 },
  cardSm:  { background:"#fff", border:"1px solid #E0E0E0", borderRadius:3, padding:"14px 18px", marginBottom:8 },
  hdr:     { background:"#111", padding:"14px 20px", display:"flex", alignItems:"center", justifyContent:"space-between" },
  h1:      { fontSize:20, fontWeight:700, color:"#111", margin:"0 0 4px" },
  h2:      { fontSize:16, fontWeight:700, color:"#111", margin:"0 0 8px" },
  h3:      { fontSize:13, fontWeight:700, color:"#111", margin:"0 0 4px" },
  body:    { fontSize:14, color:"#333", lineHeight:1.6 },
  muted:   { fontSize:12, color:"#888" },
  btn:     { background:"#111", color:"#fff", border:"none", padding:"10px 20px", borderRadius:3, cursor:"pointer", fontSize:14, fontWeight:600 },
  btnSm:   { background:"#111", color:"#fff", border:"none", padding:"7px 14px", borderRadius:3, cursor:"pointer", fontSize:13, fontWeight:600 },
  btnOut:  { background:"transparent", color:"#111", border:"1.5px solid #111", padding:"9px 18px", borderRadius:3, cursor:"pointer", fontSize:14, fontWeight:600 },
  badge:   { display:"inline-block", background:"#111", color:"#fff", fontSize:10, fontWeight:700, padding:"2px 7px", borderRadius:2, letterSpacing:1 },
  badgeO:  { display:"inline-block", background:"transparent", color:"#777", fontSize:10, fontWeight:700, padding:"2px 6px", borderRadius:2, border:"1px solid #CCC", letterSpacing:1 },
  pass:    { color:"#1A6B3A", fontWeight:700 },
  fail:    { color:"#C0392B", fontWeight:700 },
  barBg:   { background:"#E5E5E5", borderRadius:99, height:5, flex:1 },
  barFill: pct => ({ height:5, borderRadius:99, width:`${pct}%`, background: pct>=70?"#1A6B3A":"#111", transition:"width .4s" }),
  input:   { width:"100%", border:"1.5px solid #CCC", borderRadius:3, padding:"10px 14px", fontSize:16, outline:"none", boxSizing:"border-box" },
  divider: { border:"none", borderTop:"1px solid #E5E5E5", margin:"14px 0" },
  choiceBase: { borderRadius:3, padding:"12px 16px", marginBottom:8, cursor:"pointer", display:"flex", gap:10, alignItems:"flex-start" },
};

function choiceStyle(sel, correct, show, letter) {
  if (!show) return { ...S.choiceBase, border: sel===letter?"2px solid #111":"1.5px solid #DDD", background:sel===letter?"#F0F0F0":"#fff" };
  if (letter===correct) return { ...S.choiceBase, border:"2px solid #1A6B3A", background:"#F0FAF4" };
  if (sel===letter) return { ...S.choiceBase, border:"2px solid #C0392B", background:"#FDF0F0" };
  return { ...S.choiceBase, border:"1.5px solid #DDD", background:"#fff", opacity:.6 };
}

// ============================================================
// 🧩  COMPONENTS
// ============================================================

function Header({ student, onLogout }) {
  return (
    <div style={S.hdr}>
      <div style={{ display:"flex", alignItems:"center", gap:10 }}>
        <img src={IMG.favicon} alt="Creatr365 Logo" style={{ width:32, height:32 }} />
        <span style={{ color:"#666", fontSize:11, fontWeight:700, letterSpacing:1 }}>LMS</span>
      </div>
      {student && (
        <div style={{ display:"flex", alignItems:"center", gap:12 }}>
          <span style={{ fontSize:13, color:"#CCC" }}>{student.name}</span>
          <span style={{ fontSize:11, color:"#888", background:"#222", padding:"2px 8px", borderRadius:2 }}>{student.id}</span>
          <button onClick={onLogout} style={{ ...S.btnSm, background:"transparent", border:"1px solid #444", padding:"4px 10px", fontSize:11 }}>ออก</button>
        </div>
      )}
    </div>
  );
}

// ── Login ────────────────────────────────────────────────────
function LoginScreen({ onLogin }) {
  const [kid, setKid] = useState("");
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");

  async function handle() {
    const id = kid.trim().toUpperCase();
    if (!id.match(/^STU-\d{3,6}$/i)) {
      setErr("รูปแบบ Key ID ไม่ถูกต้อง — ตัวอย่าง: STU-001");
      return;
    }
    setLoading(true); setErr("");
    const data = await apiGetStudent(id);
    const enroll = await apiGetEnroll(id);
    // Demo mode: all courses enrolled if API not configured
    const courses = enroll?.courses?.length ? enroll.courses : Object.keys(COURSES);
    onLogin(
      { id, name: data?.display_name || "นักเรียน" },
      courses
    );
    setLoading(false);
  }

  return (
    <div style={{ ...S.wrap, maxWidth:440, paddingTop:60 }}>
      <div style={{ textAlign:"center", marginBottom:32 }}>
        <img src={IMG.center} alt="Creatr365" style={{ width:120, marginBottom:16 }} />
        <div style={{ color:"#888", fontSize:13 }}>Learning & Assessment System</div>
      </div>
      <div style={S.card}>
        <div style={S.h2}>เข้าสู่ระบบ</div>
        <div style={{ ...S.muted, marginBottom:14 }}>ใช้ Key ID ที่ได้รับทาง LINE OA</div>
        <input style={S.input} placeholder="STU-001"
          value={kid} onChange={e=>setKid(e.target.value.toUpperCase())}
          onKeyDown={e=>e.key==="Enter"&&handle()} />
        {err && <div style={{ color:"#C0392B", fontSize:13, marginTop:8 }}>{err}</div>}
        <button onClick={handle} disabled={loading} style={{ ...S.btn, width:"100%", marginTop:14 }}>
          {loading?"กำลังโหลด...":"เข้าสู่ระบบ"}
        </button>
      </div>
      <div style={{ ...S.muted, textAlign:"center", marginTop:14 }}>ยังไม่มี Key ID? ติดต่อทีม Creatr365 ผ่าน LINE OA</div>
    </div>
  );
}

// ── Dashboard ────────────────────────────────────────────────
function Dashboard({ student, enrolledCourses, courseProgress, onSelect }) {
  const allCourses = Object.values(COURSES);
  return (
    <div style={S.wrap}>
      <div style={{ padding:"22px 0 14px" }}>
        <div style={S.h1}>สวัสดี, {student.name}</div>
        <div style={S.muted}>คอร์สของฉัน · {enrolledCourses.length} คอร์ส</div>
      </div>

      {allCourses.map(course => {
        const enrolled = enrolledCourses.includes(course.id);
        const prog = courseProgress[course.id] || {};
        const done = prog.lessonsCompleted || 0;
        const total = course.lessons.length;
        const pct = total ? Math.round(done/total*100) : 0;

        return (
          <div key={course.id} style={{ ...S.card, opacity:enrolled?1:0.5 }}>
            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start" }}>
              <div style={{ flex:1 }}>
                <div style={{ display:"flex", gap:8, alignItems:"center", marginBottom:4 }}>
                  <span style={{ fontWeight:700, fontSize:15 }}>{course.name}</span>
                  <span style={S.badge}>{course.badge}</span>
                  <span style={S.badgeO}>{course.type==="onsite"?"ONSITE":"ONLINE"}</span>
                </div>
                <div style={{ ...S.muted, marginBottom:8 }}>{course.duration} · {course.desc}</div>
                {enrolled && (
                  <div style={{ display:"flex", alignItems:"center", gap:8 }}>
                    <div style={S.barBg}><div style={S.barFill(pct)} /></div>
                    <span style={{ ...S.muted, whiteSpace:"nowrap" }}>{done}/{total} บท</span>
                  </div>
                )}
              </div>
              <div style={{ marginLeft:14 }}>
                {enrolled
                  ? <button onClick={()=>onSelect(course.id)} style={S.btnSm}>เข้าเรียน</button>
                  : <span style={{ ...S.muted, fontSize:12 }}>ยังไม่ได้ซื้อ</span>}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ── Course View ───────────────────────────────────────────────
function CourseView({ courseId, student, allLessonStatus, allLessonScores, onBack, onPretest, onLesson, onSessionUnlock, onViewResults, onWatch }) {
  const course = COURSES[courseId];
  const lessonStatus = allLessonStatus[courseId] || {};
  const lessonScores = allLessonScores[courseId] || {};
  const [playingVideo, setPlayingVideo] = useState(null);
  const isOnsite = course.type === "onsite";
  const pretestDone = lessonStatus["__pretest__"] === "done";
  const allDone = course.lessons.every(l => lessonStatus[l.id] === "done");

  return (
    <div style={S.wrap}>
      <div style={{ padding:"18px 0 4px", display:"flex", alignItems:"center", gap:12 }}>
        <button onClick={onBack} style={{ ...S.btnOut, padding:"5px 12px", fontSize:12 }}>← กลับ</button>
        <div>
          <span style={{ fontWeight:700, fontSize:17 }}>{course.name}</span>
          <span style={{ ...S.muted, marginLeft:10 }}>{course.duration}</span>
        </div>
      </div>
      <div style={{ ...S.muted, marginBottom:18 }}>{course.desc}</div>

      {/* Pre-test */}
      {course.pretestCount > 0 && (
        <div style={{ ...S.cardSm, borderLeft:`3px solid ${pretestDone?"#1A6B3A":"#111"}`, marginBottom:14 }}>
          <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center" }}>
            <div>
              <div style={S.h3}>Pre-test ({course.pretestCount} ข้อ)</div>
              <div style={S.muted}>วัด Baseline — ทำเสร็จ = ผ่าน ปลดล็อคบทแรก</div>
            </div>
            {pretestDone
              ? <span style={{ ...S.pass, fontSize:13 }}>✓ ทำแล้ว</span>
              : <button onClick={onPretest} style={S.btnSm}>เริ่ม Pre-test</button>
            }
          </div>
        </div>
      )}

      {isOnsite && (
        <div style={{ ...S.cardSm, background:"#F8F8F8", borderLeft:"3px solid #111", marginBottom:14 }}>
          <span style={{ fontSize:13, color:"#555" }}>
            🏫 Onsite — Knowledge Check ทำบนมือถือในห้อง ใช้รหัสที่ Trainer แจ้ง
          </span>
        </div>
      )}

      <div style={{ ...S.h2, marginBottom:10 }}>บทเรียน ({course.lessons.length} บท)</div>

      {course.lessons.map((lesson, i) => {
        const status = lessonStatus[lesson.id] || "locked";
        const isLast = i === course.lessons.length - 1; // บทสุดท้าย = แบบประเมินวินิจฉัย
        const prevDone = i === 0
          ? (pretestDone || course.pretestCount === 0)
          : lessonStatus[course.lessons[i-1].id] === "done";
        const canStart = prevDone && status !== "done";
        const isDone   = status === "done";
        const isLocked = !prevDone && !isDone;

        return (
          <div key={lesson.id} style={{
            ...S.cardSm,
            display:"flex", alignItems:"center", gap:12,
            opacity: isLocked ? 0.45 : 1,
            borderLeft: isLast && !isDone && prevDone ? "3px solid #1A6B3A" : undefined,
          }}>
            {/* หมายเลขบท / เครื่องหมายผ่าน */}
            <div style={{ width:28, height:28, borderRadius:99,
              background: isDone ? "#1A6B3A" : isLast && prevDone ? "#E8F5EE" : "#E5E5E5",
              display:"flex", alignItems:"center", justifyContent:"center",
              flexShrink:0, fontSize:12, fontWeight:700,
              color: isDone ? "#fff" : isLast && prevDone ? "#1A6B3A" : "#999" }}>
              {isDone ? "✓" : isLast ? "★" : i+1}
            </div>

            {/* ชื่อบท */}
            <div style={{ flex:1 }}>
              <div style={{ fontWeight:600, fontSize:14, color: isLast && !isDone ? "#1A6B3A" : "#111" }}>
                {lesson.name}
                {isLast && <span style={{ ...S.badge, marginLeft:8, background:"#1A6B3A", fontSize:9 }}>DIAGNOSTIC</span>}
              </div>
              <div style={S.muted}>{lesson.dur}{lesson.qg ? ` · ${lesson.qg}` : ""}</div>
            </div>

            {/* ปุ่มต่างๆ */}
            <div style={{ display:"flex", gap:8, flexShrink:0 }}>
              {/* ปุ่มดูคลิป — เฉพาะ online ที่มี URL และ prevDone แล้ว */}
              {!isOnsite && lesson.url && !lesson.url.startsWith("REPLACE") && prevDone && (
                <button
                  onClick={() => { setPlayingVideo(lesson); onWatch(lesson.id, lesson.qg); }}
                  style={S.btnSm}>
                  ▶ คลิป
                </button>
              )}

              {/* ไอคอนล็อค — แสดงเฉพาะเมื่อบทยังล็อคอยู่จริงๆ */}
              {isLocked && (
                <span style={{ ...S.muted, fontSize:11 }}>🔒 ล็อค</span>
              )}

              {/* Onsite: กรอกรหัส */}
              {isOnsite && canStart && (
                <button onClick={()=>onSessionUnlock(lesson)} style={S.btnSm}>
                  กรอกรหัส
                </button>
              )}

              {/* Online: ปุ่มทำแบบทดสอบ / แบบประเมินวินิจฉัย */}
              {!isOnsite && canStart && (
                <button
                  onClick={()=>onLesson(lesson)}
                  style={{ ...S.btnSm, background: isLast ? "#1A6B3A" : "#111", color:"#fff" }}>
                  {isLast ? "ทำแบบประเมินวินิจฉัย" : "ทำแบบทดสอบ"}
                </button>
              )}

              {/* ผ่านแล้ว */}
              {isDone && (
                <span style={{ ...S.pass, fontSize:12, whiteSpace:"nowrap" }}>
                  {isLast ? "★ วินิจฉัยแล้ว" : "✓ ผ่าน"}
                </span>
              )}
            </div>
          </div>
        );
      })}

      {/* Submission (optional) */}
      {course.submission?.enabled && (
        <>
          <hr style={S.divider} />
          <SubmissionCard courseId={courseId} sub={course.submission} student={student} />
        </>
      )}

      {/* View Results button */}
      {allDone && (
        <>
          <hr style={S.divider} />
          <div style={{ ...S.card, display:"flex", justifyContent:"space-between", alignItems:"center" }}>
            <div>
              <div style={S.h3}>ดูผลลัพธ์คอร์ส</div>
              <div style={S.muted}>Radar 5 มิติ + Host Level + แนะนำคอร์สถัดไป</div>
            </div>
            <button onClick={onViewResults} style={S.btn}>ดูผลลัพธ์ →</button>
          </div>
        </>
      )}

      {/* Video Modal */}
      {playingVideo && (
        <div style={{ position:"fixed", top:0, left:0, right:0, bottom:0, background:"rgba(0,0,0,.85)",
          display:"flex", alignItems:"center", justifyContent:"center", zIndex:10000, padding:20 }}>
          <div style={{ width:"100%", maxWidth:800, position:"relative" }}>
            <button onClick={() => setPlayingVideo(null)}
              style={{ position:"absolute", top:-40, right:0, background:"none", border:"none", color:"#fff", fontSize:30, cursor:"pointer" }}>
              ×
            </button>
            <div style={{ position:"relative", paddingBottom:"56.25%", height:0, overflow:"hidden", background:"#000" }}>
              <iframe
                src={playingVideo.url}
                style={{ position:"absolute", top:0, left:0, width:"100%", height:"100%" }}
                frameBorder="0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
              />
            </div>
            <div style={{ background:"#fff", padding:"16px 20px", borderRadius:"0 0 4px 4px" }}>
              <div style={S.h2}>{playingVideo.name}</div>
              <div style={S.muted}>{playingVideo.dur}</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Submission Card ───────────────────────────────────────────
function SubmissionCard({ courseId, sub, student }) {
  const [url, setUrl] = useState("");
  const [sent, setSent] = useState(false);

  async function submit() {
    if (!url.trim()) return;
    await apiSaveSubmit(student.id, courseId, sub.rubric, "submission", url.trim());
    setSent(true);
  }

  return (
    <div style={{ ...S.cardSm, borderLeft:"3px solid #888" }}>
      <div style={{ fontWeight:600, fontSize:13, marginBottom:4 }}>{sub.label}</div>
      {sub.rubric && <div style={S.muted}>Rubric: {sub.rubric}</div>}
      {!sent ? (
        <div style={{ display:"flex", gap:8, marginTop:10 }}>
          <input style={{ ...S.input, fontSize:13, padding:"7px 12px" }}
            placeholder="วาง URL ลิงก์งานที่นี่"
            value={url} onChange={e=>setUrl(e.target.value)} />
          <button onClick={submit} style={{ ...S.btnSm, whiteSpace:"nowrap" }}>ส่งงาน</button>
        </div>
      ) : <div style={{ ...S.pass, marginTop:8, fontSize:13 }}>✓ ส่งแล้ว รอทีมตรวจ</div>}
    </div>
  );
}

// ── Session Unlock (Onsite) ───────────────────────────────────
function SessionUnlock({ lesson, courseId, student, onUnlocked, onBack }) {
  const [code, setCode] = useState("");
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(false);



  async function handle() {
    if (code.length !== 4) { setErr("กรอกรหัส 4 หลัก"); return; }
    setLoading(true); setErr("");
    const res = await apiUnlockSession(student.id, courseId, lesson.id, code);
    if (res?.success || !CFG.useApi || APPS_SCRIPT_URL.startsWith("REPLACE")) {
      onUnlocked(lesson);
    } else {
      setErr("รหัสไม่ถูกต้อง — ถามอาจารย์อีกครั้ง");
    }
    setLoading(false);
  }

  return (
    <div style={{ ...S.wrap, maxWidth:440, paddingTop:60 }}>
      <button onClick={onBack} style={{ ...S.btnOut, padding:"5px 12px", fontSize:12, marginBottom:24 }}>← กลับ</button>
      <div style={S.card}>
        <div style={S.h2}>{lesson.name}</div>
        <div style={{ ...S.muted, marginBottom:18 }}>{lesson.dur}</div>
        <div style={{ ...S.body, marginBottom:14 }}>กรอกรหัส 4 หลักที่อาจารย์แจ้งในห้องเรียน</div>
        <input style={{ ...S.input, fontSize:22, textAlign:"center", letterSpacing:8, fontWeight:700 }}
          maxLength={4} placeholder="0000" value={code}
          onChange={e=>setCode(e.target.value.replace(/\D/g,""))}
          onKeyDown={e=>e.key==="Enter"&&handle()} />
        {err && <div style={{ color:"#C0392B", fontSize:13, marginTop:8 }}>{err}</div>}
        <button onClick={handle} disabled={loading} style={{ ...S.btn, width:"100%", marginTop:14 }}>
          {loading?"กำลังตรวจสอบ...":"ยืนยันรหัส"}
        </button>
      </div>
    </div>
  );
}

// ── Quiz Engine ───────────────────────────────────────────────
function QuizEngine({ questions, title, threshold, courseId, quizType, qg, student, onDone }) {
  const [idx, setIdx] = useState(0);
  const [answers, setAnswers] = useState({});
  const [showExp, setShowExp] = useState(false);
  const [done, setDone] = useState(false);
  const [result, setResult] = useState(null);

  const q = questions[idx];
  const letters = q ? ["A","B","C","D"].filter(l => q[l.toLowerCase()]) : [];
  const sel = answers[q?.id];
  const isLast = idx === questions.length - 1;
  const isFirst = idx === 0;

  function select(letter) {
    if (showExp) return;
    setAnswers(prev => ({ ...prev, [q.id]: letter }));
  }

  function prev() {
    if (isFirst) return;
    setShowExp(false);
    setIdx(i => i - 1);
  }

  function next() {
    setShowExp(false);
    if (isLast) {
      const sc = calcScore(answers, questions);
      setResult(sc);
      setDone(true);
      const passed = threshold === 0 || sc.pct >= threshold;
      if (courseId) apiSaveScore(student.id, courseId, quizType, qg||"", sc.correct, sc.total, sc.pct, passed);
    } else {
      setIdx(i => i+1);
    }
  }

  if (!q || !questions.length) {
    return (
      <div style={S.wrap}>
        <div style={S.card}>
          <div style={S.h2}>ไม่พบข้อสอบ</div>
          <button onClick={() => onDone(null)} style={{ ...S.btn, marginTop:14 }}>กลับ</button>
        </div>
      </div>
    );
  }

  if (done && result) {
    const passed = threshold === 0 || result.pct >= threshold;
    return (
      <div style={{ ...S.wrap, maxWidth:560, paddingTop:40 }}>
        <div style={S.card}>
          <div style={{ textAlign:"center", padding:"14px 0" }}>
            <div style={{ fontSize:40, marginBottom:8 }}>{passed?"✓":"✗"}</div>
            <div style={{ fontSize:28, fontWeight:700, color:passed?"#1A6B3A":"#C0392B" }}>{result.pct}%</div>
            {threshold > 0 && (
              <div style={{ color:passed?"#1A6B3A":"#C0392B", marginBottom:4, fontSize:14 }}>
                {passed?"ผ่าน":"ยังไม่ผ่าน"} — เกณฑ์ {threshold}%
              </div>
            )}
            <div style={S.muted}>{result.correct} จาก {result.total} ข้อ</div>
            {threshold === 0 && <div style={{ ...S.muted, marginTop:6 }}>บันทึก Baseline เรียบร้อย</div>}
          </div>
          <hr style={S.divider} />
          <div style={{ fontWeight:600, fontSize:13, marginBottom:8 }}>ทบทวนคำตอบ</div>
          {questions.map((qq, i) => {
            const isC = answers[qq.id] === qq.ans;
            return (
              <div key={qq.id} style={{ ...S.cardSm, borderLeft:`3px solid ${isC?"#1A6B3A":"#C0392B"}`, marginBottom:6 }}>
                <div style={{ fontSize:13, fontWeight:600 }}>{i+1}. {qq.q}</div>
                <div style={{ fontSize:12, color:isC?"#1A6B3A":"#C0392B", marginTop:3 }}>
                  {isC ? "✓ ถูก" : `✗ คำตอบ: ${answers[qq.id]||"ไม่ได้ตอบ"} | เฉลย: ${qq.ans}`}
                </div>
                <div style={{ ...S.muted, marginTop:3, fontSize:12 }}>{qq.exp}</div>
              </div>
            );
          })}
          <div style={{ display:"flex", gap:10, marginTop:18, flexWrap:"wrap" }}>
            {!passed && threshold > 0 && (
              <>
                <button onClick={()=>{setIdx(0);setAnswers({});setDone(false);setResult(null);setShowExp(false);}}
                  style={{ ...S.btnOut, flex:1 }}>ทำใหม่ (Retake)</button>
                <button onClick={()=>onDone(result)} style={{ ...S.btn, flex:1, background:"#888" }}>
                  จบการทดสอบ (ไม่สอบซ่อม)
                </button>
              </>
            )}
            {(passed || threshold===0) && (
              <button onClick={()=>onDone(result)} style={{ ...S.btn, width:"100%" }}>
                ดำเนินการต่อ →
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div style={{ ...S.wrap, maxWidth:620, paddingTop:28 }}>
      <div style={{ display:"flex", alignItems:"center", gap:12, marginBottom:18 }}>
        <div style={S.muted}>{idx+1}/{questions.length}</div>
        <div style={S.barBg}><div style={{ ...S.barFill(Math.round(idx/questions.length*100)), background:"#111" }} /></div>
        <div style={{ ...S.muted, whiteSpace:"nowrap" }}>{title}</div>
      </div>
      <div style={S.card}>
        <div style={{ ...S.muted, marginBottom:8 }}>{q.qg}</div>
        <div style={{ fontSize:15, fontWeight:600, marginBottom:18, lineHeight:1.5 }}>{q.q}</div>
        {letters.map(letter => (
          <div key={letter} style={choiceStyle(sel, q.ans, showExp, letter)} onClick={()=>select(letter)}>
            <span style={{ width:22, height:22, borderRadius:99, border:"1.5px solid #CCC",
              display:"flex", alignItems:"center", justifyContent:"center", fontSize:11, fontWeight:700, flexShrink:0,
              background: showExp&&letter===q.ans?"#1A6B3A": showExp&&sel===letter&&letter!==q.ans?"#C0392B":"transparent",
              color: showExp&&(letter===q.ans||sel===letter)?"#fff":"#555",
              borderColor: showExp&&letter===q.ans?"#1A6B3A": showExp&&sel===letter&&letter!==q.ans?"#C0392B":"#CCC",
            }}>{letter}</span>
            <span style={{ fontSize:14 }}>{q[letter.toLowerCase()]}</span>
          </div>
        ))}
        {showExp && (
          <div style={{ background:"#F8F8F8", border:"1px solid #E5E5E5", borderRadius:3, padding:"12px 14px", marginTop:8 }}>
            <div style={{ fontSize:11, fontWeight:700, color:"#555", marginBottom:3 }}>อธิบาย</div>
            <div style={{ fontSize:13, color:"#333", lineHeight:1.6 }}>{q.exp}</div>
          </div>
        )}
        <div style={{ display:"flex", gap:10, marginTop:18 }}>
          {/* ปุ่ม Back — ย้อนกลับข้อก่อน */}
          {!isFirst && (
            <button onClick={prev} style={{ ...S.btnOut, padding:"9px 16px" }}>
              ← ย้อนกลับ
            </button>
          )}

          {/* ปุ่มดูเฉลย — แสดงเมื่อมีการเลือกคำตอบแล้ว */}
          {sel && !showExp && (
            <button onClick={() => setShowExp(true)} style={S.btnOut}>
              ดูเฉลย
            </button>
          )}

          {(showExp || sel) && (
            <button onClick={next} disabled={!sel} style={{ ...S.btn, flex: 1 }}>
              {isLast ? "ดูผลลัพธ์ →" : "ข้อถัดไป →"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Course Results (Radar + Host Level + Recommendations) ─────
function CourseResults({ courseId, student, lessonScores, enrolledCourses, onBack, onSelectCourse }) {
  const radar = useMemo(() => buildRadar(lessonScores), [lessonScores]);
  const overall = useMemo(() => Math.round(radar.reduce((a,b)=>a+b.value,0)/radar.length), [radar]);
  const level = getHostLevel(overall);

  // ใบรับรอง: ออกอัตโนมัติจาก overall % ที่คำนวณไว้แล้วด้านบน — ไม่ผูกกับการส่งไฟล์งาน
  const cert = CERTIFICATES[courseId];
  const certLevel = useMemo(() => getCertificateLevel(courseId, overall), [courseId, overall]);

  // คอร์สถัดไปที่ซื้อแล้ว (ตาม COURSE_ORDER)
  const nextEnrolledCourse = useMemo(() => {
    const idx = COURSE_ORDER.indexOf(courseId);
    for (let i = idx + 1; i < COURSE_ORDER.length; i++) {
      if (enrolledCourses.includes(COURSE_ORDER[i])) return COURSE_ORDER[i];
    }
    return null;
  }, [courseId, enrolledCourses]);

  // คอร์สแนะนำที่ยังไม่ได้ซื้อ (upsell)
  const upsellRecs = useMemo(() => getRecommendations(lessonScores, enrolledCourses), [lessonScores, enrolledCourses]);

  return (
    <div style={{ ...S.wrap, maxWidth:640, paddingTop:28 }}>
      <button onClick={onBack} style={{ ...S.btnOut, padding:"5px 12px", fontSize:12, marginBottom:20 }}>← กลับ</button>
      <div style={S.card}>
        <div style={{ marginBottom:16 }}>
          <div style={S.h1}>ผลลัพธ์คอร์ส</div>
          <div style={S.muted}>{COURSES[courseId]?.name} · คะแนนรวม {overall}% · {level.label}</div>
        </div>

        <div style={{ ...S.cardSm, background:"#F8F8F8", marginBottom:16 }}>
          <div style={{ fontWeight:600, fontSize:14 }}>{level.label}</div>
          <div style={{ fontSize:13, color:"#555", marginTop:2 }}>{level.badge} Level</div>
        </div>

        {/* Radar Chart */}
        <ResponsiveContainer width="100%" height={240}>
          <RadarChart data={radar}>
            <PolarGrid stroke="#E5E5E5" />
            <PolarAngleAxis dataKey="label" tick={{ fontSize:12, fill:"#555" }} />
            <PolarRadiusAxis domain={[0,100]} tick={false} axisLine={false} />
            <Radar dataKey="value" stroke="#111" fill="#111" fillOpacity={0.12} strokeWidth={2} />
            <Tooltip formatter={v=>`${v}%`} />
          </RadarChart>
        </ResponsiveContainer>

        {/* Score per dim */}
        <div style={{ marginBottom:18 }}>
          {radar.map(d => (
            <div key={d.dim} style={{ display:"flex", alignItems:"center", gap:10, marginBottom:7 }}>
              <div style={{ width:90, fontSize:12, color:"#555", flexShrink:0 }}>{d.label}</div>
              <div style={S.barBg}><div style={S.barFill(d.value)} /></div>
              <div style={{ width:34, fontSize:12, color:"#555", textAlign:"right" }}>{d.value}%</div>
            </div>
          ))}
        </div>

        {/* Lesson summary */}
        <hr style={S.divider} />
        <div style={{ fontWeight:600, fontSize:13, marginBottom:8 }}>Summary รายบท</div>
        {Object.entries(lessonScores).map(([lid, { pct, qg }]) => (
          <div key={lid} style={{ display:"flex", alignItems:"center", gap:10, marginBottom:6 }}>
            <div style={{ width:60, fontSize:12, color:"#555" }}>{lid}</div>
            <div style={{ width:40, fontSize:11, color:"#888" }}>{qg}</div>
            <div style={S.barBg}><div style={S.barFill(pct)} /></div>
            <div style={{ width:34, fontSize:12, color: pct>=70?"#1A6B3A":"#C0392B", textAlign:"right", fontWeight:600 }}>{pct}%</div>
          </div>
        ))}

        {/* ────── ใบรับรอง (ออกอัตโนมัติจากคะแนน ไม่ผูกกับการส่งไฟล์งาน) ────── */}
        {cert && (
          <>
            <hr style={S.divider} />
            {certLevel ? (
              <div style={{ ...S.card, border:"1.5px solid #111", marginBottom:0 }} id="cert-print-area">
                <div style={{ ...S.muted, marginBottom:4 }}>🏅 ใบรับรองของคุณ</div>
                <div style={{ fontWeight:700, fontSize:15, marginBottom:2 }}>{cert.title}</div>
                <div style={{ fontSize:13, color:"#555", marginBottom:10 }}>
                  {cert.recipientStatus} · {certLevel.label} · {cert.ppactStamp}
                </div>
                <div style={{ fontSize:13, color:"#333", lineHeight:1.6, fontStyle:"italic", marginBottom:14 }}>
                  {cert.body.replace("{name}", student?.name || "[Name]")}
                </div>
                <button onClick={() => window.print()} style={S.btnSm}>🖨 พิมพ์ / บันทึกเป็น PDF</button>
              </div>
            ) : (
              <div style={{ ...S.cardSm, background:"#F8F8F8" }}>
                <div style={{ fontSize:13, color:"#555" }}>
                  ต้องได้คะแนนรวมอย่างน้อย {cert.passThreshold}% เพื่อรับ "{cert.title}" — ตอนนี้ได้ {overall}%
                </div>
              </div>
            )}
          </>
        )}

        {/* ────── คอร์สถัดไปที่ซื้อแล้ว ────── */}
        {nextEnrolledCourse && (() => {
          const nc = COURSES[nextEnrolledCourse];
          return (
            <>
              <hr style={S.divider} />
              <div style={{ fontWeight:700, fontSize:14, marginBottom:10, color:"#1A6B3A" }}>
                🎉 พร้อมเรียนคอร์สถัดไปแล้ว!
              </div>
              <div style={{ ...S.card, borderLeft:"4px solid #1A6B3A", display:"flex", justifyContent:"space-between", alignItems:"center" }}>
                <div>
                  <div style={{ display:"flex", gap:8, alignItems:"center", marginBottom:4 }}>
                    <span style={{ fontWeight:700, fontSize:15 }}>{nc.name}</span>
                    <span style={S.badge}>{nc.badge}</span>
                    <span style={S.badgeO}>{nc.type === "onsite" ? "ONSITE" : "ONLINE"}</span>
                  </div>
                  <div style={{ ...S.muted, marginBottom:4 }}>{nc.duration} · {nc.desc}</div>
                  <div style={{ fontSize:12, color:"#1A6B3A" }}>✓ คอร์สนี้คุณซื้อแล้ว — พร้อมเริ่มได้เลย</div>
                </div>
                <button
                  onClick={() => onSelectCourse(nextEnrolledCourse)}
                  style={{ ...S.btn, background:"#1A6B3A", whiteSpace:"nowrap", marginLeft:16 }}>
                  ไปเรียนเลย →
                </button>
              </div>
            </>
          );
        })()}

        {/* ────── คอร์สแนะนำที่ยังไม่ได้ซื้อ (upsell) ────── */}
        {upsellRecs.length > 0 && (
          <>
            <hr style={S.divider} />
            <div style={{ fontWeight:600, fontSize:13, marginBottom:8 }}>
              {nextEnrolledCourse ? "คอร์สอื่นที่แนะนำ" : "แนะนำคอร์สถัดไป (สูงสุด 3 คอร์ส)"}
            </div>
            {upsellRecs.map(cId => {
              const c = Object.values(COURSES).find(x => x.name === cId || x.id === cId.replace(/ /g,"_"));
              return (
                <div key={cId} style={{ ...S.cardSm, display:"flex", justifyContent:"space-between", alignItems:"center" }}>
                  <div>
                    <span style={{ fontWeight:700, fontSize:14 }}>{cId}</span>
                    {c && <span style={{ ...S.muted, marginLeft:8 }}>{c.duration}</span>}
                    {c && <div style={{ ...S.muted, fontSize:11, marginTop:2 }}>{c.desc}</div>}
                  </div>
                  <span style={S.badgeO}>{c?.badge || ""}</span>
                </div>
              );
            })}
          </>
        )}
      </div>
    </div>
  );
}

// ============================================================
// 🚀  MAIN APP
// ============================================================
export default function Creatr365LMS() {
  const [screen, setScreen] = useState("login");
  const [student, setStudent] = useState(null);
  const [enrolledCourses, setEnrolledCourses] = useState([]);
  const [courseProgress, setCourseProgress] = useState({});     // { courseId: { lessonsCompleted } }
  const [activeCourse, setActiveCourse] = useState(null);
  const [lessonStatus, setLessonStatus] = useState({});         // { [courseId]: { [lessonId|__pretest__]: "done" } }
  const [lessonScores, setLessonScores] = useState({});         // { [courseId]: { [lessonId]: { qg, pct } } }
  const [watchData, setWatchData] = useState({});               // { lessonId: { count, seconds } }
  const [activeLesson, setActiveLesson] = useState(null);
  const [quizCtx, setQuizCtx] = useState(null);
  const [alert, setAlert] = useState(null);                     // watch-count alert

  // Prevent right-click & copy globally
  useEffect(() => {
    // โหลด Sarabun font
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = "https://fonts.googleapis.com/css2?family=Sarabun:ital,wght@0,400;0,600;0,700;0,800;1,400&display=swap";
    document.head.appendChild(link);

    const noCtx = e => e.preventDefault();
    document.addEventListener("contextmenu", noCtx);
    return () => {
      document.removeEventListener("contextmenu", noCtx);
    };
  }, []);

  function handleLogin(s, courses) {
    setStudent(s);
    setEnrolledCourses(courses);
    setScreen("dashboard");
  }

  function handleLogout() {
    setStudent(null); setEnrolledCourses([]); setCourseProgress({});
    setActiveCourse(null); setLessonStatus({}); setLessonScores({});
    setScreen("login");
  }

  function selectCourse(cId) {
    setActiveCourse(cId);
    setScreen("course");
  }


  // Pre-test
  function startPretest() {
    const course = COURSES[activeCourse];
    // สำคัญ: ต้องเซ็ต activeLesson ให้เป็น __pretest__ เพื่อให้ finishLessonQuiz รู้ว่าทำอะไรเสร็จ
    setActiveLesson({ id: "__pretest__", qg: "pretest" });
    const qs = getQsByQG(course.pretestQGs, "Pre", course.pretestCount);
    setQuizCtx({ questions:qs, title:"Pre-test", threshold:0, quizType:"pretest", qg:course.pretestQGs.join(",") });
    setScreen("quiz");
  }

  // KC quiz after lesson video
  function startLessonQuiz(lesson) {
    const course = COURSES[activeCourse];
    const isLast = course.lessons[course.lessons.length-1].id === lesson.id;
    
    let qs = [];
    if (isLast) {
      // Diagnostic: ดึงจากทุก QG ของคอร์ส, กระจายสมดุล, สูงสุด 15 ข้อ
      qs = getDiagnosticQuiz(course);
    } else {
      // KC Quiz: ใช้ seededShuffle ตาม lesson.id → ข้อต่างกันทุกบท
      qs = getLessonQuiz(lesson);
    }

    if (!qs.length) { markLessonDone(lesson, 100); setScreen("course"); return; }
    setActiveLesson(lesson);
    setQuizCtx({ 
      questions: qs, 
      title: isLast ? "แบบประเมินวินิจฉัย (Post-test)" : `KC: ${lesson.name}`, 
      threshold: CFG.passThreshold, 
      quizType: isLast ? "diagnostic" : "knowledge_check", 
      qg: lesson.qg,
    });
    setScreen("quiz");
  }

  function markLessonDone(lesson, pct) {
    setLessonStatus(prev => {
      const courseLidStatus = prev[activeCourse] || {};
      return { ...prev, [activeCourse]: { ...courseLidStatus, [lesson.id]: "done" } };
    });
    setLessonScores(prev => {
      const courseLidScores = prev[activeCourse] || {};
      return { ...prev, [activeCourse]: { ...courseLidScores, [lesson.id]: { qg: lesson.qg, pct } } };
    });

    // Update course progress count
    setCourseProgress(prev => {
      const course = COURSES[activeCourse];
      if (!course) return prev;
      // We calculate from current state plus the new done lesson
      const currentDone = lessonStatus[activeCourse] || {};
      const doneCount = course.lessons.filter(l => currentDone[l.id] === "done" || l.id === lesson.id).length;
      return { ...prev, [activeCourse]: { ...prev[activeCourse], lessonsCompleted: doneCount } };
    });

    apiSaveProgress(student?.id, activeCourse, lesson.id, "done");
  }

  function handleQuizDone(result) {
    if (!result) { setScreen(activeCourse ? "course" : "dashboard"); return; }

    if (quizCtx.quizType === "pretest") {
      setLessonStatus(prev => {
        const cur = prev[activeCourse] || {};
        return { ...prev, [activeCourse]: { ...cur, "__pretest__": "done" } };
      });
      apiSaveScore(student?.id, activeCourse, "pretest", quizCtx.qg, result.correct, result.total, result.pct, true);
      apiSaveProgress(student?.id, activeCourse, "__pretest__", "done");
      setScreen("course");
      return;
    }

    // Knowledge Check / Diagnostic
    markLessonDone(activeLesson, result.pct);
    apiSaveScore(student?.id, activeCourse, quizCtx.quizType, quizCtx.qg, result.correct, result.total, result.pct, result.pct >= CFG.passThreshold);
    setActiveLesson(null);
    setScreen("course");
  }

  // Session unlock (Onsite)
  function handleSessionUnlocked(lesson) {
    const qs = getLessonQuiz(lesson);
    if (!qs.length) { markLessonDone(lesson, 100); setScreen("course"); return; }
    setActiveLesson(lesson);
    setQuizCtx({ questions:qs, title:lesson.name, threshold:CFG.passThreshold, quizType:"knowledge_check", qg:lesson.qg });
    setScreen("quiz");
  }

  // Track video watch (called from CourseView when user clicks "ดูคลิป")
  // แก้บั๊ก: เดิม setAlert ไม่เคยถูกเรียกจริง ทำให้แจ้งเตือนดูซ้ำเกิน maxWatchCount ใช้งานไม่ได้
  function recordWatch(lessonId, qg) {
    setWatchData(prev => {
      const cur = prev[lessonId] || { count:0, seconds:0 };
      const next = { count:cur.count+1, seconds:cur.seconds };
      apiSaveWatch(student?.id, activeCourse, lessonId, next.seconds, next.count);
      if (next.count > CFG.maxWatchCount) {
        const lesson = COURSES[activeCourse]?.lessons.find(l => l.id === lessonId);
        if (lesson) setAlert({ name: lesson.name });
      }
      return { ...prev, [lessonId]:next };
    });
  }

  const activeCourseStatus = lessonStatus[activeCourse] || {};
  const allLessonsDone = activeCourse &&
    COURSES[activeCourse].lessons.every(l => activeCourseStatus[l.id]==="done");

  return (
    <div style={S.page} onCopy={e=>e.preventDefault()}>
      <Header student={screen!=="login"?student:null} onLogout={handleLogout} />

      {/* Watch-count alert popup */}
      {alert && (
        <div style={{ position:"fixed", top:0, left:0, right:0, bottom:0, background:"rgba(0,0,0,.5)",
          display:"flex", alignItems:"center", justifyContent:"center", zIndex:9999 }}>
          <div style={{ ...S.card, maxWidth:400, margin:20 }}>
            <div style={{ fontWeight:700, fontSize:15, marginBottom:10 }}>แจ้งเตือน</div>
            <div style={{ fontSize:14, color:"#333", lineHeight:1.6 }}>
              คุณเข้าดูบท <strong>"{alert.name}"</strong> เกิน {CFG.maxWatchCount} ครั้งแล้ว
            </div>
            <div style={{ fontSize:13, color:"#555", marginTop:10, lineHeight:1.6 }}>
              จากการวิเคราะห์ด้านการเรียนรู้ (Ebbinghaus Forgetting Curve) การดูซ้ำหลายครั้งโดยไม่ฝึกปฏิบัติ
              มักแสดงว่าเนื้อหาบางส่วนยังไม่ชัดเจน ทีมงานจะติดต่อเพื่อช่วยซ่อมเสริมตรงจุดที่ต้องการ
            </div>
            <button onClick={()=>setAlert(null)} style={{ ...S.btn, marginTop:16, width:"100%" }}>รับทราบ</button>
          </div>
        </div>
      )}

      {screen==="login" && <LoginScreen onLogin={handleLogin} />}

      {screen==="dashboard" && (
        <Dashboard
          student={student}
          enrolledCourses={enrolledCourses}
          courseProgress={courseProgress}
          onSelect={selectCourse}
        />
      )}

      {screen==="course" && activeCourse && (
        <CourseView
          courseId={activeCourse}
          student={student}
          allLessonStatus={lessonStatus}
          allLessonScores={lessonScores}
          onBack={()=>setScreen("dashboard")}
          onPretest={startPretest}
          onLesson={startLessonQuiz}
          onSessionUnlock={lesson=>{setActiveLesson(lesson);setScreen("session_unlock");}}
          onViewResults={()=>setScreen("results")}
          onWatch={recordWatch}
        />
      )}

      {screen==="session_unlock" && activeLesson && (
        <SessionUnlock
          lesson={activeLesson}
          courseId={activeCourse}
          student={student}
          onUnlocked={handleSessionUnlocked}
          onBack={()=>setScreen("course")}
        />
      )}

      {screen==="quiz" && quizCtx && (
        <QuizEngine
          {...quizCtx}
          student={student}
          courseId={activeCourse}
          onDone={handleQuizDone}
        />
      )}

      {screen==="results" && activeCourse && (
        <CourseResults
          courseId={activeCourse}
          student={student}
          lessonScores={lessonScores[activeCourse] || {}}
          enrolledCourses={enrolledCourses}
          onBack={()=>setScreen("course")}
          onSelectCourse={(cId) => { setActiveCourse(cId); setScreen("course"); }}
        />
      )}

      {/* Footer Concept Logo */}
      <div style={{ textAlign:"center", padding:"40px 0 60px", opacity:0.6 }}>
        <img src={IMG.concept} alt="Concept" style={{ width:180 }} />
      </div>
    </div>
  );
}
