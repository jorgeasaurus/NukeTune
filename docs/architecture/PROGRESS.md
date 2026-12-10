# Architecture Governance Progress & Task Pool

- **Worktree**: `.worktrees/arch-governance`
- **Branch**: `refactor/architecture-governance`
- **Baseline commit**: `afe9d01` (`67/67` tests passing, `tsc` + `eslint` clean in worktree, `eslint` broken on main when untracked `video/` exists)

## Optimization Task Pool

| Batch | Focus | Status | Commit |
| --- | --- | --- | --- |
| 0 | Architecture map, ADRs, progress tracker, ESLint local/CI parity | Done | `644baba` |
| 1 | SSOT for config (`env.js`), Global Commercial cloud endpoints, auth errors, Graph protocol | Done | `a9d94eb` |
| 2 | Intune domain unification (`categories.js`, `deletionRun.js`), break `lib <-> utils` cycle, download & object display/selection SSOT | Done | `1286883` |
| 3 | Zustand state machine normalization (`deletionPhase` SSOT, atomic transitions, delete dead actions/state) | Done | `d7b79b6` |
| 4 | UI auth flow hook (`useSignInFlow`), auth component cohesion, unified `dangerLevel` tokens, modal a11y, CSS/doc cleanup | Done | `d315106` |
| 5 | Machine-enforceable architecture constraints (ESLint layer rules + `architecture-contracts.test.mjs`) | Done | `53b0d1d` |
| 6 | Independent review remediation, phase-transition hardening, client env bundle fix, full build verification | Done | `413e68f` |
| 7 | Ponytail complexity trim (single-source contract enforcement, leaner store transitions/helpers) | Done | (this commit) |

## Pending Confirmation (Requires Product / Major Architectural Decision)

Items intentionally **not** changed unilaterally during refactoring:

1. **Promote CSP from Report-Only to Enforced** (`next.config.js`): Requires live verification against an Entra ID tenant popup & silent iframe renewal flow.
2. **Next.js App Router Migration**: Current Pages Router setup is small, clean, and fully working; migrating to App Router is a breaking architectural shift with no current product driver.
3. **Removing `CloudEnvironmentSelector` modal**: Explicitly preserved per `tasks/lessons.md` ("Preserve established interaction patterns when narrowing supported options; remove unsupported choices without redesigning the surrounding control unless requested.").
4. **Graph API 429 / Retry-After Backoff**: Adding automatic retry/backoff in `graphClient.ts` changes runtime pacing/semantics of bulk deletion runs; track as a feature decision rather than a refactor.
5. **Remotion `video/` subproject**: Gitignored marketing video project outside the NukeTune web app boundary.

## Completed Rounds Log

- **Batch 0**: Added `docs/architecture/ARCHITECTURE.md`, `PROGRESS.md`, and `ADR-0001`..`ADR-0004`; updated `eslint.config.js` to ignore `video/**` and `.worktrees/**` so local lint matches CI. Verified: `67/67` tests, `eslint`, `tsc`.
- **Batch 1**: Unified Global Commercial cloud origins/authority in `commercialCloud.js` (imported directly by `next.config.js` and `graphClient.ts`); routed `msalConfig.ts` through `~/env` and deleted dead `graphScopes`; reused `clearUnsupportedAccount`; extracted canonical `src/lib/auth/authErrors.js` and `src/lib/graph/graphProtocol.js`; added `tests/graph-auth.test.mjs`. Verified: `71/71` tests, `eslint`, `tsc`.
- **Batch 2**: Converted `categories.ts` → `categories.js` (deleted dead `icon` field and pass-through protection re-exports, co-located `isSelectableCategory`, eliminated regex test parsing); moved `deletionRun.js` into `src/lib/intune/` (breaking the `lib <-> utils` layer cycle); extracted `src/utils/download.ts` out of `service.ts`; unified `isSelectedForDeletion` (fixing `summarizeSelection` protected-object drift), `getObjectDisplayName`/`getObjectSubtitle`, and `buildExportFilename` across logs and inventory. Verified: `73/73` tests, `eslint`, `tsc`.
- **Batch 3**: Made `deletionPhase` (`idle | preview | deleting | complete`) the single workflow state machine (deleted redundant `previewOpen`, phantom `confirming`, dead `userDisplayName`/`setUser`/`initializeCategories`/`addLogEntry`/`clearLog`, and unused `useIntune().getUserInfo`); extracted pure atomic transitions in `src/store/stateTransitions.js`; made `resetTenantSession`, category load completion/failure, section bulk selection, and run startup atomic; enforced `requiresAppPermissions` in store selection; added `tests/store-transitions.test.mjs`. Verified: `79/79` tests, `eslint`, `tsc`.
- **Batch 4**: Extracted `useSignInFlow` hook (deduplicating `index.tsx` and `Navigation.tsx`); moved `SignInErrorAlert` into `src/components/auth/`; reused `SignInButton` inside `CloudEnvironmentSelector`; added `useModalA11y` to `DeletionProgress`; unified risk-tier styles in `src/components/ui/dangerLevel.ts`; eliminated legacy `--danger-red`/`--nuke-orange`/`--nuke-yellow` tokens, 13 dead CSS utility classes, and 3 dead JSX classes; aligned `_document.tsx` `theme-color` with `--void-black` and synced `setup.tsx` + `README.md`. Verified: `79/79` tests, `eslint`, `tsc`.
- **Batch 5**: Added ESLint layer-boundary `no-restricted-imports` and `NEXT_PUBLIC_*` env SSOT rules; added `tests/architecture-contracts.test.mjs` enforcing DAG/cycle freedom, cloud URL SSOT, env SSOT, CSS token hygiene, modal a11y adoption, and README parity; recorded `ADR-0005`. Verified: `86/86` tests, `eslint`, `tsc`.
- **Batch 6 (Independent Review Remediation)**: Fixed critical paused-Escape bug in `DeletionProgress` (`!isComplete` guard) + guarded `closePreviewState`, `completeDeletionRunState`, `finishDryRunState`, `resetWorkflowState` in store; reverted client `~/env` import in `msalConfig.ts` to keep `zod` out of client bundle (-14 kB shared First Load JS) and preserve `SKIP_ENV_VALIDATION=1` browser safety while verifying every `NEXT_PUBLIC_*` key against `src/env.js`; tightened ESLint relative-path globs and comment-safe/dynamic-import scanner in `architecture-contracts.test.mjs`; aligned `exportLog` tenant resolution with `exportInventory`; removed dead `src/components/ui/index.ts`, pass-through `categoryFilter` re-export, and internal-only exports. Verified: `86/86` tests, `eslint`, `tsc`, `SKIP_ENV_VALIDATION=1 next build` (5/5 static pages).
- **Batch 7 (Ponytail Trim)**: Deleted 143 lines of duplicated layer-glob ESLint rules (leaving `architecture-contracts.test.mjs` as single source of truth), inlined 10 single-caller 1–5 line store wrappers back into `store/index.ts`, deduplicated `authErrors.js` MSAL code mapping, simplified `parseGraphError`, trimmed `dangerLevel.ts`, `useSignInFlow.ts`, `download.ts`, and `architecture-contracts.test.mjs` (`fs.readdirSync(..., { recursive: true })` + ordered `LAYERS`). Verified: `84/84` tests, `eslint`, `tsc`, `SKIP_ENV_VALIDATION=1 next build`.
