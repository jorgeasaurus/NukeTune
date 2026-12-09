# ADR-0004: Canonical Design Tokens, Danger-Level Styles, and Auth UI Ownership

- **Status**: Accepted
- **Date**: 2026-12-09

## Context

After the Precision Control Room UI refresh, `src/styles/globals.css` retained misleading backward-compatibility aliases (`--danger-red: #f59e0b` and `--nuke-orange: #f59e0b` both aliasing Brand Amber), 13 unused utility classes, and JSX still referenced 3 removed classes (`stagger-children`, `terminal-prompt`, `cursor-blink`). Danger-level visual mappings were duplicated across 3 components (`CategoryCard`, `CategorySelector`, `PreviewTable`), sign-in flow orchestration was duplicated across `index.tsx` and `Navigation.tsx`, and `SignInErrorAlert` lived in `components/ui/` despite owning MSAL `AuthError` parsing.

## Decision

1. Use `--brand-amber` as the single canonical token for Brand Amber (`#f59e0b`) and delete legacy `--danger-red` / `--nuke-orange` aliases and unused CSS utility classes.
2. Define `DANGER_LEVEL_STYLES` once in `src/components/ui/dangerLevel.ts` for all risk-tier UI styling (`critical`, `high`, `medium`, `low`).
3. Keep all authentication UI (`SignInButton`, `SignOutButton`, `SignInErrorAlert`, `CloudEnvironmentSelector`, `AuthGuard`, `TenantSessionSync`) in `src/components/auth/`, pure MSAL error formatting in `src/lib/auth/authErrors.js`, and shared sign-in modal/navigation orchestration in `src/hooks/useSignInFlow.ts`.
4. Ensure all modal dialogs (`CloudEnvironmentSelector`, `PreviewModal`, `DeletionProgress`) use `useModalA11y`.

## Consequences

- Token names match their actual color semantics (`--critical-red` is crimson, `--brand-amber` is amber).
- Risk-tier visual adjustments require editing one file (`dangerLevel.ts`).
- Every modal dialog has consistent focus trapping, scroll lock, and keyboard accessibility.
