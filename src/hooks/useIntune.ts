import { useCallback } from "react";
import { useNukeTuneStore } from "~/store";
import {
  fetchCategoryObjects,
  deleteCategoryObjects,
} from "~/lib/intune/service";
import type { IntuneCategory } from "~/types/intune";
import {
  buildDeletionPlan,
  type DeletionPlanMode,
} from "~/lib/intune/deletionRun";
import { exportLogToCsv } from "~/utils/csv";
import { downloadFile } from "~/utils/download";
import {
  buildExportFilename,
  buildInventory,
  inventoryToCsv,
  inventoryToJson,
  type InventoryTenant,
} from "~/utils/inventory";

export function useIntune() {
  // Get stable action references from the store
  const beginCategoryLoad = useNukeTuneStore((s) => s.beginCategoryLoad);
  const completeCategoryLoad = useNukeTuneStore((s) => s.completeCategoryLoad);
  const failCategoryLoad = useNukeTuneStore((s) => s.failCategoryLoad);
  const beginDeletionRun = useNukeTuneStore((s) => s.beginDeletionRun);
  const completeDeletionRun = useNukeTuneStore((s) => s.completeDeletionRun);
  const recordDeletionResult = useNukeTuneStore((s) => s.recordDeletionResult);

  const loadCategoryObjects = useCallback(
    async (category: IntuneCategory) => {
      // A fetch that outlives its session (sign-out or account switch resets
      // the store) must not write the previous tenant's objects, error or
      // loading state into the new session.
      const sessionEpoch = useNukeTuneStore.getState().sessionEpoch;
      const sessionActive = () =>
        useNukeTuneStore.getState().sessionEpoch === sessionEpoch;

      // The previous error is kept until the request settles: clearing it up
      // front would drop a category being retried out of the preview's
      // failure list (and its unknown-count warning) while it is in flight.
      beginCategoryLoad(category.id);

      try {
        const objects = await fetchCategoryObjects(category);
        if (sessionActive()) {
          completeCategoryLoad(category.id, objects);
        }
      } catch (error) {
        const message =
          error instanceof Error ? error.message : "Failed to fetch objects";
        if (sessionActive()) failCategoryLoad(category.id, message);
      }
    },
    [beginCategoryLoad, completeCategoryLoad, failCategoryLoad],
  );

  const loadSelectedCategories = useCallback(async () => {
    // Get fresh state when called
    const { categories } = useNukeTuneStore.getState();
    const selected = categories.filter((cat) => cat.selected);
    await Promise.all(selected.map((cat) => loadCategoryObjects(cat.category)));
  }, [loadCategoryObjects]);

  const runDeletion = useCallback(
    async (mode: DeletionPlanMode, dryRun: boolean) => {
      const getState = () => useNukeTuneStore.getState();
      // Reject concurrent runs (e.g. rapid double-clicks before React re-renders).
      if (getState().deletionPhase === "deleting") return;

      // The store is reset when the account changes or signs out. A run that
      // outlives its session must stop issuing deletes and must not write its
      // progress or completion into the next session's state.
      const sessionEpoch = getState().sessionEpoch;
      const sessionActive = () => getState().sessionEpoch === sessionEpoch;
      const plan = buildDeletionPlan(getState().categories, mode);
      if (plan.length === 0) return;

      // Single source of truth: the store atomically rejects re-entry and
      // derives all counts from recordDeletionResult; nothing here does
      // read-modify-write.
      const started = beginDeletionRun(plan, {
        dryRun,
        clearLog: mode === "selected",
      });
      if (!started) return;

      try {
        for (const { categoryId, objectIds } of plan) {
          if (!sessionActive() || getState().shouldCancel) break;

          const catState = getState().categories.find(
            (c) => c.category.id === categoryId,
          );
          if (!catState) continue;

          const ids = new Set(objectIds);
          const objectsToDelete = catState.objects.filter((obj) =>
            ids.has(obj.id),
          );
          await deleteCategoryObjects(catState.category, objectsToDelete, {
            onItemComplete: (entry) => {
              if (sessionActive()) recordDeletionResult(entry);
            },
            shouldContinue: () => sessionActive() && !getState().shouldCancel,
            isPaused: () => getState().isPaused,
            dryRun,
          });
        }
      } finally {
        if (sessionActive()) completeDeletionRun();
      }
    },
    [beginDeletionRun, completeDeletionRun, recordDeletionResult],
  );

  /**
   * Runs the selected objects through the deletion pipeline. With
   * `dryRun`, every step runs except the Graph delete itself.
   */
  const startDeletion = useCallback(
    async (options: { dryRun?: boolean } = {}) => {
      await runDeletion("selected", options.dryRun ?? false);
    },
    [runDeletion],
  );

  /** Re-runs deletion for only the objects that failed in the last run. */
  const retryFailed = useCallback(async () => {
    await runDeletion("failed", useNukeTuneStore.getState().dryRun);
  }, [runDeletion]);

  const exportLog = useCallback(
    (tenant?: Pick<InventoryTenant, "id" | "domain">) => {
      const { deletionLog, dryRun, tenantId, tenantDomain } =
        useNukeTuneStore.getState();
      const csv = exportLogToCsv(deletionLog);
      const filename = buildExportFilename(
        dryRun ? "dry-run-log" : "deletion-log",
        tenant ?? { id: tenantId, domain: tenantDomain },
        new Date(),
        "csv",
      );
      downloadFile(csv, filename, "text/csv;charset=utf-8;");
    },
    [],
  );

  /**
   * Downloads the loaded objects of the selected categories. This is an
   * inventory of list properties, not a restorable backup.
   */
  const exportInventory = useCallback(
    (format: "json" | "csv", tenant: InventoryTenant) => {
      const categories = useNukeTuneStore
        .getState()
        .categories.filter((cat) => cat.selected);
      const now = new Date();
      const filename = buildExportFilename("inventory", tenant, now, format);
      if (format === "json") {
        downloadFile(
          inventoryToJson(
            buildInventory({ categories, tenant, exportedAt: now }),
          ),
          filename,
          "application/json;charset=utf-8;",
        );
      } else {
        downloadFile(
          inventoryToCsv(categories),
          filename,
          "text/csv;charset=utf-8;",
        );
      }
    },
    [],
  );

  return {
    loadCategoryObjects,
    loadSelectedCategories,
    startDeletion,
    retryFailed,
    exportLog,
    exportInventory,
  };
}
