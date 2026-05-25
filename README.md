# manga-list-tracker-template

Template repository for building **manga-list runtime tracker packages**.
Clone this repo, search-replace `example` with your tracker's service name, implement the API calls, and you have a conforming runtime package ready to load into the host.

---

## Overview

The manga-list host uses a three-tier settings model:

| Tier | Source | Mutability |
|------|--------|------------|
| 1 — Package defaults | `example-api-settings.definition.json` (schema `default`) | Read-only (baked in) |
| 2 — Tracker-supplied values | `example-api-settings.values.json` | Read-only (baked in) |
| 3 — Host overrides | Injected at runtime by the host | User-editable where `readOnly: false` |

The build step merges Tiers 1 and 2 into a single effective settings document (`example-api-settings.json`) which is zipped alongside the CJS source files. The host loads this zip, validates the settings contract, and wires up the wrapper class.

---

## Repository layout

```
src/
  runtime/
    apiwrappers/
      trackerdtocontract.cjs             — contract version constants (do not edit)
      reg-example/
        example-api-settings.definition.json  — schema for all settings keys
        example-api-settings.values.json      — tracker-specific default values
        api-settings-example.cjs              — ExampleAPISettings class
        api-wrapper-example.cjs               — ExampleAPIWrapper class (stub methods)
        mapper-example.cjs                    — ExampleTrackerMapper class
        tracker-module.cjs                    — module descriptor (host entry point)
scripts/
  build-runtime-tracker-package.cjs     — build script (produces zip in dist/)
tests/
  unit/
    build-runtime-tracker-package.test.cjs
    runtime-settings.test.cjs
    runtime-wrapper-contract.test.cjs
types/
  trackertypedefs.d.ts                  — JSDoc type definitions
.github/
  workflows/
    tests.yml                           — CI: run tests on all branches
    release-runtime-zip.yml             — CD: build zip on version tag push
```

---

## How to use this template

### Step 1 — Clone and rename

```bash
git clone https://github.com/dcostaz/manga-list-tracker-template.git manga-list-tracker-myservice
cd manga-list-tracker-myservice
```

Search-replace `example` (case-sensitive) with your tracker's service name in:

- All file and directory names (`reg-example/` → `reg-myservice/`, `*-example.*` → `*-myservice.*`)
- `api-wrapper-example.cjs` — `SERVICE_NAME`, class name, `serviceName` property
- `api-settings-example.cjs` — class name, `componentName`
- `mapper-example.cjs` — class name, `this.trackerId`
- `tracker-module.cjs` — `wrapperId`, `mapperEntry` paths
- `example-api-settings.definition.json` / `example-api-settings.values.json` — `componentName`, file paths in descriptions
- `build-runtime-tracker-package.cjs` — `SETTINGS_*_SOURCE`, `SETTINGS_EFFECTIVE_DEST`, `FILE_MAPPINGS`, `buildManifest()`
- `package.json` — `name`, `main`

### Step 2 — Update settings

Edit `reg-example/example-api-settings.definition.json`:

- Keep **all 44 shared keys** exactly as-is (orders, `readOnly`, `isBasic` must not change).
- Update `api.*` keys to point at your real API base URL and endpoints.
- Add tracker-scoped `cache.ttl.*` and `rateLimit.perEndpoint.*` keys starting at order ≥ 600.
- Update `statusMapping.*` defaults to your API's actual status string/enum values.
- Update `ui.label`, `ui.icon`, `ui.credentialsTemplate` defaults.

Edit `reg-example/example-api-settings.values.json` to match.

### Step 3 — Implement API calls

Open `api-wrapper-example.cjs` and implement:

- `search(query)` — return raw array from the tracker API
- `getSeriesByIdRaw(trackerId)` — return raw series payload
- `getUserProgressRaw(trackerId)` — return raw progress payload
- `updateUserProgress(trackerId, progress)` — post progress update

Open `mapper-example.cjs` and implement:

- `toSearchResultDtos(raw)` — map raw search results to DTO array
- `toSeriesDetailDto(raw)` — map raw entity to series DTO
- `toStatusDto(raw)` — map raw progress to status DTO

### Step 4 — Build and test

```bash
npm install
npm test
npm run build
# → dist/manga-list-tracker-<name>-runtime-<version>.zip
```

---

## Required shared keys

The host validator (`_validateSettingsContractContent`) enforces that **all of the following keys exist** in the effective settings document with the exact `category`, `order`, `readOnly`, and `isBasic` values shown.

### General category

