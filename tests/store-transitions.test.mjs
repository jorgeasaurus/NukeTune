import assert from "node:assert/strict";
import test from "node:test";

import {
  applySelectOnlyObjects,
  applyTargetsSelection,
  beginDeletionRunState,
  closePreviewState,
  completeCategoryLoadState,
  completeDeletionRunState,
  createInitialCategories,
  createInitialWorkflowState,
  failCategoryLoadState,
  finishDryRunState,
  openPreviewState,
  resetTenantSessionState,
  resetWorkflowState,
  selectAllSelectableCategories,
  setCategoriesSelection,
  toggleCategorySelection,
} from "../src/store/stateTransitions.js";

function sampleCategories() {
  return [
    {
      category: {
        id: "cat-a",
        name: "Category A",
        description: "",
        dangerLevel: "high",
        listEndpoint: "/a",
        deleteEndpoint: "/a",
        useBeta: true,
      },
      selected: false,
      objects: [
        { id: "a1", selected: true },
        { id: "a2", selected: false },
        { id: "ap", selected: false, _protectedReason: "Built-in" },
      ],
      loading: true,
      loaded: false,
      error: "stale error",
      runTotal: 0,
      deletedCount: 0,
      failedCount: 0,
      skippedCount: 0,
      failedObjectIds: [],
    },
    {
      category: {
        id: "cat-disabled",
        name: "Disabled Category",
        description: "",
        dangerLevel: "low",
        listEndpoint: "/d",
        deleteEndpoint: "/d",
        useBeta: true,
        requiresAppPermissions: true,
      },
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
    },
  ];
}

test("createInitialCategories creates fresh independent state for every catalogue category", () => {
  const first = createInitialCategories();
  const second = createInitialCategories();
  assert.ok(first.length >= 39);
  assert.notEqual(first, second);
  assert.notEqual(first[0], second[0]);
  assert.ok(first.every((c) => !c.selected && !c.loaded && !c.loading && c.error === null));
});

test("category selection helpers enforce requiresAppPermissions at the store boundary", () => {
  const cats = sampleCategories();

  const toggledDisabled = toggleCategorySelection(cats, "cat-disabled");
  assert.equal(toggledDisabled[1].selected, false);

  const toggledEnabled = toggleCategorySelection(cats, "cat-a");
  assert.equal(toggledEnabled[0].selected, true);

  const allSelected = selectAllSelectableCategories(cats);
  assert.equal(allSelected[0].selected, true);
  assert.equal(allSelected[1].selected, false);

  const batch = setCategoriesSelection(cats, ["cat-a", "cat-disabled"], true);
  assert.equal(batch[0].selected, true);
  assert.equal(batch[1].selected, false);
});

test("completeCategoryLoadState and failCategoryLoadState update loading, loaded and error atomically", () => {
  const cats = sampleCategories();

  const completed = completeCategoryLoadState(cats, "cat-a", [
    { id: "x1" },
    { id: "x2", _protectedReason: "Default" },
  ]);
  assert.equal(completed[0].loading, false);
  assert.equal(completed[0].loaded, true);
  assert.equal(completed[0].error, null);
  assert.deepEqual(
    completed[0].objects.map((o) => [o.id, o.selected]),
    [
      ["x1", true],
      ["x2", false],
    ],
  );

  const failed = failCategoryLoadState(cats, "cat-a", "Forbidden");
  assert.equal(failed[0].loading, false);
  assert.equal(failed[0].error, "Forbidden");
});

