import { useId, useRef } from "react";
import { useModalA11y } from "~/hooks/useModalA11y";
import { SignInButton } from "./SignInButton";

interface CloudEnvironmentSelectorProps {
  open: boolean;
  onContinue: () => void;
  onCancel: () => void;
}

export function CloudEnvironmentSelector({
  open,
  onContinue,
  onCancel,
}: CloudEnvironmentSelectorProps) {
  const titleId = useId();
  const descriptionId = useId();
  const continueRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useModalA11y<HTMLDivElement>(open, onCancel, continueRef);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div
        className="absolute inset-0 bg-black/80 backdrop-blur-sm"
        onClick={onCancel}
        aria-hidden="true"
      />

      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        tabIndex={-1}
        className="console-modal relative z-10 mx-4 w-full max-w-lg p-6 outline-none"
      >
        <div className="mb-6">
          <div className="mb-2 flex items-center gap-2">
            <svg
              className="h-5 w-5 text-[var(--terminal-green)]"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.5}
                d="M3 15a4 4 0 004 4h9a5 5 0 10-.1-9.999 5.002 5.002 0 10-9.78 2.096A4.001 4.001 0 003 15z"
              />
            </svg>
            <span className="text-xs font-medium tracking-wider text-[var(--text-dim)] uppercase">
              Environment Selection
            </span>
          </div>
          <h2
            id={titleId}
            className="font-display text-xl font-semibold text-white"
          >
            Select Cloud Environment
          </h2>
          <p id={descriptionId} className="mt-1 text-sm text-[var(--text-dim)]">
            NukeTune supports Microsoft Global Commercial tenants only.
          </p>
        </div>

        <div className="rounded-lg border border-[var(--terminal-green)]/50 bg-[var(--terminal-green)]/5 p-4">
          <label className="flex items-start gap-4">
            <input
              type="radio"
              name="cloudEnvironment"
              value="global"
              checked
              readOnly
              className="checkbox-terminal mt-0.5"
            />
            <div className="flex-1">
              <span className="font-display text-sm font-medium text-white">
                Global (Commercial)
              </span>
              <p className="mt-0.5 text-xs text-[var(--text-dim)]">
                Microsoft 365 commercial cloud for worldwide customers
              </p>
            </div>
          </label>
        </div>

        <div className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="btn-terminal text-xs"
          >
            Cancel
          </button>
          <SignInButton
            ref={continueRef}
            onClick={onContinue}
            label="Continue to Sign In"
            className="rounded-xl px-5 py-2.5 text-xs"
          />
        </div>
      </div>
    </div>
  );
}
