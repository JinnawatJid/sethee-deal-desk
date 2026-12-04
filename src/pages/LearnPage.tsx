import { FAQ, METRIC_GUIDE, PRINCIPLES, TRANSFER_COSTS } from "../lib/content";
import { TAX_BRACKETS } from "../lib/thaiTax";
import { formatNumber } from "../lib/format";
import { Badge, Callout, Card } from "../components/ui";
import { Icon } from "../components/Icon";

export function LearnPage() {
  return (
    <div className="stack">
      <section className="learn-hero">
        <div>
          <span className="hero-eyebrow">KNOW THE NUMBERS</span>
          <h2>ตัวเลขที่ต้องเข้าใจ ก่อนเอาเงินจริงลงไป</h2>
          <p>
            อสังหาริมทรัพย์ให้ผลตอบแทนได้หลายทาง — ค่าเช่า การเพิ่มของมูลค่า และการผ่อนเงินต้น —
            แต่ทุกทางมาพร้อมต้นทุนที่คนมักมองข้าม หน้านี้สรุปเกณฑ์วัดและค่าใช้จ่ายแบบไทย ๆ ที่คุณต้องรู้
          </p>
        </div>
        <div className="learn-hero-badge">
          <Icon name="book" size={22} />
          <span>อ่านประกอบกับหนังสือ “เกมเศรษฐี: ลงทุนให้รวยด้วยอสังหาริมทรัพย์”</span>
        </div>
      </section>

      <div className="section-heading">
        <h2>เกณฑ์วัดผลตอบแทน</h2>
        <p>ทุกตัวเลขในหน้าวิเคราะห์ดีล คำนวณจากนิยามเหล่านี้</p>
      </div>

      <div className="metric-grid">
        {METRIC_GUIDE.map((metric) => (
          <article key={metric.id} className="metric-card">
            <div className="metric-card-head">
              <div>
                <h3>{metric.name}</h3>
                <span className="metric-en">{metric.en}</span>
              </div>
              <Badge tone="gold">{metric.target}</Badge>
            </div>
            <code className="formula">{metric.formula}</code>
            <p>{metric.why}</p>
          </article>
        ))}
      </div>

      <Card
        title="ค่าใช้จ่ายวันโอนและภาษีที่เกี่ยวข้อง"
        subtitle="อัตราอ้างอิงสำหรับอสังหาริมทรัพย์ residential ในประเทศไทย"
        icon="file"
      >
        <div className="table-wrap cost-table">
          <table className="table">
            <thead>
              <tr>
                <th scope="col">รายการ</th>
                <th scope="col">อัตรา</th>
                <th scope="col">ฐานคำนวณ</th>
                <th scope="col">ผู้จ่ายตามปกติ</th>
              </tr>
            </thead>
            <tbody>
              {TRANSFER_COSTS.map((row) => (
                <tr key={row.item}>
                  <th scope="row">
                    {row.item}
                    {row.note && <span className="table-subnote">{row.note}</span>}
                  </th>
                  <td className="num">{row.rate}</td>
                  <td>{row.base}</td>
                  <td>{row.payer}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="cost-cards">
          {TRANSFER_COSTS.map((row) => (
            <article key={row.item} className="cost-card">
              <div className="cost-card-head">
                <h4>{row.item}</h4>
                <strong className="num">{row.rate}</strong>
              </div>
              {row.note && <p className="cost-card-note">{row.note}</p>}
              <dl className="cost-card-meta">
                <div>
                  <dt>ฐานคำนวณ</dt>
                  <dd>{row.base}</dd>
                </div>
                <div>
                  <dt>ผู้จ่าย</dt>
                  <dd>{row.payer}</dd>
                </div>
              </dl>
            </article>
          ))}
        </div>
        <p className="table-note">
          <Icon name="info" size={14} /> ในทางปฏิบัติ ทุกอย่างเจรจาได้ — สิ่งสำคัญคือต้องระบุในสัญญาให้ชัดว่าใครจ่ายอะไร
          และนำไปใส่ในแบบจำลองก่อนตัดสินใจ
        </p>
      </Card>

      <div className="learn-split">
        <Card title="ภาษีเงินได้ค่าเช่า (บุคคลธรรมดา)" subtitle="เลือกวิธีหักค่าใช้จ่ายที่ทำให้คุณเสียภาษีน้อยลง" icon="percent">
          <div className="tax-methods">
            <div>
              <h4>เหมาจ่าย 30%</h4>
              <p>นำ 70% ของค่าเช่ามาคำนวณภาษี ไม่ต้องเก็บหลักฐานค่าใช้จ่าย เหมาะกับเจ้าของที่ค่าใช้จ่ายจริงน้อย</p>
            </div>
            <div>
              <h4>หักตามจริง</h4>
              <p>หักค่าส่วนกลาง ซ่อมแซม ประกัน ดอกเบี้ยเงินกู้ และค่าใช้จ่ายที่มีหลักฐาน เหมาะกับห้องที่ค่าส่วนกลางสูงหรือมีหนี้</p>
            </div>
          </div>
          <p className="muted small">
            ภาษีหัก ณ ที่จ่าย 5% (เมื่อผู้เช่าเป็นนิติบุคคล) ไม่ใช่ภาษีเพิ่ม แต่เป็นการจ่ายล่วงหน้าและนำไปเครดิตตอนยื่นแบบประจำปี
          </p>

          <h4 className="bracket-title">อัตราภาษีขั้นบันได</h4>
          <table className="table table--dense bracket-table">
            <thead>
              <tr>
                <th scope="col">ช่วงเงินได้สุทธิ</th>
                <th scope="col" className="num">อัตรา</th>
              </tr>
            </thead>
            <tbody>
              {TAX_BRACKETS.map((bracket, index) => {
                const lower = index === 0 ? 0 : TAX_BRACKETS[index - 1].upTo;
                const upper = bracket.upTo;
                return (
                  <tr key={bracket.rate}>
                    <th scope="row">
                      {Number.isFinite(upper)
                        ? `${formatNumber(lower)} – ${formatNumber(upper)}`
                        : `มากกว่า ${formatNumber(lower)}`}
                    </th>
                    <td className="num">{Math.round(bracket.rate * 100)}%</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>

        <Card title="หลักคิดที่ใช้ได้จริง" subtitle="สอดคล้องกับแนวทางของหนังสือและประสบการณ์นักลงทุนระยะยาว" icon="sparkles">
          <ol className="principle-list">
            {PRINCIPLES.map((principle, index) => (
              <li key={principle.title}>
                <span className="principle-num">{String(index + 1).padStart(2, "0")}</span>
                <div>
                  <h4>{principle.title}</h4>
                  <p>{principle.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </Card>
      </div>

      <div className="section-heading">
        <h2>คำถามที่นักลงทุนมือใหม่ถามบ่อย</h2>
      </div>

      <div className="faq-list">
        {FAQ.map((item) => (
          <details key={item.q} className="faq">
            <summary>
              <span>{item.q}</span>
              <Icon name="chevron-down" size={18} className="faq-chevron" />
            </summary>
            <p>{item.a}</p>
          </details>
        ))}
      </div>

      <Callout tone="warn" title="ข้อจำกัดและความรับผิดชอบ">
        เนื้อหานี้เป็นข้อมูลเพื่อการศึกษา ไม่ใช่คำแนะนำการลงทุนหรือภาษีเฉพาะบุคคล อัตราภาษี ค่าใช้จ่าย และกฎระเบียบอาจเปลี่ยนแปลง
        ควรตรวจสอบกับกรมที่ดิน กรมสรรพากร หรือผู้เชี่ยวชาญก่อนตัดสินใจลงทุนจริง
      </Callout>

      <Card title="แหล่งอ้างอิง" icon="file">
        <ul className="source-list">
          <li>
            <a href="https://www.rd.go.th" target="_blank" rel="noreferrer">
              กรมสรรพากร — อัตราภาษีเงินได้บุคคลธรรมดาและการหักค่าใช้จ่ายค่าเช่า
            </a>
          </li>
          <li>
            <a href="https://www.dol.go.th" target="_blank" rel="noreferrer">
              กรมที่ดิน — ค่าธรรมเนียมการโอนและภาษีธุรกิจเฉพาะ
            </a>
          </li>
          <li>
            <a href="https://www.globalpropertyguide.com/asia/thailand/taxes-and-costs" target="_blank" rel="noreferrer">
              Global Property Guide — Thailand taxes and costs
            </a>
          </li>
          <li>
            <a href="https://www.bot.or.th" target="_blank" rel="noreferrer">
              ธนาคารแห่งประเทศไทย — อัตราดอกเบี้ยและข้อมูลสินเชื่อที่อยู่อาศัย
            </a>
          </li>
        </ul>
      </Card>
    </div>
  );
}
