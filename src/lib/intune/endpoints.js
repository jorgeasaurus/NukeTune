/**
 * Builds a Graph list path with optional OData `$filter` and `$select`.
 *
 * The Graph JS client splits the query string on `&` and `=` and does not
 * encode values itself, so query values are percent-encoded here. Encoded
 * values contain neither `&` nor `=`, so they survive that parsing intact.
 *
 * @param {string} endpoint e.g. "/deviceAppManagement/mobileApps"
 * @param {string | undefined} [filter] raw OData filter expression
 * @param {string | undefined} [select] comma-separated OData $select properties
 * @returns {string}
 */
export function buildListEndpoint(endpoint, filter, select) {
  /** @type {string[]} */
  const params = [];
  if (filter) params.push(`$filter=${encodeURIComponent(filter)}`);
  if (select) {
    const fields = select
      .split(",")
      .map((field) => field.trim())
      .filter(Boolean)
      .map((field) => encodeURIComponent(field));
    if (fields.length > 0) {
      params.push(`$select=${fields.join(",")}`);
    }
  }
  if (params.length === 0) return endpoint;
  const separator = endpoint.includes("?") ? "&" : "?";
  return `${endpoint}${separator}${params.join("&")}`;
}

/**
 * Builds a single-object Graph path with the object id percent-encoded.
 *
 * @param {string} baseEndpoint e.g. "/deviceManagement/managedDevices"
 * @param {string} objectId
 * @returns {string}
 */
export function buildObjectEndpoint(baseEndpoint, objectId) {
  return `${baseEndpoint}/${encodeURIComponent(objectId)}`;
}

/**
 * Builds an object's assignments collection or single-assignment Graph path
 * with every dynamic path segment percent-encoded.
 *
 * @param {string} baseEndpoint e.g. "/deviceManagement/windowsAutopilotDeploymentProfiles"
 * @param {string} objectId
 * @param {string} [assignmentId]
 * @returns {string}
 */
export function buildAssignmentEndpoint(baseEndpoint, objectId, assignmentId) {
  const base = `${buildObjectEndpoint(baseEndpoint, objectId)}/assignments`;
  return assignmentId !== undefined
    ? `${base}/${encodeURIComponent(assignmentId)}`
    : base;
}
