# manga-list-tracker-template

Template repository for building **manga-list plugin packages** — both tracker plugins and adapter plugins.

Clone this repo, replace `example` with your plugin name, implement the API calls, and you have a conforming package ready to install into the host.

---

## Overview

The Unified Plugin System uses a single `plugin-package.json` manifest and a single `PluginPackageLoader`. All external sources — reading-list trackers, data adapters, local file scanners — are plugins installed to `~/plugins/`. The manifest declares the `pluginType` and a `capabilities[]` array; the loader enforces which fields are required for each capability.

**No legacy path.** `tracker-package.json` is not recognised by the loader and will be rejected with a migration error. Use `plugin-package.json` for all plugin types.

---

## Repository layout

```
src/
  runtime/
    apiwrappers/
      plugindtocontract.cjs            — capability constants + FilterNotApplicableError
      reg-example/                     — tracker plugin example (tracker.search + plugin.live)
        plugin-package.json            — source manifest (stamped at build time)
        example-api-settings.definition.json
        example-api-settings.values.json
        api-settings-example.cjs
        api-wrapper-example.cjs
        plugin-module.cjs
      reg-adapter-example/             — adapter plugin example (all adapter capabilities)
        plugin-package.json            — source manifest (stamped at build time)
        plugin-settings.json           — single merged settings file
        api-settings-adapter-example.cjs
        api-wrapper-adapter-example.cjs
        plugin-module.cjs
        build/                         — generated zip (gitignored)
scripts/
  build-runtime-plugin-package.cjs     — build script for tracker example → dist/
  build-adapter-example-package.cjs    — build script for adapter example → reg-adapter-example/build/
tests/
  unit/
    plugin-contract.test.cjs
    runtime-settings.test.cjs
    runtime-wrapper-contract.test.cjs
types/
  plugintypedefs.d.ts                  — PluginAPILike + all DTOs
  plugincontexttypedefs.d.ts           — PluginContextLike (host-injected context)
.github/
  workflows/
    tests.yml
    release-runtime-zip.yml
```

---

## Tracker vs adapter — what's different

| Concern | Tracker | Adapter |
|---|---|---|
| `pluginType` | `"tracker"` | `"adapter"` |
| `syncOptions` block | **Required** when `tracker.sync` declared | Not present |
| `statusVocabulary` | In `syncOptions` — maps 6 local statuses to remote values | Not applicable |
| Remote sync methods | `subscribe`, `unsubscribe`, `pullProgress`, `pushProgress`, `updateRating`, `refreshCredentials` | Not present |
| Metadata enrichment | Optional via `adapter.enrich` if declared as dual-type | `findMatches`, `buildLinkContribution`, `syncEnrichment` |
| Workspace | Optional (`workspace.list` + `workspace.get`) | Typically declared |
| Credentials | Managed by `PluginCredentialBroker`; passed per invocation | Not required unless plugin hits a remote API |

---

## Capability constants reference

Declared in `plugin-package.json` under `capabilities[]`. Constants exported from `plugindtocontract.cjs`.

| Capability | Constant | Methods required | Typical plugin type |
|---|---|---|---|
| `tracker.search` | `CAPABILITY_TRACKER_SEARCH` | `search()` | tracker |
| `tracker.sync` | `CAPABILITY_TRACKER_SYNC` | `subscribe()`, `unsubscribe()`, `pullProgress()`, `pushProgress()`, `updateRating()`, `refreshCredentials()` | tracker |
| `tracker.file` | `CAPABILITY_TRACKER_FILE` | `pullProgress()`, `pushProgress()` | tracker (file-based, no remote API) |
| `tracker.cover` | `CAPABILITY_TRACKER_COVER` | `searchCovers()`, `getCoverById()`, `downloadCover()` | tracker |
| `tracker.cover.upload` | `CAPABILITY_TRACKER_COVER_UPLOAD` | `uploadCover()`, `deleteCover()` | tracker |
| `adapter.enrich` | `CAPABILITY_ADAPTER_ENRICH` | `findMatches()`, `buildLinkContribution()`, `syncEnrichment()` | adapter |
| `adapter.import` | `CAPABILITY_ADAPTER_IMPORT` | `bulkImport()` | adapter |
| `adapter.discover` | `CAPABILITY_ADAPTER_DISCOVER` | `discoverNew()` | adapter |
| `workspace.list` | `CAPABILITY_WORKSPACE_LIST` | `listEntries()` | any (requires `workspace.get`) |
| `workspace.get` | `CAPABILITY_WORKSPACE_GET` | `getEntry()` | any (requires `workspace.list`) |
| `workspace.import` | `CAPABILITY_WORKSPACE_IMPORT` | `bulkImport()` | any |
| `workspace.discover` | `CAPABILITY_WORKSPACE_DISCOVER` | `discoverNew()` | any |
| `plugin.live` | `CAPABILITY_PLUGIN_LIVE` | `queryLive()`, `executeAction()` | any |
| `plugin.cardBadge` | `CAPABILITY_PLUGIN_CARD_BADGE` | `queryBatch()` | any |
| `plugin.filter` | `CAPABILITY_PLUGIN_FILTER` | `queryFilter()` | any |

