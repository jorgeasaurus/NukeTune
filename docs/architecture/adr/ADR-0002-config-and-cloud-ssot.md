# ADR-0002: Single Source of Truth for Commercial Cloud Endpoints and Environment Config

- **Status**: Accepted
- **Date**: 2026-12-09

## Context

Global Commercial cloud origins (`https://login.microsoftonline.com`, `https://graph.microsoft.com`) were duplicated in both `src/lib/msal/commercialCloud.js` and `next.config.js`, tenant authority construction lived separately in `src/lib/graph/graphClient.ts`, and `src/env.js` validated `NEXT_PUBLIC_MSAL_*` variables that `src/lib/msal/msalConfig.ts` still read directly from `process.env`.

## Decision

1. `src/lib/msal/commercialCloud.js` is the single authoritative source for all Microsoft Global Commercial cloud origins, authority builders (`getTenantAuthority`), environment validation (`isCommercialAuthorityEnvironment`), and redirect URI resolution. `next.config.js` imports these constants directly.
2. `src/env.js` is the single authoritative source for runtime environment variables. Application code under `src/` must import `env` from `~/env` rather than reading `process.env.NEXT_PUBLIC_*` directly.
3. Both invariants are verified automatically in `tests/architecture-contracts.test.mjs`.

## Consequences

- Zero drift between CSP headers, MSAL configuration, and Graph API base URLs.
- Environment variable typos or missing schema declarations are caught statically.
