import { type AppType } from "next/app";
import { useRouter } from "next/router";
import { useEffect, useState, useRef } from "react";
import { MsalProvider } from "@azure/msal-react";
import { Inter, JetBrains_Mono, Space_Grotesk } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import {
  msalInstance,
  initializeMsal,
  CustomNavigationClient,
} from "~/lib/msal";
import { TenantSessionSync } from "~/components/auth/TenantSessionSync";

import "~/styles/globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
});

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-space-grotesk",
});

const MyApp: AppType = ({ Component, pageProps }) => {
  const router = useRouter();
  const [isInitialized, setIsInitialized] = useState(false);
  const [initError, setInitError] = useState<string | null>(null);
  const initStarted = useRef(false);

  useEffect(() => {
    if (initStarted.current) return;
    initStarted.current = true;

    const init = async () => {
      try {
        const navigationClient = new CustomNavigationClient(router);
        msalInstance.setNavigationClient(navigationClient);
        await initializeMsal();
        setIsInitialized(true);
      } catch (error) {
        console.error("Failed to initialize authentication", error);
        setInitError(
          error instanceof Error && error.message
            ? error.message
            : "Unknown error while initializing authentication.",
        );
      }
    };
    void init();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fontVars = `${inter.variable} ${jetbrainsMono.variable} ${spaceGrotesk.variable} font-sans`;

  if (initError !== null) {
    return (
      <div className={fontVars}>
        <div className="flex min-h-screen items-center justify-center bg-[var(--void-black)] p-4">
          <div
            className="console-panel w-full max-w-lg rounded-2xl p-8"
            role="alert"
          >
            <div className="mb-2 flex items-center gap-2">
              <span className="status-dot status-dot-danger" />
              <span className="font-mono text-xs font-medium tracking-wider text-[var(--text-dim)] uppercase">
                Initialization Failed
              </span>
            </div>
            <h1 className="font-display text-xl font-semibold text-white">
              NukeTune could not start sign-in
            </h1>
            <p className="mt-2 text-sm text-[var(--text-dim)]">
              Check that the app registration client ID is configured and that
              this browser allows session storage for this site.
            </p>
            <pre className="mt-4 overflow-auto rounded-lg border border-[var(--console-border)] bg-black/40 p-3 font-mono text-xs break-words whitespace-pre-wrap text-[var(--critical-red)]">
              {initError}
            </pre>
            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="btn-terminal text-xs"
              >
                Reload
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!isInitialized) {
    return (
      <div className={fontVars}>
        <div className="flex min-h-screen items-center justify-center bg-[var(--void-black)] px-4">
          <div className="console-panel rounded-2xl px-8 py-7 text-center">
            <div className="mx-auto mb-4 h-8 w-8 animate-spin rounded-full border-2 border-white/15 border-t-[var(--nuke-orange)]" />
            <p className="text-sm font-medium text-white">
              Initializing NukeTune
            </p>
            <p className="mt-1 font-mono text-xs text-[var(--text-muted)]">
              Preparing Microsoft authentication...
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <MsalProvider instance={msalInstance}>
      <div className={fontVars}>
        <TenantSessionSync />
        <Component {...pageProps} />
        <Analytics />
      </div>
    </MsalProvider>
  );
};

export default MyApp;
