# ADR-0001: Strict Layered DAG and Pure Testable Domain Modules

- **Status**: Accepted
- **Date**: 2026-12-09

## Context

NukeTune's codebase had a layer-level cycle between `src/lib/` and `src/utils/` (`utils/deletionRun.js` imported `lib/intune/deletionOrder.js` while `lib/intune/deletionPipeline.js` imported `utils/batchProcessor.js` and `lib/intune/service.ts` re-exported `utils/csv.js`). In addition, browser DOM helpers (`downloadFile`, `downloadCsv`, `downloadJson`) lived inside `src/lib/intune/service.ts`, auth error logic lived inside `src/components/ui/`, and tests regex-parsed `src/lib/intune/categories.ts` as raw text because it used TypeScript syntax that `node --test` could not import directly.

## Decision

1. Establish a strict 7-layer DAG (`types`/`env` → `utils` → `lib` → `store` → `hooks` → `components` → `pages`) with zero file-level or layer-level circular dependencies.
2. Place Intune-specific deletion domain modules together in `src/lib/intune/` (`categories.js`, `deletionOrder.js`, `deletionPipeline.js`, `deletionRun.js`, `endpoints.js`, `protection.js`, `service.ts`) and keep `src/utils/` restricted to domain-agnostic or pure object/export/browser helpers that depend only on `src/types/`.
3. Author pure domain modules tested by `node --test` as standard ESM `.js` with full JSDoc types (strictly checked by TypeScript via `checkJs: true`), so tests import authoritative modules directly rather than parsing source text.
4. Enforce layer boundaries automatically via ESLint (`no-restricted-imports`) and `tests/architecture-contracts.test.mjs`.

## Consequences

- Every business concept has one clear module boundary and predictable import direction.
- Agents and engineers can work in parallel across layers without creating cycles or cross-layer leakage.
- Regressions in dependency direction fail CI immediately.
