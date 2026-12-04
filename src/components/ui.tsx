import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Icon, type IconName } from "./Icon";

export function Card({
  title,
  subtitle,
  actions,
  children,
  className = "",
  icon,
}: {
  title?: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  icon?: IconName;
}) {
  return (
    <section className={`card ${className}`}>
      {(title || actions) && (
        <header className="card-head">
          <div className="card-head-text">
            {title && (
              <h2 className="card-title">
                {icon && <Icon name={icon} size={18} />}
                {title}
              </h2>
            )}
            {subtitle && <p className="card-sub">{subtitle}</p>}
          </div>
          {actions && <div className="card-actions">{actions}</div>}
        </header>
      )}
      <div className="card-body">{children}</div>
    </section>
  );
}

export function Field({
  label,
  hint,
  htmlFor,
  children,
  className = "",
}: {
  label: ReactNode;
  hint?: ReactNode;
  htmlFor?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`field ${className}`}>
      <label className="field-label" htmlFor={htmlFor}>
        {label}
      </label>
      {children}
      {hint && <p className="field-hint">{hint}</p>}
    </div>
  );
}

function formatValue(value: number, decimals: boolean): string {
  if (!Number.isFinite(value)) return "0";
  return new Intl.NumberFormat("en-US", {
    maximumFractionDigits: decimals ? 2 : 0,
  }).format(value);
}

export function NumberField({
  label,
  value,
  onChange,
  suffix,
  hint,
  min = 0,
  max,
  decimals = false,
  disabled = false,
}: {
  label: ReactNode;
  value: number;
  onChange: (value: number) => void;
  suffix?: string;
  hint?: ReactNode;
  min?: number;
  max?: number;
  decimals?: boolean;
  disabled?: boolean;
}) {
  const id = useId();
  const [text, setText] = useState(() => formatValue(value, decimals));
  const focused = useRef(false);

  useEffect(() => {
    if (!focused.current) setText(formatValue(value, decimals));
  }, [value, decimals]);

  const commit = (raw: string) => {
    const cleaned = raw.replace(/,/g, "").trim();
    if (cleaned === "" || cleaned === "-" || cleaned === ".") {
      onChange(min > 0 ? min : 0);
      return;
    }
    const parsed = Number(cleaned);
    if (!Number.isFinite(parsed)) return;
    const lower = Number.isFinite(min) ? min : parsed;
    const upper = typeof max === "number" ? max : parsed;
    onChange(Math.min(upper, Math.max(lower, parsed)));
  };

  return (
    <Field label={label} hint={hint} htmlFor={id}>
      <div className={`input-wrap ${disabled ? "is-disabled" : ""}`}>
        <input
          id={id}
          className="input num"
          type="text"
          inputMode="decimal"
          autoComplete="off"
          value={focused.current ? text : formatValue(value, decimals)}
          disabled={disabled}
          onFocus={() => {
            focused.current = true;
            setText(formatValue(value, decimals));
          }}
          onChange={(event) => {
            setText(event.target.value);
            commit(event.target.value);
          }}
          onBlur={() => {
            focused.current = false;
            const lower = Number.isFinite(min) ? min : value;
            const upper = typeof max === "number" ? max : value;
            const next = Math.min(upper, Math.max(lower, value));
            if (next !== value) onChange(next);
            setText(formatValue(next, decimals));
          }}
        />
        {suffix && <span className="input-suffix">{suffix}</span>}
      </div>
    </Field>
  );
}

export function PercentField(props: {
  label: ReactNode;
  value: number;
  onChange: (value: number) => void;
  hint?: ReactNode;
  min?: number;
  max?: number;
  decimals?: boolean;
}) {
  return <NumberField {...props} suffix="%" min={props.min ?? 0} max={props.max ?? 100} decimals={props.decimals ?? true} />;
}

export function TextField({
  label,
  value,
  onChange,
  placeholder,
  hint,
  type = "text",
}: {
  label: ReactNode;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  hint?: ReactNode;
  type?: string;
}) {
  const id = useId();
  return (
    <Field label={label} hint={hint} htmlFor={id}>
      <input
        id={id}
        className="input"
        type={type}
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
      />
    </Field>
  );
}

