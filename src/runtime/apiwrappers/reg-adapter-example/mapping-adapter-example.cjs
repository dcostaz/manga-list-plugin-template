'use strict';

/**
 * The mapping: MAP. Pure functions from the source's entries to the contract's shapes (the SDK's types).
 * Never link state: an entry the source does not have is the binding's `not_found`.
 */

/** @typedef {import('./source-adapter-example.cjs').SourceEntry} SourceEntry */

/** @param {SourceEntry} e */
function contribution(e) {
    return {
        pluginEntryId: e.id,
        displayTitle: e.title,
        altTitles: Array.isArray(e.altTitles) ? e.altTitles : [],
        sourceLinks: e.url ? [{ label: 'Source', url: e.url }] : [],
        syncedAt: new Date().toISOString(),
    };
}

/** @param {SourceEntry} e */
function liveData(e) {
    return {
        pluginEntryId: e.id,
        displayTitle: e.title,
        statusLabel: e.status,
        fetchedAt: new Date().toISOString(),
        sections: [{ type: /** @type {const} */ ('stat-grid'), fields: [{ label: 'Latest chapter', value: e.latestChapter ?? '-' }] }],
    };
}

/** @param {SourceEntry} e */
function cardSummary(e) {
    return {
        label: e.status,
        status: e.status,
        latestChapter: typeof e.latestChapter === 'number' ? e.latestChapter : null,
        lastUpdated: e.updatedAt || null,
    };
}

/** The plugin's own catalog entry: the three host-read fields, then what the workspace renders. @param {SourceEntry} e */
function workspaceEntry(e) {
    return {
        pluginEntryId: e.id,
        title: e.title,
        altTitles: Array.isArray(e.altTitles) ? e.altTitles : [],
        status: e.status,
        latestChapter: typeof e.latestChapter === 'number' ? e.latestChapter : null,
        url: e.url || null,
    };
}

module.exports = { contribution, liveData, cardSummary, workspaceEntry };
