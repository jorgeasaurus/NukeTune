# ADR-0002: Single Source of Truth for Commercial Cloud Endpoints and Environment Config

- **Status**: Accepted
- **Date**: 2026-12-09

## Context

Global Commercial cloud origins (`https://login.microsoftonline.com`, `https://graph.microsoft.com`) were duplicated in both `src/lib/msal/commercialCloud.js` and `next.config.js`, tenant authority construction lived separately in `src/lib/graph/graphClient.ts`, and `src/env.js` validated `NEXT_PUBLIC_MSAL_*` variables that `src/lib/msal/msalConfig.ts` still read directly from `process.env`.

## Decision

1. `src/lib/msal/commercialCloud.js` is the single authoritative source for all Microsoft Global Commercial cloud origins, authority builders (`getTenantAuthority`), environment validation (`isCommercialAuthorityEnvironment`), and redirect URI resolution. `next.config.js` imports these constants directly.
2. `src/env.js` is the single authoritative build-time schema for environment variables (imported by `next.config.js`). Client runtime reads of `NEXT_PUBLIC_MSAL_*` remain isolated in `src/lib/msal/msalConfig.ts` rather than importing `~/env` into `_app`, avoiding bundling `zod`/`@t3-oss/env-nextjs` into every client route and ensuring `SKIP_ENV_VALIDATION=1` builds never throw during browser module evaluation before `_app`'s `initError` screen can render.
3. Both invariants — including verifying that every `NEXT_PUBLIC_*` variable read anywhere in `src/` is declared in `src/env.js` and read only in `src/env.js` or `src/lib/msal/msalConfig.ts` — are verified automatically in `eslint.config.js` and `tests/architecture-contracts.test.mjs`.

## Consequences

- Zero drift between CSP headers, MSAL configuration, and Graph API base URLs.
- Environment variable typos or missing schema declarations are caught statically.
