import { useState, type FormEvent } from "react";
import { Icon } from "./Icon";
import { supabase } from "../lib/supabase";

function signInMessage(message: string): string {
  const text = message.toLowerCase();
  if (text.includes("signups not allowed") || text.includes("user not found")) {
    return "อีเมลนี้ยังไม่ได้รับอนุญาตให้เข้าสู่ระบบ";
  }
  if (text.includes("rate limit") || text.includes("too many")) {
    return "ส่งลิงก์บ่อยเกินไป กรุณารอสักครู่แล้วลองอีกครั้ง";
  }
  return "ส่งลิงก์เข้าสู่ระบบไม่สำเร็จ กรุณาลองอีกครั้ง";
}

export function AuthScreen() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [message, setMessage] = useState("");

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = email.trim();
    if (!trimmed) {
      setStatus("error");
      setMessage("กรุณาใส่อีเมล");
      return;
    }
    setStatus("sending");
    setMessage("");

    const { error } = await supabase.auth.signInWithOtp({
      email: trimmed.toLowerCase(),
      options: {
        shouldCreateUser: false,
        emailRedirectTo: `${window.location.origin}${window.location.pathname}`,
      },
    });

    if (error) {
      setStatus("error");
      setMessage(signInMessage(error.message));
      return;
    }
    setStatus("sent");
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
        <span className="login-lock">
          <Icon name="lock" size={16} />
        </span>
        <h1>เข้าสู่ระบบ</h1>
        <p>
          บัญชีนี้ใช้สำหรับคุณเพียงคนเดียว ระบบเก็บข้อมูลทรัพย์และรูปถ่ายหน้างานไว้ในคลาวด์ส่วนตัว
          จึงต้องเชื่อมต่ออินเทอร์เน็ตตลอดการใช้งาน
        </p>

        <form className="login-form" onSubmit={handleSubmit} noValidate>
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
          <button type="submit" className="btn btn--primary login-submit" disabled={status === "sending"}>
            <Icon name="lock" size={16} />
            {status === "sending" ? "กำลังส่งลิงก์..." : "ส่งลิงก์เข้าสู่ระบบ"}
          </button>
        </form>

        {message && (
          <p className={status === "error" ? "login-message login-message--error" : "login-message"} role="status">
            {message}
          </p>
        )}
        <p className="login-hint">
          ลิงก์เข้าสู่ระบบใช้ได้ครั้งเดียวและมีอายุสั้น ส่วนบัญชีเดียวกันใช้ได้หลายอุปกรณ์
          เมื่อเปิดเว็บนี้บนอุปกรณ์อื่นให้กรอกอีเมลเดิมและขอลิงก์ใหม่สำหรับอุปกรณ์นั้น
        </p>
      </div>
    </div>
  );
}
