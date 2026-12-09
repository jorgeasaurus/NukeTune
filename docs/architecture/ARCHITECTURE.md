# NukeTune Architecture Map

> Authoritative map of NukeTune's domain, layered module structure, state ownership, and production constraints. Maintained alongside refactoring batches.

## 1. Product & Production Constraints

- **Product**: Client-side bulk deletion tool for Microsoft Intune tenants (Global Commercial cloud only).
- **Runtime**: Next.js 15 (Pages Router), React 19, TypeScript 5.8 (`strict: true`, `checkJs: true`), Tailwind CSS 4, Zustand 5, MSAL Browser 4 / React 3, Microsoft Graph JS Client 3.
- **Zero-Backend Constraint**: All authentication and Graph API calls execute directly in the browser via MSAL (`sessionStorage` cache) and delegated Microsoft Graph scopes. No user credentials or tenant data touch a backend server.
- **Test Runner Constraint**: `npm test` runs `node --test tests/*.test.mjs` directly on Node 22 without a TypeScript transpiler. Pure domain logic modules are authored as ESM `.js` with full JSDoc types (typechecked by `tsc` via `checkJs: true`) so Node's native test runner imports and tests them directly.
- **UI Interaction Constraint** (see `tasks/lessons.md`): Preserve established interaction patterns (e.g., `CloudEnvironmentSelector` modal before sign-in) even when supported options are narrowed to Global Commercial only.
- **Safety Invariants**:
  - Protected objects (built-ins, default enrollment configs, default scope tag, default branding profile, on-prem synced Entra groups, system-managed name patterns) are tagged at fetch time, locked in UI, unselectable in store, and re-verified immediately before deletion.
  - Deletion always executes in dependency order (`DELETION_ORDER`), independent of display order.
  - Dry run diverges from real deletion at exactly one seam (`resolveDeleteFn`) and leaves fetched objects/selections untouched.
  - Session epoch invalidation prevents in-flight fetches or deletions from leaking across sign-out or tenant/account switches.

## 2. Target Layered Architecture (Strict DAG)

```text
Layer 6: src/pages/       Next.js route entrypoints (_, /, /setup, /dashboard, /404)
            │
Layer 5: src/components/  React UI & feature components (auth, categories, dashboard, deletion, layout, preview, ui)
            │
Layer 4: src/hooks/       React orchestration & browser hooks (useIntune, useTenantIdentity, useSignInFlow, useModalA11y, useBeforeUnloadGuard)
            │
Layer 3: src/store/       Zustand application state & atomic transitions (tenant org metadata, categories, workflow phase, deletion log)
            │
Layer 2: src/lib/         Domain rules & external service adapters
            │               ├── msal/    (Global Commercial cloud endpoints, MSAL config, singleton instance, navigation client)
            │               ├── auth/    (interactive sign-in, canonical MSAL auth error formatting)
            │               ├── graph/   (Graph client, protocol/error helpers, organization lookup, tenant identity rules)
            │               └── intune/  (category catalog, deletion order, protection rules, endpoints, deletion pipeline, deletion run accounting, Graph service)
            │
Layer 1: src/utils/       Stateless generic & presentation utilities (batchProcessor, csv, download, inventory, objectDisplay, objectSelection, pagination, quickFilters)
            │
Layer 0: src/types/, src/env.js  Shared TypeScript domain contracts & validated environment config
```

**Dependency Rule**: Every layer may only import from layers strictly below it (or peer files within the same layer). Zero circular dependencies at both file and layer level.

## 3. State Ownership Map

| Domain State | Authoritative Owner | Scope | Notes |
| --- | --- | --- | --- |
| Active MSAL account (`homeAccountId`, `tenantId`, `username`, `name`) | MSAL `PublicClientApplication` (`msalInstance`), mirrored via `useActiveAccount()` | Browser session (`sessionStorage`) | Single source of truth for signed-in user identity; never duplicated in Zustand. |
| Verified tenant organization metadata (`tenantId`, `tenantName`, `tenantDomain`, `tenantStatus`) | `useNukeTuneStore` (populated by `TenantSessionSync`) | Active tenant session | Atomically cleared on sign-out or `(homeAccountId, tenantId)` change. |
| Tenant session invalidation counter (`sessionEpoch`) | `useNukeTuneStore` | App lifetime | Incremented atomically by `resetTenantSession()` to cancel in-flight async work. |
| Category selection, fetched objects, per-category loading/error & run counters | `useNukeTuneStore` (`categories[]`) | Active tenant session | Pure accounting logic lives in `src/lib/intune/deletionRun.js` and `src/utils/objectSelection.js`. |
| Workflow phase (`idle` → `preview` → `deleting` → `complete`), pause/cancel, `dryRun`, `deletionLog` | `useNukeTuneStore` | Active tenant session | Single state machine; no parallel `previewOpen` boolean or phantom `confirming` phase. |
| Ephemeral UI controls (search query, quick filters, table page, collapsed severity sections, typed confirmation input, cloud selector modal) | Local React component / hook state | Component mount | Scoped strictly to UI presentation; never hoisted to global store. |

