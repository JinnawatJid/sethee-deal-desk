import { useState, type FormEvent } from "react";
import { Icon } from "./Icon";
import { supabase } from "../lib/supabase";

function authErrorMessage(message: string): string {
  const text = message.toLowerCase();
  if (text.includes("invalid login credentials")) return "อีเมลหรือรหัสผ่านไม่ถูกต้อง";
  if (text.includes("email not confirmed")) return "อีเมลนี้ยังไม่ได้รับการยืนยัน";
  if (text.includes("signups not allowed") || text.includes("user not found")) {
    return "อีเมลนี้ยังไม่ได้รับอนุญาตให้เข้าสู่ระบบ";
  }
  if (text.includes("rate limit") || text.includes("too many")) {
    return "ส่งลิงก์บ่อยเกินไป กรุณารอสักครู่แล้วลองอีกครั้ง";
  }
  return "เข้าสู่ระบบไม่สำเร็จ กรุณาลองอีกครั้ง";
}

export function AuthScreen() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState<"password" | "magic" | null>(null);
  const [messageKind, setMessageKind] = useState<"hint" | "error" | "sent">("hint");
  const [message, setMessage] = useState("");

  const handlePasswordSignIn = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = email.trim();
    if (!trimmed) {
      setMessageKind("error");
      setMessage("กรุณาใส่อีเมล");
      return;
    }
    if (!password) {
      setMessageKind("error");
      setMessage("กรุณาใส่รหัสผ่าน");
      return;
    }
    setBusy("password");
    const { error } = await supabase.auth.signInWithPassword({
      email: trimmed.toLowerCase(),
      password,
    });
    if (error) {
      setBusy(null);
      setMessageKind("error");
      setMessage(authErrorMessage(error.message));
      return;
    }
  };

  const handleMagicLink = async () => {
    const trimmed = email.trim();
    if (!trimmed) {
      setMessageKind("error");
      setMessage("กรุณาใส่อีเมลก่อนขอลิงก์เข้าสู่ระบบ");
      return;
    }
    setBusy("magic");
    const { error } = await supabase.auth.signInWithOtp({
      email: trimmed.toLowerCase(),
      options: {
        shouldCreateUser: false,
        emailRedirectTo: `${window.location.origin}${window.location.pathname}`,
      },
    });
    setBusy(null);
    if (error) {
      setMessageKind("error");
      setMessage(authErrorMessage(error.message));
      return;
    }
    setMessageKind("sent");
    setMessage(`ส่งลิงก์เข้าสู่ระบบไปที่ ${trimmed} แล้ว ตรวจกล่องจดหมายและคลิกลิงก์เพื่อเข้าสู่ระบบ`);
  };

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
        <h1>เข้าสู่ระบบ</h1>
        <p>
          บัญชีนี้ใช้สำหรับคุณเพียงคนเดียว ระบบเก็บข้อมูลทรัพย์และรูปถ่ายหน้างานไว้ในคลาวด์ส่วนตัว
          จึงต้องเชื่อมต่ออินเทอร์เน็ตตลอดการใช้งาน
        </p>

        <form className="login-form" onSubmit={handlePasswordSignIn} noValidate>
          <div className="field">
            <label className="field-label" htmlFor="login-email">
              อีเมลที่ใช้เข้าสู่ระบบ
            </label>
            <input
              id="login-email"
              className="input"
              type="email"
              inputMode="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="name@example.com"
              autoFocus
            />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="login-password">
              รหัสผ่าน
            </label>
            <input
              id="login-password"
              className="input"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="รหัสผ่านที่ตั้งไว้"
            />
            <p className="field-hint">
              ถ้ายังไม่เคยตั้งรหัสผ่าน ให้ส่งลิงก์อีเมลด้านล่างก่อนหนึ่งครั้ง
              แล้วเข้าไปตั้งรหัสผ่านที่เมนู “ตั้งรหัสผ่าน” หลังเข้าสู่ระบบ
            </p>
          </div>
          <button type="submit" className="btn btn--primary login-submit" disabled={busy !== null}>
            <Icon name="lock" size={16} />
            {busy === "password" ? "กำลังเข้าสู่ระบบ..." : "เข้าสู่ระบบ"}
          </button>
        </form>

        <div className="login-divider">
          <span>หรือ</span>
        </div>

        <button type="button" className="btn btn--ghost login-magic-button" onClick={() => void handleMagicLink()} disabled={busy !== null}>
          ส่งลิงก์เข้าสู่ระบบทางอีเมล
        </button>

        {message && (
          <p className={`login-message ${messageKind === "error" ? "login-message--error" : messageKind === "sent" ? "" : "login-message--hint"}`} role="status">
            {message}
          </p>
        )}
        <p className="login-hint">
          ลิงก์อีเมลใช้ได้ครั้งเดียวและมีอายุสั้น ส่วนบัญชีเดียวใช้ได้หลายอุปกรณ์
          เมื่อเปิดเว็บนี้บนอุปกรณ์อื่นให้ลงชื่อเข้าด้วยอีเมลและรหัสผ่านเดียวกัน
        </p>
      </div>
    </div>
  );
}
