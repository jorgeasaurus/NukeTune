# ADR-0005: Machine-Enforceable Architecture Constraints

- **Status**: Accepted
- **Date**: 2026-12-09

## Context

Refactoring gains erode quickly when architectural standards exist only in prose. Future feature work or parallel agent changes can easily reintroduce layer cycles, hardcoded cloud URLs, direct `process.env` reads, unguarded modal dialogs, or legacy CSS token aliases. Duplicating the same rules across ESLint glob lists and contract tests also adds maintenance noise.

## Decision

Enforce all architectural standards from a single authoritative suite — `tests/architecture-contracts.test.mjs` — run by `npm test` and CI (zero extra dependencies):

- Strict 7-layer DAG compliance (`types` → `utils` → `env` → `lib` → `store` → `hooks` → `components` → `styles` → `pages`), `components/ui` isolation from `lib/`, and zero file-level circular dependencies (resolving aliases, relative paths, and dynamic `import()`).
- Single source of truth for Global Commercial cloud origins (`commercialCloud.js`).
- Single source of truth for `NEXT_PUBLIC_*` reads (every key declared in `src/env.js`, client reads isolated to `src/lib/msal/msalConfig.ts`).
- CSS token hygiene (no legacy `--danger-red`/`--nuke-orange`/`--nuke-yellow` aliases or dead classes; `_document.tsx` `theme-color` matches `--void-black`).
- `useModalA11y` adoption across every `role="dialog"` component and `README.md` category count parity with `INTUNE_CATEGORIES`.

## Consequences

- Architectural regressions fail `npm test` and CI immediately from one single source of truth.
- `eslint.config.js` stays lean and focused on TypeScript/React lint rules without duplicating layer glob matrices.
