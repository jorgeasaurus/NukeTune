# ADR-0003: Single-Source Workflow State Machine and Atomic Store Transitions

- **Status**: Accepted
- **Date**: 2026-12-09

## Context

`src/store/index.ts` held redundant and dead state alongside non-atomic multi-step mutations:
- `previewOpen` duplicated `deletionPhase !== "idle"`, allowing impossible combinations.
- `"confirming"` in `DeletionPhase` was set and immediately overwritten to `"deleting"` in the same tick, never rendering.
- `userDisplayName` was written to the store but never read (MSAL's active account is the real source of truth).
- `resetTenantSession()`, `loadCategoryObjects()`, and section bulk toggles issued multiple sequential store updates, exposing intermediate states and multiplying React re-renders.
- `selectAllCategories()` ignored `requiresAppPermissions`, contradicting UI filtering.

## Decision

1. Make `deletionPhase` (`"idle" | "preview" | "deleting" | "complete"`) the single source of truth for the deletion workflow modal state machine; remove `previewOpen` and `"confirming"`.
2. Keep user account identity exclusively in MSAL (`useActiveAccount()`); store only tenant organization lookup metadata and Intune operation state in Zustand.
3. Perform composite state transitions (`resetTenantSession`, `completeCategoryLoad`, `failCategoryLoad`, `setCategoriesSelected`, `beginDeletionRun`) atomically in a single `set`/`setState` call.
4. Enforce category selectability (`isSelectableCategory`) and object selectability (`isSelectableObject` / `isSelectedForDeletion`) at the store boundary as well as in UI helpers.

## Consequences

- Impossible workflow states become unrepresentable.
- Bulk category loads and tenant resets emit a fraction of the store notifications with zero torn intermediate states.
