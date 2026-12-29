import { Client } from "@microsoft/microsoft-graph-client";
import {
  InteractionRequiredAuthError,
  type AccountInfo,
  type AuthenticationResult,
} from "@azure/msal-browser";
import { msalInstance, loginRequest } from "../msal";
import {
  getTenantAuthority,
  resolveSilentRedirectUri,
} from "../msal/commercialCloud";
import { buildGraphUrl, fetchAllGraphPages } from "./graphProtocol";
import { getTenantSessionKey } from "./tenantIdentity";
import type { GraphListResponse, IntuneObject } from "~/types/intune";

async function getAccessToken(): Promise<string> {
  const account = msalInstance.getActiveAccount();
  if (!account) {
    throw new Error("No active account. Please sign in.");
  }

  const silentRedirectUri = resolveSilentRedirectUri(
    typeof window !== "undefined" ? window.location.origin : undefined,
  );

  try {
    const response = await msalInstance.acquireTokenSilent({
      ...loginRequest,
      account,
      ...(silentRedirectUri ? { redirectUri: silentRedirectUri } : {}),
    });
    return response.accessToken;
  } catch (error) {
    // Only an interaction-required failure can be fixed by a popup; anything
    // else (network, config) should surface as-is.
    if (!(error instanceof InteractionRequiredAuthError)) {
      throw error;
    }
    const response = await acquireTokenInteractively(account);
    return response.accessToken;
  }
}

// Several Graph requests run concurrently; when the silent call fails for all
// of them they share one popup per active account/tenant instead of each
// opening their own or sharing across sessions.
const interactiveRequests = new Map<string, Promise<AuthenticationResult>>();

// The popup is locked to the active account, and its result is checked
// against it: a token for another account or tenant must never be used while
// the UI shows, and asks the user to confirm, the active one.
function acquireTokenInteractively(
  account: AccountInfo,
): Promise<AuthenticationResult> {
  const key =
    getTenantSessionKey(account) ??
    `${account.homeAccountId.toLowerCase()}|${account.tenantId.toLowerCase()}`;
  const existing = interactiveRequests.get(key);
  if (existing) return existing;

  const request = msalInstance
    .acquireTokenPopup({
      ...loginRequest,
      account,
      authority: getTenantAuthority(account.tenantId),
    })
    .then((response) => {
      const received = response.account;
      if (
        received.homeAccountId !== account.homeAccountId ||
        received.tenantId !== account.tenantId
      ) {
        throw new Error(
          "Signed in with a different account or tenant than the active session. Sign out and sign in again to switch.",
        );
      }
      return response;
    })
    .finally(() => {
      if (interactiveRequests.get(key) === request) {
        interactiveRequests.delete(key);
      }
    });

  interactiveRequests.set(key, request);
  return request;
}

function getGraphClient(): Client {
  return Client.init({
    authProvider: (done) => {
      getAccessToken()
        .then((accessToken) => done(null, accessToken))
        .catch((error: unknown) => done(error, null));
    },
  });
}

export async function graphGet<T>(
  endpoint: string,
  useBeta = true,
): Promise<T> {
  const client = getGraphClient();
  return client.api(buildGraphUrl(endpoint, useBeta)).get() as Promise<T>;
}

export async function graphGetAllPages<T extends IntuneObject>(
  endpoint: string,
  useBeta = true,
): Promise<T[]> {
  const client = getGraphClient();
  return fetchAllGraphPages<T>(
    (url) => client.api(url).get() as Promise<GraphListResponse<T>>,
    buildGraphUrl(endpoint, useBeta),
  );
}

export async function graphDelete(
  endpoint: string,
  useBeta = true,
): Promise<void> {
  const client = getGraphClient();
  await client.api(buildGraphUrl(endpoint, useBeta)).delete();
}
