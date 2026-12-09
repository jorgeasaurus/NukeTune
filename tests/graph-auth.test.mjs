import assert from "node:assert/strict";
import test from "node:test";

import {
  getSignInErrorMessage,
  getSignOutErrorMessage,
} from "../src/lib/auth/authErrors.js";
import {
  buildGraphUrl,
  formatGraphError,
  isGraphNotFoundError,
  parseGraphError,
} from "../src/lib/graph/graphProtocol.js";
import { getTenantAuthority } from "../src/lib/msal/commercialCloud.js";

test("getTenantAuthority pins valid tenant GUIDs to Global Commercial and rejects invalid values", () => {
  const guid = "11111111-2222-3333-4444-555555555555";
  assert.equal(
    getTenantAuthority(guid),
    `https://login.microsoftonline.com/${guid}`,
  );
  assert.equal(
    getTenantAuthority(`  ${guid.toUpperCase()}  `),
    `https://login.microsoftonline.com/${guid.toUpperCase()}`,
  );
  assert.equal(getTenantAuthority("common"), undefined);
  assert.equal(getTenantAuthority("not-a-guid"), undefined);
  assert.equal(getTenantAuthority(""), undefined);
  assert.equal(getTenantAuthority(null), undefined);
  assert.equal(getTenantAuthority(undefined), undefined);
});

test("auth error messages suppress both cancellation spellings and explain popup/in-progress errors", () => {
  assert.equal(getSignInErrorMessage({ errorCode: "user_cancelled" }), null);
  assert.equal(getSignInErrorMessage({ errorCode: "user_canceled" }), null);
  assert.equal(getSignOutErrorMessage({ errorCode: "user_cancelled" }), null);
  assert.equal(getSignOutErrorMessage({ errorCode: "user_canceled" }), null);

  assert.match(
    getSignInErrorMessage({ errorCode: "popup_window_error" }) ?? "",
    /sign-in popup was blocked/i,
  );
  assert.match(
    getSignInErrorMessage({ errorCode: "empty_window_error" }) ?? "",
    /sign-in popup was blocked/i,
  );
  assert.match(
    getSignOutErrorMessage({ errorCode: "popup_window_error" }) ?? "",
    /sign-out popup was blocked/i,
  );
  assert.match(
    getSignInErrorMessage({ errorCode: "interaction_in_progress" }) ?? "",
    /already in progress/i,
  );
  assert.match(
    getSignOutErrorMessage({ errorCode: "interaction_in_progress" }) ?? "",
    /already in progress/i,
  );
  assert.equal(
    getSignInErrorMessage({ errorCode: "server_error" }),
    "Sign in failed. Please try again.",
  );
  assert.equal(
    getSignInErrorMessage(new Error("Global Commercial tenants only")),
    "Global Commercial tenants only",
  );
  assert.equal(
    getSignOutErrorMessage(new Error("network down")),
    "Sign-out failed: network down",
  );
  assert.equal(getSignOutErrorMessage("raw"), "Sign-out failed. Try again.");
});

test("buildGraphUrl resolves beta and v1.0 endpoints with normalized leading slash", () => {
  assert.equal(
    buildGraphUrl("/deviceManagement/managedDevices", false),
    "https://graph.microsoft.com/v1.0/deviceManagement/managedDevices",
  );
  assert.equal(
    buildGraphUrl("deviceManagement/intents", true),
    "https://graph.microsoft.com/beta/deviceManagement/intents",
  );
  assert.equal(
    buildGraphUrl("/deviceManagement/intents"),
    "https://graph.microsoft.com/beta/deviceManagement/intents",
  );
});

test("parseGraphError, formatGraphError and isGraphNotFoundError handle SDK, JSON body and generic errors", () => {
  const sdkError = {
    statusCode: 403,
    code: "Authorization_RequestDenied",
    message: "Insufficient privileges",
    requestId: "req-1",
  };
  assert.deepEqual(parseGraphError(sdkError), sdkError);
  assert.equal(
    formatGraphError(sdkError),
    "Authorization_RequestDenied: Insufficient privileges",
  );
  assert.equal(isGraphNotFoundError(sdkError), false);

  const bodyError = {
    statusCode: 404,
    body: JSON.stringify({
      error: { code: "ResourceNotFound", message: "Object not found" },
    }),
  };
  assert.deepEqual(parseGraphError(bodyError), {
    statusCode: 404,
    code: "ResourceNotFound",
    message: "Object not found",
  });
  assert.equal(isGraphNotFoundError(bodyError), true);
  assert.equal(formatGraphError(bodyError), "ResourceNotFound: Object not found");

  const generic = new Error("Socket hang up");
  assert.deepEqual(parseGraphError(generic), {
    statusCode: 500,
    code: "UnknownError",
    message: "Socket hang up",
  });
  assert.equal(formatGraphError(generic), "Socket hang up");
  assert.equal(formatGraphError("bad"), "An unknown error occurred");
});
