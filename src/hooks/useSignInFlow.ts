import { useState } from "react";
import { useRouter } from "next/router";
import { getSignInErrorMessage } from "~/lib/auth/authErrors";
import { signIn } from "~/lib/auth/authUtils";

/**
 * Shared sign-in orchestration for public entry points (navbar, hero, footer).
 */
export function useSignInFlow() {
  const router = useRouter();
  const [showCloudSelector, setShowCloudSelector] = useState(false);
  const [origin, setOrigin] = useState<string | null>(null);
  const [signInError, setSignInError] = useState<string | null>(null);

  const openSignIn = (nextOrigin?: string) => {
    setOrigin(nextOrigin ?? null);
    setSignInError(null);
    setShowCloudSelector(true);
  };

  const confirmSignIn = async () => {
    setShowCloudSelector(false);
    try {
      await signIn();
      void router.push("/dashboard");
    } catch (error) {
      console.error("Sign in error:", error);
      setSignInError(getSignInErrorMessage(error));
    }
  };

  return {
    showCloudSelector,
    origin,
    signInError,
    openSignIn,
    cancelSignIn: () => setShowCloudSelector(false),
    confirmSignIn,
    dismissError: () => setSignInError(null),
  };
}
