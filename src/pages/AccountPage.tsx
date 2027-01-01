import { useState, type FormEvent } from "react";
import { Icon } from "../components/Icon";
import { supabase } from "../lib/supabase";

function passwordErrorMessage(message: string): string {
  const text = message.toLowerCase();
  if (text.includes("at least") || text.includes("weak password")) {
    return "รหัสผ่านไม่ผ่านข้อกำหนดของระบบ กรุณาตั้งรหัสผ่านที่คาดเดายากขึ้น";
  }
  if (text.includes("same password")) return "รหัสผ่านใหม่ต้องไม่ซ้ำกับรหัสผ่านเดิม";
  if (text.includes("rate limit") || text.includes("too many")) {
    return "ทำรายการบ่อยเกินไป กรุณารอสักครู่แล้วลองอีกครั้ง";
  }
  return "บันทึกรหัสผ่านไม่สำเร็จ กรุณาลองอีกครั้ง";
}

export function AccountPage({ email }: { email: string }) {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setSaved(false);
    if (password.length < 8) {
      setError("รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร");
      return;
    }
    if (password !== confirmPassword) {
      setError("รหัสผ่านทั้งสองช่องไม่ตรงกัน");
      return;
    }
    setBusy(true);
    const { error: updateError } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (updateError) {
      setError(passwordErrorMessage(updateError.message));
      return;
    }
    setPassword("");
    setConfirmPassword("");
    setSaved(true);
  };

  return (
    <div className="account-page">
      <div className="page-heading">
        <a className="back-link" href="#/">
          <Icon name="arrow-left" size={15} />
          กลับรายการ
        </a>
        <h1>บัญชีของฉัน</h1>
        <p>ตั้งรหัสผ่านสำหรับเข้าสู่ระบบบนอุปกรณ์อื่น โดยไม่ต้องขอลิงก์อีเมลทุกครั้ง</p>
      </div>

      <section className="card account-card" aria-labelledby="account-heading">
        <div className="form-card-head">
          <span className="step">
            <Icon name="shield" size={16} />
          </span>
          <div>
            <h2 id="account-heading">ตั้งรหัสผ่าน</h2>
            <p>บัญชีที่เข้าสู่ระบบอยู่: {email}</p>
          </div>
        </div>
        <div className="form-body">
          <p className="field-hint">
            รหัสผ่านนี้ใช้คู่กับอีเมลด้านบนสำหรับเข้าสู่ระบบบนมือถือหรืออุปกรณ์อื่นได้ทันที
            ส่วนลิงก์อีเมลยังใช้เป็นทางเลือกได้เหมือนเดิม
          </p>

          <form className="account-form" onSubmit={handleSubmit} noValidate>
            <div className="field">
              <label className="field-label" htmlFor="account-password">
                รหัสผ่านใหม่
              </label>
              <input
                id="account-password"
                className="input"
                type="password"
                autoComplete="new-password"
                minLength={8}
                value={password}
                onChange={(event) => {
                  setPassword(event.target.value);
                  setSaved(false);
                }}
                placeholder="อย่างน้อย 8 ตัวอักษร"
              />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="account-password-confirm">
                รหัสผ่านใหม่ อีกครั้ง
              </label>
              <input
                id="account-password-confirm"
                className="input"
                type="password"
                autoComplete="new-password"
                minLength={8}
                value={confirmPassword}
                onChange={(event) => {
                  setConfirmPassword(event.target.value);
                  setSaved(false);
                }}
                placeholder="พิมพ์รหัสผ่านอีกครั้ง"
              />
            </div>

            {error && (
              <p className="form-error" role="alert">
                <Icon name="alert" size={16} />
                {error}
              </p>
            )}
            {saved && (
              <p className="account-success" role="status">
                <Icon name="check" size={16} />
                บันทึกรหัสผ่านแล้ว ใช้รหัสผ่านนี้เข้าสู่ระบบบนมือถือได้ทันที
              </p>
            )}

            <div className="form-actions">
              <button type="submit" className="btn btn--primary" disabled={busy}>
                <Icon name="check" size={16} />
                {busy ? "กำลังบันทึก..." : "บันทึกรหัสผ่าน"}
              </button>
              <a className="btn btn--ghost" href="#/">
                ยกเลิก
              </a>
            </div>
          </form>
        </div>
      </section>
    </div>
  );
}