## 4. Baseline Entropy Audit (Pre-Refactor Snapshot at `afe9d01`)

### Layer & Module Boundary Violations
1. **`lib <-> utils` layer cycle**: `src/utils/deletionRun.js` imports `src/lib/intune/deletionOrder.js` while `src/lib/intune/deletionPipeline.js` imports `src/utils/batchProcessor.js` and `src/lib/intune/service.ts` re-exports `src/utils/csv.js`.
2. **Browser DOM downloads inside Graph service**: `downloadFile`, `downloadCsv`, `downloadJson` live inside `src/lib/intune/service.ts`.
3. **Auth error logic in `components/ui/`**: `SignInErrorAlert.tsx` imports `@azure/msal-browser` and lives in `src/components/ui/` while `SignOutButton.tsx` in `src/components/auth/` duplicates MSAL error code handling.
4. **Catalogue regex-parsing hack**: `tests/categories.test.mjs` and `tests/deletion-engine.test.mjs` regex-parse `src/lib/intune/categories.ts` as raw text.

### Duplicate & Drifting Implementations
1. Microsoft cloud URLs hardcoded in `next.config.js` vs `src/lib/msal/commercialCloud.js`.
2. `clearUnsupportedAccount` duplicated in `src/lib/auth/authUtils.ts` and `src/lib/msal/msalInstance.ts`.
3. Graph URL assembly duplicated 3× and pagination fetch duplicated 2× in `src/lib/graph/graphClient.ts`.
4. `isSelectedForDeletion` duplicated 5× and missing `isSelectableObject` check in `src/components/categories/categoryFilter.js`.
5. Object display naming split between `src/utils/objectDisplay.js` (`getObjectDisplayName`), `src/lib/intune/deletionPipeline.js` (missing device/serial fallbacks), and `PreviewTable.tsx` (`getObjectSubtitle`).
6. Sign-in flow + `CloudEnvironmentSelector` orchestration duplicated in `src/pages/index.tsx` and `src/components/ui/Navigation.tsx`.
7. Microsoft 4-color button + SVG duplicated in `SignInButton.tsx` and `CloudEnvironmentSelector.tsx`.
8. Danger-level visual tokens duplicated across `CategoryCard.tsx`, `CategorySelector.tsx`, `PreviewTable.tsx`.
9. Export filename generation duplicated between `buildExportFilename` (`inventory.js`) and `useIntune.ts` (`exportLog`).
10. Env vars defined in `src/env.js` but read directly via `process.env` in `msalConfig.ts`.
11. `DeletionProgress` modal missing `useModalA11y` (only 2 of 3 modals use it).

### Dead Code, Non-Atomic State & Token Drift
1. Unused store state/actions: `userDisplayName`, `setUser`, `initializeCategories`, `addLogEntry`, redundant `previewOpen`, phantom `"confirming"` phase.
2. Non-atomic store writes: `resetTenantSession()` (4 updates), `loadCategoryObjects()` (3 updates per category), `handleSetSection()` (N updates in loop), `startDeletion()` (2 updates).
3. `selectAllCategories()` ignores `requiresAppPermissions` unlike `CategorySelector`.
4. Unused exports/fields: `graphScopes`, `useIntune().getUserInfo` (and its `useMsal` import), `categories.ts` re-exports of `protection.js`, `IntuneCategory.icon` (39 dead fields).
5. CSS drift: `--danger-red` and `--nuke-orange` aliased to amber `#f59e0b`; 13 unused utility classes in `globals.css`; 3 dead class names in JSX (`stagger-children`, `terminal-prompt`, `cursor-blink`); `_document.tsx` `theme-color` (`#0a0a0c`) drifted from `--void-black` (`#080a0f`).
6. Tooling/doc drift: `eslint.config.js` doesn't ignore untracked `video/`; `README.md` lists 28 categories instead of 39; `README.md` and `setup.tsx` still say "Type `DELETE` to confirm".