**Retired capability (loader rejects):** `adapter.workspace` → use `workspace.list` + `workspace.get` instead.

`workspace.list` and `workspace.get` must always be declared together; the loader rejects either without the other.

---

## Tracker authoring guide

### plugin-package.json for trackers

```json
{
  "pluginName": "mytracker",
  "pluginType": "tracker",
  "pluginContractVersion": "1.0.0",
  "hostApiVersion": "1.0.0",
  "capabilities": ["tracker.search", "tracker.sync", "tracker.cover"],
  "entrypoints": {
    "pluginModule": "apiwrappers/reg-mytracker/plugin-module.cjs",
    "settingsFile": "apiwrappers/reg-mytracker/mytracker-api-settings.json"
  },
  "iconPath": "images/mytracker-icon.svg",
  "syncOptions": {
    "searchRequiresAuth": true,
    "supportsStatusSync": true,
    "supportsRatingSync": true,
    "supportsChapterSync": true,
    "supportsVolumeSync": false,
    "statusVocabulary": {
      "READING":      "reading",
      "COMPLETED":    "completed",
      "PLAN_TO_READ": "plan_to_read",
      "ON_HOLD":      "on_hold",
      "DROPPED":      "dropped",
      "RE_READING":   null
    }
  }
}
```

### syncOptions reference

| Field | Type | Description |
|---|---|---|
| `searchRequiresAuth` | boolean | When `true`, `tracker.search` / `link/findMatches` requires a valid credential. When `false`, search is available without sign-in. |
| `supportsStatusSync` | boolean | Whether the tracker API has a writable reading status field. |
| `supportsRatingSync` | boolean | Whether the tracker API has a writable rating field. |
| `supportsChapterSync` | boolean | Whether the tracker API has a writable chapter field. |
| `supportsVolumeSync` | boolean | Whether the tracker API has a writable volume field. |
| `statusVocabulary` | object | Maps all 6 local status keys to remote values. Required. |

### statusVocabulary guide

`statusVocabulary` maps each of the 6 local reading statuses to the remote value your tracker API expects. All 6 keys must be present; missing keys cause loader rejection.

| Local status key | Meaning |
|---|---|
| `READING` | Currently reading |
| `COMPLETED` | Finished |
| `PLAN_TO_READ` | On the to-read list |
| `ON_HOLD` | Paused |
| `DROPPED` | Abandoned |
| `RE_READING` | Reading again |

Setting a key to `null` means the tracker has no native concept for that status. The host skips the `subscribe()` or `pushProgress()` call for null-mapped statuses and emits a notification to the user. Users can promote a null entry to a custom remote value via host settings without touching the manifest — user settings win over manifest defaults.

```json
"statusVocabulary": {
  "READING":      "Reading List",
  "PLAN_TO_READ": "Wish List",
  "COMPLETED":    "Complete List",
  "DROPPED":      "Unfinished",
  "ON_HOLD":      "Hold List",
  "RE_READING":   null          ← skipped; user can override in settings
}
```

### Tracker methods

**`tracker.sync` required methods:**

```ts
subscribe(
  pluginEntryId: string,
  context: {
    readingStatus: string   // local status name e.g. 'READING'
    chapter?: number
    rating?: number
  }
): Promise<void>

unsubscribe(pluginEntryId: string): Promise<void>
pullProgress(pluginEntryId: string): Promise<PluginProgressDTO>
pushProgress(pluginEntryId: string, progress: PluginProgressDTO): Promise<void>
updateRating(pluginEntryId: string, rating: number): Promise<void>
refreshCredentials(currentCredential: PluginCredential | null): Promise<PluginCredential | null>
```

The host enforces `statusVocabulary` mapping before calling `subscribe()` or `pushProgress()`. If the mapped value is `null`, the call is skipped — the plugin never sees it.

### subscribe() context parameter

```ts
context: {
  readingStatus: string   // local status name ('READING', 'COMPLETED', etc.)
  chapter?: number        // current chapter at subscribe time
  rating?: number         // user rating at subscribe time (0–10)
}
```

