import { create } from "zustand";
import { devtools } from "zustand/middleware";
import { useShallow } from "zustand/react/shallow";
import type {
  CategoryState,
  DeletionLogEntry,
  IntuneObject,
} from "~/types/intune";
import {
  isSelectedForDeletion,
  selectAllSelectable,
  toggleObjectSelection as toggleSelection,
  type ObjectSelectionTarget,
} from "~/utils/objectSelection";
import {
  applyDeletionEntry,
  computeDeletionStats,
  type DeletionPlanEntry,
} from "~/lib/intune/deletionRun";
import {
  applySelectOnlyObjects,
  applyTargetsSelection,
  beginDeletionRunState,
  createInitialWorkflowState,
  finishDryRunState,
  resetTenantSessionState,
  resetWorkflowState,
  type DeletionPhase,
  type TenantStatus,
} from "./stateTransitions";

export type { DeletionPhase, TenantStatus };

interface NukeTuneState {
  // Tenant organization metadata (active user identity lives in MSAL)
  tenantId: string | null;
  tenantName: string | null;
  tenantDomain: string | null;
  tenantStatus: TenantStatus;

  // Categories & deletion workflow state
  categories: CategoryState[];
  deletionPhase: DeletionPhase;
  isPaused: boolean;
  deletionLog: DeletionLogEntry[];
  shouldCancel: boolean;
  /** The current/last run is a simulation: no Graph writes. */
  dryRun: boolean;
  // Bumped whenever tenant-scoped state is reset. In-flight fetches and
  // running deletions capture it at start and stop as soon as it changes.
  sessionEpoch: number;

  // Actions
  setTenantInfo: (info: {
    tenantId: string | null;
    tenantName: string | null;
    tenantDomain: string | null;
    tenantStatus: TenantStatus;
  }) => void;
  toggleCategory: (categoryId: string) => void;
  setCategoriesSelected: (categoryIds: string[], selected: boolean) => void;
  selectAllCategories: () => void;
  deselectAllCategories: () => void;
  beginCategoryLoad: (categoryId: string) => void;
  completeCategoryLoad: (categoryId: string, objects: IntuneObject[]) => void;
  failCategoryLoad: (categoryId: string, error: string) => void;
  toggleObjectSelection: (categoryId: string, objectId: string) => void;
  setObjectSelection: (
    targets: ObjectSelectionTarget[],
    selected: boolean,
  ) => void;
  selectOnlyObjects: (
    categoryIds: string[],
    targets: ObjectSelectionTarget[],
  ) => void;
  beginDeletionRun: (
    plan: DeletionPlanEntry[],
    options?: { dryRun?: boolean; clearLog?: boolean },
  ) => boolean;
  completeDeletionRun: () => void;
  finishDryRun: () => void;
  recordDeletionResult: (entry: DeletionLogEntry) => void;
  openPreview: () => void;
  closePreview: () => void;
  pauseDeletion: () => void;
  resumeDeletion: () => void;
  cancelDeletion: () => void;
  reset: () => void;
}

