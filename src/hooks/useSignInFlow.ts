import { useCallback, useState } from "react";
import { useRouter } from "next/router";
import { getSignInErrorMessage } from "~/lib/auth/authErrors";
import { signIn } from "~/lib/auth/authUtils";

/**
 * Shared sign-in orchestration for every public entry point (navbar, hero,
 * footer): opens the Global Commercial confirmation modal, triggers MSAL
 * popup sign-in, navigates to `/dashboard`, and maps failures via the
 * canonical auth error classifier.
 */
export function useSignInFlow<TOrigin extends string = string>() {
  const router = useRouter();
  const [showCloudSelector, setShowCloudSelector] = useState(false);
  const [origin, setOrigin] = useState<TOrigin | null>(null);
  const [signInError, setSignInError] = useState<string | null>(null);

  const openSignIn = useCallback((nextOrigin?: TOrigin) => {
    setOrigin(nextOrigin ?? null);
    setSignInError(null);
    setShowCloudSelector(true);
  }, []);

  const cancelSignIn = useCallback(() => {
    setShowCloudSelector(false);
  }, []);

  const dismissError = useCallback(() => {
    setSignInError(null);
  }, []);

  const confirmSignIn = useCallback(async () => {
    setShowCloudSelector(false);
    try {
      await signIn();
      void router.push("/dashboard");
    } catch (error) {
      console.error("Sign in error:", error);
      setSignInError(getSignInErrorMessage(error));
    }
  }, [router]);

  return {
    showCloudSelector,
    origin,
    signInError,
    openSignIn,
    cancelSignIn,
    confirmSignIn,
    dismissError,
  };
}
