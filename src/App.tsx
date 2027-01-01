import { useEffect, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { AuthScreen } from "./components/AuthScreen";
import { Icon } from "./components/Icon";
import { AccountPage } from "./pages/AccountPage";
import { InspectPage } from "./pages/InspectPage";
import { EditPage } from "./pages/EditPage";
import { ListPage } from "./pages/ListPage";
import { RulesPage } from "./pages/RulesPage";
import {
  createEmptyState,
  type AppState,
  type Candidate,
} from "./lib/model";
import { loadState, serializeState } from "./lib/storage";
import { cloudErrorMessage, deleteCandidate, fetchCandidates, saveCandidate } from "./lib/cloud";
import { supabase, supabaseConfigured } from "./lib/supabase";

type Route =
  | { name: "list" }
  | { name: "new" }
  | { name: "edit"; id: string }
  | { name: "inspect"; id: string }
  | { name: "account" }
  | { name: "rules" };

function parseRoute(hash: string): Route {
  const clean = hash.replace(/^#\/?/, "");
  const [segment, id] = clean.split("/");
  if (segment === "new") return { name: "new" };
  if (segment === "edit" && id) return { name: "edit", id: decodeURIComponent(id) };
  if (segment === "inspect" && id) return { name: "inspect", id: decodeURIComponent(id) };
  if (segment === "account") return { name: "account" };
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

function Brand() {
  return (
    <a className="brand" href="#/" aria-label="เศรษฐี: รายการทรัพย์ที่กำลังพิจารณา">
      <span className="brand-mark">
        <Icon name="dice" size={22} />
      </span>
      <span className="brand-text">
        <span className="brand-name">เศรษฐี</span>
        <span className="brand-tag">รายการทรัพย์ที่กำลังพิจารณา</span>
      </span>
    </a>
  );
}

function SimpleCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="login-shell">
      <div className="login-card card">
        <div className="login-brand">
          <span className="brand-mark">
            <Icon name="dice" size={24} />
          </span>
          <div>
            <div className="brand-name">เศรษฐี</div>
            <div className="brand-tag">รายการทรัพย์ที่กำลังพิจารณา</div>
          </div>
        </div>
        <h1>{title}</h1>
        {children}
      </div>
    </div>
  );
}

export default function App() {
  const route = useHashRoute();
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [state, setState] = useState<AppState>(() => createEmptyState());
  const [cloudStatus, setCloudStatus] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [cloudError, setCloudError] = useState("");
  const [cloudReload, setCloudReload] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const [legacyCandidates, setLegacyCandidates] = useState<Candidate[]>(() => loadState().candidates);
  const [migratingId, setMigratingId] = useState<string | null>(null);
  const userId = session?.user?.id ?? null;

  useEffect(() => {
    let active = true;
    supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return;
      setSession(error ? null : data.session ?? null);
    });
    const { data: subscription } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession ?? null);
    });
    return () => {
      active = false;
      subscription.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2800);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Re-fetch only when the signed-in account changes. Supabase can emit a fresh
  // session object on token refresh or when returning to the tab; depending on
  // that object used to unmount the open form and replace it with a loading screen.
  useEffect(() => {
    if (!userId) {
      setState(createEmptyState());
      setCloudStatus("idle");
      return;
    }
    let cancelled = false;
    setCloudStatus("loading");
    setCloudError("");
    fetchCandidates()
      .then((candidates) => {
        if (cancelled) return;
        setState({ version: 1, candidates });
        setCloudStatus("ready");
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setCloudError(cloudErrorMessage(error));
        setCloudStatus("error");
      });
    return () => {
      cancelled = true;
    };
  }, [userId, cloudReload]);

  const persistCandidate = async (candidate: Candidate): Promise<Candidate> => {
    const saved = await saveCandidate(candidate);
    setState((current) => {
      const exists = current.candidates.some((item) => item.id === saved.id);
      return {
        ...current,
        candidates: exists
          ? current.candidates.map((item) => (item.id === saved.id ? saved : item))
          : [saved, ...current.candidates],
      };
    });
    return saved;
  };

  const handleSave = async (candidate: Candidate) => {
    try {
      await persistCandidate(candidate);
      setToast("บันทึกแล้ว");
      go("#/");
    } catch (error) {
      setToast(`บันทึกไม่สำเร็จ: ${cloudErrorMessage(error)}`);
    }
  };

  const handleInspectionSave = async (candidate: Candidate) => {
    await persistCandidate(candidate);
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteCandidate(id);
      setState((current) => ({ ...current, candidates: current.candidates.filter((item) => item.id !== id) }));
      setToast("ลบออกจากรายการแล้ว");
      go("#/");
    } catch (error) {
      setToast(`ลบไม่สำเร็จ: ${cloudErrorMessage(error)}`);
    }
  };

  const migrateLegacy = async (candidate: Candidate) => {
    setMigratingId(candidate.id);
    try {
      const saved = await persistCandidate(candidate);
      setLegacyCandidates((current) => current.filter((item) => item.id !== candidate.id));
      setToast(`ย้าย “${saved.name}” ขึ้นคลาวด์แล้ว`);
    } catch (error) {
      setToast(`ย้ายข้อมูลไม่สำเร็จ: ${cloudErrorMessage(error)}`);
    } finally {
      setMigratingId(null);
    }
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
    setToast("ดาวน์โหลดข้อมูลทรัพย์แล้ว (ไม่รวมรูปภาพ)");
  };

  if (!supabaseConfigured) {
    return (
      <SimpleCard title="ยังไม่ได้ตั้งค่าคลาวด์">
        <p>ไม่พบ URL หรือ publishable key ของ Supabase ในไฟล์ตั้งค่าของเว็บนี้</p>
      </SimpleCard>
    );
  }

  if (session === undefined) {
    return (
      <SimpleCard title="กำลังเชื่อมต่อ...">
        <p>กำลังตรวจสอบบัญชีของคุณ</p>
      </SimpleCard>
    );
  }

  if (!session) return <AuthScreen />;

  if (cloudStatus === "loading" || cloudStatus === "idle") {
    return (
      <SimpleCard title="กำลังโหลดรายการ...">
        <p>กำลังดึงข้อมูลทรัพย์จากคลาวด์ส่วนตัวของคุณ</p>
      </SimpleCard>
    );
  }

  if (cloudStatus === "error") {
    return (
      <SimpleCard title="เชื่อมต่อคลาวด์ไม่สำเร็จ">
        <p>{cloudError}</p>
        <div className="form-actions">
          <button type="button" className="btn btn--primary" onClick={() => setCloudReload((value) => value + 1)}>
            ลองอีกครั้ง
          </button>
          <button type="button" className="btn btn--ghost" onClick={() => void supabase.auth.signOut()}>
            ออกจากระบบ
          </button>
        </div>
      </SimpleCard>
    );
  }

  const editing = route.name === "edit" ? state.candidates.find((item) => item.id === route.id) : undefined;
  const inspecting = route.name === "inspect" ? state.candidates.find((item) => item.id === route.id) : undefined;
  const activeSection = route.name === "rules" ? "rules" : route.name === "account" ? "account" : "list";
  const pendingLegacy = legacyCandidates.filter(
    (candidate) => !state.candidates.some((item) => item.id === candidate.id),
  );

  return (
    <div className="app-shell">
      <header className="site-header">
        <div className="header-inner">
          <Brand />
          <nav className="site-nav" aria-label="เมนูหลัก">
            <a className={`nav-link ${activeSection === "list" ? "is-active" : ""}`} href="#/" aria-current={activeSection === "list" ? "page" : undefined}>
              <Icon name="list" size={17} />
              รายการพิจารณา
            </a>
            <a className={`nav-link ${activeSection === "rules" ? "is-active" : ""}`} href="#/rules" aria-current={activeSection === "rules" ? "page" : undefined}>
              <Icon name="book" size={17} />
              กฎทอง 5 ประการ
            </a>
            <a className={`nav-link ${activeSection === "account" ? "is-active" : ""}`} href="#/account" aria-current={activeSection === "account" ? "page" : undefined}>
              <Icon name="shield" size={17} />
              ตั้งรหัสผ่าน
            </a>
            <button type="button" className="nav-link nav-link-button" onClick={() => void supabase.auth.signOut()}>
              <Icon name="lock" size={17} />
              ออกจากระบบ
            </button>
          </nav>
        </div>
      </header>

      <main className="page" id="main">
        {route.name === "list" && (
          <>
            {pendingLegacy.length > 0 && (
              <section className="card migration-card" aria-labelledby="migration-heading">
                <h2 id="migration-heading">ข้อมูลเดิมในเบราว์เซอร์นี้</h2>
                <p>
                  พบ {pendingLegacy.length} รายการที่เคยบันทึกไว้ในเครื่อง ยังไม่ได้ย้ายขึ้นคลาวด์
                  ลองย้ายรายการเดียวเพื่อตรวจการทำงานก่อน แล้วค่อยย้ายรายการที่เหลือ
                </p>
                <div className="migration-list">
                  {pendingLegacy.map((candidate) => (
                    <div className="migration-row" key={candidate.id}>
                      <span>{candidate.name}</span>
                      <button
                        type="button"
                        className="btn btn--ghost btn--sm"
                        disabled={migratingId !== null}
                        onClick={() => void migrateLegacy(candidate)}
                      >
                        <Icon name="upload" size={14} />
                        {migratingId === candidate.id ? "กำลังย้าย..." : "ย้ายรายการนี้ขึ้นคลาวด์"}
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            )}
            <ListPage candidates={state.candidates} onDelete={handleDelete} />
          </>
        )}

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

        {route.name === "inspect" &&
          (inspecting ? (
            <InspectPage
              key={inspecting.id}
              candidate={inspecting}
              userId={session.user.id}
              onSave={handleInspectionSave}
            />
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
        {route.name === "account" && <AccountPage email={session.user.email ?? ""} />}
      </main>

      <footer className="site-footer">
        <div className="footer-inner">
          <p>
            ข้อมูลทรัพย์และรูปถ่ายเก็บในคลาวด์ส่วนตัวของคุณ · ต้องเชื่อมต่ออินเทอร์เน็ตตลอดการใช้งาน ·
            เครื่องมือนี้บันทึกตามกฎทองข้อ 1 ที่คุณอ่าน ไม่ใช่คำแนะนำการลงทุน
          </p>
          <details className="data-details">
            <summary>สำรองข้อมูลทรัพย์</summary>
            <div className="data-actions">
              <button type="button" className="btn btn--ghost btn--sm" onClick={exportData}>
                <Icon name="download" size={14} />
                ดาวน์โหลดข้อมูลทรัพย์ (ไม่รวมรูป)
              </button>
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
