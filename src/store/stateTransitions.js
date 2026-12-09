import {
  INTUNE_CATEGORIES,
  isSelectableCategory,
} from "../lib/intune/categories.js";
import { beginRun } from "../lib/intune/deletionRun.js";
import {
  selectAllSelectable,
  selectOnly,
  setObjectSelection,
} from "../utils/objectSelection.js";

/**
 * Pure, atomic state-transition functions for `useNukeTuneStore`.
 *
 * Keeping transitions pure lets `node --test` verify every workflow phase
 * guard, selectability rule, and tenant-reset invariant directly.
 *
 * @typedef {import("../types/intune").CategoryState} CategoryState
 * @typedef {import("../types/intune").IntuneObject} IntuneObject
 * @typedef {import("../types/intune").DeletionLogEntry} DeletionLogEntry
 * @typedef {import("../lib/intune/deletionRun.js").DeletionPlanEntry} DeletionPlanEntry
 * @typedef {import("../utils/objectSelection.js").ObjectSelectionTarget} ObjectSelectionTarget
 * @typedef {"idle" | "preview" | "deleting" | "complete"} DeletionPhase
 * @typedef {"idle" | "loading" | "loaded" | "failed"} TenantStatus
 *
 * @typedef {{
 *   categories: CategoryState[],
 *   deletionPhase: DeletionPhase,
 *   isPaused: boolean,
 *   deletionLog: DeletionLogEntry[],
 *   shouldCancel: boolean,
 *   dryRun: boolean,
 * }} WorkflowState
 *
 * @typedef {WorkflowState & {
 *   tenantId: string | null,
 *   tenantName: string | null,
 *   tenantDomain: string | null,
 *   tenantStatus: TenantStatus,
 *   sessionEpoch: number,
 * }} CoreStoreState
 */

/**
 * Creates a fresh initial category list from the authoritative catalogue.
 *
 * @returns {CategoryState[]}
 */
export function createInitialCategories() {
  return INTUNE_CATEGORIES.map((category) => ({
    category,
    selected: false,
    objects: [],
    loading: false,
    loaded: false,
    error: null,
    runTotal: 0,
    deletedCount: 0,
    failedCount: 0,
    skippedCount: 0,
    failedObjectIds: [],
  }));
}

/**
 * Fresh workflow state for initialization and post-deletion / session resets.
 *
 * @returns {WorkflowState}
 */
export function createInitialWorkflowState() {
  return {
    categories: createInitialCategories(),
    deletionPhase: "idle",
    isPaused: false,
    deletionLog: [],
    shouldCancel: false,
    dryRun: false,
  };
}

/**
 * Groups object selection targets by category ID.
 *
 * @param {readonly ObjectSelectionTarget[]} targets
 * @returns {Map<string, string[]>}
 */
function groupTargetsByCategory(targets) {
  /** @type {Map<string, string[]>} */
  const byCategory = new Map();
  for (const target of targets) {
    const ids = byCategory.get(target.categoryId) ?? [];
    ids.push(target.objectId);
    byCategory.set(target.categoryId, ids);
  }
  return byCategory;
}

/**
 * Toggles a single selectable category. Unsupported categories remain unselected.
 *
 * @param {readonly CategoryState[]} categories
 * @param {string} categoryId
 * @returns {CategoryState[]}
 */
export function toggleCategorySelection(categories, categoryId) {
  return categories.map((cat) =>
    cat.category.id === categoryId && isSelectableCategory(cat)
      ? { ...cat, selected: !cat.selected }
      : cat,
  );
}

/**
 * Sets `selected` on the specified selectable categories in a single pass.
 *
 * @param {readonly CategoryState[]} categories
 * @param {readonly string[]} categoryIds
 * @param {boolean} selected
 * @returns {CategoryState[]}
 */
export function setCategoriesSelection(categories, categoryIds, selected) {
  const idSet = new Set(categoryIds);
  return categories.map((cat) =>
    idSet.has(cat.category.id) && isSelectableCategory(cat)
      ? { ...cat, selected }
      : cat,
  );
}

/**
 * Selects every selectable category (never selecting `requiresAppPermissions` ones).
 *
 * @param {readonly CategoryState[]} categories
 * @returns {CategoryState[]}
 */
export function selectAllSelectableCategories(categories) {
  return categories.map((cat) => ({
    ...cat,
    selected: isSelectableCategory(cat),
  }));
}

/**
 * Atomically marks a category load complete: stores selectable objects,
 * marks `loaded: true`, clears `loading` and clears any stale `error`.
 *
 * @param {readonly CategoryState[]} categories
 * @param {string} categoryId
 * @param {readonly IntuneObject[]} objects
 * @returns {CategoryState[]}
 */
export function completeCategoryLoadState(categories, categoryId, objects) {
  return categories.map((cat) =>
    cat.category.id === categoryId
      ? {
          ...cat,
          objects: selectAllSelectable(objects),
          loaded: true,
          loading: false,
          error: null,
        }
      : cat,
  );
}

