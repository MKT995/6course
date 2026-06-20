# CREATR365 LMS — v4.0 Changelog

## สรุปการแก้ไข (5 คอร์สใหม่ตาม PPACT Framework ฉบับ Final)

**โครงสร้างคอร์ส 6 → 5 คอร์ส:**
| เดิม | ใหม่ | หมายเหตุ |
|---|---|---|
| MICRO_EXPRESS | MAGNET (ฟรี) + FOUNDATION | แยกเป็นคอร์สนำ (ฟรี) + คอร์สตั้งไข่ (Low Ticket) |
| SIGNAL | SIGNAL | คงเดิม โครงสร้างตรงกับฉบับ Final อยู่แล้ว |
| MATRIX | รวมเข้า SIGNAL (Module 5) | เนื้อหา Data/KPI ย้ายไปอยู่ใน SIGNAL |
| STAGE | STAGE | คงเดิม เพิ่ม Part "Real-Time Dashboard Tuning" |
| BLUEPRINT + FRONTIER | ARCHITECT | รวมเป็นคอร์ส 2 วันเดียว (8 Parts) |

**ไฟล์ที่เปลี่ยน/เพิ่ม:**
- `Creatr365_Master_Database - Quiz_Bank.csv` — **แหล่งข้อมูลข้อสอบเพียงที่เดียว** (Single Source of Truth)
- `scripts/build-quiz-bank.mjs` — รันด้วย `npm run build:quiz` เพื่อสร้าง `src/data/quizBank.js` ใหม่จาก CSV ทุกครั้งที่แก้ข้อสอบ
- `src/data/quizBank.js` — **(ไฟล์ที่สร้างอัตโนมัติ ห้ามแก้ตรงๆ)** กู้คืนข้อสอบที่หายไป 14 ข้อ (รวมชุด "Diagnostic" 7 ข้อ 1 ข้อ/ทักษะ ที่ไม่เคยถูกใช้มาก่อน) → จาก 81 ข้อ เป็น 90 ข้อ
- `src/data/courses.js` — โครงสร้าง 5 คอร์สใหม่ (ดึงข้อสอบจาก qg เดิม ไม่ต้องเขียนข้อสอบใหม่)
- `src/data/certificates.js` — ใบรับรองออกอัตโนมัติจากคะแนนข้อสอบ ไม่ผูกกับการส่งไฟล์งาน
- `src/Creatr365_LMS_v2.jsx` — ดึงข้อมูลจาก 3 ไฟล์ข้างต้นแทนข้อมูลที่เคยฝังในไฟล์ + แก้ 2 บั๊ก:
  1. แบบประเมินวินิจฉัยท้ายคอร์สใช้ชุดคำถาม "Diagnostic" ที่ออกแบบมาเฉพาะแล้ว (เดิมสุ่มจาก Pre/Post เท่านั้น)
  2. แจ้งเตือน "ดูคลิปซ้ำเกิน 5 ครั้ง" ที่เป็นโค้ดตาย (ตั้งไว้แต่ไม่เคยทำงาน) ตอนนี้ทำงานจริง

**วิธีแก้ข้อสอบในอนาคต:** แก้ที่ไฟล์ CSV แล้วรัน `npm run build:quiz` — ไม่ต้องแตะโค้ด React เลย

---

# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.

