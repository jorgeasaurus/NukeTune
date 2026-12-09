import type { Ref } from "react";

interface SignInButtonProps {
  className?: string;
  label?: string;
  onClick?: () => void;
  ref?: Ref<HTMLButtonElement>;
}

const microsoftButtonBase =
  "inline-flex cursor-pointer items-center justify-center gap-2.5 border border-white/25 bg-[#0a0c10] font-semibold text-white shadow-[0_10px_26px_-12px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,255,255,0.14)] transition-colors duration-150 hover:border-[var(--brand-amber)] hover:bg-[#141821]";

export function SignInButton({
  className,
  label = "Sign in with Microsoft",
  onClick,
  ref,
}: SignInButtonProps) {
  return (
    <button
      ref={ref}
      type="button"
      onClick={onClick}
      className={`${microsoftButtonBase} ${className ?? "rounded-xl px-5 py-2.5 text-sm"}`}
    >
      <svg
        aria-hidden="true"
        className="h-4 w-4 shrink-0"
        viewBox="0 0 21 21"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <rect x="1" y="1" width="9" height="9" fill="#f25022" />
        <rect x="1" y="11" width="9" height="9" fill="#00a4ef" />
        <rect x="11" y="1" width="9" height="9" fill="#7fba00" />
        <rect x="11" y="11" width="9" height="9" fill="#ffb900" />
      </svg>
      <span>{label}</span>
    </button>
  );
}
