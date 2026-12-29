import { getProtectionReason } from "./protection.js";
import {
  buildAssignmentEndpoint,
  buildObjectEndpoint,
} from "./endpoints.js";
import { isGraphNotFoundError } from "../graph/graphProtocol.js";
import { processBatch, CancelledError } from "../../utils/batchProcessor.js";
import { getObjectDisplayName } from "../../utils/objectDisplay.js";

/**
 * The per-category deletion pipeline: protection re-check, batching,
 * pause/cancel and log entries. The Graph-specific parts (the delete call and
 * error formatting) are injected so this module stays pure and testable.
 *
 * @typedef {import("../../types/intune").IntuneCategory} IntuneCategory
 * @typedef {import("../../types/intune").IntuneObject} IntuneObject
 * @typedef {import("../../types/intune").DeletionLogEntry} DeletionLogEntry
 * @typedef {"deleted" | "not-found" | "simulated"} DeleteOutcome
 * @typedef {{ shouldContinue?: () => boolean }} DeleteObjectOptions
 * @typedef {(category: IntuneCategory, objectId: string, options?: DeleteObjectOptions) => Promise<DeleteOutcome>} DeleteObjectFn
 *
 * @typedef {{
 *   listEndpoints: (endpoint: string, useBeta: boolean) => Promise<IntuneObject[]>,
 *   deleteEndpoint: (endpoint: string, useBeta: boolean) => Promise<void>,
 *   shouldContinue?: () => boolean,
 * }} DeleteSingleObjectDeps
 *
 * @typedef {{
 *   deleteObject: DeleteObjectFn,
 *   dryRun?: boolean,
 *   formatError?: (error: unknown) => string,
 *   onItemComplete?: (entry: DeletionLogEntry) => void,
 *   shouldContinue?: () => boolean,
 *   isPaused?: () => boolean,
 *   batchSize?: number,
 *   delayBetweenItems?: number,
 *   pausePollInterval?: number,
 * }} PipelineOptions
 *
 * @typedef {{ deleted: number, failed: number, skipped: number, cancelled: number }} PipelineResult
 */

export const DRY_RUN_MESSAGE = "Dry run — not deleted";

/**
 * Deletes a single Graph endpoint, converting HTTP 404 into `"not-found"`.
 *
 * @param {(endpoint: string, useBeta: boolean) => Promise<void>} deleteEndpoint
 * @param {string} endpoint
 * @param {boolean} useBeta
 * @returns {Promise<"deleted" | "not-found">}
 */
async function deleteIgnoringNotFound(deleteEndpoint, endpoint, useBeta) {
  try {
    await deleteEndpoint(endpoint, useBeta);
    return "deleted";
  } catch (error) {
    if (isGraphNotFoundError(error)) return "not-found";
    throw error;
  }
}

/**
 * Deletes one object (and its assignments first, when `deleteAssignmentsFirst`
 * is set), percent-encoding all dynamic path segments and honouring
 * `shouldContinue()`.
 *
 * If cancellation happens before any assignment is removed, throws
 * `CancelledError` so the item is counted as cancelled with no log noise.
 * If one or more assignments were already removed before cancellation, throws
 * an Error describing the partial removal so the deletion log and CSV export
 * record the mutation and the object stays retryable.
 *
 * @param {IntuneCategory} category
 * @param {string} objectId
 * @param {DeleteSingleObjectDeps} deps
 * @returns {Promise<"deleted" | "not-found">}
 */
