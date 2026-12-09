/**
 * Canonical MSAL auth error classification for sign-in and sign-out flows.
 * Pure module with no browser/MSAL runtime imports so it can be tested
 * directly with `node --test`.
 */

// The user closing the popup is not an error worth reporting back to them.
const CANCELLED_CODES = new Set(["user_cancelled", "user_canceled"]);
const POPUP_BLOCKED_CODES = new Set(["popup_window_error", "empty_window_error"]);

/**
 * Extracts MSAL's `errorCode` from an `AuthError` or compatible error object.
 *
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
 * Turns an error thrown by `signIn()` into a user-facing message, or `null`
 * when the user cancelled the popup.
 *
 * @param {unknown} error
 * @returns {string | null}
 */
export function getSignInErrorMessage(error) {
  const code = getMsalErrorCode(error);
  if (code) {
    if (CANCELLED_CODES.has(code)) return null;
    if (POPUP_BLOCKED_CODES.has(code)) {
      return "The sign-in popup was blocked. Allow popups for this site and try again.";
    }
    if (code === "interaction_in_progress") {
      return "A sign-in is already in progress. Finish or close it, then try again.";
    }
    return "Sign in failed. Please try again.";
  }

  // `signIn()` throws plain Errors with user-facing text (e.g. Global
  // Commercial-only rejection).
  if (error instanceof Error && error.message) return error.message;
  return "Sign in failed. Please try again.";
}

/**
 * Turns an error thrown by `logoutPopup()` into a user-facing message, or
 * `null` when the user cancelled the popup.
 *
 * @param {unknown} error
 * @returns {string | null}
 */
export function getSignOutErrorMessage(error) {
  const code = getMsalErrorCode(error);
  if (code) {
    if (CANCELLED_CODES.has(code)) return null;
    if (POPUP_BLOCKED_CODES.has(code)) {
      return "Sign-out popup was blocked. Allow popups for this site and try again.";
    }
    if (code === "interaction_in_progress") {
      return "A sign-out is already in progress. Finish or close it, then try again.";
    }
  }

  return error instanceof Error && error.message
    ? `Sign-out failed: ${error.message}`
    : "Sign-out failed. Try again.";
}
