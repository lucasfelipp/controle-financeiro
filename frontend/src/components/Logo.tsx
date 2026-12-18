import type { CSSProperties } from "react";

interface LogoProps {
  className?: string;
}

const barStyle: CSSProperties = {
  transformBox: "fill-box",
  transformOrigin: "bottom",
};

export function Logo({ className = "w-9 h-9" }: LogoProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      className={`group ${className}`}
      aria-label="Finanças Pessoais"
    >
      <rect width="64" height="64" rx="14" fill="#047857" />
      <rect
        x="15"
        y="36"
        width="10"
        height="14"
        rx="2"
        fill="#FFFFFF"
        className="transition-transform duration-300 ease-out group-hover:scale-y-[1.3]"
        style={barStyle}
      />
      <rect
        x="27"
        y="26"
        width="10"
        height="24"
        rx="2"
        fill="#FFFFFF"
        className="transition-transform duration-300 ease-out group-hover:scale-y-[1.2]"
        style={barStyle}
      />
      <rect
        x="39"
        y="14"
        width="10"
        height="36"
        rx="2"
        fill="#FFFFFF"
        className="transition-transform duration-300 ease-out group-hover:scale-y-[1.1]"
        style={barStyle}
      />
    </svg>
  );
}