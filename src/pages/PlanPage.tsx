import { useMemo } from "react";
import { DUE_DILIGENCE, PLAN_PHASES } from "../lib/content";
import { useApp } from "../state/AppContext";
import { Card, ProgressBar } from "../components/ui";
import { Icon } from "../components/Icon";
import { useToast } from "../components/Toast";

function TaskRow({
  id,
  label,
  checked,
  onToggle,
}: {
  id: string;
  label: string;
  checked: boolean;
  onToggle: () => void;
}) {
  return (
    <li>
      <button type="button" className={`task ${checked ? "is-done" : ""}`} aria-pressed={checked} onClick={onToggle} id={id}>
        <span className="task-box" aria-hidden="true">
          {checked && <Icon name="check" size={13} />}
        </span>
        <span className="task-label">{label}</span>
      </button>
    </li>
  );
}

export function PlanPage() {
  const { state, dispatch } = useApp();
  const notify = useToast();

  const planTasks = useMemo(() => PLAN_PHASES.flatMap((phase) => phase.tasks), []);
  const checklistTasks = useMemo(() => DUE_DILIGENCE.flatMap((group) => group.items), []);
  const planDone = planTasks.filter((task) => state.plan[task.id]).length;
  const checklistDone = checklistTasks.filter((task) => state.checklist[task.id]).length;

  const reset = () => {
    if (!window.confirm("ล้างความคืบหน้าของแผนและเช็กลิสต์ทั้งหมดหรือไม่?")) return;
    dispatch({ type: "clearProgress" });
    notify("ล้างความคืบหน้าแล้ว");
  };

  return (
    <div className="stack">
      <section className="plan-hero">
        <div>
          <span className="hero-eyebrow">FROM READER TO OWNER</span>
          <h2>90 วันแรกของการเป็นนักลงทุน</h2>
          <p>
            อ่านให้เข้าใจ → วิเคราะห์ให้เป็น → ไปดูของจริง → เจรจา → ปิดดีล → ปล่อยเช่าและวัดผล
            ทุกช่องที่ติ๊กคือหลักฐานว่าคุณกำลังทำ ไม่ใช่แค่อ่าน
          </p>
        </div>
        <div className="plan-progress">
          <div className="plan-progress-item">
            <span>แผน 90 วัน</span>
            <strong className="num">
              {planDone}/{planTasks.length}
            </strong>
            <ProgressBar value={(planDone / planTasks.length) * 100} />
          </div>
          <div className="plan-progress-item">
            <span>Due Diligence</span>
            <strong className="num">
              {checklistDone}/{checklistTasks.length}
            </strong>
            <ProgressBar value={(checklistDone / checklistTasks.length) * 100} tone="gold" />
          </div>
          <button type="button" className="btn btn--ghost btn--sm" onClick={reset}>
            <Icon name="trash" size={14} />
            ล้างความคืบหน้า
          </button>
        </div>
      </section>

      <div className="plan-grid">
        <div className="stack">
          <div className="section-heading">
            <h2>แผนลงมือ 90 วัน</h2>
            <p>ทำตามลำดับ ไม่ต้องรอให้พร้อมทุกอย่าง — แต่ต้องผ่านเกณฑ์ก่อนโอนเงิน</p>
          </div>

          {PLAN_PHASES.map((phase, index) => {
            const done = phase.tasks.filter((task) => state.plan[task.id]).length;
            return (
              <section key={phase.id} className={`phase ${done === phase.tasks.length ? "is-complete" : ""}`}>
                <div className="phase-head">
                  <span className="phase-no">{String(index + 1).padStart(2, "0")}</span>
                  <div className="phase-text">
                    <span className="phase-window">{phase.window}</span>
                    <h3>{phase.title}</h3>
                    <p>{phase.summary}</p>
                  </div>
                  <span className="phase-count num">
                    {done}/{phase.tasks.length}
                  </span>
                </div>
                <ul className="task-list">
                  {phase.tasks.map((task) => (
                    <TaskRow
                      key={task.id}
                      id={task.id}
                      label={task.label}
                      checked={Boolean(state.plan[task.id])}
                      onToggle={() => dispatch({ type: "toggle", scope: "plan", id: task.id })}
                    />
                  ))}
                </ul>
              </section>
            );
          })}
        </div>

        <div className="stack plan-side">
          <Card
            title="เช็กลิสต์ตรวจทรัพย์"
            subtitle={`ติ๊กแล้ว ${checklistDone} จาก ${checklistTasks.length} ข้อ`}
            icon="shield"
            actions={
              <button type="button" className="btn btn--ghost btn--sm" onClick={() => window.print()}>
                <Icon name="print" size={14} />
                พิมพ์
              </button>
            }
          >
            <p className="muted small">
              ใช้เช็กลิสต์นี้ทุกครั้งก่อนยื่นข้อเสนอ ไม่ต้องรอให้ครบ 100% แต่ข้อที่เป็น “ไม่ผ่าน” ต้องมีคำตอบก่อนโอน
            </p>
          </Card>

          {DUE_DILIGENCE.map((group) => {
            const done = group.items.filter((item) => state.checklist[item.id]).length;
            return (
              <details key={group.id} className="card checklist-card" open={done > 0}>
                <summary className="checklist-summary">
                  <span className="checklist-title">{group.title}</span>
                  <span className="checklist-count num">
                    {done}/{group.items.length}
                  </span>
                  <Icon name="chevron-down" size={16} className="summary-chevron" />
                </summary>
                <div className="checklist-body">
                  <p className="checklist-hint">{group.hint}</p>
                  <ul className="task-list">
                    {group.items.map((item) => (
                      <TaskRow
                        key={item.id}
                        id={item.id}
                        label={item.label}
                        checked={Boolean(state.checklist[item.id])}
                        onToggle={() => dispatch({ type: "toggle", scope: "checklist", id: item.id })}
                      />
                    ))}
                  </ul>
                </div>
              </details>
            );
          })}
        </div>
      </div>

      <Card title="เกณฑ์ตัดสินใจก่อนซื้อ (Investment Policy)" subtitle="เขียนไว้ก่อนดูดีล เพื่อไม่ให้อารมณ์นำการตัดสินใจ" icon="target">
        <div className="policy-grid">
          <div>
            <span>เงินสดสูงสุดต่อดีล</span>
            <strong>ไม่เกิน 35% ของสินทรัพย์ที่ลงทุนได้</strong>
          </div>
          <div>
            <span>DSCR ขั้นต่ำ</span>
            <strong>1.25 เท่า</strong>
          </div>
          <div>
            <span>กระแสเงินสดติดลบได้ไม่เกิน</span>
            <strong>฿1,500 ต่อเดือน</strong>
          </div>
          <div>
            <span>เงินสำรองหลังปิดดีล</span>
            <strong>6 เดือนของค่างวด + ค่าใช้จ่าย</strong>
          </div>
          <div>
            <span>จำนวนดีลที่ต้องวิเคราะห์ก่อนซื้อ</span>
            <strong>อย่างน้อย 20 ดีล</strong>
          </div>
          <div>
            <span>เหตุผลที่ยอมรับได้ในการซื้อดีล CF ติดลบ</span>
            <strong>ทำเลเติบโตชัดเจน + มีแผนเพิ่มรายได้ + รับความเสี่ยงได้</strong>
          </div>
        </div>
      </Card>
    </div>
  );
}
