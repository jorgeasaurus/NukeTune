import { COMMERCIAL_GRAPH_BASE_URL } from "../msal/commercialCloud.js";

/**
 * Pure Microsoft Graph URL and error protocol helpers.
 *
 * @typedef {import("../../types/intune").GraphError} GraphError
 */

/**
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
 * @param {unknown} error
 * @returns {GraphError}
 */
export function parseGraphError(error) {
  const err =
    error && typeof error === "object"
      ? /** @type {Record<string, unknown>} */ (error)
      : null;
  const statusCode = typeof err?.statusCode === "number" ? err.statusCode : 500;

  if (err && typeof err.statusCode === "number" && typeof err.code === "string") {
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

  if (err && typeof err.body === "string" && err.body) {
    try {
      const body = /** @type {{ error?: { code?: string; message?: string } }} */ (
        JSON.parse(err.body)
      );
      if (body.error) {
        return {
          statusCode,
          code: body.error.code ?? "UnknownError",
          message: body.error.message ?? "Unknown error",
        };
      }
    } catch {
      // Ignore unparseable error bodies and fall back below.
    }
  }

  return {
    statusCode,
    code: "UnknownError",
    message: error instanceof Error ? error.message : "An unknown error occurred",
  };
}

/**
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
