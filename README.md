# เศรษฐี · Deal Desk

**เครื่องมือวิเคราะห์ดีลอสังหาริมทรัพย์เพื่อการลงทุน (buy-to-let) สำหรับตลาดไทย**

สร้างขึ้นจากโจทย์ง่าย ๆ ว่า “อ่านหนังสือแล้วจะเริ่มลงทุนจริงได้อย่างไร” — คำตอบไม่ใช่สรุปหนังสือเพิ่มอีกเล่ม
แต่คือเครื่องมือที่บังคับให้คุณใส่ตัวเลขจริงของทรัพย์ แล้วตอบให้ได้ว่าดีลนั้น **เลี้ยงตัวเองได้หรือไม่**
ก่อนจะเอาเงินก้อนใหญ่ลงไป

**Live demo:** https://jinnawatjid.github.io/sethee-deal-desk/

> เปิดไฟล์ `dist/index.html` ได้เลย (ไฟล์เดียว ไม่ต้องติดตั้งอะไร) หรือรัน `npm run dev` เพื่อพัฒนา
>
> กรอบคิดการลงทุนและมาตรฐานการทำงานฉบับเต็ม: [`docs/PLAYBOOK.md`](docs/PLAYBOOK.md)

## ภาพหน้าจอ

| ภาพรวมพอร์ต | วิเคราะห์ดีล |
| --- | --- |
| ![Dashboard](screenshots/dashboard-light.png) | ![Deal analyzer](screenshots/analyzer-light.png) |

---

## 1. ทำอะไรได้

| หน้า | สิ่งที่ทำได้ |
| --- | --- |
| **ภาพรวมพอร์ต** | รวมกระแสเงินสด เงินลงทุน DSCR และคะแนนความพร้อมของทุกดีล พร้อมเตือนดีลที่ติดลบ |
| **วิเคราะห์ดีล** | ใส่ราคา ค่าเช่า ต้นทุนซื้อ และค่าใช้จ่ายจริง → ได้กระแสเงินสดรายเดือน 10 ปี ตารางผ่อน IRR DSCR CoC break-even และคะแนน 5 เกณฑ์ |
| **ความอ่อนไหว / ความเสี่ยง** | ตาราง heatmap ค่าเช่า × ดอกเบี้ย และ stress test 4 สถานการณ์ (ดอกเบี้ย +2%, ค่าเช่า −15%, ว่าง 6 เดือน, ซ่อมใหญ่ 150,000) |
| **เปรียบเทียบ** | เทียบสูงสุด 4 ดีลด้วยเกณฑ์เดียวกัน ไฮไลต์ค่าที่ดีที่สุด |
| **แผน 90 วัน** | แผนลงมือ 24 ข้อ + เช็กลิสต์ Due Diligence 32 ข้อ ที่ติ๊กเก็บความคืบหน้าได้ |
| **ความรู้** | นิยามเกณฑ์วัดพร้อมสูตร ค่าใช้จ่ายวันโอน/ภาษีไทย ตารางภาษีขั้นบันได และคำถามที่พบบ่อย |

อื่น ๆ: ไทยเป็นหลัก รองรับมือถือ fully responsive, โหมดมืด, พิมพ์รายงาน, นำเข้า/ส่งออก JSON,
ข้อมูลเก็บในเครื่อง (localStorage) ไม่มีเซิร์ฟเวอร์

---

## 2. เริ่มใช้งาน

```bash
npm install
npm run dev       # http://localhost:5173
npm test          # unit tests ของ calculation engine
npm run build     # ได้ dist/index.html ไฟล์เดียว เปิดจากดิสก์ได้
npm run preview   # เสิร์ฟ production build
```

ต้องใช้ Node.js 20.19+ ขึ้นไป (พัฒนาและทดสอบบน Node 24)

### Deploy ขึ้น GitHub Pages

เว็บไซต์ production ถูกเสิร์ฟจาก branch `gh-pages` ที่
<https://jinnawatjid.github.io/sethee-deal-desk/> — อัปเดตได้ด้วยคำสั่งเดียว:

```bash
npm run deploy
```

คำสั่งนี้จะ build แล้ว push เฉพาะไฟล์ static ขึ้น `gh-pages` (source หลักยังอยู่ที่ `main`)
หากต้องการ custom domain สามารถเพิ่ม CNAME ใน `public/` แล้ว deploy ใหม่

---

## 3. โครงสร้างโปรเจกต์

```
src/
  lib/
    types.ts          โมเดลข้อมูล Deal / ผลลัพธ์ / settings
    finance.ts        calculation engine ล้วน ๆ (ไม่ผูกกับ React)
    thaiTax.ts        ภาษีเงินได้บุคคลธรรมดาแบบขั้นบันได
    defaults.ts       ค่าเริ่มต้น + ดีลตัวอย่าง
    content.ts        เนื้อหาเช็กลิสต์ แผน 90 วัน เกณฑ์วัด FAQ
    storage.ts        schema version + normalize + import/export
    format.ts         การจัดรูปแบบเงิน/เปอร์เซ็นต์/วันที่
  state/AppContext.tsx  reducer + persistence
  components/           UI primitives, charts (SVG เอง), forms, layout
  pages/                Dashboard / Analyzer / Compare / Plan / Learn / Settings
  styles.css            design tokens + responsive + print
scripts/screenshot.mjs  dev helper สำหรับ visual QA (ไม่ใช้ใน production)
```

