# Tally

**Every agent action counts.**

[**Follow a fictional parcel lookup**](https://tally.alx21.chatgpt.site/#saved-trace) without signing in. The lookup started, but did it finish? In the [two SDK events](apps/tally/app/login/lookup.json), the same `invocationId` connects `tool_started` to `tool_finished` with **`success`**. The self-hosted sign-in page also shows the example before owner setup.

**[Explore a parcel trace](https://project-demos.alx21.chatgpt.site/tally/)** · [Demo source](https://github.com/agammann/tally/blob/main/docs/try-it.html)

Inspect the sample events without signing in or sending telemetry.

[Try the SDK locally](#first-events-in-a-fresh-project) with Node alone.

**Use Tally online:** [tally.alx21.chatgpt.site](https://tally.alx21.chatgpt.site)

Sign in with ChatGPT to create your own projects and view telemetry in the hosted service. Follow the [hosted integration guide](https://tally.alx21.chatgpt.site/guide) to connect your application.

The hosted dashboard's three native WebMCP read tools were verified in Chrome 154 on October 2, 2026. See the [tested browser, results and scope](docs/COMPATIBILITY.md#hosted-dashboard-verification).

This repository contains the TypeScript SDK and the self-hosted edition described below.

Tally is a private, self-hosted monitor for explicitly instrumented WebMCP execution callbacks. Install the TypeScript SDK, execute tools in your own application, then inspect observed outcomes, latency, workflow completion, and release differences in the authenticated dashboard.

The self-hosted edition runs without a paid service or AI API key. The fictional Field Supply storefront demonstrates real telemetry ingestion with simulated orders.

**Version 2.0.4:** The supported scope is one owner, up to 20 projects, and reports over at most 50,000 retained events per project. Read the [stability and upgrade contract](docs/V1.md) and [executed-check report](docs/RELEASE-READINESS.md). The local npm scope `@tally-local` is provisional; no registry package has been published and availability of the name is not claimed. Tally is licensed under the [MIT License](LICENSE).

![Tally dashboard showing real reference tool observations](docs/assets/dashboard-desktop.png)

## First events in a fresh project

From the checkout root with Node 24.11+ in 24.x or Node 26, copy the dependency-free SDK source and [example](docs/quickstart.mjs) into a new sibling directory (POSIX shell). No install, database, account or browser is needed.

```sh
mkdir ../tally-first
cp packages/sdk/src/index.ts ../tally-first/sdk.ts
cp docs/quickstart.mjs ../tally-first/
cd ../tally-first
node quickstart.mjs
```

Expect `tool_started tool_finished success` each time.

- `tool_started` means the SDK is about to call the fictional lookup.
- `tool_finished` records how that same call ended. Here `success` means the lookup returned normally. You can pair the two events by their shared `invocationId`.

The script wraps one fictional lookup and flushes to a temporary HTTP receiver on 127.0.0.1. It checks the received batch for a shared invocation ID and rejects the sample marker used in both input and result. It prints only event labels and the outcome, then closes the receiver. Nothing reaches a dashboard.

For an installed application, use [the SDK package](#install-the-sdk-in-another-application) and import from `@tally-local/sdk`. Replace the temporary endpoint and random ID with your own collector and public project ID. Match your Setup allowlists and keep inputs out of labels. See [integration](docs/INTEGRATION.md).

## Start a private installation

Requirements for this source checkout: Node.js **24.11.0 or later in 24.x, or 26.x**, **pnpm 11.19.0**, Docker with **Compose 2.24.4 or later**. The container build uses Node 26. Ports 3000, 3001 (optional storefront), and 55487 (local PostgreSQL) must be free. These commands work from a checked-out source directory in PowerShell or a POSIX shell. The v2.0.2 source archive retains its Node 24 instructions.

The PostgreSQL 18 instructions below apply to the [v2.0.4 tagged source](https://github.com/agammann/tally/releases/tag/v2.0.4), which includes `compose.postgres18-init.yaml`. The published [v1.0.1 release](https://github.com/agammann/tally/releases/tag/v1.0.1) contains older PostgreSQL 17 source and does not include that override; if using that release archive, follow the README included in the archive. The source contains the application, migrations, SDK, MIT license, and operations documentation; it is not a prebuilt application container.

For a **new installation only**, first confirm that no previous Tally database exists in another Compose project, external volume, or bind mount. For an existing installation, check the database major version first. Follow the [PostgreSQL 17 to 18 migration instructions](docs/OPERATIONS.md#postgresql-17-to-18-migration) for PostgreSQL 17 or the [application upgrade procedure](docs/OPERATIONS.md#upgrade-and-rollback) for a verified PostgreSQL 18 installation. Never use the fresh-initialization override for an upgrade.

```sh
npm install --global pnpm@11.19.0
pnpm install --frozen-lockfile
pnpm run init
docker compose -f compose.yaml -f compose.postgres18-init.yaml up -d --wait db
docker compose -f compose.yaml -f compose.postgres18-init.yaml exec -T db sh -c 'printf tally-pg18-fresh-v1 > /var/lib/postgresql/.tally-pg18-restored.tmp && mv /var/lib/postgresql/.tally-pg18-restored.tmp /var/lib/postgresql/.tally-pg18-restored'
docker compose -f compose.yaml -f compose.postgres18-init.yaml stop db
docker compose --profile app up --build -d
```

Open `http://localhost:3000` after starting your local installation. Read `SETUP_TOKEN` from the generated `.env` locally, enter it in first-owner setup, and choose your own email and password. There are no production default credentials. Keep `.env` private; it contains the database password, authentication secret, and bootstrap token. `pnpm run init` never overwrites an existing `.env`.

Create a project in **Setup**. Enter the allowed browser origins and exact tool/environment/release/error labels. The browser ingestion identifier is public and grants write-only access; your owner session is required to view reports, export, rotate identifiers, change settings, or delete data.

For local development instead of the application container, first complete fresh initialization above or the documented migration, then:

```sh
docker compose up -d db
pnpm db:generate
pnpm db:migrate
pnpm --filter @tally-local/sdk build
pnpm dev
```

The initialization command copies local server settings into `apps/tally/.env.local`. After editing `.env`, copy it there again for local Next.js operation; Compose reads the root `.env` directly. Use `localhost`, matching `BETTER_AUTH_URL`, when signing in. See [operations](docs/OPERATIONS.md) for HTTPS, backups, restore, upgrades, recovery, and scheduled retention.

## Install the SDK in another application

Download `tally-local-sdk-2.0.4.tgz` and `tally-local-sdk-2.0.4.tgz.sha256` from the [v2.0.4 release](https://github.com/agammann/tally/releases/tag/v2.0.4). Before installing, check that the archive's SHA-256 hash matches the checksum.

```powershell
Get-FileHash ./tally-local-sdk-2.0.4.tgz -Algorithm SHA256
```

On Linux use `sha256sum`, or on macOS use `shasum -a 256`. To build locally, run these commands from the source root after `pnpm install --frozen-lockfile`:

```sh
pnpm --filter @tally-local/sdk build
pnpm --filter @tally-local/sdk pack --pack-destination artifacts
```

Copy the downloaded archive, or `artifacts/tally-local-sdk-2.0.4.tgz` from your source build, to an independent application and run:

```sh
npm install ./tally-local-sdk-2.0.4.tgz
```

The archive contains ESM, CommonJS and TypeScript declarations, with **no runtime dependencies or monorepo imports**. Use the copyable project-specific example in Setup and the [integration guide](docs/INTEGRATION.md). SDK version **2.0.4** sends event schema **1**; the versions are independent. The coordinated 2.0.4 package label follows the installation release; the SDK public API and schema 1 fields remain compatible with 1.x.

## Reference storefront

From the checkout root, build the SDK locally before starting the storefront. The Docker build leaves the compiled SDK inside the image.

```sh
pnpm --filter @tally-local/sdk build
pnpm reference
```

Open `http://localhost:3001` after starting the local reference storefront. In Tally, create a separate project named Reference storefront using the prefilled reference allowlists and origin `http://localhost:3001`. Copy its public ingestion identifier to the storefront and connect. Run the manual test buttons, ordinary product controls, or native tools where supported.

1. Choose **v1** and the **Delivery lookup failure** scenario. Select **Check delivery** to see the simulated failure.
2. Change **Application release** to **v2**. This disconnects the storefront, so choose **Connect reference project** again.
3. Keep the same scenario and select **Check delivery** to see the successful lookup.

**New workflow** clears the current cart, as does changing connection settings. Previously saved simulated orders stay in this browser.

Slow response simulates a 1.2-second delay. For cancellation, click **Cancel execution** during the simulated 2.5-second delay. **Flush telemetry** shows the local SDK counters, including when the queue is empty. Saving a simulated order persists it to this browser before recording workflow completion; it does not process a payment.

Manual tests, ordinary application controls and native callbacks have distinct application-reported source labels. Support detection alone is never proof of a native execution. See [compatibility](docs/COMPATIBILITY.md).

## Verify

Use a **disposable local installation** for the verification scripts. The browser suite creates its own random QA owner credential in ignored `work/qa-state.json`. It must never run against an installation with a real owner. Complete installation and database migration above first. Generate the Prisma client and build the workspace packages before typechecking a fresh checkout; then run the dashboard and reference application for the browser and integration checks.

```sh
pnpm db:generate
pnpm build
pnpm exec tsc --noEmit
pnpm test
pnpm exec playwright install chromium
pnpm test:browser
pnpm test:integration
pnpm test:independent
pnpm test:operations
pnpm exec tsx scripts/native-check.ts
pnpm run licenses
pnpm audit --prod
```

The operations test restarts this Compose database and creates/removes only the named disposable `tally_restore_check` and `tally_upgrade_check` databases. The integration test creates verification projects, manipulates their limit counters, expires verification sessions, and tests the owner login limiter. Do not run these tests on a live installation.

CI sets `TALLY_REQUIRE_NATIVE=1` for the native check, so missing browser capabilities fail that job. An ordinary local run records unsupported native APIs as unverified. Native checks exercise the browser's tool discovery and execution APIs, unauthorized project rejection, visible filter changes, persisted outcomes, and removal of tools after sign-out.

## Documentation

- [SDK installation and API](docs/INTEGRATION.md)
- [Metric definitions and event reconciliation](docs/METRICS.md)
- [Privacy, ingestion contract and resource limits](docs/PRIVACY-AND-INGESTION.md)
- [WebMCP compatibility and native verification](docs/COMPATIBILITY.md)
- [Operation, backup, retention, upgrade and owner recovery](docs/OPERATIONS.md)
- [Executed checks and release readiness](docs/RELEASE-READINESS.md)
- [Stability and upgrades](docs/V1.md)
- [Implementation checklist and decisions](docs/IMPLEMENTATION.md)
- [Dependency license inventory](docs/DEPENDENCIES.json)
- [Changelog](CHANGELOG.md)