export function SelectField<T extends string>({
  label,
  value,
  onChange,
  options,
  hint,
}: {
  label: ReactNode;
  value: T;
  onChange: (value: T) => void;
  options: Array<{ value: T; label: string }>;
  hint?: ReactNode;
}) {
  const id = useId();
  return (
    <Field label={label} hint={hint} htmlFor={id}>
      <div className="select-wrap">
        <select id={id} className="input select" value={value} onChange={(event) => onChange(event.target.value as T)}>
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <Icon name="chevron-down" size={16} className="select-chevron" />
      </div>
    </Field>
  );
}

export function RangeField({
  label,
  value,
  onChange,
  min,
  max,
  step = 1,
  display,
  hint,
}: {
  label: ReactNode;
  value: number;
  onChange: (value: number) => void;
  min: number;
  max: number;
  step?: number;
  display: string;
  hint?: ReactNode;
}) {
  const id = useId();
  return (
    <div className="field">
      <div className="range-head">
        <label className="field-label" htmlFor={id}>
          {label}
        </label>
        <output className="range-value" htmlFor={id}>
          {display}
        </output>
      </div>
      <input
        id={id}
        className="range"
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        style={{ ["--fill" as string]: `${((value - min) / (max - min)) * 100}%` }}
      />
      {hint && <p className="field-hint">{hint}</p>}
    </div>
  );
}

export function Toggle({
  label,
  checked,
  onChange,
  hint,
}: {
  label: ReactNode;
  checked: boolean;
  onChange: (checked: boolean) => void;
  hint?: ReactNode;
}) {
  return (
    <div className="toggle-row">
      <div className="toggle-text">
        <span className="toggle-label">{label}</span>
        {hint && <span className="toggle-hint">{hint}</span>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={typeof label === "string" ? label : "ตัวเลือก"}
        className={`toggle ${checked ? "is-on" : ""}`}
        onClick={() => onChange(!checked)}
      >
        <span className="toggle-knob" />
      </button>
    </div>
  );
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: Array<{ value: T; label: string }>;
  value: T;
  onChange: (value: T) => void;
  label?: string;
}) {
  return (
    <div className="segmented" role="group" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          className={`segment ${option.value === value ? "is-active" : ""}`}
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function Badge({
  children,
  tone = "neutral",
}: {
  children: ReactNode;
  tone?: "neutral" | "pass" | "warn" | "fail" | "gold" | "brand";
}) {
  return <span className={`badge badge--${tone}`}>{children}</span>;
}

export function ScoreRing({ score, grade, size = 96 }: { score: number; grade: "strong" | "fair" | "weak"; size?: number }) {
  const radius = (size - 12) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - Math.max(0, Math.min(100, score)) / 100);
  return (
    <div className={`score-ring score-ring--${grade}`} style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`คะแนน ${score} จาก 100`}>
        <circle className="score-track" cx={size / 2} cy={size / 2} r={radius} />
        <circle
          className="score-fill"
          cx={size / 2}
          cy={size / 2}
          r={radius}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      <div className="score-text">
        <span className="score-number num">{score}</span>
        <span className="score-max">/100</span>
      </div>
    </div>
  );
}

export function ProgressBar({ value, tone = "brand" }: { value: number; tone?: "brand" | "gold" }) {
  const safe = Math.max(0, Math.min(100, value));
  return (
    <div className="progress" role="progressbar" aria-valuenow={Math.round(safe)} aria-valuemin={0} aria-valuemax={100}>
      <span className={`progress-fill progress-fill--${tone}`} style={{ width: `${safe}%` }} />
    </div>
  );
}

export function EmptyState({
  icon = "sparkles",
  title,
  body,
  action,
}: {
  icon?: IconName;
  title: ReactNode;
  body?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="empty">
      <span className="empty-icon">
        <Icon name={icon} size={26} />
      </span>
      <h3>{title}</h3>
      {body && <p>{body}</p>}
      {action && <div className="empty-action">{action}</div>}
    </div>
  );
}

export function Callout({
  tone = "info",
  title,
  children,
  icon,
}: {
  tone?: "info" | "warn" | "good";
  title?: ReactNode;
  children: ReactNode;
  icon?: IconName;
}) {
  const iconName = icon ?? (tone === "warn" ? "alert" : tone === "good" ? "shield" : "info");
  return (
    <div className={`callout callout--${tone}`}>
      <Icon name={iconName} size={18} />
      <div>
        {title && <strong>{title}</strong>}
        <div className="callout-body">{children}</div>
      </div>
    </div>
  );
}
