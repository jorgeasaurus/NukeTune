import { graphGetAllPages, graphDelete } from "../graph/graphClient";
import { formatGraphError, isGraphNotFoundError } from "../graph/graphProtocol";
import { CancelledError } from "~/utils/batchProcessor";
import { getProtectionReason } from "./protection";
import {
  buildAssignmentEndpoint,
  buildListEndpoint,
  buildObjectEndpoint,
} from "./endpoints";
import type { IntuneObject, IntuneCategory, DeletionLogEntry } from "~/types/intune";
import { runCategoryDeletion, type DeleteObjectOptions } from "./deletionPipeline";

export async function fetchCategoryObjects(
  category: IntuneCategory
): Promise<IntuneObject[]> {
  const objects = await graphGetAllPages<IntuneObject>(
    buildListEndpoint(category.listEndpoint, category.filter, category.select),
    category.useBeta
  );

  return objects.map((obj) => {
    const protectedReason = getProtectionReason(category.id, obj);
    return {
      ...obj,
      _categoryId: category.id,
      _categoryName: category.name,
      ...(protectedReason ? { _protectedReason: protectedReason } : {}),
    };
  });
}

async function deleteIgnoringNotFound(endpoint: string, useBeta: boolean): Promise<"deleted" | "not-found"> {
  try {
    await graphDelete(endpoint, useBeta);
    return "deleted";
  } catch (error) {
    if (isGraphNotFoundError(error)) return "not-found";
    throw error;
  }
}

async function deleteObjectAssignments(
  category: IntuneCategory,
  objectId: string,
  shouldContinue: () => boolean = () => true
): Promise<void> {
  if (!shouldContinue()) throw new CancelledError();
  const base = buildAssignmentEndpoint(category.deleteEndpoint, objectId);
  const assignments = await graphGetAllPages<IntuneObject>(base, category.useBeta);
  for (const assignment of assignments) {
    if (!shouldContinue()) throw new CancelledError();
    await deleteIgnoringNotFound(
      buildAssignmentEndpoint(category.deleteEndpoint, objectId, assignment.id),
      category.useBeta
    );
  }
}

/**
 * Deletes one object (and its assignments first, when the category needs it).
 * A 404 means the object is already gone and is reported as "not-found"
 * rather than thrown.
 */
export async function deleteObject(
  category: IntuneCategory,
  objectId: string,
  options: DeleteObjectOptions = {}
): Promise<"deleted" | "not-found"> {
  const shouldContinue = options.shouldContinue ?? (() => true);
  if (category.deleteAssignmentsFirst) {
    try {
      await deleteObjectAssignments(category, objectId, shouldContinue);
    } catch (error) {
      if (isGraphNotFoundError(error)) return "not-found";
      throw error;
    }
  }
  if (!shouldContinue()) throw new CancelledError();
  return deleteIgnoringNotFound(
    buildObjectEndpoint(category.deleteEndpoint, objectId),
    category.useBeta
  );
}

export interface DeletionOptions {
  onItemComplete?: (entry: DeletionLogEntry) => void;
  shouldContinue?: () => boolean;
  isPaused?: () => boolean;
  /** Run the whole pipeline but replace the Graph delete with a no-op. */
  dryRun?: boolean;
}

export async function deleteCategoryObjects(
  category: IntuneCategory,
  objects: IntuneObject[],
  options: DeletionOptions = {}
): Promise<{ deleted: number; failed: number; skipped: number; cancelled: number }> {
  return runCategoryDeletion(category, objects, {
    ...options,
    deleteObject,
    formatError: formatGraphError,
  });
}
