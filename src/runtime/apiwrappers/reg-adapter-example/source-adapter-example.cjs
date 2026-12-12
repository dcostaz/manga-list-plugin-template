'use strict';

/**
 * The source: REACH. The adapter's source is one local JSON file, an array of
 * `{ id, title, altTitles?, status, latestChapter?, url?, updatedAt? }`. Its path is the call's path grant
 * (`view.paths.dataSourcePath`), never a setting. An unreadable file is `source_error`, never an
 * empty source.
 */

const fs = require('fs').promises;
const { PluginError } = require('@manga-list/plugin-sdk');

/**
 * @typedef {{ id: string, title: string, altTitles?: string[], status: string, latestChapter?: number | null, url?: string | null, updatedAt?: string | null }} SourceEntry
 */

/**
 * @param {Record<string, string> | null} paths - the call's path grant
 * @returns {Promise<SourceEntry[]>}
 */
async function readSource(paths) {
    const file = paths ? paths.dataSourcePath : '';
    let text;
    try {
        text = await fs.readFile(file, 'utf8');
    } catch (error) {
        throw new PluginError('source_error', `the data file could not be read (${error instanceof Error ? error.message : String(error)})`);
    }
    let data;
    try {
        data = JSON.parse(text);
    } catch (error) {
        throw new PluginError('source_error', `the data file is not JSON (${error instanceof Error ? error.message : String(error)})`);
    }
    if (!Array.isArray(data)) {
        throw new PluginError('source_error', 'the data file is not an array of entries');
    }
    return data.filter((e) => e && typeof e === 'object' && typeof e.id === 'string' && e.id);
}

/**
 * The per-call client the SDK builds over each call's view.
 * @returns {(view: { paths: Record<string, string> | null }) => { entries(): Promise<SourceEntry[]> }}
 */
function createClient() {
    return (view) => ({
        entries: () => readSource(view.paths),
    });
}

module.exports = { createClient, readSource };