**หลักการสำคัญ:** สูตรการเงินทั้งหมดอยู่ใน `src/lib/finance.ts` แบบ pure function
รับ `DealInputs` คืน `DealResult` ทำให้ทดสอบได้โดยไม่ต้อง render UI และเปลี่ยนหน้าตาแอปได้โดยไม่กระทบตัวเลข

---

## 4. วิธีคำนวณ (Financial methodology)

ทุกค่าคำนวณเป็นรายปีแล้วหาร 12 เมื่อแสดงเป็นรายเดือน และปัดเศษเฉพาะตอนแสดงผล

```
EGI            = (ค่าเช่า + รายได้อื่น) × 12 × (1 − อัตราห้องว่าง)
Opex           = ค่าส่วนกลาง + ค่าบริหาร (%EGI) + ค่าซ่อม (%EGI)
                 + ประกัน + ภาษีที่ดิน + ค่าใช้จ่ายอื่น
NOI            = EGI − Opex                    (ยังไม่หักหนี้/ภาษี/ค่าเสื่อม)
Debt service   = ค่างวดแบบ annuity × 12, ดอกเบี้ยรายเดือน = APR / 12
ภาษี (เหมาจ่าย)  = progressiveTax(70% ของ EGI + รายได้อื่น) − progressiveTax(รายได้อื่น)
ภาษี (ตามจริง)   = progressiveTax(EGI − Opex − ดอกเบี้ย + รายได้อื่น) − ...
CF หลังภาษี     = NOI − Debt service − ภาษี
```

| ตัวชี้วัด | สูตร | เกณฑ์ที่แอปใช้ |
| --- | --- | --- |
| Gross yield | ค่าเช่า × 12 ÷ ราคา | 5–6% |
| Net yield | NOI ÷ (ราคา + ค่าใช้จ่ายในการซื้อ) | 3.5–4.5% |
| Cap rate | NOI ÷ ราคา | เทียบกับสินทรัพย์ในย่านเดียวกัน |
| Cash-on-Cash | CF หลังภาษี ÷ เงินสดที่ลง | ≥ 6% |
| DSCR | NOI ÷ ค่างวดต่อปี | ≥ 1.25x |
| IRR | อัตราคิดลดที่ NPV ของ CF ทั้งหมด = 0 (รวมเงินสุทธิจากการขาย) | ≥ 10% |
| Equity multiple | เงินที่ได้รับทั้งหมด ÷ เงินสดที่ลง | 1.8–2.5x ใน 10 ปี |
| Break-even occupancy | (Opex + ค่างวด) ÷ รายได้ค่าเช่าเต็ม | ≤ 80% |

**เงินสดที่ต้องใช้** = เงินดาวน์ + ค่าโอน + ค่าจดทะเบียนจำนอง + ค่านายหน้า (ถ้าผู้ซื้อจ่าย)
+ เงินกองทุนส่วนกลาง + ค่าที่ปรึกษา + ตกแต่ง/รีโนเวท + เฟอร์นิเจอร์ + อื่น ๆ

**ค่าใช้จ่ายวันโอนแบบไทย** ที่โมเดลรองรับ

- ค่าโอน 2% ของราคาประเมิน (แบ่งผู้ซื้อ/ผู้ขายได้)
- อากรแสตมป์ 0.5% หรือภาษีธุรกิจเฉพาะ 3.3% ของราคาสูงกว่า (ถือ < 5 ปี หรือนิติบุคคล)
- ภาษีหัก ณ ที่จ่าย 1% เมื่อผู้ขายเป็นนิติบุคคล
- ค่าจดทะเบียนจำนอง 1% ของวงเงินกู้ (มักมีโปรโมชัน)
- ภาษีที่ดินและสิ่งปลูกสร้างประมาณ 0.1% ของราคาประเมิน (ปรับได้ 0.02–0.3%)

**การขายออก** = มูลค่าทรัพย์ปีสุดท้าย − ค่าใช้จ่ายในการขาย − เงินกู้คงเหลือ
IRR คำนวณจากกระแสเงินสด: `−เงินสดที่ลง` ปีที่ 0, CF หลังภาษีปีที่ 1..N, บวกเงินสุทธิจากการขายในปีสุดท้าย

### สมมติฐานและข้อจำกัด