/**
 * Atomically marks a category load failed: records `error` and clears `loading`.
 *
 * @param {readonly CategoryState[]} categories
 * @param {string} categoryId
 * @param {string} error
 * @returns {CategoryState[]}
 */
export function failCategoryLoadState(categories, categoryId, error) {
  return categories.map((cat) =>
    cat.category.id === categoryId ? { ...cat, error, loading: false } : cat,
  );
}

/**
 * Updates `selected` on targeted objects across categories.
 *
 * @param {readonly CategoryState[]} categories
 * @param {readonly ObjectSelectionTarget[]} targets
 * @param {boolean} selected
 * @returns {CategoryState[]}
 */
export function applyTargetsSelection(categories, targets, selected) {
  const objectIdsByCategory = groupTargetsByCategory(targets);
  return categories.map((cat) => {
    const objectIds = objectIdsByCategory.get(cat.category.id);
    return objectIds
      ? {
          ...cat,
          objects: setObjectSelection(cat.objects, objectIds, selected),
        }
      : cat;
  });
}

/**
 * Selects only `targets` within `categoryIds` and deselects all other objects
 * in those categories.
 *
 * @param {readonly CategoryState[]} categories
 * @param {readonly string[]} categoryIds
 * @param {readonly ObjectSelectionTarget[]} targets
 * @returns {CategoryState[]}
 */
export function applySelectOnlyObjects(categories, categoryIds, targets) {
  const scope = new Set(categoryIds);
  const objectIdsByCategory = groupTargetsByCategory(targets);
  return categories.map((cat) =>
    scope.has(cat.category.id)
      ? {
          ...cat,
          objects: selectOnly(
            cat.objects,
            objectIdsByCategory.get(cat.category.id) ?? [],
          ),
        }
      : cat,
  );
}

/**
 * Opens preview only from `"idle"` or `"preview"` so a running or completed
 * deletion dialog is never hidden underneath the preview.
 *
 * @param {DeletionPhase} currentPhase
 * @returns {Partial<WorkflowState>}
 */
export function openPreviewState(currentPhase) {
  return currentPhase === "idle" || currentPhase === "preview"
    ? { deletionPhase: "preview" }
    : {};
}

/**
 * Closes preview only when currently in `"preview"`; never interrupts an
 * active or completed deletion dialog.
 *
 * @param {DeletionPhase} currentPhase
 * @returns {Partial<WorkflowState>}
 */
export function closePreviewState(currentPhase) {
  return currentPhase === "preview" ? { deletionPhase: "idle" } : {};
}

/**
 * Atomically transitions into a deletion or dry-run execution.
 *
 * @param {WorkflowState} state
 * @param {readonly DeletionPlanEntry[]} plan
 * @param {{ dryRun?: boolean, clearLog?: boolean }} [options]
 * @returns {Partial<WorkflowState>}
 */
export function beginDeletionRunState(state, plan, options) {
  return {
    categories: beginRun(state.categories, plan),
    deletionPhase: "deleting",
    isPaused: false,
    shouldCancel: false,
    dryRun: options?.dryRun ?? false,
    ...(options?.clearLog ? { deletionLog: [] } : {}),
  };
}

/**
 * Marks a running deletion complete. Ignored if not currently deleting.
 *
 * @param {DeletionPhase} currentPhase
 * @returns {Partial<WorkflowState>}
 */
export function completeDeletionRunState(currentPhase) {
  return currentPhase === "deleting" ? { deletionPhase: "complete" } : {};
}

/**
 * Leaves a finished dry run and returns to the unchanged preview.
 * Guarded to `"complete"` so an in-flight dry run can never be orphaned.
 *
 * @param {Pick<WorkflowState, "categories" | "deletionPhase">} state
 * @returns {Partial<WorkflowState>}
 */
export function finishDryRunState(state) {
  if (state.deletionPhase !== "complete") return {};
  return {
    categories: beginRun(state.categories, []),
    deletionPhase: "preview",
    isPaused: false,
    shouldCancel: false,
    dryRun: false,
    deletionLog: [],
  };
}

/**
 * Resets workflow state when no deletion run is actively in flight.
 * To abort an active run across sessions, use `resetTenantSessionState`
 * (which bumps `sessionEpoch`).
 *
 * @param {DeletionPhase} currentPhase
 * @returns {Partial<WorkflowState>}
 */
export function resetWorkflowState(currentPhase) {
  if (currentPhase === "deleting") return {};
  return createInitialWorkflowState();
}

/**
 * Single atomic transition discarding all tenant-scoped state and incrementing
 * `sessionEpoch` to invalidate any in-flight fetches or deletion runs.
 *
 * @param {Pick<CoreStoreState, "sessionEpoch">} current
 * @returns {CoreStoreState}
 */
export function resetTenantSessionState(current) {
  return {
    ...createInitialWorkflowState(),
    tenantId: null,
    tenantName: null,
    tenantDomain: null,
    tenantStatus: "idle",
    sessionEpoch: current.sessionEpoch + 1,
  };
}
