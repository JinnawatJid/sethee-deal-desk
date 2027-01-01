import { useEffect, useRef, useState } from "react";
import { Icon } from "./components/Icon";
import { EditPage } from "./pages/EditPage";
import { ListPage } from "./pages/ListPage";
import { RulesPage } from "./pages/RulesPage";
import {
  createEmptyState,
  parseStateJson,
  type AppState,
  type Candidate,
} from "./lib/model";
import { loadState, saveState, serializeState, storageAvailable } from "./lib/storage";

type Route =
  | { name: "list" }
  | { name: "new" }
  | { name: "edit"; id: string }
  | { name: "rules" };

function parseRoute(hash: string): Route {
  const clean = hash.replace(/^#\/?/, "");
  const [segment, id] = clean.split("/");
  if (segment === "new") return { name: "new" };
  if (segment === "edit" && id) return { name: "edit", id: decodeURIComponent(id) };
  if (segment === "rules") return { name: "rules" };
  return { name: "list" };
}

function useHashRoute(): Route {
  const [route, setRoute] = useState<Route>(() => parseRoute(window.location.hash));
  useEffect(() => {
    const onChange = () => {
      setRoute(parseRoute(window.location.hash));
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);
  return route;
}

function go(hash: string) {
  if (window.location.hash === hash) return;
  window.location.hash = hash;
}

export default function App() {
  const route = useHashRoute();
  const [state, setState] = useState<AppState>(() => loadState());
  const [toast, setToast] = useState<string | null>(null);
  const [storageOk] = useState(() => storageAvailable());
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    saveState(state);
  }, [state]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2800);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const upsertCandidate = (candidate: Candidate) => {
    setState((current) => {
      const exists = current.candidates.some((item) => item.id === candidate.id);
      const next: Candidate = { ...candidate, updatedAt: new Date().toISOString() };
      return {
        ...current,
        candidates: exists
          ? current.candidates.map((item) => (item.id === candidate.id ? next : item))
          : [next, ...current.candidates],
      };
    });
  };

  const handleSave = (candidate: Candidate) => {
    upsertCandidate(candidate);
    setToast("บันทึกแล้ว");
    go("#/");
  };

  const handleDelete = (id: string) => {
    setState((current) => ({ ...current, candidates: current.candidates.filter((item) => item.id !== id) }));
    setToast("ลบออกจากรายการแล้ว");
    go("#/");
  };

  const exportData = () => {
    const blob = new Blob([serializeState(state)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `sethee-consider-list-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    setToast("ดาวน์โหลดไฟล์สำรองแล้ว");
  };

  const importData = async (file: File) => {
    const text = await file.text();
    const imported = parseStateJson(text);
    if (!imported) {
      setToast("ไฟล์สำรองไม่ถูกต้อง");
      return;
    }
    if (!window.confirm(`นำเข้าข้อมูล ${imported.candidates.length} รายการ? ข้อมูลปัจจุบันจะถูกแทนที่`)) return;
    setState(imported);
    setToast("นำเข้าข้อมูลแล้ว");
  };

  const clearAll = () => {
    if (!window.confirm("ลบทรัพย์ทั้งหมดในรายการหรือไม่? การลบไม่สามารถย้อนกลับได้")) return;
    setState(createEmptyState());
    setToast("ล้างรายการแล้ว");
  };

  const editing = route.name === "edit" ? state.candidates.find((item) => item.id === route.id) : undefined;
  const activeSection = route.name === "rules" ? "rules" : "list";

  return (
    <div className="app-shell">
      <header className="site-header">
        <div className="header-inner">
          <a className="brand" href="#/" aria-label="เศรษฐี — รายการทรัพย์ที่กำลังพิจารณา">
            <span className="brand-mark">
              <Icon name="dice" size={22} />
            </span>
            <span className="brand-text">
              <span className="brand-name">เศรษฐี</span>
              <span className="brand-tag">รายการทรัพย์ที่กำลังพิจารณา</span>
            </span>
          </a>
          <nav className="site-nav" aria-label="เมนูหลัก">
            <a className={`nav-link ${activeSection === "list" ? "is-active" : ""}`} href="#/" aria-current={activeSection === "list" ? "page" : undefined}>
              <Icon name="list" size={17} />
              รายการพิจารณา
            </a>
            <a className={`nav-link ${activeSection === "rules" ? "is-active" : ""}`} href="#/rules" aria-current={activeSection === "rules" ? "page" : undefined}>
              <Icon name="book" size={17} />
              กฎทอง 5 ประการ
            </a>
          </nav>
        </div>
      </header>

      <main className="page" id="main">
        {!storageOk && (
          <div className="storage-warning" role="alert">
            <Icon name="alert" size={17} />
            เบราว์เซอร์นี้ไม่อนุญาตให้บันทึกข้อมูลถาวร — ข้อมูลจะหายเมื่อปิดหน้านี้ แนะนำให้ดาวน์โหลดไฟล์สำรองก่อนปิด
          </div>
        )}

        {route.name === "list" && <ListPage candidates={state.candidates} onDelete={handleDelete} />}

        {route.name === "new" && <EditPage key="new" onSave={handleSave} onDelete={handleDelete} />}

        {route.name === "edit" &&
          (editing ? (
            <EditPage key={editing.id} existing={editing} onSave={handleSave} onDelete={handleDelete} />
          ) : (
            <div className="card not-found">
              <h1>ไม่พบทรัพย์นี้</h1>
              <p>อาจถูกลบไปแล้ว หรือลิงก์ไม่ถูกต้อง</p>
              <a className="btn btn--primary" href="#/">
                กลับรายการ
              </a>
            </div>
          ))}

        {route.name === "rules" && <RulesPage />}
      </main>

      <footer className="site-footer">
        <div className="footer-inner">
          <p>
            ข้อมูลทั้งหมดเก็บอยู่ในเบราว์เซอร์นี้เท่านั้น · เครื่องมือนี้บันทึกตามกฎทองข้อ 1 ที่คุณอ่าน
            ไม่ใช่คำแนะนำการลงทุน
          </p>
          <details className="data-details">
            <summary>ข้อมูลในเครื่อง</summary>
            <div className="data-actions">
              <button type="button" className="btn btn--ghost btn--sm" onClick={exportData}>
                <Icon name="download" size={14} />
                ดาวน์โหลดไฟล์สำรอง
              </button>
              <button type="button" className="btn btn--ghost btn--sm" onClick={() => fileRef.current?.click()}>
                <Icon name="upload" size={14} />
                นำเข้าไฟล์สำรอง
              </button>
              <button type="button" className="btn btn--ghost btn--sm btn--danger-text" onClick={clearAll}>
                <Icon name="trash" size={14} />
                ล้างรายการทั้งหมด
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="application/json,.json"
                className="visually-hidden"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) void importData(file);
                  event.target.value = "";
                }}
              />
            </div>
          </details>
        </div>
      </footer>

      {toast && (
        <div className="toast" role="status" aria-live="polite">
          <Icon name="check" size={16} />
          {toast}
        </div>
      )}
    </div>
  );
}
