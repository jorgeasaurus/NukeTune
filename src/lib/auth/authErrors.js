/**
 * Canonical MSAL auth error classification for sign-in and sign-out flows.
 * Pure module with no browser/MSAL runtime imports so it can be tested
 * directly with `node --test`.
 */

const CANCELLED_CODES = new Set(["user_cancelled", "user_canceled"]);
const POPUP_BLOCKED_CODES = new Set(["popup_window_error", "empty_window_error"]);

/**
 * @param {unknown} error
 * @returns {string | null}
 */
function getMsalErrorCode(error) {
  if (!error || typeof error !== "object" || !("errorCode" in error)) {
    return null;
  }
  const code = /** @type {{ errorCode?: unknown }} */ (error).errorCode;
  return typeof code === "string" && code.length > 0 ? code : null;
}

/**
 * Maps known MSAL interactive error codes shared by sign-in and sign-out.
 * Returns `undefined` when the code is not a recognized interactive code.
 *
 * @param {string} code
 * @param {"sign-in" | "sign-out"} action
 * @returns {string | null | undefined}
 */
function formatMsalCode(code, action) {
  if (CANCELLED_CODES.has(code)) return null;
  if (POPUP_BLOCKED_CODES.has(code)) {
    return action === "sign-in"
      ? "The sign-in popup was blocked. Allow popups for this site and try again."
      : "Sign-out popup was blocked. Allow popups for this site and try again.";
  }
  if (code === "interaction_in_progress") {
    return `A ${action} is already in progress. Finish or close it, then try again.`;
  }
  return undefined;
}

/**
 * @param {unknown} error
 * @returns {string | null}
 */
export function getSignInErrorMessage(error) {
  const code = getMsalErrorCode(error);
  if (code) {
    const mapped = formatMsalCode(code, "sign-in");
    return mapped !== undefined ? mapped : "Sign in failed. Please try again.";
  }
  if (error instanceof Error && error.message) return error.message;
  return "Sign in failed. Please try again.";
}

/**
 * @param {unknown} error
 * @returns {string | null}
 */
export function getSignOutErrorMessage(error) {
  const code = getMsalErrorCode(error);
  if (code) {
    const mapped = formatMsalCode(code, "sign-out");
    if (mapped !== undefined) return mapped;
  }
  return error instanceof Error && error.message
    ? `Sign-out failed: ${error.message}`
    : "Sign-out failed. Try again.";
}
