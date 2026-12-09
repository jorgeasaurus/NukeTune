# ADR-0005: Machine-Enforceable Architecture Constraints

- **Status**: Accepted
- **Date**: 2026-12-09

## Context

Refactoring gains erode quickly when architectural standards exist only in prose. Future feature work or parallel agent changes can easily reintroduce layer cycles, hardcoded cloud URLs, direct `process.env` reads, unguarded modal dialogs, or legacy CSS token aliases.

## Decision

Enforce core architectural standards automatically in CI via two complementary mechanisms (requiring zero external dependencies):

1. **ESLint (`eslint.config.js`)**:
   - Per-layer `no-restricted-imports` rules enforcing the 7-layer DAG (`types` → `utils` → `lib` → `store` → `hooks` → `components` → `pages`) and keeping `src/components/ui/` decoupled from auth/Graph/Intune adapters.
   - `no-restricted-syntax` preventing direct `process.env.NEXT_PUBLIC_*` reads outside `src/env.js`.
2. **Architecture Contract Tests (`tests/architecture-contracts.test.mjs`)**:
   - Verifies zero file-level circular dependencies and full relative + alias layer compliance across `src/`.
   - Verifies single sources of truth for Global Commercial cloud origins (`commercialCloud.js`), `NEXT_PUBLIC_*` env reads (`src/env.js`), CSS design tokens and `_document.tsx` `theme-color`, `useModalA11y` adoption across all `role="dialog"` components, and `README.md` category count parity.

## Consequences

- Architectural regressions fail `npm run lint` and `npm test` (and GitHub Actions CI) immediately before merge.
- Both human developers and coding agents get instant, specific error messages explaining the violated contract and where to look.
