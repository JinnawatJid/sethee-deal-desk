export type InspectionCheckStatus = "unchecked" | "ok" | "issue";

export interface InspectionCheckResult {
  status: InspectionCheckStatus;
  note: string;
}

export interface InspectionRoomType {
  id: string;
  label: string;
  roomCount: number | null;
  rentPerMonth: number | null;
  occupiedRooms: number | null;
}

export interface OtherMonthlyIncome {
  id: string;
  label: string;
  amountPerMonth: number | null;
  note: string;
}

export interface FieldInspection {
  rooms: InspectionRoomType[];
  otherIncome: OtherMonthlyIncome[];
  infoSources: string[];
  checks: Record<string, InspectionCheckResult>;
  updatedAt: string | null;
}

export interface InspectionPhoto {
  id: string;
  propertyId: string;
  itemKey: string;
  storagePath: string;
  thumbPath: string;
  fileName: string;
  mimeType: string;
  width: number;
  height: number;
  sizeBytes: number;
  caption: string;
  createdAt: string;
  url?: string;
  thumbUrl?: string;
}

export interface InspectionChecklistItem {
  id: string;
  label: string;
}

export interface InspectionChecklistGroup {
  id: string;
  title: string;
  items: InspectionChecklistItem[];
}

export interface InspectionChecklistSection {
  id: string;
  title: string;
  note?: string;
  groups: InspectionChecklistGroup[];
}

export const INSPECTION_SECTIONS: InspectionChecklistSection[] = [
  {
    id: "structure",
    title: "งานโครงสร้างหลัก",
    groups: [
      {
        id: "floor-base",
        title: "พื้นและฐานราก",
        items: [
          { id: "structure-floor-finish", label: "พื้นผิวปูเรียบแน่น ไม่แตกร้าวหรือหลุดร่อน" },
          { id: "structure-floor-bulge", label: "ไม่พบพื้นบวม แตก หรือกลวงเมื่อเคาะเบา ๆ" },
          { id: "structure-base-crack", label: "แนวฐานอาคารไม่พบรอยแตกร้าวหรือร่องรอยทรุดตัว" },
        ],
      },
      {
        id: "columns-beams",
        title: "เสาและคาน",
        items: [
          { id: "structure-column-beam-crack", label: "เสาและคานไม่พบรอยแตกเป็นแนวยาวชัดเจน" },
          { id: "structure-joint-crack", label: "จุดต่อเสาและคานไม่พบรอยแตกร้าวผิดปกติ" },
        ],
      },
      {
        id: "roof-ceiling",
        title: "หลังคาและฝ้า",
        items: [
          { id: "structure-roof-leak", label: "หลังคาและรางน้ำไม่พบร่องรอยรั่วซึมเท่าที่มองเห็น" },
          { id: "structure-ceiling-stain", label: "ฝ้าเพดานไม่พบรอยน้ำ คราบซึม หรือสีเปื่อย" },
        ],
      },
    ],
  },
  {
    id: "me",
    title: "งานระบบ M&E",
    note: "ตรวจด้วยการมองและทดสอบเบื้องต้นเท่านั้น ไม่ต้องเปิดตู้ไฟหรือรื้อฝ้า ถ้าพบกลิ่นไหม้ ไฟกระพริบ หรือเบรกเกอร์ตัดบ่อย ให้บันทึกเป็นปัญหาและให้ช่างไฟฟ้าตรวจ",
    groups: [
      {
        id: "bathroom",
        title: "ห้องน้ำ",
        items: [
          { id: "me-bath-water", label: "น้ำประปาไหลได้ตามปกติ ไม่มีแรงดันผิดปกติชัดเจน" },
          { id: "me-bath-drainage", label: "น้ำทิ้งระบายได้เร็ว ไม่มีน้ำขังหรือย้อนกลับ" },
          { id: "me-bath-toilet", label: "โถสุขภัณฑ์และกลไกกดชำระทำงาน ไม่มีการรั่วซึม" },
          { id: "me-bath-faucet-leak", label: "ก๊อก สายฉีด และท่อน้ำที่มองเห็นไม่รั่วหรือหยดน้ำ" },
        ],
      },
      {
        id: "pump-tank",
        title: "ปั๊มน้ำและแท็งก์",
        items: [
          { id: "me-pump-cycle", label: "ปั๊มน้ำเริ่มและหยุดเองตามปกติ ไม่มีเสียงหรือการสั่นผิดปกติ" },
          { id: "me-tank-leak", label: "แท็งก์น้ำไม่รั่วหรือซึม ฝาปิดแน่น" },
          { id: "me-pipes-leak", label: "ท่อและวาล์วที่มองเห็นไม่มีการรั่วหรือมีน้ำหยด" },
        ],
      },
      {
        id: "electrical",
        title: "ไฟฟ้า",
        items: [
          { id: "me-lights-switches", label: "ไฟส่องสว่างและสวิตช์ทุกจุดที่ทดสอบทำงาน" },
          { id: "me-outlets", label: "ปลั๊กทุกจุดมีไฟ ฝาครอบไม่แตกร้าวหรือหลวม" },
          { id: "me-breaker", label: "เบรกเกอร์เปิด ปิด และรีเซ็ตได้ตามปกติ ไม่มีรอยไหม้หรือกลิ่นไหม้" },
          { id: "me-wiring", label: "สายไฟที่มองเห็นไม่ฉีกขาด ไม่ถูกหนีบหรือต่อพ่วงแบบชั่วคราว" },
          { id: "me-rcd", label: "เครื่องตัดไฟรั่ว (ถ้ามี) ตัดไฟเมื่อกดปุ่ม TEST และรีเซ็ตกลับได้" },
        ],
      },
      {
        id: "other-systems",
        title: "ระบบอื่น (ถ้ามี)",
        items: [
          { id: "me-aircon", label: "แอร์เปิดทำงานและเป่าลมเย็น ไม่มีน้ำหยดหรือเสียงผิดปกติ" },
          { id: "me-ventilation", label: "พัดลมระบายอากาศทำงาน ไม่พบกลิ่นอับหรือความชื้นสะสมชัดเจน" },
        ],
      },
    ],
  },
  {
    id: "cosmetic",
    title: "ความสวยงาม",
    groups: [
      {
        id: "cosmetic-condition",
        title: "สี ผนัง และความเรียบร้อย",
        items: [
          { id: "cosmetic-paint", label: "สีผนัง ฝ้า และกรอบประตูหน้าต่างไม่ลอก ล่อน หรือบวม" },
          { id: "cosmetic-mold", label: "ไม่พบเชื้อราหรือคราบชื้นบนผนังหรือฝ้า" },
          { id: "cosmetic-surfaces", label: "กระเบื้อง บัว หรือพื้นผิวไม่แตกร้าว หลุด หรือร่วงจนเห็นชัด" },
          { id: "cosmetic-doors-windows", label: "ประตู หน้าต่าง และมุ้งลวดเปิดปิดได้ ไม่บิดเบี้ยว" },
          { id: "cosmetic-clutter", label: "บริเวณรอบอาคารและส่วนกลางไม่รกรุงรังหรือมีของกีดขวาง" },
        ],
      },
    ],
  },
];

