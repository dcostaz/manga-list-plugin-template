# manga-list-plugin-template

The starting point for a Manga List **tracker** plugin on contract **4.10.0**, built on
[`@manga-list/plugin-sdk`](https://github.com/dozlab-net/manga-list-plugin-sdk). The contract version is the SDK's
version: its types and its conformance suite (`@manga-list/plugin-sdk/testing`) are what a plugin is checked against,
and this template is their worked example.

An **adapter** (a plugin whose source is local files rather than a remote service) starts from the adapter example,
`src/runtime/apiwrappers/reg-adapter-example/`: the same `definePlugin`, with `file-path` access, `filterable` and a
workspace surface (see *Make a new adapter* below, and its own README). Its surface shows *Read* (`read-now`) with its
question, and only the actions the signed-in user may use.

## A tracker is three files and a manifest

```
src/runtime/apiwrappers/reg-<id>/
  client-<id>.cjs                       reach and exchange: endpoints, the auth strategy, pagination, throttle names
  mapping-<id>.cjs                      map: pure functions, the source's answer → the contract's DTO
  plugin-<id>.cjs                       declare: definePlugin({ manifest, auth, createClient, mapping })
  plugin-package.json                   the manifest: what the plugin declares
  <id>-api-settings.definition.json     the settings schema
  <id>-api-settings.values.json         the settings values
tests/fixtures/<source>-source.cjs      the source's answers, for the suite
```

`plugin-<id>.cjs` is the same for every tracker: it names its siblings from the manifest's `pluginName`, and the
SDK binds every method the declared offers need **by convention** — `mapping.<method>(await client.<method>(...))`,
array methods once per entry. So the client exposes one source call per contract method, named after it, and the
mapping one function per method whose answer needs translating. Where a source cannot follow the convention, add
an explicit `methods: { <method>: async (view, ...args) => … }` binding in `plugin-<id>.cjs`; it wins.

## Where a plugin runs

From a 4.11.0 host, each plugin runs in a process of its own: the host loads none of its code, and a plugin that
stalls or crashes stops only itself. Nothing in these files changes for it. What a plugin keeps in memory (a token, a
handle, a throttle's state) lives in that process and is lost when it ends; the host starts it again and builds a new
instance, so keep nothing a new instance can't build again. A call that runs past its ceiling while the process gives
no answer ends unanswered, and a write that ends that way is recorded as unknown, never as refused. The settings class
is the host's, built from the settings file the manifest names (`entrypoints.settingsFile`): the host no longer reads
one from the plugin's module.

## Make a new tracker

1. Copy the repo; rename `reg-example` to `reg-<id>` and every `example` file name to `<id>`.
2. **Manifest** (`plugin-package.json`):
   - `pluginName` (`<id>`), `displayName`, `pluginType: "tracker"`, `pluginContractVersion` (the SDK version you
     build against), `hostApiVersion: "1.0.0"`, `entrypoints` (`apiwrappers/reg-<id>/plugin-<id>.cjs`,
     `apiwrappers/reg-<id>/<id>-api-settings.json`).
   - `capabilities`: only what the source really offers; drop the rest. The SDK refuses a declared
     offer with no method and a binding no declared offer needs. `subscribe.add` comes with `subscribe.remove`: a
     title the plugin can put on a list it can take off; the SDK refuses one without the other.
   - `syncOptions.statusVocabulary` (with `subscribe.add`): `push` names every host status (`null` where the
     source has no such list), `pull` maps every token the source returns; tokens are the source's own.
   - `syncOptions.progressAxes` (with `sync.pull`/`sync.push`): `chapter`, `rating`, or `{ axis, scale }`.
   - `watchOptions.wholeHolding` (with `watch.list`): `true` only where the system's list is the source's whole
     holding, so an entry missing from it is missing from the source; a tracker's system list is the system account's
     reading list, not the catalogue, so a tracker declares `false`.
   - `searchOptions.requiresCredential` and `retrieveOptions.requiresCredential`: whether the source needs a
     credential for those offers.
   - `credentialOptions.fields`: the fields the Credentials form shows and the credential your auth strategy
     receives.
   - `iconPath`, and an `images/` folder beside the manifest, when the plugin has an icon: the host serves them
     through `plugin-asset://`.
3. **Client** (`client-<id>.cjs`): `createClient({ settings, utils, addNormalizer }) → (view) => client`, and the
   `auth` strategy `{ exchange(credential, { http, settings, previous, reason }), apply(tokens, config),
   isAuthFailure? }`. Every request goes through `view.http` (`get`/`post`/`request`, or `authedRequest` for a
   call that needs the credential); name an `endpoint` so the per-endpoint throttle applies, and pass
   `timeoutKind: 'search'` on search calls. Page internally: the host never sees pagination. The client keeps no
   state between calls; anything per user goes in `view.cache` (keyed by the call's scope), never a token. An answer
   the client cannot read is `source_error`, never an empty list or a `null` the host would take for an answer.
   `unsubscribe` leaves the entry on none of the user's lists at the source: whatever `getReadingList` reads, custom
   lists included, no longer returns it. A push is one call per act: retry inside your transport where the write
   is safe to repeat, or report the entry's error; the host never calls again.
4. **Mapping** (`mapping-<id>.cjs`): pure functions to the contract's DTOs (the SDK's types). Ids are `pluginEntryId`
   (strings), confidence is 0–1, every candidate carries `canonicalUrl`, a status is the source's token, a
   nullable field is `null` and never omitted, `summarizeEntries` reports the source's volatile state and never a
   link state. Every `getReadingList` entry carries `altTitles` — the alternate titles the list answer already has,
   or `null` where it has none; never a series read per entry. A search answered from your cache carries
   `cached`/`fetchedAt` (`markCached()` from the SDK). From contract 4.4.0: a candidate may carry `detail`,
   the record as far as your search answer holds it without its identity, and `lookup` answers its `display` part,
   everything the source holds for the entry; a field the source does not hold is absent, never `null`, `''` or `[]`.
   `seriesStatus` may be `cancelled`. Every candidate is an entry your `lookup` and `enrich` resolve.
   With `options.allHits` (Tracker Search only), the client asks the source for every hit up to
   `resultCapOf(settings)`, its `search.resultCap` setting, and the mapping filters nothing.
5. **Settings**: keep the SDK-read keys (`connection.*`, `retry.*`, `rateLimit.*`, `resilience.circuitBreaker.*`,
   `api.endpoints.<name>.throttle`), add your client's (`api.baseUrl`, `api.endpoints.<name>.template`,
   `cache.ttl.*`, `search.*`, `search.resultCap` among them), keep `ui.label` and `ui.icon`. A credential is never a
   setting: declare its fields in the manifest's `credentialOptions.fields` (step 2). `metadata.componentName` names
   the settings component; `metadata.settingsContractVersion` is `1.2.0` (from contract 4.8.0). Say where your
   settings show in the Settings modal: each card of `metadata.categories` names its `page` (your plugin's name), its
   `group` (`Plugin settings`) and their `pageOrder` and `groupOrder`, and each setting has a plain `label` (what the
   page shows) and `helpText`; the conformance suite warns about a setting without a label. The first card on your page
   (by `order`) may give the page its `pageIcon` (a Lucide icon name, kebab-case, such as `package`) and its
   `pageDescription` (one plain sentence shown under the page's title); a page with neither shows the package icon and
   no sentence. Keep to these keys: they are the ones the settings contract defines.
6. **Fixture**: `tests/fixtures/<source>-source.cjs` answering your client's calls in the source's shapes; point
   `tests/unit/conformance.test.cjs` at it, with two distinct credentials and your library's length. The search
   cases run against it, never against the generic source.
7. Replace the example client and mapping tests with your source's; keep `conformance.test.cjs` and
   `build.test.cjs` as they are.

## Make a new adapter

An adapter's source is local: a file, a folder or a database on the user's computer, which the user points Manga List
at. It is built with the same `definePlugin` as a tracker, from `src/runtime/apiwrappers/reg-adapter-example/`:

```
src/runtime/apiwrappers/reg-<id>/
  source-<id>.cjs                       reach: reads the source at the call's path grant
  mapping-<id>.cjs                      map: pure functions, a source entry → the contract's shapes
  plugin-<id>.cjs                       declare and bind: definePlugin({ manifest, settings, createClient, methods })
  plugin-package.json                   the manifest
  <id>-settings.json                    the settings document: { metadata, schema, settings }
  web/index.html                        the plugin's own workspace surface
tests/fixtures/<id>-data.json           a small copy of the source, for the suite
```

1. Copy the repo; rename `reg-adapter-example` to `reg-<id>` and every `adapter-example` file name to `<id>`, and point
   `scripts/build-adapter-example-package.cjs` and `tests/unit/adapter-example.test.cjs` at the new folder and names.
   A repo that holds only the adapter drops the tracker example: `reg-example/`, its fixtures, `client.test.cjs`,
   `mapping.test.cjs`, `conformance.test.cjs`, the tracker tests in `build.test.cjs`, and the `build` and
   `build:runtime` scripts.
2. **Manifest** (`plugin-package.json`):
   - `pluginName` (`<id>`), `displayName`, `pluginType: "adapter"`, `pluginContractVersion` (the SDK version you
     build against), `hostApiVersion: "1.0.0"`, `entrypoints` (`pluginModule`: `apiwrappers/reg-<id>/plugin-<id>.cjs`,
     `settingsFile`: `apiwrappers/reg-<id>/<id>-settings.json`).
   - `capabilities`: the access offer `file-path`, then only the offers the source really has. The example declares
     `enrich`, `watch.entry`, `watch.summary` and `filterable`.
   - `filePathOptions.fields`: one `{ key, label, kind }` per path the plugin reads, `kind` being `file` or
     `directory`. The user sets them on the plugin's settings page; the host sends them with each call.
   - `filterSchema` (with `filterable`): the fields the Filters Panel offers, each with its `type`, `values` and `label`.
   - `workspace` (when the plugin has a page of its own): `workspaceId` (`plugin:<id>`), `enabled`, `displayLabel`,
     `entry` (`web/index.html`) and `callbacks`, only those the page sends. The example's are `get-info`,
     `find-in-mangalist` and `read-now`.
3. **Source** (`source-<id>.cjs`): `createClient() → (view) => client`. Each call reads the source at
   `view.paths.<key>`, the path grant that arrives with the call; a path is never read from settings, and the SDK
   removes the path keys from `view.settings`. A database is opened through `view.sqlite`, the host's SQLite driver
   (the package carries no driver of its own), read-only unless the plugin's offers write. Open the handles a call
   needs in that call and close them; a handle kept open between calls is the plugin's own state, keyed by its path.
   Any network call goes through `view.http`. A source the client cannot read, or a database that cannot be opened,
   is `PluginError('source_error', …)`, never an empty answer: an empty answer means the source has nothing.
4. **Mapping** (`mapping-<id>.cjs`): pure functions from a source entry to what each offer answers: the `enrich`
   contribution, the `watch.entry` live data, the `watch.summary` card summary, and the workspace entry, which carries
   `pluginEntryId`, `title` and `altTitles` for the host and anything else for your page. Never a link state: an entry
   the source does not have is `not_found`.
5. **Definition** (`plugin-<id>.cjs`): `definePlugin({ manifest, settings, createClient, methods })`, binding one method
   per declared offer; each reads the source once per call:
   - `enrich(view, ids)` and `summarizeEntries(view, ids)`: one answer per id through the SDK's `perEntry`, an unknown
     id failing alone with `not_found`;
   - `queryLive(view, id)` for `watch.entry`;
   - `queryFilter(view, spec)` for `filterable`: the matching ids; the SDK answers `{ applicable, pluginEntryIds }`, and
     a filter naming no field of your `filterSchema` is not applicable;
   - `listEntries(view, filters, pagination)`, answering `{ entries, totalCount, page, pageSize }`, and
     `getEntry(view, id)`, for the workspace page.
6. **Settings** (`<id>-settings.json`): one document holding `metadata`, `schema` and `settings`, with the same
   `metadata` as a tracker's (step 5 above): its `componentName`, `settingsContractVersion` `1.2.0`, and the cards of
   `metadata.categories` with their page, group, labels and help text. Each `filePathOptions` key is also a key of the
   schema: a string the user can edit (`readOnly: false`), whose default may be empty. Manga List expands its path
   tokens (`%USER_HOME%`, `%TEMP%`) and sends it with each call, and answers for an unset path itself, so the plugin
   is never called without one. Your code reads it from `view.paths`.
7. **Workspace page** (`web/index.html`): it loads `mangalist-sdk://workspace-bridge.js` and talks to Manga List through
   `window.mangalist`: `getOwnEntries(filters, pagination)` lists your entries (your `listEntries`),
   `request(callback, params)` sends a declared callback, and `getUserActs()` with `onUserActsChanged()` say which
   actions the signed-in user may use, so the page shows only those (every action while the host has said none).
   `read-now` may answer a question instead of opening the reader (`opened: false` with `ask`); the example shows
   how to ask it and send `read-now` again.
8. **Fixture and tests**: `tests/fixtures/<id>-data.json` in the source's shape; `adapter-example.test.cjs` runs the
   SDK's contract suite (`runConformance`) against it with the path grant as both credentials. Keep that test; replace
   the example's own behaviour tests with yours.

## Commands

```
npm test          # the contract suite, the client and mapping tests, the build test
npm run typecheck # tsc --noEmit against the SDK's types
npm run build     # dist/<package>-runtime-<version>.zip
npm run build:adapter-example  # reg-adapter-example/build/<id>-<contract>-<commit>.zip
```

The package holds the three files, the manifest (at the root, where the loader reads it, and beside the module),
the merged settings document, and the icon. It never holds the SDK: the host places its own copy beside the
plugin runtime root, where `require('@manga-list/plugin-sdk')` resolves.

The build writes the manifest's `packageVersion` from `package.json`'s `version`; never write it
by hand. With two packages of one plugin on disk, the host loads the one with the higher `packageVersion`, so every
release moves the version: major and minor follow the `pluginContractVersion` the manifest is built for, the patch
counts this plugin's releases at that contract. A host before 4.6.0 ignores the field, so writing it moves no
plugin's `pluginContractVersion`.

## The SDK dependency

`@manga-list/plugin-sdk` is a devDependency pinned to the contract's tag
(`git+https://github.com/dozlab-net/manga-list-plugin-sdk.git#v4.10.0`). A new contract version is a new tag: move the pin with it.

## Manual integration tests

A tracker keeps its live checks in `tests/integration/*.manual.cjs`, run by hand with its credentials in
environment variables; they are not part of `npm test`.