test("target selection and selectOnly apply across categories while keeping protected objects unselected", () => {
  const cats = sampleCategories();
  const updated = applyTargetsSelection(
    cats,
    [
      { categoryId: "cat-a", objectId: "a2" },
      { categoryId: "cat-a", objectId: "ap" },
    ],
    true,
  );
  assert.deepEqual(
    updated[0].objects.map((o) => [o.id, o.selected]),
    [
      ["a1", true],
      ["a2", true],
      ["ap", false],
    ],
  );

  const only = applySelectOnlyObjects(
    updated,
    ["cat-a"],
    [
      { categoryId: "cat-a", objectId: "a2" },
      { categoryId: "cat-a", objectId: "ap" },
    ],
  );
  assert.deepEqual(
    only[0].objects.map((o) => [o.id, o.selected]),
    [
      ["a1", false],
      ["a2", true],
      ["ap", false],
    ],
  );
});

test("workflow phase guards prevent reopening preview mid-run and finishDryRun restores preview without losing objects", () => {
  assert.deepEqual(openPreviewState("idle"), { deletionPhase: "preview" });
  assert.deepEqual(openPreviewState("preview"), { deletionPhase: "preview" });
  assert.deepEqual(openPreviewState("deleting"), {});
  assert.deepEqual(openPreviewState("complete"), {});

  const initial = {
    ...createInitialWorkflowState(),
    categories: sampleCategories(),
    deletionLog: [
      {
        timestamp: new Date(0),
        categoryId: "cat-a",
        categoryName: "Category A",
        objectId: "old",
        objectName: "Old",
        status: /** @type {const} */ ("success"),
      },
    ],
  };

  const started = beginDeletionRunState(
    initial,
    [{ categoryId: "cat-a", objectIds: ["a1"] }],
    { dryRun: true, clearLog: true },
  );
  assert.equal(started.deletionPhase, "deleting");
  assert.equal(started.dryRun, true);
  assert.deepEqual(started.deletionLog, []);
  assert.equal(started.categories?.[0]?.runTotal, 1);

  const retryStarted = beginDeletionRunState(
    initial,
    [{ categoryId: "cat-a", objectIds: ["a1"] }],
    { dryRun: false, clearLog: false },
  );
  assert.equal("deletionLog" in retryStarted, false);

  const afterDryRun = finishDryRunState({
    categories: started.categories ?? [],
    deletionPhase: "complete",
  });
  assert.equal(afterDryRun.deletionPhase, "preview");
  assert.equal(afterDryRun.dryRun, false);
  assert.deepEqual(afterDryRun.deletionLog, []);
  assert.equal(afterDryRun.categories?.[0]?.runTotal, 0);
  assert.equal(afterDryRun.categories?.[0]?.objects.length, 3);

  // Active deleting runs cannot be dismissed, closed, or unpaused without
  // explicit cancellation or resetTenantSessionState (which bumps sessionEpoch).
  assert.deepEqual(
    finishDryRunState({
      categories: started.categories ?? [],
      deletionPhase: "deleting",
    }),
    {},
  );
  assert.deepEqual(closePreviewState("deleting"), {});
  assert.deepEqual(closePreviewState("complete"), {});
  assert.deepEqual(closePreviewState("preview"), { deletionPhase: "idle" });
  assert.deepEqual(completeDeletionRunState("deleting"), {
    deletionPhase: "complete",
  });
  assert.deepEqual(completeDeletionRunState("idle"), {});
  assert.deepEqual(resetWorkflowState("deleting"), {});
  assert.equal(resetWorkflowState("complete").deletionPhase, "idle");
});

test("resetTenantSessionState atomically clears tenant metadata, resets workflow and bumps sessionEpoch", () => {
  const next = resetTenantSessionState({ sessionEpoch: 4 });
  assert.equal(next.sessionEpoch, 5);
  assert.equal(next.tenantId, null);
  assert.equal(next.tenantName, null);
  assert.equal(next.tenantDomain, null);
  assert.equal(next.tenantStatus, "idle");
  assert.equal(next.deletionPhase, "idle");
  assert.equal(next.isPaused, false);
  assert.equal(next.shouldCancel, false);
  assert.equal(next.dryRun, false);
  assert.deepEqual(next.deletionLog, []);
  assert.ok(next.categories.length >= 39);
});
