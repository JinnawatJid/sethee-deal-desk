import type { ReactElement, SVGProps } from "react";

export type IconName =
  | "dice"
  | "list"
  | "book"
  | "plus"
  | "pin"
  | "edit"
  | "trash"
  | "arrow-left"
  | "check"
  | "alert"
  | "info"
  | "lock"
  | "download"
  | "upload"
  | "external"
  | "close"
  | "chevron-down"
  | "building"
  | "graduation"
  | "landmark"
  | "factory"
  | "train"
  | "sparkles"
  | "shield";

const paths: Record<IconName, ReactElement> = {
  dice: (
    <>
      <rect x="3.5" y="3.5" width="17" height="17" rx="3.4" />
      <path d="M8 8h.01M16 8h.01M12 12h.01M8 16h.01M16 16h.01" />
    </>
  ),
  list: (
    <>
      <path d="M8.5 6h11M8.5 12h11M8.5 18h11" />
      <path d="M4 6h.01M4 12h.01M4 18h.01" />
    </>
  ),
  book: (
    <>
      <path d="M4 19.2V5.6A2.6 2.6 0 0 1 6.6 3H20v16.4H6.6A2.6 2.6 0 0 0 4 22" />
      <path d="M4 19.2A2.6 2.6 0 0 1 6.6 16.6H20" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  pin: (
    <>
      <path d="M12 21s7-5.4 7-11a7 7 0 1 0-14 0c0 5.6 7 11 7 11Z" />
      <circle cx="12" cy="10" r="2.6" />
    </>
  ),
  edit: (
    <>
      <path d="M4 20h4l10.2-10.2-4-4L4 16z" />
      <path d="m13.4 6.6 4 4" />
    </>
  ),
  trash: (
    <>
      <path d="M4 7h16M9.5 7V4.8h5V7" />
      <path d="M6.5 7l1 13h9l1-13" />
      <path d="M10.5 11v5M13.5 11v5" />
    </>
  ),
  "arrow-left": <path d="M20 12H5m5.5-5.5L5 12l5.5 5.5" />,
  check: <path d="m4.5 12.5 5 5 10-11" />,
  alert: (
    <>
      <path d="M12 3.6 21 20H3z" />
      <path d="M12 9v5M12 17h.01" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5M12 7.8h.01" />
    </>
  ),
  lock: (
    <>
      <rect x="4.5" y="10.5" width="15" height="10.5" rx="2" />
      <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" />
    </>
  ),
  download: (
    <>
      <path d="M12 3.5v11" />
      <path d="m7.5 10.5 4.5 4.5 4.5-4.5" />
      <path d="M4 20h16" />
    </>
  ),
  upload: (
    <>
      <path d="M12 15V4" />
      <path d="M7.5 8.5 12 4l4.5 4.5" />
      <path d="M4 20h16" />
    </>
  ),
  external: (
    <>
      <path d="M14 4h6v6M20 4l-9 9" />
      <path d="M11 6H5a1 1 0 0 0-1 1v12a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-6" />
    </>
  ),
  close: <path d="m6 6 12 12M18 6 6 18" />,
  "chevron-down": <path d="m6 9.5 6 6 6-6" />,
  building: (
    <>
      <rect x="4.5" y="3" width="15" height="18" rx="1.6" />
      <path d="M8.5 7h2M13.5 7h2M8.5 11h2M13.5 11h2M8.5 15h2M13.5 15h2M10.5 21v-3h3v3" />
    </>
  ),
  graduation: (
    <>
      <path d="M2.5 9.5 12 5l9.5 4.5L12 14z" />
      <path d="M6 11.6v4.2c1.7 1.2 3.7 1.8 6 1.8s4.3-.6 6-1.8v-4.2" />
      <path d="M21.5 9.5V15" />
    </>
  ),
  landmark: (
    <>
      <path d="M3 21h18M5 21V10m4 11V10m6 11V10m4 11V10" />
      <path d="M3 10 12 4l9 6z" />
    </>
  ),
  factory: (
    <>
      <path d="M3 21V10l5 3V10l5 3V7l8 4v10z" />
      <path d="M7 15h.01M12 15h.01M17 15h.01M7 18h.01M12 18h.01M17 18h.01" />
    </>
  ),
  train: (
    <>
      <rect x="5" y="3" width="14" height="15" rx="3" />
      <path d="M5 11h14M9 14h.01M15 14h.01M8 21l2-3M16 21l-2-3" />
    </>
  ),
  sparkles: (
    <>
      <path d="M12 3.5 13.9 9l5.6 1.9-5.6 1.9L12 18.4l-1.9-5.6L4.5 10.9 10.1 9z" />
      <path d="M18.5 16.5 19.4 19l2.6.9-2.6.9-.9 2.5-.9-2.5-2.6-.9 2.6-.9z" />
    </>
  ),
  shield: (
    <>
      <path d="M12 3 5 6v6c0 4.4 3 7.7 7 9 4-1.3 7-4.6 7-9V6z" />
      <path d="m9 12 2.2 2.2L15.5 10" />
    </>
  ),
};

interface IconProps extends Omit<SVGProps<SVGSVGElement>, "name"> {
  name: IconName;
  size?: number;
}

export function Icon({ name, size = 20, ...rest }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...rest}
    >
      {paths[name]}
    </svg>
  );
}
