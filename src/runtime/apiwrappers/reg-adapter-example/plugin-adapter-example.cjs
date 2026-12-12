'use strict';

/**
 * The definition: DECLARE and bind.
 *
 * The same `definePlugin` the tracker example uses: what must be bound follows the manifest. Here the access
 * offer is `file-path` (the path arrives in each call, `view.paths`), the operation offers are `enrich`,
 * `watch.entry` and `watch.summary`, `filterable` binds `queryFilter`, and the manifest's `workspace.entry`
 * block binds the two own-data reads. Each binding reads the source once per call.
 */

const { definePlugin, perEntry, PluginError } = require('@manga-list/plugin-sdk');
const manifest = require('./plugin-package.json');
const settings = require('./adapter-example-settings.json');
const { createClient } = require('./source-adapter-example.cjs');
const map = require('./mapping-adapter-example.cjs');

/** @typedef {import('./source-adapter-example.cjs').SourceEntry} SourceEntry */

/**
 * @param {SourceEntry[]} entries
 * @param {string} id
 */
function find(entries, id) {
    const e = entries.find((x) => x.id === id);
    if (!e) throw new PluginError('not_found', `the source has no entry '${id}'`);
    return e;
}

module.exports = definePlugin({
    manifest,
    settings,
    createClient,
    methods: {
        async enrich(view, ids) {
            const entries = await view.client.entries();
            return perEntry(ids, async (/** @type {string} */ id) => ({ contribution: map.contribution(find(entries, id)) }));
        },
        async queryLive(view, id) {
            return { status: 'ok', data: map.liveData(find(await view.client.entries(), id)) };
        },
        async summarizeEntries(view, ids) {
            const entries = await view.client.entries();
            return perEntry(ids, async (/** @type {string} */ id) => ({ summary: map.cardSummary(find(entries, id)) }));
        },
        async queryFilter(view, spec) {
            const wanted = spec.fields.entryStatus;
            const entries = /** @type {SourceEntry[]} */ (await view.client.entries());
            return entries.filter((e) => e.status === wanted).map((e) => e.id);
        },
        async listEntries(view, filters, pagination) {
            const f = filters && typeof filters === 'object' ? filters : {};
            const q = typeof f.search === 'string' ? f.search.toLowerCase() : '';
            const entries = /** @type {SourceEntry[]} */ (await view.client.entries());
            const all = entries.filter((e) => !q || e.title.toLowerCase().includes(q));
            const page = pagination && pagination.page > 0 ? pagination.page : 1;
            const pageSize = pagination && pagination.pageSize > 0 ? pagination.pageSize : 50;
            return {
                entries: all.slice((page - 1) * pageSize, page * pageSize).map(map.workspaceEntry),
                totalCount: all.length,
                page,
                pageSize,
            };
        },
        async getEntry(view, id) {
            return map.workspaceEntry(find(await view.client.entries(), id));
        },
    },
});