- ตัวเลขทั้งหมดเป็นการ **ประมาณการ** จากสิ่งที่ผู้ใช้ป้อน ไม่ใช่ราคาประเมินหรือคำแนะนำการลงทุน
- ยังไม่รวมค่าเสื่อมราคา (depreciation), ภาษีนิติบุคคล, VAT, ค่าธรรมเนียมการโอนที่อาจเจรจาได้ และ capex ระยะยาว
- ภาษีที่ดินฯ แตกต่างตามประเภทการใช้และประกาศท้องถิ่น — ตรวจสอบกับเทศบาล/สำนักงานที่ดิน
- IRR ไวต่อสมมติฐานราคาขายและค่าเช่าปลายทางมาก ควรดูร่วมกับ sensitivity และ stress test เสมอ
- ดอกเบี้ยเงินกู้เป็นอัตราคงที่ตลอดสัญญาในโมเดล (ธนาคารจริงมีโปรโมชันและ MRR ลอยตัว)

---

## 5. มาตรฐานที่ใช้พัฒนา (Industry standards)

**Financial modelling**
- แยก NOI ออกจาก debt service และภาษีอย่างชัดเจน ไม่ผสม pre-tax/post-tax
- ใช้กระแสเงินสดหลังภาษีสำหรับ CoC/IRR และแสดง pre-tax ให้เทียบ
- คำนวณ exit แบบ net of selling cost และ loan balance
- แสดงสมมติฐานทั้งหมดในหน้าผลลัพธ์ + คำเตือนข้อจำกัด
- มี unit tests ครอบ annuity, amortization, progressive tax, IRR, transfer taxes และ edge cases (ราคา 0, เงินกู้ 0, ค่าเช่า 0)

**Engineering**
- TypeScript strict, `noUnusedLocals`, ไม่มี `any` ใน calculation engine
- แยก pure core / state / UI, ใช้ reducer + schema version (`sethee.state.v1`) และ normalize ข้อมูลเก่า
- Tests ด้วย Vitest (26 tests), build ด้วย Vite, single-file output สำหรับแจกจ่าย
- ไม่พึ่ง library กราฟหรือ state management ภายนอก เพื่อลดขนาดและ surface area

**Data & privacy (PDPA)**
- Local-first: ไม่มีเซิร์ฟเวอร์ ไม่มี analytics ไม่มีการส่งข้อมูลออก
- Export/import JSON และลบข้อมูลทั้งหมดได้ในหน้าตั้งค่า
- ไม่เก็บ PII ของผู้เช่าในเวอร์ชันนี้

**UX / accessibility**
- Mobile-first breakpoints, bottom navigation, sticky summary bar
- Semantic labels, `aria` roles, focus-visible ring, `prefers-reduced-motion`
- Thai typography (IBM Plex Sans Thai) + tabular numerals สำหรับตัวเลขการเงิน
- สีมีความหมาย (เขียว/เหลือง/แดง) แต่ไม่ใช้สีอย่างเดียว — มีข้อความกำกับทุกสถานะ

**Legal/compliance**
- ข้อความ disclaimer ทุกจุดที่อาจตีความเป็นคำแนะนำ: “เครื่องมือช่วยตัดสินใจ ไม่ใช่คำแนะนำการลงทุน”
- ไม่อ้างอิงราคาตลาดจริงหรือ scraping แหล่งข้อมูลที่ผิดข้อกำหนด

---

## 6. Roadmap

**v1.1 — ใช้งานจริงรายเดือน**
- บันทึกรายรับรายจ่ายจริงเทียบ pro forma (actuals vs budget)
- Export รายงาน PDF/CSV, ปฏิทินต่อสัญญา/ต่อประกัน
- Sensitivity ของราคาขาย/exit cap, เปรียบเทียบ scenario

**v2 — ระบบทีม/นักลงทุนหลายคน**
- Auth + sync (end-to-end หรือ encrypted at rest), audit log
- Feed อัตราดอกเบี้ยธนาคาร, ระบบแนบเอกสารสัญญา/โฉนด
- นำเข้าประกาศขาย (เคารพ ToS) + OCR เอกสาร, ระบบติดตามดีล
- i18n ไทย/อังกฤษเต็มรูปแบบ

---

## 7. แหล่งอ้างอิง

- กรมสรรพากร — อัตราภาษีเงินได้บุคคลธรรมดา และการหักค่าใช้จ่ายค่าเช่า <https://www.rd.go.th>
- กรมที่ดิน — ค่าธรรมเนียมการโอนและภาษีธุรกิจเฉพาะ <https://www.dol.go.th>
- Global Property Guide — Thailand taxes and costs <https://www.globalpropertyguide.com/asia/thailand/taxes-and-costs>
- ธนาคารแห่งประเทศไทย — อัตราดอกเบี้ยและสินเชื่อที่อยู่อาศัย <https://www.bot.or.th>

## Disclaimer

โครงงานนี้เป็นเครื่องมือเพื่อการศึกษาและการตัดสินใจส่วนบุคคล ไม่ใช่คำแนะนำการลงทุน ภาษี หรือกฎหมาย
ผู้ใช้ควรตรวจสอบข้อมูลกับผู้เชี่ยวชาญและหน่วยงานราชการก่อนทำธุรกรรมจริง
