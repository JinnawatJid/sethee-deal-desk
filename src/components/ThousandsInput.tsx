import { useEffect, useRef, type InputHTMLAttributes } from "react";
import { formatThousands } from "../lib/model";

interface ThousandsInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "type"> {
  value: number | null;
  onValueChange: (value: number | null) => void;
}

/**
 * ช่องจำนวนเต็มที่แสดง comma คั่นหลักพัน เช่น 350,000
 * ค่าที่ส่งออกยังเป็น number เพื่อให้ข้อมูลที่บันทึกเหมือนเดิม
 */
export function ThousandsInput({ value, onValueChange, ...rest }: ThousandsInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const caretDigitsRef = useRef<number | null>(null);
  const display = value === null ? "" : formatThousands(value);

  useEffect(() => {
    if (caretDigitsRef.current === null) return;
    const input = inputRef.current;
    if (!input) return;
    const target = caretDigitsRef.current;
    caretDigitsRef.current = null;

    let position = 0;
    let seen = 0;
    while (position < input.value.length && seen < target) {
      const code = input.value.charCodeAt(position);
      if (code >= 48 && code <= 57) seen += 1;
      position += 1;
    }
    input.setSelectionRange(position, position);
  });

  return (
    <input
      {...rest}
      ref={inputRef}
      type="text"
      inputMode="numeric"
      autoComplete="off"
      value={display}
      onChange={(event) => {
        const input = event.currentTarget;
        const caret = input.selectionStart ?? input.value.length;
        const digitsBefore = input.value.slice(0, caret).replace(/\D/g, "").length;
        const digits = input.value.replace(/\D/g, "").replace(/^0+(?=\d)/, "");
        caretDigitsRef.current = digitsBefore;
        onValueChange(digits === "" ? null : Number(digits));
      }}
    />
  );
}
