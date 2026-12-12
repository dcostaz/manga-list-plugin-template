# reg-adapter-example

An adapter on `@manga-list/plugin-sdk`, contract **4.10.0**: a plugin whose source is a local file the host grants it,
built with the same `definePlugin` as the tracker example (`../reg-example/`). Copy this folder for a new adapter and
rename `adapter-example` throughout; the steps are the repo README's *Make a new adapter*.

```
source-adapter-example.cjs        reach: reads the data file at the call's path grant; unreadable → source_error
mapping-adapter-example.cjs       map: source entry → contribution, live data, card summary, workspace entry
plugin-adapter-example.cjs        declare and bind: definePlugin({ manifest, settings, createClient, methods })
plugin-package.json               the manifest
adapter-example-settings.json     the settings document { metadata, schema, settings }
web/index.html                    the plugin's own workspace surface
```

- **Access is `file-path`.** The manifest's `filePathOptions.fields` names the setting that holds the path; the host
  resolves it per call and sends it in `callContext.credential`. A binding reads `view.paths`; the SDK
  removes the path keys from `view.settings`, so the path is never read from settings.
- **Offers:** `enrich`, `watch.entry`, `watch.summary`; an entry the source does not have is `not_found`, never a
  link state.
- **`filterable`:** `filterSchema` declares the Filters Panel fields; `queryFilter` returns the matching ids and the SDK
  answers `{ applicable, pluginEntryIds }`, a spec naming no schema field being not applicable.
- **The workspace:** the `workspace.entry` block binds `listEntries` and `getEntry`, the surface's own-data reads;
  their entries carry `pluginEntryId`, `title` and `altTitles` for the host, the rest for the surface.
- **The surface** (`web/index.html`) sends only the callbacks `workspace.callbacks` declares: `find-in-mangalist`
  hands the entry's title to Manga List's search; `read-now` opens Manga List's reader for the entry. When
  the title matches a Manga List entry already linked to another of this plugin's entries, `read-now` answers a
  question instead (`opened: false`, `ask`): the page shows its `message` with *Open it*, which sends `read-now` again
  with `openEntry: ask.entry.uuid`, and *Cancel*. The example declares no `retrieve.*` offers, so *Read* opens
  Manga List's own content, or the host answers `nothing_to_open` with the words to show. The page shows each action
  only when the signed-in user may use its act (`getUserActs()`, `onUserActsChanged()`; every act while the host
  has said none). A plugin that declares `bookmark` gets the same kind of question from it: show the entry's
  `ask.message` with *Bookmark it*, which sends `bookmark` again with `bookmarkEntry: ask.entry.uuid`, and *Cancel*.
- **An unreadable source is `source_error`**, never an empty answer.

`npm run build:adapter-example` builds `build/adapter-example-<contract>-<commit>.zip`;
`tests/unit/adapter-example.test.cjs` runs the SDK's contract suite with the adapter cases against
`tests/fixtures/adapter-example-data.json`.
