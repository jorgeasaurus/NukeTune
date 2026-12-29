import { INTUNE_CATEGORIES } from "../lib/intune/categories.js";
import { beginRun } from "../lib/intune/deletionRun.js";
import { selectOnly, setObjectSelection } from "../utils/objectSelection.js";

/**
 * Pure multi-field / cross-category state transitions for `useNukeTuneStore`.
 *
 * @typedef {import("../types/intune").CategoryState} CategoryState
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

/** @returns {CategoryState[]} */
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

/** @returns {WorkflowState} */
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
 * @param {readonly CategoryState[]} categories
 * @param {readonly ObjectSelectionTarget[]} targets
 * @param {boolean} selected
 * @returns {CategoryState[]}
 */
export function applyTargetsSelection(categories, targets, selected) {
  const byCategory = groupTargetsByCategory(targets);
  return categories.map((cat) => {
    const objectIds = byCategory.get(cat.category.id);
    return objectIds
      ? { ...cat, objects: setObjectSelection(cat.objects, objectIds, selected) }
      : cat;
  });
}

/**
 * @param {readonly CategoryState[]} categories
 * @param {readonly string[]} categoryIds
 * @param {readonly ObjectSelectionTarget[]} targets
 * @returns {CategoryState[]}
 */
export function applySelectOnlyObjects(categories, categoryIds, targets) {
  const scope = new Set(categoryIds);
  const byCategory = groupTargetsByCategory(targets);
  return categories.map((cat) =>
    scope.has(cat.category.id)
      ? { ...cat, objects: selectOnly(cat.objects, byCategory.get(cat.category.id) ?? []) }
      : cat,
  );
}

/**
 * Transitions the workflow into `"deleting"` when no run is already active.
 * Returns `{}` (no-op) if `state.deletionPhase === "deleting"`, so rapid
 * double-clicks or concurrent triggers cannot reset active counters or logs.
 *
 * @param {WorkflowState} state
 * @param {readonly DeletionPlanEntry[]} plan
 * @param {{ dryRun?: boolean, clearLog?: boolean }} [options]
 * @returns {Partial<WorkflowState>}
 */
export function beginDeletionRunState(state, plan, options) {
  if (state.deletionPhase === "deleting") return {};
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
 *
 * @param {DeletionPhase} currentPhase
 * @returns {Partial<WorkflowState>}
 */
export function resetWorkflowState(currentPhase) {
  return currentPhase === "deleting" ? {} : createInitialWorkflowState();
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