Map `context.readingStatus` to the remote value via your tracker's internal status table. The host has already verified the vocabulary mapping is non-null before calling.

---

## Adapter authoring guide

### plugin-package.json for adapters

Adapters have no `syncOptions` block. They typically declare workspace capabilities and `adapter.enrich`.

```json
{
  "pluginName": "myadapter",
  "pluginType": "adapter",
  "pluginContractVersion": "1.0.0",
  "hostApiVersion": "1.0.0",
  "capabilities": [
    "adapter.enrich",
    "workspace.list",
    "workspace.get",
    "plugin.live",
    "plugin.cardBadge",
    "plugin.filter"
  ],
  "entrypoints": {
    "pluginModule": "apiwrappers/reg-myadapter/plugin-module.cjs",
    "settingsFile": "apiwrappers/reg-myadapter/plugin-settings.json"
  },
  "workspace": {
    "workspaceId": "plugin:myadapter",
    "enabled": true,
    "displayLabel": "My Adapter",
    "iconPath": "images/myadapter-icon.svg",
    "cardDisplay": {
      "titleField": "title",
      "altNameField": "altTitles",
      "statusField": "entryStatus",
      "metricField": "chapterCount",
      "badgeFields": []
    },
    "sortableFields": ["title", "lastUpdated"],
    "detailLayout": [
      { "sectionId": "overview", "type": "stat-grid", "label": "Overview", "fields": ["entryStatus", "chapterCount"] },
      { "sectionId": "live",     "type": "live-embed", "label": "Live Data" }
    ]
  },
  "filterSchema": {
    "entryStatus": {
      "type": "enum",
      "values": ["active", "completed", "unknown"],
      "label": "Entry status"
    }
  }
}
```

**Workspace block validation rules:**
- `workspaceId` must be `plugin:<pluginName>`.
- `workspace.list` requires `workspace.cardDisplay`.
- `workspace.get` requires non-empty `workspace.detailLayout[]`.
- A `detailLayout` section with `type: "live-embed"` requires `plugin.live` in `capabilities[]`.
- `plugin.filter` requires a `filterSchema` block.

### Adapter methods

See `reg-adapter-example/` for fully annotated stubs of every required method.

**`adapter.enrich`:**
- `findMatches(title, options?)` — return candidates; used in the link workflow.
- `buildLinkContribution(pluginEntryId)` — return `PluginLinkContribution`; called once on link confirmation.
- `syncEnrichment(localTrackerEntry)` — refresh stable metadata; called on staleness check and on-demand.

**`workspace.list` + `workspace.get`:**
- `listEntries(filters, pagination)` — paginated list. Apply `filters.includeIds`/`excludeIds` server-side; `totalCount` must be post-filter.
- `getEntry(pluginEntryId)` — full `PluginWorkspaceEntry` with typed field map matching `cardDisplay` and `detailLayout` field names.

**`plugin.live`:**
- `queryLive(pluginEntryId)` — returns `PluginLiveQueryResult` discriminated union (`ok | offline | not_found | error`). Timeout: 10 s.
- `executeAction(actionId, pluginEntryId)` — called on per-row action button click. Timeout: 30 s.

**`plugin.cardBadge`:**
- `queryBatch(pluginEntryIds)` — batch badge state. Timeout: 5 s; silent fallback on timeout.

**`plugin.filter`:**
- `queryFilter(spec)` — return UUID array (restrictive; `[]` = no matches). Throw `FilterNotApplicableError` when no field in `spec` matches `filterSchema`; host treats as pass-through.

---

## Credential model

`PluginCredentialBroker` owns all credential storage. Plugins never store or request credentials themselves.

| Method | Who calls it | When |
|---|---|---|
| `getCredential(pluginName)` | Host (ApiPluginHandler) | Before each API invocation that needs auth |
| `setCredential(pluginName, credential)` | Host (sign-in flow) | After successful authentication |
| `clearCredential(pluginName)` | Host | On sign-out or token invalidation |
| `refreshCredentials(current)` | **Plugin** (called by broker) | When `credential.expiresAt` is past or a 401 is received |

`refreshCredentials(currentCredential)` is declared on the plugin wrapper:

```ts
refreshCredentials(currentCredential: PluginCredential | null): Promise<PluginCredential | null>
```

The broker calls it when the cached credential has expired. Return the refreshed credential, or `null` to signal that re-authentication is required. The broker caches the result; the plugin never caches credentials itself.

`PluginCredential` shape:

