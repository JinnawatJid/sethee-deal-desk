import type { ReactNode } from "react";
import { navigate, type Route } from "../lib/router";
import { useApp } from "../state/AppContext";
import { Icon, type IconName } from "./Icon";
import { useTheme } from "./Toast";

const NAV: Array<{ path: string; route: Route["name"]; label: string; short: string; icon: IconName }> = [
  { path: "/dashboard", route: "dashboard", label: "ภาพรวมพอร์ต", short: "ภาพรวม", icon: "home" },
  { path: "/deal/new", route: "deal", label: "วิเคราะห์ดีล", short: "วิเคราะห์", icon: "calculator" },
  { path: "/compare", route: "compare", label: "เปรียบเทียบ", short: "เทียบ", icon: "columns" },
  { path: "/plan", route: "plan", label: "แผน 90 วัน", short: "แผน", icon: "checklist" },
  { path: "/learn", route: "learn", label: "ความรู้", short: "ความรู้", icon: "book" },
  { path: "/settings", route: "settings", label: "ตั้งค่า", short: "ตั้งค่า", icon: "settings" },
];

const META: Record<Route["name"], { title: string; sub: string; en: string }> = {
  dashboard: { title: "ภาพรวมพอร์ต", sub: "ดูสุขภาพกระแสเงินสดของทุกดีลในที่เดียว", en: "PORTFOLIO" },
  deal: { title: "วิเคราะห์ดีล", sub: "ใส่ตัวเลขจริง แล้วดูว่าดีลนี้เลี้ยงตัวเองได้หรือไม่", en: "DEAL ANALYZER" },
  compare: { title: "เปรียบเทียบดีล", sub: "เทียบดีลในพอร์ตด้วยเกณฑ์เดียวกัน", en: "SIDE BY SIDE" },
  plan: { title: "แผน 90 วัน", sub: "จากอ่านหนังสือ สู่ดีลแรกที่ปิดได้จริง", en: "ACTION PLAN" },
  learn: { title: "ความรู้และเกณฑ์วัด", sub: "เข้าใจตัวเลขก่อนตัดสินใจด้วยเงินจริง", en: "KNOWLEDGE" },
  settings: { title: "ตั้งค่า", sub: "ค่าเริ่มต้น ข้อมูล และความเป็นส่วนตัว", en: "SETTINGS" },
};

export function Layout({ route, children }: { route: Route; children: ReactNode }) {
  const { savedAt, persistError, state } = useApp();
  const { theme, toggle } = useTheme();
  const meta = META[route.name];
  const active = route.name;

  const savedLabel = persistError
    ? "บันทึกไม่สำเร็จ"
    : savedAt
      ? `บันทึกอัตโนมัติ ${savedAt.toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit" })}`
      : "กำลังบันทึก…";

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <button type="button" className="brand" onClick={() => navigate("/dashboard")} aria-label="เศรษฐี — กลับหน้าภาพรวม">
          <span className="brand-mark">
            <Icon name="dice" size={22} />
          </span>
          <span className="brand-text">
            <span className="brand-name">เศรษฐี</span>
            <span className="brand-sub">DEAL DESK</span>
          </span>
        </button>

        <nav className="nav" aria-label="เมนูหลัก">
          {NAV.map((item) => (
            <button
              key={item.path}
              type="button"
              className={`nav-item ${active === item.route ? "is-active" : ""}`}
              aria-current={active === item.route ? "page" : undefined}
              onClick={() => navigate(item.path)}
            >
              <Icon name={item.icon} size={19} />
              <span>{item.label}</span>
              {item.route === "dashboard" && state.deals.length > 0 && <span className="nav-count">{state.deals.length}</span>}
            </button>
          ))}
        </nav>

        <div className="sidebar-foot">
          <p className="sidebar-note">เครื่องมือช่วยตัดสินใจ ไม่ใช่คำแนะนำการลงทุน</p>
          <p className="sidebar-version">v0.1 · ข้อมูลเก็บในเครื่องคุณ</p>
        </div>
      </aside>

      <div className="main">
        <header className="topbar">
          <div className="topbar-heading">
            <span className="topbar-mark" aria-hidden="true">
              <Icon name="dice" size={18} />
            </span>
            <div className="topbar-text">
              <span className="topbar-eyebrow">{meta.en}</span>
              <h1 className="topbar-title">{meta.title}</h1>
              <p className="topbar-sub">{meta.sub}</p>
            </div>
          </div>
          <div className="topbar-actions">
            <span className={`save-pill ${persistError ? "is-error" : ""}`}>
              <Icon name={persistError ? "alert" : "clock"} size={13} />
              {savedLabel}
            </span>
            <button type="button" className="icon-btn" onClick={toggle} aria-label={theme === "light" ? "เปิดโหมดมืด" : "เปิดโหมดสว่าง"}>
              <Icon name={theme === "light" ? "moon" : "sun"} size={18} />
            </button>
            <button type="button" className="icon-btn" onClick={() => navigate("/settings")} aria-label="ตั้งค่า">
              <Icon name="settings" size={18} />
            </button>
            <button type="button" className="btn btn--primary topbar-cta" onClick={() => navigate("/deal/new")}>
              <Icon name="plus" size={16} />
              วิเคราะห์ดีลใหม่
            </button>
          </div>
        </header>

        <main className="page" id="main">
          {children}
        </main>

        <footer className="page-foot">
          <span>เศรษฐี · Deal Desk — สร้างเพื่อการเรียนรู้การลงทุนอสังหาริมทรัพย์</span>
          <span>ตัวเลขทั้งหมดเป็นการประมาณการ ควรตรวจสอบกับผู้เชี่ยวชาญก่อนตัดสินใจ</span>
        </footer>
      </div>

      <nav className="tabbar" aria-label="เมนูมือถือ">
        {NAV.slice(0, 5).map((item) => (
          <button
            key={item.path}
            type="button"
            className={`tab-item ${active === item.route ? "is-active" : ""}`}
            onClick={() => navigate(item.path)}
          >
            <Icon name={item.icon} size={20} />
            <span>{item.short}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}
