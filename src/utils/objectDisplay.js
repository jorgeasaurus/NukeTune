/**
 * @typedef {{ id: string, [key: string]: unknown }} DisplayableObject
 */

/**
 * @param {unknown} value
 * @returns {string | undefined} the string when it has non-blank content
 */
function text(value) {
  return typeof value === "string" && value.trim() ? value : undefined;
}

/**
 * Best human-readable name for an object, by category.
 *
 * @param {DisplayableObject} obj
 * @param {string} categoryId
 * @returns {string}
 */
export function getObjectDisplayName(obj, categoryId) {
  const displayName = text(obj.displayName) ?? text(obj.name);
  if (displayName) return displayName;

  const serialNumber = text(obj.serialNumber);

  if (categoryId === "managed-devices") {
    const deviceName = text(obj.deviceName);
    if (deviceName) return deviceName;

    const userPrincipalName = text(obj.userPrincipalName);
    if (serialNumber && userPrincipalName) return `${serialNumber} (${userPrincipalName})`;
    if (serialNumber) return `SN: ${serialNumber}`;
    if (userPrincipalName) return userPrincipalName;
  }

  if (categoryId === "autopilot-devices") {
    const model = text(obj.model);
    const manufacturer = text(obj.manufacturer);
    if (serialNumber && model) return `${serialNumber} (${model})`;
    if (serialNumber && manufacturer) return `${serialNumber} (${manufacturer})`;
    if (serialNumber) return `SN: ${serialNumber}`;
    if (model) return model;
  }

  return `ID: ${obj.id.substring(0, 12)}...`;
}

/**
 * Short Graph type, e.g. "windows10GeneralConfiguration"; "" when unknown.
 *
 * @param {DisplayableObject} obj
 * @returns {string}
 */
export function getObjectType(obj) {
  const type = obj["@odata.type"];
  return typeof type === "string" ? type.replace("#microsoft.graph.", "") : "";
}

/**
 * Secondary metadata line shown beneath an object's display name in previews.
 *
 * @param {DisplayableObject} obj
 * @param {string} categoryId
 * @returns {string | null}
 */
export function getObjectSubtitle(obj, categoryId) {
  if (categoryId === "managed-devices") {
    const parts = [];
    const operatingSystem = text(obj.operatingSystem);
    const osVersion = text(obj.osVersion);
    const userPrincipalName = text(obj.userPrincipalName);

    if (operatingSystem) parts.push(operatingSystem);
    if (osVersion) parts.push(osVersion);
    if (userPrincipalName && !text(obj.deviceName)) parts.push(userPrincipalName);

    return parts.length > 0 ? parts.join(" | ") : null;
  }

  if (categoryId === "autopilot-devices") {
    const manufacturer = text(obj.manufacturer);
    const model = text(obj.model);
    const enrollmentState = text(obj.enrollmentState);

    const parts = [];
    if (manufacturer && model && !text(obj.serialNumber)) {
      parts.push(`${manufacturer} ${model}`);
    } else if (manufacturer && !model) {
      parts.push(manufacturer);
    }
    if (enrollmentState) parts.push(enrollmentState);

    return parts.length > 0 ? parts.join(" | ") : null;
  }

  const description = text(obj.description);
  if (description) {
    return description.length > 60
      ? `${description.substring(0, 60)}...`
      : description;
  }

  return null;
}
