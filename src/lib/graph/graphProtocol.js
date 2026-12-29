import { COMMERCIAL_GRAPH_BASE_URL } from "../msal/commercialCloud.js";

/**
 * Pure Microsoft Graph URL and error protocol helpers.
 *
 * @typedef {import("../../types/intune").GraphError} GraphError
 */

export const MAX_GRAPH_PAGES = 1000;

const COMMERCIAL_GRAPH_ORIGIN = new URL(COMMERCIAL_GRAPH_BASE_URL).origin;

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
 * Validates an `@odata.nextLink` pagination URL before sending a Bearer token
 * to it. Enforces an exact origin match against the Global Commercial Graph
 * host, rejects embedded credentials, and requires a leading path slash.
 *
 * @param {unknown} nextLink
 * @returns {string}
 */
export function validateGraphNextLink(nextLink) {
  if (typeof nextLink !== "string" || nextLink.length === 0) {
    throw new Error("Invalid @odata.nextLink: expected a non-empty URL string");
  }
  let parsed;
  try {
    parsed = new URL(nextLink);
  } catch {
    throw new Error("Invalid @odata.nextLink: malformed URL");
  }
  if (
    parsed.origin !== COMMERCIAL_GRAPH_ORIGIN ||
    parsed.username !== "" ||
    parsed.password !== "" ||
    !nextLink.startsWith(`${COMMERCIAL_GRAPH_ORIGIN}/`)
  ) {
    throw new Error(
      `Untrusted @odata.nextLink URL: must target ${COMMERCIAL_GRAPH_ORIGIN}`,
    );
  }
  return nextLink;
}

/**
 * Follows Microsoft Graph `@odata.nextLink` pagination with origin validation
 * and a hard upper bound on page count.
 *
 * @template T
 * @param {(url: string) => Promise<{ value?: T[], "@odata.nextLink"?: unknown }>} fetchPage
 * @param {string} initialUrl
 * @param {{ maxPages?: number }} [options]
 * @returns {Promise<T[]>}
 */
export async function fetchAllGraphPages(fetchPage, initialUrl, options = {}) {
  const maxPages = options.maxPages ?? MAX_GRAPH_PAGES;
  /** @type {T[]} */
  const allItems = [];
  /** @type {string | undefined} */
  let nextUrl = initialUrl;
  let pageCount = 0;

  while (nextUrl) {
    pageCount += 1;
    if (pageCount > maxPages) {
      throw new Error(
        `Graph pagination exceeded maximum page limit (${maxPages})`,
      );
    }
    const response = await fetchPage(nextUrl);
    if (Array.isArray(response?.value)) {
      allItems.push(...response.value);
    }
    const rawNextLink = response?.["@odata.nextLink"];
    nextUrl =
      rawNextLink !== undefined && rawNextLink !== null && rawNextLink !== ""
        ? validateGraphNextLink(rawNextLink)
        : undefined;
  }

  return allItems;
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