export const useNukeTuneStore = create<NukeTuneState>()(
  devtools(
    (set) => ({
      tenantId: null,
      tenantName: null,
      tenantDomain: null,
      tenantStatus: "idle",
      ...createInitialWorkflowState(),
      sessionEpoch: 0,

      setTenantInfo: (info) => set(info),

      toggleCategory: (categoryId) =>
        set((state) => ({
          categories: state.categories.map((cat) =>
            cat.category.id === categoryId
              ? { ...cat, selected: !cat.selected }
              : cat,
          ),
        })),

      setCategoriesSelected: (categoryIds, selected) => {
        const idSet = new Set(categoryIds);
        set((state) => ({
          categories: state.categories.map((cat) =>
            idSet.has(cat.category.id) ? { ...cat, selected } : cat,
          ),
        }));
      },

      selectAllCategories: () =>
        set((state) => ({
          categories: state.categories.map((cat) => ({
            ...cat,
            selected: true,
          })),
        })),

      deselectAllCategories: () =>
        set((state) => ({
          categories: state.categories.map((cat) => ({
            ...cat,
            selected: false,
          })),
        })),

      beginCategoryLoad: (categoryId) =>
        set((state) => ({
          categories: state.categories.map((cat) =>
            cat.category.id === categoryId ? { ...cat, loading: true } : cat,
          ),
        })),

      completeCategoryLoad: (categoryId, objects) =>
        set((state) => ({
          categories: state.categories.map((cat) =>
            cat.category.id === categoryId
              ? {
                  ...cat,
                  objects: selectAllSelectable(objects),
                  loaded: true,
                  loading: false,
                  error: null,
                }
              : cat,
          ),
        })),

      failCategoryLoad: (categoryId, error) =>
        set((state) => ({
          categories: state.categories.map((cat) =>
            cat.category.id === categoryId
              ? { ...cat, error, loading: false }
              : cat,
          ),
        })),

      toggleObjectSelection: (categoryId, objectId) =>
        set((state) => ({
          categories: state.categories.map((cat) =>
            cat.category.id === categoryId
              ? { ...cat, objects: toggleSelection(cat.objects, objectId) }
              : cat,
          ),
        })),

      setObjectSelection: (targets, selected) =>
        set((state) => ({
          categories: applyTargetsSelection(
            state.categories,
            targets,
            selected,
          ),
        })),

      selectOnlyObjects: (categoryIds, targets) =>
        set((state) => ({
          categories: applySelectOnlyObjects(
            state.categories,
            categoryIds,
            targets,
          ),
        })),

      beginDeletionRun: (plan, options) => {
        let started = false;
        set((state) => {
          const next = beginDeletionRunState(state, plan, options);
          if (next.deletionPhase === "deleting") {
            started = true;
          }
          return next;
        });
        return started;
      },

      completeDeletionRun: () =>
        set((state) =>
          state.deletionPhase === "deleting"
            ? { deletionPhase: "complete" }
            : {},
        ),

      finishDryRun: () => set((state) => finishDryRunState(state)),

      recordDeletionResult: (entry) =>
        set((state) => ({
          categories: state.categories.map((cat) =>
            applyDeletionEntry(cat, entry),
          ),
          deletionLog: [...state.deletionLog, entry],
        })),

      openPreview: () =>
        set((state) =>
          state.deletionPhase === "idle" || state.deletionPhase === "preview"
            ? { deletionPhase: "preview" }
            : {},
        ),

      closePreview: () =>
        set((state) =>
          state.deletionPhase === "preview" ? { deletionPhase: "idle" } : {},
        ),

      pauseDeletion: () => set({ isPaused: true }),

      resumeDeletion: () => set({ isPaused: false }),

      cancelDeletion: () => set({ shouldCancel: true, isPaused: false }),

      reset: () => set((state) => resetWorkflowState(state.deletionPhase)),
    }),
    { name: "NukeTuneStore" },
  ),
);

/**
 * Atomically discard everything scoped to the signed-in tenant: selections,
 * fetched objects, deletion state and tenant identity, while bumping
 * `sessionEpoch` so any in-flight operations stop immediately.
 */
export function resetTenantSession() {
  useNukeTuneStore.setState((current) => resetTenantSessionState(current));
}

export const useSelectedCategories = () =>
  useNukeTuneStore(
    useShallow((state) => state.categories.filter((cat) => cat.selected)),
  );

export const useTotalObjectCount = () =>
  useNukeTuneStore((state) =>
    state.categories
      .filter((cat) => cat.selected)
      .reduce(
        (sum, cat) => sum + cat.objects.filter(isSelectedForDeletion).length,
        0,
      ),
  );

export const useDeletionStats = () =>
  useNukeTuneStore(
    useShallow((state) => computeDeletionStats(state.categories)),
  );
