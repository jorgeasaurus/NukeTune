import { graphGetAllPages, graphDelete } from "../graph/graphClient";
import { formatGraphError } from "../graph/graphProtocol";
import { getProtectionReason } from "./protection";
import { buildListEndpoint } from "./endpoints";
import type { IntuneObject, IntuneCategory, DeletionLogEntry } from "~/types/intune";
import {
  deleteObjectWithDeps,
  runCategoryDeletion,
  type DeleteObjectOptions,
} from "./deletionPipeline";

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
  return deleteObjectWithDeps(category, objectId, {
    listEndpoints: (endpoint, useBeta) =>
      graphGetAllPages<IntuneObject>(endpoint, useBeta),
    deleteEndpoint: graphDelete,
    shouldContinue: options.shouldContinue,
  });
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
