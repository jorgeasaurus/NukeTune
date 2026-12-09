interface SignInErrorAlertProps {
  message: string;
  onDismiss: () => void;
  className?: string;
}

export function SignInErrorAlert({
  message,
  onDismiss,
  className,
}: SignInErrorAlertProps) {
  return (
    <div
      role="alert"
      className={`banner-danger flex items-start gap-3 text-left ${className ?? ""}`}
    >
      <svg
        className="mt-0.5 h-5 w-5 shrink-0 text-[var(--critical-red)]"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        aria-hidden="true"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
        />
      </svg>
      <p className="flex-1 text-sm text-white">{message}</p>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss sign-in error"
        className="-m-2 rounded p-2 text-[var(--text-dim)] transition-colors hover:text-white"
      >
        <svg
          className="h-4 w-4"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          aria-hidden="true"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M6 18L18 6M6 6l12 12"
          />
        </svg>
      </button>
    </div>
  );
}
