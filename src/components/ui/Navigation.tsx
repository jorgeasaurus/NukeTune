import Link from "next/link";
import Image from "next/image";
import { useIsAuthenticated } from "@azure/msal-react";
import { useRouter } from "next/router";
import { useState } from "react";
import { SignInButton, CloudEnvironmentSelector } from "~/components/auth";
import { getSignInErrorMessage } from "~/lib/auth/authErrors";
import { signIn } from "~/lib/auth/authUtils";
import { SignInErrorAlert } from "./SignInErrorAlert";

const navLinks = [
  { href: "/#features", label: "Features" },
  { href: "/#how-it-works", label: "Process" },
  { href: "/#faq", label: "FAQ" },
  { href: "/setup", label: "Setup" },
];

const navLinkClass =
  "rounded-full px-3.5 py-1.5 text-sm font-medium text-[var(--text-dim)] transition-colors duration-150 hover:bg-white/10 hover:text-white";

export function Navigation() {
  const isAuthenticated = useIsAuthenticated();
  const router = useRouter();
  const [showCloudSelector, setShowCloudSelector] = useState(false);
  const [signInError, setSignInError] = useState<string | null>(null);

  async function handleSignIn() {
    setShowCloudSelector(false);
    try {
      await signIn();
      void router.push("/dashboard");
    } catch (error) {
      console.error("Sign in error:", error);
      setSignInError(getSignInErrorMessage(error));
    }
  }

  return (
    <>
      <div className="fixed top-4 left-1/2 z-50 w-full max-w-4xl -translate-x-1/2 px-4">
        <nav
          aria-label="Main"
          className="nav-console flex flex-wrap items-center justify-between rounded-2xl px-4 py-2.5 sm:px-5 md:rounded-full"
        >
          {/* Logo and Brand */}
          <Link
            href="/"
            className="group flex items-center gap-2.5 transition-opacity hover:opacity-90"
          >
            <Image
              src="/logo.png"
              alt=""
              width={32}
              height={32}
              className="h-8 w-8 rounded-full"
            />
            <div>
              <span className="font-display text-base font-bold tracking-tight text-white">
                NUKE
              </span>
              <span className="font-display text-base font-bold tracking-tight text-[var(--brand-amber)]">
                TUNE
              </span>
            </div>
          </Link>

          {/* Navigation Links */}
          <div className="hidden items-center gap-1 md:flex">
            {navLinks.map((link) => (
              <Link key={link.href} href={link.href} className={navLinkClass}>
                {link.label}
              </Link>
            ))}
          </div>

          {/* CTA Button */}
          <div className="flex items-center gap-2">
            {isAuthenticated ? (
              <Link
                href="/dashboard"
                className="btn-primary rounded-full px-4 py-2 text-xs sm:text-sm"
              >
                Control Panel
              </Link>
            ) : (
              <SignInButton
                onClick={() => {
                  setSignInError(null);
                  setShowCloudSelector(true);
                }}
                className="rounded-full px-4 py-2 text-xs sm:text-sm"
              />
            )}
          </div>

          {/* Below md the links get their own row instead of disappearing. */}
          <div className="mt-2 flex w-full justify-between border-t border-[var(--console-border)] pt-2 md:hidden">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="rounded-md px-2 py-2.5 text-[11px] font-medium tracking-wider text-[var(--text-dim)] uppercase transition-colors hover:bg-white/5 hover:text-white"
              >
                {link.label}
              </Link>
            ))}
          </div>
        </nav>
        {signInError && (
          // Opaque backing so the alert stays readable over page content.
          <div className="nav-console mt-2 rounded-lg">
            <SignInErrorAlert
              message={signInError}
              onDismiss={() => setSignInError(null)}
            />
          </div>
        )}
      </div>

      <CloudEnvironmentSelector
        open={showCloudSelector}
        onContinue={() => void handleSignIn()}
        onCancel={() => setShowCloudSelector(false)}
      />
    </>
  );
}