```ts
interface PluginCredential {
  token: string
  expiresAt?: string    // ISO timestamp; broker uses this to schedule proactive refresh
  metadata?: unknown    // plugin-specific; opaque to the host
}
```

---

## Settings — 3-tier merge

| Tier | Source | Mutability |
|---|---|---|
| 1 — Package defaults | Definition JSON (`default` in schema) | Read-only (baked in) |
| 2 — Plugin-supplied values | Values JSON (`settings` in values file) | Read-only (baked in) |
| 3 — Host overrides | Injected at runtime by the host settings UI | User-editable where `readOnly: false` |

**Tracker example** uses two files merged at build time:
- `example-api-settings.definition.json` — full schema with `default` values
- `example-api-settings.values.json` — plugin-specific overrides
- Build step merges them into `example-api-settings.json` (the effective settings document included in the zip)

**Adapter example** uses a single pre-merged file (`plugin-settings.json`) shipped directly in the zip. Both approaches produce the same effective settings document shape: `{ metadata, schema, settings }`.

**Path token expansion:** Settings of type `string` that contain `%USER_HOME%` or `%TEMP%` are expanded by the host before the plugin receives them. Plugins receive already-expanded absolute paths and must not call any path-expansion function themselves.

**Required settings document shape:**

```json
{
  "metadata": {
    "componentName": "MyPluginAPI",
    "settingsContractVersion": "1.0.0"
  },
  "schema": {
    "ui.label": { "type": "string", "default": "My Plugin", "readOnly": true, "isBasic": false, "category": "general", "order": 10 }
  },
  "settings": {
    "ui.label": "My Plugin"
  }
}
```

---

## Build output

**Tracker example:**
```
npm run build
# → dist/manga-list-plugin-template-runtime-<version>.zip
```

**Adapter example:**
```
npm run build:adapter-example
# → src/runtime/apiwrappers/reg-adapter-example/build/reg-adapter-example.zip
```

ZIP contents (both examples follow this layout):

```
plugin-package.json                              ← stamped manifest
apiwrappers/
  plugindtocontract.cjs
  reg-<name>/
    plugin-module.cjs
    api-wrapper-<name>.cjs
    api-settings-<name>.cjs
    <name>-api-settings.json   OR   plugin-settings.json
```

The loader reads `plugin-package.json` first, validates the manifest, then requires `entrypoints.pluginModule` to load `WrapperClass` and `SettingsClass`.

---

## Contract versioning

`PLUGIN_CONTRACT_VERSION` in `plugindtocontract.cjs` governs the `PluginAPILike` shape.

| Bump | Meaning | Action required |
|---|---|---|
| **Major** | Breaking change to `PluginAPILike` or manifest format | All plugins must update before next release |
| **Minor** | New optional capability or field | Plugins may ignore new items initially |

Adding a new capability constant requires:
1. A new entry in `plugindtocontract.cjs`.
2. Corresponding method(s) added to `PluginAPILike` in `plugintypedefs.d.ts`.
3. An entry in the capability constants table above and in §5 of the system plan.

---

## How to use this template

### Tracker plugin

```bash
git clone https://github.com/dcostaz/manga-list-tracker-template.git manga-list-mytracker
cd manga-list-mytracker
```

1. Copy `src/runtime/apiwrappers/reg-example/` to `src/runtime/apiwrappers/reg-mytracker/` and rename all `example` occurrences to `mytracker`.
2. Update `plugin-package.json` at the repo root: set `pluginName`, `capabilities`, `syncOptions.statusVocabulary`.
3. Implement `search()`, `subscribe()`, `pullProgress()`, `pushProgress()`, `updateRating()`, `refreshCredentials()` in the wrapper class.
4. Update `scripts/build-runtime-plugin-package.cjs`: update `FILE_MAPPINGS` and `SETTINGS_*` paths.

```bash
npm install && npm test && npm run build
```

### Adapter plugin

1. Copy `src/runtime/apiwrappers/reg-adapter-example/` to `src/runtime/apiwrappers/reg-myadapter/`.
2. Rename all `adapter-example` occurrences to `myadapter`.
3. Update `plugin-package.json` inside the directory: `pluginName`, `workspace.workspaceId`, `filterSchema`, `cardDisplay` field names.
4. Implement all adapter methods (see stubs in `api-wrapper-adapter-example.cjs`).
5. Copy `scripts/build-adapter-example-package.cjs` to `scripts/build-myadapter-package.cjs` and update paths.

```bash
npm install && npm test && node scripts/build-myadapter-package.cjs
```

---

## License

MIT
