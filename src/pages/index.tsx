import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/router";
import { useIsAuthenticated } from "@azure/msal-react";
import { useState } from "react";
import { SignInButton, CloudEnvironmentSelector } from "~/components/auth";
import { GradientBackground } from "~/components/ui/GradientBackground";
import { Navigation } from "~/components/ui/Navigation";
import { PageTitle } from "~/components/ui/PageMeta";
import { SignInErrorAlert } from "~/components/ui/SignInErrorAlert";
import { getSignInErrorMessage } from "~/lib/auth/authErrors";
import { signIn } from "~/lib/auth/authUtils";
import { INTUNE_CATEGORIES } from "~/lib/intune/categories";

type SignInOrigin = "hero" | "footer";

export default function Home() {
  const isAuthenticated = useIsAuthenticated();
  const router = useRouter();
  const [showCloudSelector, setShowCloudSelector] = useState(false);
  // Which CTA started sign-in, so a failure is shown next to that button.
  const [signInOrigin, setSignInOrigin] = useState<SignInOrigin>("hero");
  const [signInError, setSignInError] = useState<string | null>(null);

  const handleSignInClick = (origin: SignInOrigin) => {
    setSignInOrigin(origin);
    setSignInError(null);
    setShowCloudSelector(true);
  };

  const handleCloudContinue = async () => {
    setShowCloudSelector(false);
    try {
      await signIn();
      void router.push("/dashboard");
    } catch (error) {
      console.error("Sign in error:", error);
      setSignInError(getSignInErrorMessage(error));
    }
  };

  const renderSignInError = (origin: SignInOrigin) =>
    signInError && signInOrigin === origin ? (
      <SignInErrorAlert
        message={signInError}
        onDismiss={() => setSignInError(null)}
        className="mx-auto mt-4 max-w-lg"
      />
    ) : null;

  return (
    <>
      <PageTitle route="/" />

      <div className="relative min-h-screen bg-[var(--void-black)]">
        <GradientBackground />

        <div className="relative z-10">
          <Navigation />

          <main>
            {/* Hero Section */}
            <section className="container mx-auto px-4 pt-44 pb-12 md:pt-36">
              <div className="console-panel mx-auto max-w-5xl px-6 py-12 text-center sm:px-12 sm:py-16">
                <div className="mx-auto max-w-3xl space-y-6">
                  {/* System Status */}
                  <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border-amber)] bg-[var(--brand-amber-bg)] px-3.5 py-1.5">
                    <span
                      aria-hidden="true"
                      className="h-2 w-2 shrink-0 rounded-full bg-[var(--brand-amber)]"
                    />
                    <span className="text-xs font-medium text-[var(--brand-amber-text)]">
                      Global Commercial Intune · Client-side MSAL ·
                      Preview-first
                    </span>
                  </div>

                  {/* Title */}
                  <h1 className="font-display text-4xl leading-[1.08] font-bold tracking-tight text-white sm:text-6xl">
                    Reset your Microsoft{" "}
                    <span className="text-[var(--brand-amber)]">
                      Intune tenant
                    </span>{" "}
                    with precision.
                  </h1>

                  <p className="mx-auto max-w-2xl text-base leading-7 text-[var(--text-dim)] sm:text-lg">
                    Bulk-remove devices, applications, configuration profiles,
                    and scripts across {INTUNE_CATEGORIES.length} Intune
                    categories — with live object preview, dry-run mode, and
                    exportable audit logs.
                  </p>

                  {/* CTA Buttons */}
                  <div className="flex flex-col justify-center gap-3 pt-2 sm:flex-row">
                    {isAuthenticated ? (
                      <Link
                        href="/dashboard"
                        className="btn-primary px-7 py-3.5 text-base"
                      >
                        Open Control Panel
                      </Link>
                    ) : (
                      <SignInButton
                        onClick={() => handleSignInClick("hero")}
                        className="rounded-xl px-7 py-3.5 text-base"
                      />
                    )}
                    <Link
                      href="/setup"
                      className="btn-terminal px-7 py-3.5 text-base"
                    >
                      <svg
                        className="h-5 w-5"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                        aria-hidden="true"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={1.75}
                          d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                        />
                      </svg>
                      Setup &amp; Permissions
                    </Link>
                  </div>
                  {renderSignInError("hero")}
                </div>
              </div>
            </section>

            <CloudEnvironmentSelector
              open={showCloudSelector}
              onContinue={() => void handleCloudContinue()}
              onCancel={() => setShowCloudSelector(false)}
            />

            {/* Warning Banner */}
            <section className="container mx-auto px-4 py-8">
              <div className="mx-auto max-w-4xl">
                <div className="banner-warning p-6">
                  <div className="flex items-start gap-4">
                    <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-lg bg-[var(--warning-amber)]/20">
                      <svg
                        className="h-5 w-5 text-[var(--warning-amber)]"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                        aria-hidden="true"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                        />
                      </svg>
                    </div>
                    <div>
                      <h2 className="font-display text-sm font-semibold tracking-wider text-[var(--warning-amber)] uppercase">
                        Destructive Operations
                      </h2>
                      <p className="mt-2 text-sm leading-relaxed text-[#f1f5f9]">
                        This tool performs irreversible deletions. Intended for
                        test/dev environments or complete tenant resets. Always
                        preview before proceeding.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* Features Section */}
            <section
              id="features"
              className="container mx-auto scroll-mt-36 px-4 py-16"
            >
              <div className="mx-auto max-w-6xl">
                <div className="mb-12">
                  <span className="text-xs font-medium tracking-wider text-[var(--danger-red)] uppercase">
                    {"//"} CAPABILITIES
                  </span>
                  <h2 className="font-display mt-2 text-3xl font-bold text-white sm:text-4xl">
                    System Features
                  </h2>
                </div>

                <div className="stagger-children grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {/* Feature 1 */}
                  <div className="card-feature group">
                    <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-lg bg-[var(--danger-red)]/10 transition-colors group-hover:bg-[var(--danger-red)]/20">
                      <svg
                        className="h-6 w-6 text-[var(--danger-red)]"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                        aria-hidden="true"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={1.5}
                          d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"
                        />
                      </svg>
                    </div>
                    <h3 className="font-display mb-2 text-lg font-semibold text-white">
                      Safe Preview Mode
                    </h3>
                    <p className="text-sm leading-relaxed text-[var(--text-dim)]">
                      Preview everything that will be deleted before executing.
                      Review items, counts, and categories before committing.
                    </p>
                  </div>

                  {/* Feature 2 */}
                  <div className="card-feature group">
                    <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-lg bg-[var(--nuke-orange)]/10 transition-colors group-hover:bg-[var(--nuke-orange)]/20">
                      <svg
                        className="h-6 w-6 text-[var(--nuke-orange)]"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                        aria-hidden="true"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={1.5}
                          d="M4 7v10c0 2.21 3.582 4 8 4s8-1.79 8-4V7M4 7c0 2.21 3.582 4 8 4s8-1.79 8-4M4 7c0-2.21 3.582-4 8-4s8 1.79 8 4m0 5c0 2.21-3.582 4-8 4s-8-1.79-8-4"
                        />
                      </svg>
                    </div>
                    <h3 className="font-display mb-2 text-lg font-semibold text-white">
                      Selective Deletion
                    </h3>
                    <p className="text-sm leading-relaxed text-[var(--text-dim)]">
                      Choose exactly what to delete: devices, apps,
                      configuration profiles, compliance policies, scripts, and
                      more.
                    </p>
                  </div>

                  {/* Feature 3 */}
                  <div className="card-feature group">
                    <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-lg bg-[var(--warning-amber)]/10 transition-colors group-hover:bg-[var(--warning-amber)]/20">
                      <svg
                        className="h-6 w-6 text-[var(--warning-amber)]"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                        aria-hidden="true"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={1.5}
                          d="M13 10V3L4 14h7v7l9-11h-7z"
                        />
                      </svg>
                    </div>
                    <h3 className="font-display mb-2 text-lg font-semibold text-white">
                      Batch Processing
                    </h3>
                    <p className="text-sm leading-relaxed text-[var(--text-dim)]">
                      Delete hundreds of items efficiently with batch
                      operations. Progress tracking and detailed logs for every
                      action.
                    </p>
                  </div>

                  {/* Feature 4 */}
                  <div className="card-feature group">
                    <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-lg bg-[var(--terminal-green)]/10 transition-colors group-hover:bg-[var(--terminal-green)]/20">
                      <svg
                        className="h-6 w-6 text-[var(--terminal-green)]"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                        aria-hidden="true"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={1.5}
                          d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                        />
                      </svg>
                    </div>
                    <h3 className="font-display mb-2 text-lg font-semibold text-white">
                      Detailed Logging
                    </h3>
                    <p className="text-sm leading-relaxed text-[var(--text-dim)]">
                      Complete audit trail of all deletions. Track successes,
                      failures, and skipped items with timestamps.
                    </p>
                  </div>

                  {/* Feature 5 */}
                  <div className="card-feature group">
                    <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-lg bg-cyan-500/10 transition-colors group-hover:bg-cyan-500/20">
                      <svg
                        className="h-6 w-6 text-cyan-400"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                        aria-hidden="true"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={1.5}
                          d="M3 15a4 4 0 004 4h9a5 5 0 10-.1-9.999 5.002 5.002 0 10-9.78 2.096A4.001 4.001 0 003 15z"
                        />
                      </svg>
                    </div>
                    <h3 className="font-display mb-2 text-lg font-semibold text-white">
                      Global Commercial Intune
                    </h3>
                    <p className="text-sm leading-relaxed text-[var(--text-dim)]">
                      Built for Microsoft Intune tenants in the Global
                      Commercial cloud. Sovereign clouds are not supported.
                    </p>
                  </div>

                  {/* Feature 6 */}
                  <div className="card-feature group">
                    <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-lg bg-emerald-500/10 transition-colors group-hover:bg-emerald-500/20">
                      <svg
                        className="h-6 w-6 text-emerald-400"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                        aria-hidden="true"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={1.5}
                          d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
                        />
                      </svg>
                    </div>
                    <h3 className="font-display mb-2 text-lg font-semibold text-white">
                      Secure Authentication
                    </h3>
                    <p className="text-sm leading-relaxed text-[var(--text-dim)]">
                      Uses Microsoft&apos;s official MSAL library for secure
                      OAuth authentication. Your credentials never touch our
                      servers.
                    </p>
                  </div>
                </div>
              </div>
            </section>

            {/* How It Works Section */}
            <section
              id="how-it-works"
              className="container mx-auto scroll-mt-36 px-4 py-16"
            >
              <div className="mx-auto max-w-6xl">
                <div className="mb-12">
                  <span className="text-xs font-medium tracking-wider text-[var(--danger-red)] uppercase">
                    {"//"} PROCEDURE
                  </span>
                  <h2 className="font-display mt-2 text-3xl font-bold text-white sm:text-4xl">
                    Execution Protocol
                  </h2>
                </div>

                <div className="grid gap-6 md:grid-cols-3">
                  {/* Step 1 */}
                  <div className="console-panel group transition-all duration-300 hover:-translate-y-2 hover:border-[var(--terminal-green)]/50 hover:shadow-[0_0_30px_-10px_var(--terminal-green-glow)]">
                    <div className="console-panel-header">
                      <span className="console-panel-title">
                        <span className="text-[var(--terminal-green)]">01</span>
                        <span className="mx-2 text-[var(--console-border)]">
                          |
                        </span>
                        Authenticate
                      </span>
                      <span className="status-dot status-dot-active" />
                    </div>
                    <div className="p-5">
                      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-xl bg-[var(--terminal-green)]/10 transition-colors group-hover:bg-[var(--terminal-green)]/20">
                        <svg
                          className="h-7 w-7 text-[var(--terminal-green)] transition-transform group-hover:scale-110"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                          aria-hidden="true"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={1.5}
                            d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
                          />
                        </svg>
                      </div>
                      <h3 className="font-display mb-2 text-lg font-semibold text-white">
                        Sign In
                      </h3>
                      <p className="text-sm text-[var(--text-dim)]">
                        Authenticate with your Microsoft account and connect to
                        your Intune tenant
                      </p>
                    </div>
                  </div>

                  {/* Step 2 */}
                  <div className="console-panel group transition-all duration-300 hover:-translate-y-2 hover:border-[var(--warning-amber)]/50 hover:shadow-[0_0_30px_-10px_var(--warning-amber-glow)]">
                    <div className="console-panel-header">
                      <span className="console-panel-title">
                        <span className="text-[var(--warning-amber)]">02</span>
                        <span className="mx-2 text-[var(--console-border)]">
                          |
                        </span>
                        Configure
                      </span>
                      <span className="status-dot status-dot-warning" />
                    </div>
                    <div className="p-5">
                      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-xl bg-[var(--warning-amber)]/10 transition-colors group-hover:bg-[var(--warning-amber)]/20">
                        <svg
                          className="h-7 w-7 text-[var(--warning-amber)] transition-transform group-hover:scale-110"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                          aria-hidden="true"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={1.5}
                            d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4"
                          />
                        </svg>
                      </div>
                      <h3 className="font-display mb-2 text-lg font-semibold text-white">
                        Select & Preview
                      </h3>
                      <p className="text-sm text-[var(--text-dim)]">
                        Choose categories to delete and preview all items before
                        committing to the operation
                      </p>
                    </div>
                  </div>

                  {/* Step 3 */}
                  <div className="console-panel group transition-all duration-300 hover:-translate-y-2 hover:border-[var(--critical-red)]/50 hover:shadow-[0_0_30px_-10px_var(--critical-red-glow)]">
                    <div className="console-panel-header">
                      <span className="console-panel-title">
                        <span className="text-[var(--danger-red)]">03</span>
                        <span className="mx-2 text-[var(--console-border)]">
                          |
                        </span>
                        Execute
                      </span>
                      <span className="status-dot status-dot-danger" />
                    </div>
                    <div className="p-5">
                      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-xl bg-[var(--danger-red)]/10 transition-colors group-hover:bg-[var(--danger-red)]/20">
                        <svg
                          className="h-7 w-7 text-[var(--danger-red)] transition-transform group-hover:scale-110"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                          aria-hidden="true"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={1.5}
                            d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                          />
                        </svg>
                      </div>
                      <h3 className="font-display mb-2 text-lg font-semibold text-white">
                        Confirm & Delete
                      </h3>
                      <p className="text-sm text-[var(--text-dim)]">
                        Confirm and execute the deletion with real-time progress
                        tracking and detailed logs
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* What Can Be Deleted Section */}
            <section className="container mx-auto px-4 py-16">
              <div className="mx-auto max-w-6xl">
                <div className="mb-12">
                  <span className="text-xs font-medium tracking-wider text-[var(--danger-red)] uppercase">
                    {"//"} TARGET CATEGORIES
                  </span>
                  <h2 className="font-display mt-2 text-3xl font-bold text-white sm:text-4xl">
                    Supported Objects
                  </h2>
                </div>

                <div className="stagger-children grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {[
                    {
                      name: "Devices",
                      icon: "M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z",
                    },
                    {
                      name: "Applications",
                      icon: "M4 5a1 1 0 011-1h14a1 1 0 011 1v2a1 1 0 01-1 1H5a1 1 0 01-1-1V5zM4 13a1 1 0 011-1h6a1 1 0 011 1v6a1 1 0 01-1 1H5a1 1 0 01-1-1v-6zM16 13a1 1 0 011-1h2a1 1 0 011 1v6a1 1 0 01-1 1h-2a1 1 0 01-1-1v-6z",
                    },
                    {
                      name: "Config Profiles",
                      icon: "M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z",
                    },
                    {
                      name: "Compliance",
                      icon: "M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z",
                    },
                    {
                      name: "Scripts",
                      icon: "M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4",
                    },
                    {
                      name: "Groups",
                      icon: "M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z",
                    },
                    {
                      name: "Filters",
                      icon: "M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z",
                    },
                    {
                      name: "Autopilot",
                      icon: "M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z",
                    },
                  ].map((item) => (
                    <div
                      key={item.name}
                      className="group flex items-center gap-3 rounded-lg border border-[var(--console-border)] bg-[var(--console-panel)] p-4 transition-all hover:-translate-y-1 hover:border-[var(--danger-red)]/40 hover:shadow-[var(--danger-red)]/10 hover:shadow-lg"
                    >
                      <svg
                        className="h-5 w-5 shrink-0 text-[var(--danger-red)] transition-transform group-hover:scale-110"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                        aria-hidden="true"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={1.5}
                          d={item.icon}
                        />
                      </svg>
                      <span className="text-sm font-medium text-white">
                        {item.name}
                      </span>
                    </div>
                  ))}
                </div>
                <p className="mt-6 text-sm text-[var(--text-dim)]">
                  {INTUNE_CATEGORIES.length} categories in total, including app
                  protection, enrollment and RBAC objects.{" "}
                  <Link
                    href="/setup"
                    className="text-white underline underline-offset-4 hover:text-[var(--danger-red)]"
                  >
                    See the full list
                  </Link>
                </p>
              </div>
            </section>

            {/* FAQ Section */}
            <section
              id="faq"
              className="container mx-auto scroll-mt-36 px-4 py-16"
            >
              <div className="mx-auto max-w-4xl">
                <div className="mb-12">
                  <span className="text-xs font-medium tracking-wider text-[var(--danger-red)] uppercase">
                    {"//"} INTEL
                  </span>
                  <h2 className="font-display mt-2 text-3xl font-bold text-white sm:text-4xl">
                    Frequently Asked Questions
                  </h2>
                </div>

                <div className="space-y-3">
                  {[
                    {
                      q: "What is the disclaimer?",
                      a: 'NukeTune is provided on an "as is" and "as available" basis, without warranties of any kind, either express or implied. This includes, but is not limited to, implied warranties of merchantability, fitness for a particular purpose, accuracy, reliability, or non-infringement. By using NukeTune, you acknowledge that the software performs potentially destructive actions, including the modification and deletion of Microsoft Intune tenant data, configurations, and resources. You assume full responsibility for any actions taken using this tool and for verifying the scope and impact of those actions before execution. The authors and maintainers of NukeTune are not responsible for any loss of data, service disruption, security impact, financial loss, or other damages arising from the use or inability to use this software, even if advised of the possibility of such damages. You are solely responsible for ensuring that you have proper authorization, backups, testing environments, and change controls in place before using NukeTune in any tenant or environment.',
                    },
                    {
                      q: "Is this tool free to use?",
                      a: "Yes, NukeTune is completely free and open-source. There are no licensing fees or subscriptions. You only need valid Microsoft Graph API permissions to your Intune tenant.",
                    },
                    {
                      q: "Is this safe to use in production?",
                      a: "NukeTune performs irreversible deletions. It's designed for test/dev environments or complete tenant resets. Always use Preview mode first to review exactly what will be deleted. We strongly recommend testing in a non-production tenant.",
                    },
                    {
                      q: "What permissions do I need?",
                      a: "You need to be a Global Administrator or Intune Administrator with the ability to consent to Microsoft Graph API permissions. NukeTune requests delegated scopes such as DeviceManagementConfiguration.ReadWrite.All, DeviceManagementManagedDevices.ReadWrite.All, DeviceManagementApps.ReadWrite.All, Policy.ReadWrite.ConditionalAccess and Group.ReadWrite.All; the setup guide lists all ten.",
                    },
                    {
                      q: "Can I undo deletions?",
                      a: "No. Deletions are permanent and cannot be reversed. This is why Preview mode exists - always review before executing. Some objects like devices may be recoverable within a limited time window via Microsoft's own recovery mechanisms, but NukeTune does not provide rollback functionality.",
                    },
                    {
                      q: "Which Microsoft cloud environments are supported?",
                      a: "NukeTune supports Microsoft Intune in the Global Commercial cloud only. Government and other sovereign cloud environments are not supported.",
                    },
                    {
                      q: "What happens if a deletion fails?",
                      a: "Failed deletions are logged with detailed error messages. The tool continues processing remaining items. You can review the execution log to see successes, failures, and skipped items with timestamps.",
                    },
                    {
                      q: "Can I delete specific items instead of entire categories?",
                      a: "Yes. After selecting categories and entering Preview mode, you can review all items and select exactly which ones to delete. This gives you granular control over the deletion process.",
                    },
                    {
                      q: "Is my data sent to external servers?",
                      a: "No. NukeTune runs entirely in your browser and communicates directly with Microsoft Graph API. Your credentials and data never touch our servers. Authentication is handled by Microsoft's official MSAL library.",
                    },
                  ].map((item, index) => (
                    <details
                      key={index}
                      className="group rounded-lg border border-[var(--console-border)] bg-[var(--console-panel)] transition-colors hover:border-[var(--danger-red)]/40"
                    >
                      <summary className="flex cursor-pointer items-center justify-between px-6 py-4 font-semibold text-white [&::-webkit-details-marker]:hidden">
                        <span>{item.q}</span>
                        <svg
                          className="h-5 w-5 shrink-0 text-[var(--text-dim)] transition-transform group-open:rotate-180"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                          aria-hidden="true"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M19 9l-7 7-7-7"
                          />
                        </svg>
                      </summary>
                      <div className="border-t border-[var(--console-border)] px-6 py-4 text-sm leading-relaxed text-[var(--text-dim)]">
                        {item.a}
                      </div>
                    </details>
                  ))}
                </div>
              </div>
            </section>

            {/* CTA Section */}
            <section className="container mx-auto px-4 py-16">
              <div className="mx-auto max-w-4xl">
                <div className="console-panel p-8 text-center sm:p-10">
                  <div className="mb-6 inline-block">
                    <Image
                      src="/logo.png"
                      alt=""
                      width={80}
                      height={80}
                      className="h-20 w-20 rounded-2xl"
                    />
                  </div>
                  <h2 className="font-display mb-3 text-3xl font-bold text-white">
                    Ready to Reset Your Tenant?
                  </h2>
                  <p className="mb-6 text-[var(--text-dim)]">
                    {isAuthenticated
                      ? "Access the control panel to manage your Intune environment"
                      : "Sign in with your Microsoft account to access the control panel"}
                  </p>
                  {isAuthenticated ? (
                    <Link
                      href="/dashboard"
                      className="btn-primary px-7 py-3.5 text-base"
                    >
                      Open Control Panel
                    </Link>
                  ) : (
                    <SignInButton
                      onClick={() => handleSignInClick("footer")}
                      className="rounded-xl px-7 py-3.5 text-base"
                    />
                  )}
                  {renderSignInError("footer")}
                </div>
              </div>
            </section>
          </main>

          {/* Footer */}
          <footer className="border-t border-[var(--console-border)] py-8">
            <div className="container mx-auto px-4">
              <div className="flex flex-col items-center justify-between gap-4 md:flex-row">
                <div className="flex items-center gap-3 text-xs text-[var(--text-muted)]">
                  <span className="rounded border border-[var(--console-border)] bg-[var(--console-dark)] px-2 py-0.5 font-mono text-[var(--text-dim)]">
                    v1.0.0
                  </span>
                  <span>
                    NukeTune is not affiliated with Microsoft. Use at your own
                    risk.
                  </span>
                </div>
                <div className="flex items-center gap-6 text-xs">
                  <Link
                    href="/setup"
                    className="inline-block py-2 text-[var(--text-muted)] transition-colors hover:text-white"
                  >
                    Documentation
                  </Link>
                  <a
                    href="https://learn.microsoft.com/en-us/graph/api/overview"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-block py-2 text-[var(--text-muted)] transition-colors hover:text-white"
                  >
                    Microsoft Graph
                  </a>
                  <a
                    href="https://github.com/jorgeasaurus"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="-m-2 inline-flex p-2 text-[var(--text-muted)] transition-colors hover:text-white"
                    aria-label="GitHub"
                  >
                    <svg
                      className="h-5 w-5"
                      fill="currentColor"
                      viewBox="0 0 24 24"
                      aria-hidden="true"
                    >
                      <path
                        fillRule="evenodd"
                        clipRule="evenodd"
                        d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.531 1.032 1.531 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"
                      />
                    </svg>
                  </a>
                  <a
                    href="https://linkedin.com/in/jorgeasaurus"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="-m-2 inline-flex p-2 text-[var(--text-muted)] transition-colors hover:text-white"
                    aria-label="LinkedIn"
                  >
                    <svg
                      className="h-5 w-5"
                      fill="currentColor"
                      viewBox="0 0 24 24"
                      aria-hidden="true"
                    >
                      <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
                    </svg>
                  </a>
                </div>
              </div>
            </div>
          </footer>
        </div>
      </div>
    </>
  );
}
