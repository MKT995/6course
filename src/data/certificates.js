/**
 * ============================================================
 * 🏅  CERTIFICATE CONFIG — v1.0
 * ============================================================
 * หลักการสำคัญ: ใบรับรองออกอัตโนมัติจาก "คะแนนแบบประเมินวินิจฉัย"
 * ที่ระบบคำนวณอยู่แล้ว (overall % ใน CourseResults) — ไม่ผูกกับ
 * การส่งไฟล์งาน (submission) เพื่อไม่ให้การส่งงานกลายเป็นคอขวด
 * ของการได้ใบรับรอง การส่งไฟล์ยังมีอยู่ในแต่ละคอร์สเป็น "ทางเลือก
 * เสริม" สำหรับคนที่อยากได้ฟีดแบ็กเจาะลึกจากทีมเท่านั้น
 *
 * MAGNET ไม่มีใบรับรอง (คอร์สฟรี/Lead Gen เป้าหมายคือดึงคนเข้าสู่
 * Funnel ไม่ใช่การประเมินผล)
 * ============================================================
 */
export const CERTIFICATES = {
  FOUNDATION: {
    title: "Certificate of Comprehensive Live Commerce",
    recipientStatus: "Incubated Live Host",
    ppactStamp: "Integrated PPACT Fundamentals",
    passThreshold: 70, // ใช้เกณฑ์เดียวกับ CFG.passThreshold ของคอร์ส ไม่มีระดับย่อย
    levels: [{ min: 70, label: "Completed" }],
    body: "This certifies that {name} has successfully completed the Live Commerce Incubator program, demonstrating a comprehensive understanding of technical streaming operations and the foundational principles of the PPACT Framework (Presence, Psychology, Authority, Communication, Trust).",
  },

  SIGNAL: {
    title: "Certificate of Proficiency in Live Conversion",
    recipientStatus: "Certified Conversion Host",
    ppactStamp: "[P] Psychology & [C] Communication (Applied Level)",
    passThreshold: 70,
    levels: [
      { min: 70, label: "Proficient" },
      { min: 85, label: "Merit" },
      { min: 95, label: "Distinction" },
    ],
    body: "This certificate verifies that {name} has demonstrated proficiency in Buyer Psychology (P) and Sales Communication (C), meeting the assessment criteria established by CREATR365 Academy.",
  },

  STAGE: {
    title: "Certificate of Live Performance & Crisis Management",
    recipientStatus: "Advanced Stage Host",
    ppactStamp: "[P] Presence & [C] Communication (Advanced Level)",
    passThreshold: 70,
    levels: [
      { min: 70, label: "Proficient" },
      { min: 85, label: "Merit" },
      { min: 95, label: "Distinction" },
    ],
    body: "This certifies that {name} has successfully passed the live-simulation assessment, demonstrating advanced on-camera Presence (P) and effective Communication (C) under simulated high-pressure scenarios.",
  },

  ARCHITECT: {
    title: "Certificate of Live Commerce Architecture & Workflow Design",
    recipientStatus: "Certified System Architect",
    ppactStamp: "[A] Authority & [T] Systemic Trust (Executive Level)",
    passThreshold: 70,
    // Distinction มาจากคะแนนวินิจฉัยสูง ไม่ใช่จากการตรวจแผนธุรกิจ — ตัดคอขวดออก
    levels: [
      { min: 70, label: "Completed" },
      { min: 90, label: "Distinction" },
    ],
    body: "This verifies that {name} has completed the comprehensive training in live commerce business architecture, demonstrating the ability to design production workflows and scalable brand structures (Authority & Trust).",
  },
};

/**
 * คืนค่าระดับใบรับรองจาก % คะแนนรวมของคอร์ส
 * ไม่ผ่านเกณฑ์ขั้นต่ำ → คืน null (ยังไม่ออกใบรับรอง)
 */
export function getCertificateLevel(courseId, overallPct) {
  const cert = CERTIFICATES[courseId];
  if (!cert) return null;
  if (overallPct < cert.passThreshold) return null;
  let best = null;
  cert.levels.forEach(l => { if (overallPct >= l.min) best = l; });
  return best;
}