export async function deleteObjectWithDeps(category, objectId, deps) {
  const shouldContinue = deps.shouldContinue ?? (() => true);
  let removedAssignments = 0;
  let totalAssignments = 0;

  if (category.deleteAssignmentsFirst) {
    if (!shouldContinue()) throw new CancelledError();
    const base = buildAssignmentEndpoint(category.deleteEndpoint, objectId);
    /** @type {IntuneObject[]} */
    let assignments;
    try {
      assignments = await deps.listEndpoints(base, category.useBeta);
    } catch (error) {
      if (isGraphNotFoundError(error)) return "not-found";
      throw error;
    }

    totalAssignments = assignments.length;
    for (const assignment of assignments) {
      if (!shouldContinue()) {
        if (removedAssignments > 0) {
          throw new Error(
            `Cancelled after removing ${removedAssignments} of ${totalAssignments} assignment${totalAssignments === 1 ? "" : "s"}; object was not deleted`,
          );
        }
        throw new CancelledError();
      }
      const outcome = await deleteIgnoringNotFound(
        deps.deleteEndpoint,
        buildAssignmentEndpoint(category.deleteEndpoint, objectId, assignment.id),
        category.useBeta,
      );
      if (outcome === "deleted") {
        removedAssignments += 1;
      }
    }
  }

  if (!shouldContinue()) {
    if (removedAssignments > 0) {
      throw new Error(
        `Cancelled after removing ${removedAssignments} of ${totalAssignments} assignment${totalAssignments === 1 ? "" : "s"}; object was not deleted`,
      );
    }
    throw new CancelledError();
  }

  return deleteIgnoringNotFound(
    deps.deleteEndpoint,
    buildObjectEndpoint(category.deleteEndpoint, objectId),
    category.useBeta,
  );
}

/**
 * Stand-in for the delete call during a dry run. It makes no Graph request.
 *
 * @type {DeleteObjectFn}
 */
export async function simulateDelete() {
  return "simulated";
}

/**
 * The single place where a dry run diverges from a real run: the delete call
 * is swapped for a no-op. Everything around it is identical.
 *
 * @param {DeleteObjectFn} deleteObject
 * @param {boolean} dryRun
 * @returns {DeleteObjectFn}
 */
export function resolveDeleteFn(deleteObject, dryRun) {
  return dryRun ? simulateDelete : deleteObject;
}

/**
 * @param {unknown} error
 * @returns {string}
 */
function defaultFormatError(error) {
  return error instanceof Error ? error.message : String(error);
}

/**
 * @param {IntuneCategory} category
 * @param {readonly IntuneObject[]} objects
 * @param {PipelineOptions} options
 * @returns {Promise<PipelineResult>}
 */
export async function runCategoryDeletion(category, objects, options) {
  const {
    dryRun = false,
    formatError = defaultFormatError,
    onItemComplete,
    shouldContinue = () => true,
    isPaused = () => false,
    batchSize = 3,
    delayBetweenItems = 300,
    pausePollInterval = 500,
  } = options;
  const remove = resolveDeleteFn(options.deleteObject, dryRun);

  let deleted = 0;
  let failed = 0;
  let skipped = 0;

  /**
   * @param {IntuneObject} obj
   * @param {DeletionLogEntry["status"]} status
   * @param {string} [message]
   * @returns {DeletionLogEntry}
   */
  const entry = (obj, status, message) => ({
    timestamp: new Date(),
    categoryId: category.id,
    categoryName: category.name,
    objectId: obj.id,
    objectName: getObjectDisplayName(obj, category.id),
    status,
    ...(message ? { message } : {}),
    ...(dryRun ? { dryRun: true } : {}),
  });

  // Defence in depth: protected objects should never be selected, but
  // re-check right before deleting.
  const deletable = objects.filter((obj) => {
    const reason = obj._protectedReason ?? getProtectionReason(category.id, obj);
    if (reason) {
      skipped++;
      onItemComplete?.(entry(obj, "skipped", `Protected: ${reason}`));
      return false;
    }
    return true;
  });

  /** @type {Map<string, DeleteOutcome>} */
  const outcomes = new Map();

  const result = await processBatch(
    deletable,
    async (obj) => {
      while (isPaused()) {
        await new Promise((resolve) => setTimeout(resolve, pausePollInterval));
        if (!shouldContinue()) throw new CancelledError();
      }

      if (!shouldContinue()) throw new CancelledError();

      outcomes.set(obj.id, await remove(category, obj.id, { shouldContinue }));
    },
    {
      batchSize,
      delayBetweenItems,
      shouldContinue,
      onItemComplete: (obj, success, error) => {
        if (success) {
          deleted++;
          const outcome = outcomes.get(obj.id);
          const message =
            outcome === "simulated"
              ? DRY_RUN_MESSAGE
              : outcome === "not-found"
                ? "Already removed (404)"
                : undefined;
          onItemComplete?.(entry(obj, "success", message));
        } else {
          failed++;
          onItemComplete?.(entry(obj, "error", formatError(error)));
        }
      },
    },
  );

  return { deleted, failed, skipped, cancelled: result.cancelled.length };
}