export const INSPECTION_CHECK_OPTIONS: { value: InspectionCheckStatus; label: string }[] = [
  { value: "unchecked", label: "ยังไม่ได้ตรวจ" },
  { value: "ok", label: "ปกติ" },
  { value: "issue", label: "พบปัญหา" },
];

export const INFORMATION_SOURCE_OPTIONS: { id: string; label: string }[] = [
  { id: "juristic", label: "นิติบุคคล / สำนักงาน" },
  { id: "listing", label: "ประกาศให้เช่า" },
  { id: "local", label: "คนในพื้นที่ / ห้องข้างเคียง" },
  { id: "walk", label: "เดินสำรวจรอบตึก" },
  { id: "other", label: "อื่น ๆ" },
];

const CHECKLIST_ITEM_IDS = new Set(
  INSPECTION_SECTIONS.flatMap((section) => section.groups.flatMap((group) => group.items.map((item) => item.id))),
);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asString(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function asNonNegativeNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value) && value >= 0) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    if (Number.isFinite(parsed) && parsed >= 0) return parsed;
  }
  return null;
}

function asNonNegativeInteger(value: unknown): number | null {
  const number = asNonNegativeNumber(value);
  return number === null ? null : Math.floor(number);
}

function newId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${prefix}_${Math.random().toString(36).slice(2, 12)}`;
}

export function createInspectionRoom(): InspectionRoomType {
  return {
    id: newId("room"),
    label: "",
    roomCount: null,
    rentPerMonth: null,
    occupiedRooms: null,
  };
}

export function createOtherIncome(): OtherMonthlyIncome {
  return {
    id: newId("income"),
    label: "",
    amountPerMonth: null,
    note: "",
  };
}

export function createEmptyInspection(): FieldInspection {
  return { rooms: [], otherIncome: [], infoSources: [], checks: {}, updatedAt: null };
}

export function normalizeInspection(value: unknown): FieldInspection {
  const empty = createEmptyInspection();
  if (!isRecord(value)) return empty;

  const rooms: InspectionRoomType[] = [];
  if (Array.isArray(value.rooms)) {
    for (const raw of value.rooms) {
      if (!isRecord(raw)) continue;
      rooms.push({
        id: asString(raw.id).trim() || newId("room"),
        label: asString(raw.label),
        roomCount: asNonNegativeInteger(raw.roomCount),
        rentPerMonth: asNonNegativeNumber(raw.rentPerMonth),
        occupiedRooms: asNonNegativeInteger(raw.occupiedRooms),
      });
    }
  }

  const otherIncome: OtherMonthlyIncome[] = [];
  if (Array.isArray(value.otherIncome)) {
    for (const raw of value.otherIncome) {
      if (!isRecord(raw)) continue;
      otherIncome.push({
        id: asString(raw.id).trim() || newId("income"),
        label: asString(raw.label),
        amountPerMonth: asNonNegativeNumber(raw.amountPerMonth),
        note: asString(raw.note),
      });
    }
  }

  const sources = Array.isArray(value.infoSources) ? value.infoSources : [];
  const infoSources = INFORMATION_SOURCE_OPTIONS.map((option) => option.id).filter((id) => sources.includes(id));

  const checks: Record<string, InspectionCheckResult> = {};
  if (isRecord(value.checks)) {
    for (const [id, raw] of Object.entries(value.checks)) {
      if (!CHECKLIST_ITEM_IDS.has(id) || !isRecord(raw)) continue;
      const status: InspectionCheckStatus =
        raw.status === "ok" || raw.status === "issue" ? raw.status : "unchecked";
      checks[id] = { status, note: asString(raw.note) };
    }
  }

  const updatedAt =
    typeof value.updatedAt === "string" && !Number.isNaN(Date.parse(value.updatedAt)) ? value.updatedAt : null;

  return { rooms, otherIncome, infoSources, checks, updatedAt };
}

export function emptyCheckResult(): InspectionCheckResult {
  return { status: "unchecked", note: "" };
}

export function getCheckResult(inspection: FieldInspection, itemId: string): InspectionCheckResult {
  return inspection.checks[itemId] ?? emptyCheckResult();
}
