import Link from "next/link";
import Image from "next/image";
import { SignOutButton } from "../auth";
import { useTenantDisplay } from "~/hooks/useTenantIdentity";

const navLinkClass =
  "rounded-full px-3 py-1.5 text-sm font-medium text-[var(--text-dim)] transition-colors duration-150 hover:bg-white/10 hover:text-white";

export interface HeaderViewProps {
  /** Signed-in user's display name; omit when signed out. */
  accountName?: string | null;
  tenantLabel: string;
  tenantId: string | null;
  tenantResolving: boolean;
}

/**
 * Presentational header. Below `sm` the account/tenant panel drops to its own
 * full-width row so a long tenant name never squeezes the nav or overflows.
 */
export function HeaderView({
  accountName,
  tenantLabel,
  tenantId,
  tenantResolving,
}: HeaderViewProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-[var(--console-border)] bg-[#0b0e16]/85 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-3 gap-y-2 px-4 py-3">
        <Link
          href="/"
          className="group flex shrink-0 items-center gap-2.5 rounded-md transition-opacity hover:opacity-90"
        >
          <Image
            src="/logo.png"
            alt=""
            width={34}
            height={34}
            className="h-8 w-8 rounded-full sm:h-9 sm:w-9"
          />
          <div>
            <span className="font-display text-base font-bold tracking-tight text-white sm:text-lg">
              NUKE
            </span>
            <span className="font-display text-base font-bold tracking-tight text-[var(--brand-amber)] sm:text-lg">
              TUNE
            </span>
          </div>
        </Link>

        <nav className="ml-auto flex items-center gap-1 sm:gap-3">
          <Link href="/" className={navLinkClass}>
            Home
          </Link>
          <Link href="/setup" className={navLinkClass}>
            Docs
          </Link>
        </nav>

        {accountName != null && (
          <div className="console-panel order-last flex w-full min-w-0 items-center gap-3 rounded-lg px-3 py-2 sm:order-none sm:w-auto sm:max-w-[22rem] sm:flex-col sm:items-end sm:gap-0 sm:px-4 sm:text-right lg:max-w-[28rem]">
            <div className="flex max-w-[45%] min-w-0 items-center gap-2 sm:max-w-full">
              <span className="status-dot status-dot-active shrink-0" />
              <span className="truncate text-xs font-medium text-white">
                {accountName}
              </span>
            </div>
            <div
              className="min-w-0 flex-1 truncate text-right font-mono text-xs text-[var(--warning-amber)] sm:mt-0.5 sm:w-full sm:flex-none"
              title={
                tenantId
                  ? `${tenantLabel}\nTenant ID: ${tenantId}`
                  : tenantLabel
              }
            >
              {tenantResolving ? (
                <span className="text-[var(--text-muted)]">
                  Resolving tenant...
                </span>
              ) : (
                <>
                  <span className="sr-only">Tenant: </span>
                  {tenantLabel}
                </>
              )}
            </div>
          </div>
        )}

        {accountName != null && <SignOutButton />}
      </div>
    </header>
  );
}

export function Header() {
  const { account, label, tenantId, status, verified } = useTenantDisplay();

  return (
    <HeaderView
      accountName={account ? (account.name ?? account.username) : null}
      tenantLabel={label}
      tenantId={tenantId}
      tenantResolving={status === "loading" && !verified}
    />
  );
}