| Key | Order | readOnly | isBasic |
|-----|-------|----------|---------|
| `ui.label` | 10 | true | false |
| `ui.icon` | 20 | true | false |
| `ui.credentialsTemplate` | 30 | true | false |
| `credentials.primary` | 40 | false | true |
| `statusMapping.READING` | 50 | true | true |
| `statusMapping.COMPLETED` | 60 | true | true |
| `statusMapping.PLAN_TO_READ` | 70 | true | true |
| `statusMapping.ON_HOLD` | 80 | true | true |
| `statusMapping.DROPPED` | 90 | true | true |
| `statusMapping.RE_READING` | 100 | true | true |

### Network category (shared, orders 10–70)

| Key | Order | readOnly | isBasic |
|-----|-------|----------|---------|
| `connection.timeout.connect` | 10 | false | false |
| `connection.timeout.request` | 20 | false | false |
| `connection.timeout.search` | 30 | false | false |
| `connection.pool.keepAlive` | 40 | false | false |
| `connection.pool.maxSockets` | 50 | false | false |
| `connection.pool.maxFreeSockets` | 60 | false | false |
| `resilience.healthCheck.endpoint` | 70 | false | false |

Tracker-scoped `api.*` and endpoint keys belong in network, orders ≥ 200.

### Performance category (shared, orders 10–550)

| Key | Order | readOnly | isBasic |
|-----|-------|----------|---------|
| `cache.enabled` | 10 | false | true |
| `cache.provider` | 20 | false | false |
| `cache.ttl.default` | 30 | false | false |
| `rateLimit.global.enabled` | 100 | false | false |
| `rateLimit.global.maxConcurrent` | 110 | false | false |
| `rateLimit.global.maxPerSecond` | 120 | false | false |
| `rateLimit.global.maxPerMinute` | 130 | false | false |
| `rateLimit.global.queueSize` | 140 | false | false |
| `rateLimit.perEndpoint.enabled` | 200 | false | false |
| `rateLimit.perEndpoint.defaultDelay` | 210 | false | false |
| `retry.enabled` | 300 | false | false |
| `retry.maxAttempts` | 310 | false | false |
| `retry.backoff.type` | 320 | false | false |
| `retry.backoff.initialDelay` | 330 | false | false |
| `retry.backoff.multiplier` | 340 | false | false |
| `retry.backoff.maxDelay` | 350 | false | false |
| `retry.retryableErrors` | 360 | false | false |
| `resilience.circuitBreaker.enabled` | 400 | false | false |
| `resilience.circuitBreaker.failureThreshold` | 410 | false | false |
| `resilience.circuitBreaker.failureWindow` | 420 | false | false |
| `resilience.circuitBreaker.openDuration` | 430 | false | false |
| `resilience.healthCheck.enabled` | 500 | false | false |
| `resilience.healthCheck.interval` | 510 | false | false |
| `search.fuzzyThreshold` | 520 | false | true |
| `search.containmentScore` | 530 | false | false |
| `search.candidateLimit` | 540 | false | true |
| `search.exactMatchPolicy` | 550 | false | false |

Tracker-scoped performance keys (endpoint-coupled rate limits, cache TTLs) belong at orders ≥ 600.

---

## Locked key rules

The host validator enforces these immutable constraints — deviating is a **hard error** that rejects the package:

| Key prefix | readOnly | isBasic |
|------------|----------|---------|
| `api.*` | must be `true` | must be `false` |
| `ui.*` | must be `true` | must be `false` |
| `statusMapping.*` | must be `true` | must be `true` |
| `cache.ttl.*` (except `cache.ttl.default`) | must be `true` | must be `false` |
| `rateLimit.perEndpoint.*` (except `enabled` and `defaultDelay`) | must be `true` | must be `false` |

---

## Contract versioning

Versions are declared in `src/runtime/apiwrappers/trackerdtocontract.cjs`:

- **`TRACKER_DTO_CONTRACT_VERSION`** (`2.0.0`) — shape of DTO objects exchanged between tracker and host.
- **`TRACKER_SETTINGS_CONTRACT_VERSION`** (`1.0.0`) — shape of the settings document.

### Versioning policy

| Bump | Meaning | Action required |
|------|---------|-----------------|
| **Major** | Host or tracker must change code to remain compatible | Tracker developer **must** update implementation before next release |
| **Minor** | Backwards-compatible addition | Tracker may ignore new optional keys initially |
| New requirement rolled out | Dual-support window: warn in version N, enforce in version N+1 | Update by version N+1 to avoid hard errors |
| Breaking change | Hard cut with major version bump | No soft migration path |

---

## Build output

`npm run build` produces `dist/manga-list-tracker-<name>-runtime-<version>.zip` containing:

```
tracker-package.json
apiwrappers/
  trackerdtocontract.cjs
  reg-example/
    tracker-module.cjs
    api-wrapper-example.cjs
    api-settings-example.cjs
    mapper-example.cjs
    example-api-settings.json   ← merged effective settings
```

The host loads `tracker-package.json` first to discover entrypoints, then validates the settings document, then instantiates the wrapper.

---

## License

MIT
