import { Client } from "@microsoft/microsoft-graph-client";
import {
  InteractionRequiredAuthError,
  type AccountInfo,
  type AuthenticationResult,
} from "@azure/msal-browser";
import { msalInstance, loginRequest } from "../msal";
import { getTenantAuthority } from "../msal/commercialCloud";
import { buildGraphUrl } from "./graphProtocol";
import type { GraphListResponse, IntuneObject } from "~/types/intune";

async function getAccessToken(): Promise<string> {
  const account = msalInstance.getActiveAccount();
  if (!account) {
    throw new Error("No active account. Please sign in.");
  }

  try {
    const response = await msalInstance.acquireTokenSilent({
      ...loginRequest,
      account,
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
// of them they must share one popup instead of each opening their own.
let interactiveRequest: Promise<AuthenticationResult> | null = null;

// The popup is locked to the active account, and its result is checked
// against it: a token for another account or tenant must never be used while
// the UI shows, and asks the user to confirm, the active one.
function acquireTokenInteractively(
  account: AccountInfo,
): Promise<AuthenticationResult> {
  interactiveRequest ??= msalInstance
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
      interactiveRequest = null;
    });
  return interactiveRequest;
}

export async function getGraphClient(): Promise<Client> {
  const accessToken = await getAccessToken();

  return Client.init({
    authProvider: (done) => {
      done(null, accessToken);
    },
  });
}

export async function graphGet<T>(
  endpoint: string,
  useBeta = true,
): Promise<T> {
  const client = await getGraphClient();
  return client.api(buildGraphUrl(endpoint, useBeta)).get() as Promise<T>;
}

export async function graphGetAllPages<T extends IntuneObject>(
  endpoint: string,
  useBeta = true,
): Promise<T[]> {
  const allItems: T[] = [];
  const client = await getGraphClient();
  let nextUrl: string | undefined = buildGraphUrl(endpoint, useBeta);

  while (nextUrl) {
    const response = (await client
      .api(nextUrl)
      .get()) as GraphListResponse<T>;
    if (Array.isArray(response.value)) {
      allItems.push(...response.value);
    }
    nextUrl = response["@odata.nextLink"];
  }

  return allItems;
}

export async function graphDelete(
  endpoint: string,
  useBeta = true,
): Promise<void> {
  const client = await getGraphClient();
  await client.api(buildGraphUrl(endpoint, useBeta)).delete();
}
