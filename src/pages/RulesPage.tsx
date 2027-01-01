import { Icon } from "../components/Icon";
import { RULE_ONE, RULE_TWO_TO_FIVE } from "../lib/rules";

export function RulesPage() {
  return (
    <div className="stack">
      <div className="page-heading">
        <a className="back-link" href="#/">
          <Icon name="arrow-left" size={15} />
          กลับรายการ
        </a>
        <span className="eyebrow">จากหนังสือ เกมเศรษฐี ลงทุนให้รวย ด้วยอสังหาริมทรัพย์</span>
        <h1>กฎทอง 5 ประการ</h1>
        <p>หน้านี้บันทึกเฉพาะสิ่งที่คุณอ่านถึง — ข้อ 2–5 จะยังว่างจนกว่าคุณจะบอกว่าเนื้อหาคืออะไร</p>
      </div>

      <article className="rule-card rule-card--active">
        <div className="rule-number">
          <span>กฎทอง</span>
          ข้อ 1
        </div>
        <div className="rule-body">
          <h2>{RULE_ONE.title}</h2>
          <p>{RULE_ONE.summary}</p>
          <ul className="rule-points">
            {RULE_ONE.points.map((point) => (
              <li key={point}>
                <span className="rule-point-mark">
                  <Icon name="check" size={12} />
                </span>
                {point}
              </li>
            ))}
          </ul>
          <p className="rule-usage">
            <Icon name="list" size={15} />
            แอปนี้ใช้กฎข้อ 1 ในแบบฟอร์ม “เพิ่มทรัพย์” — แหล่งงานในระยะ 1–2 กม. และการเดินทางสะดวก
          </p>
        </div>
      </article>

      <div className="rule-placeholders">
        {RULE_TWO_TO_FIVE.map((label) => (
          <article key={label} className="rule-card rule-card--empty">
            <div className="rule-number">
              <span>กฎทอง</span>
              {label}
            </div>
            <div className="rule-body">
              <h2>
                <Icon name="lock" size={16} />
                ยังไม่ได้อ่าน
              </h2>
              <p>จะเพิ่มเมื่อคุณอ่านถึงและบอกว่าเนื้อหาคืออะไร</p>
            </div>
          </article>
        ))}
      </div>

      <p className="rules-footnote">
        <Icon name="info" size={15} />
        เนื้อหาทั้งหมดในหน้านี้มาจากสิ่งที่คุณอ่านและสรุปมาให้ — ไม่มีการเติมข้อมูลเอง
      </p>
    </div>
  );
}
