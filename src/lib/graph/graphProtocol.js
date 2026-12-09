import { COMMERCIAL_GRAPH_BASE_URL } from "../msal/commercialCloud.js";

/**
 * Pure Microsoft Graph URL and error protocol helpers.
 *
 * @typedef {import("../../types/intune").GraphError} GraphError
 */

/**
 * Builds an absolute Global Commercial Graph URL for a relative endpoint path.
 *
 * @param {string} endpoint
 * @param {boolean} [useBeta=true]
 * @returns {string}
 */
export function buildGraphUrl(endpoint, useBeta = true) {
  const version = useBeta ? "beta" : "v1.0";
  const path = endpoint.startsWith("/") ? endpoint : `/${endpoint}`;
  return `${COMMERCIAL_GRAPH_BASE_URL}/${version}${path}`;
}

/**
 * Normalizes any thrown error (Graph SDK error, JSON body error, or generic
 * Error/unknown) into a structured `GraphError`.
 *
 * @param {unknown} error
 * @returns {GraphError}
 */
export function parseGraphError(error) {
  if (error && typeof error === "object") {
    const err = /** @type {Record<string, unknown>} */ (error);

    if (typeof err.statusCode === "number" && typeof err.code === "string") {
      return {
        statusCode: err.statusCode,
        code: err.code,
        message:
          typeof err.message === "string" && err.message
            ? err.message
            : "Unknown error",
        requestId: typeof err.requestId === "string" ? err.requestId : undefined,
      };
    }

    if (typeof err.body === "string" && err.body) {
      try {
        const body = /** @type {{ error?: { code?: string; message?: string } }} */ (
          JSON.parse(err.body)
        );
        if (body.error) {
          return {
            statusCode: typeof err.statusCode === "number" ? err.statusCode : 500,
            code: body.error.code ?? "UnknownError",
            message: body.error.message ?? "Unknown error",
          };
        }
      } catch {
        // Ignore unparseable error bodies and fall back below.
      }
    }
  }

  const statusCode =
    error &&
    typeof error === "object" &&
    typeof /** @type {{ statusCode?: unknown }} */ (error).statusCode === "number"
      ? /** @type {{ statusCode: number }} */ (error).statusCode
      : 500;

  return {
    statusCode,
    code: "UnknownError",
    message: error instanceof Error ? error.message : "An unknown error occurred",
  };
}

/**
 * Formats a Graph error into a concise single-line log/UI string.
 *
 * @param {unknown} error
 * @returns {string}
 */
export function formatGraphError(error) {
  const graphError = parseGraphError(error);
  return graphError.code && graphError.code !== "UnknownError"
    ? `${graphError.code}: ${graphError.message}`
    : graphError.message;
}

/**
 * @param {unknown} error
 * @returns {boolean}
 */
export function isGraphNotFoundError(error) {
  return parseGraphError(error).statusCode === 404;
}
