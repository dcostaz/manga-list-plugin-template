'use strict';

/**
 * The mapping: MAP. Pure functions, no I/O.
 *
 * One function per contract method whose source answer needs translating, named after the method:
 * `<method>(sourceAnswer, ...theMethodsArguments)` → the contract DTO (the SDK's types).
 * The only place, beside the client, where the source's field names, scales, id encodings and status tokens
 * are known. Status tokens pass through as the source's own: the host resolves them, never the plugin.
 * A method with no function here returns the client's answer as is.
 */

const { SERIES_STATUSES, CONTENT_RATINGS } = require('@manga-list/plugin-sdk');

const SOURCE = 'https://example.invalid';

/** @param {any} s */
const canonicalUrl = (s) => (s && s.id !== undefined ? `${SOURCE}/series/${s.id}` : null);

/** @typedef {import('@manga-list/plugin-sdk').PluginEntryRecord} PluginEntryRecord */
/** @typedef {import('@manga-list/plugin-sdk').PluginEntryDisplay} PluginEntryDisplay */
/** @typedef {import('@manga-list/plugin-sdk').PluginSeriesStatus} PluginSeriesStatus */

/**
 * The source's status as the contract's (`cancelled` is its own).
 * @param {unknown} status
 * @returns {PluginSeriesStatus}
 */
function seriesStatus(status) {
    return SERIES_STATUSES.includes(/** @type {any} */ (status)) ? /** @type {PluginSeriesStatus} */ (status) : 'unknown';
}

/**
 * Drop what the source does not hold: a field is absent, never null, '' or [].
 * @template {Record<string, unknown>} T
 * @param {T} obj
 * @returns {T}
 */
function held(obj) {
    /** @type {Record<string, unknown>} */
    const out = {};
    for (const [key, value] of Object.entries(obj)) {
        if (value === undefined || value === null || value === '' || (Array.isArray(value) && value.length === 0)) continue;
        if (typeof value === 'object' && !Array.isArray(value) && Object.keys(value).length === 0) continue;
        out[key] = value;
    }
    return /** @type {T} */ (out);
}

/** @param {any} s */
function contribution(s) {
    return {
        pluginEntryId: String(s.id),
        displayTitle: s.name,
        altTitles: Array.isArray(s.altNames) ? s.altNames : [],
        description: s.description || undefined,
        seriesStatus: seriesStatus(s.status),
        syncedAt: new Date().toISOString(),
    };
}

/**
 * The display part: what the source holds beyond the contribution, as the source holds it.
 * @param {any} s
 * @returns {PluginEntryDisplay}
 */
function display(s) {
    const alt = Array.isArray(s.altNames) ? s.altNames.filter((/** @type {unknown} */ n) => typeof n === 'string' && n) : [];
    return held({
        titles: typeof s.name === 'string' && s.name
            ? [{ title: s.name, kind: /** @type {const} */ ('main') }, ...alt.map((/** @type {string} */ title) => ({ title, kind: /** @type {const} */ ('alternate') }))]
            : undefined,
        descriptions: typeof s.description === 'string' && s.description ? [{ text: s.description }] : undefined,
        cover: typeof s.coverUrl === 'string' ? { sizes: [{ url: s.coverUrl }] } : undefined,
        contentRating: CONTENT_RATINGS.includes(s.contentRating) ? s.contentRating : undefined,
        statusText: typeof s.statusText === 'string' ? s.statusText : undefined,
        chapters: typeof s.latestChapter === 'number' ? { latest: s.latestChapter } : undefined,
        ratings: typeof s.rating === 'number' ? [{ source: 'Example', value: s.rating, scale: 10 }] : undefined,
        popularity: typeof s.follows === 'number' ? { follows: s.follows } : undefined,
    });
}

/**
 * The record a candidate carries, as far as the search answer holds it, without its identity.
 * @param {any} s
 * @returns {PluginEntryRecord}
 */
function record(s) {
    return held({
        displayTitle: typeof s.name === 'string' ? s.name : undefined,
        altTitles: Array.isArray(s.altNames) ? s.altNames : undefined,
        description: typeof s.description === 'string' ? s.description : undefined,
        seriesStatus: s.status !== undefined ? seriesStatus(s.status) : undefined,
        genres: Array.isArray(s.genres) ? s.genres : undefined,
        year: typeof s.year === 'number' ? s.year : undefined,
        display: display(s),
    });
}

/** @param {any} s */
function volatileSummary(s) {
    return {
        label: typeof s.status === 'string' ? s.status : null,
        status: typeof s.status === 'string' ? s.status : null,
        latestChapter: typeof s.latestChapter === 'number' ? s.latestChapter : null,
        lastUpdated: typeof s.updatedAt === 'string' ? s.updatedAt : null,
    };
}

/**
 * One list entry. Every field is present, `null` where the source's list answer carries none: `altTitles` comes
 * from what the list answer already has, never a series read per entry.
 * @param {any} e
 */
function readingListEntry(e) {
    return {
        pluginEntryId: String(e.seriesId),
        title: e.name ?? null,
        altTitles: Array.isArray(e.altNames) ? e.altNames.filter((/** @type {unknown} */ n) => typeof n === 'string') : null,
        canonicalUrl: `${SOURCE}/series/${e.seriesId}`,
        status: e.state ?? null,
        chapter: typeof e.chapter === 'number' ? e.chapter : null,
        rating: typeof e.rating === 'number' ? e.rating : null,
        volume: null,
        listId: null,
        priority: null,
        lastUpdated: e.updatedAt ?? null,
    };
}

/**
 * One chapter (`PluginChapterSummary`). From contract 4.5.0: its number and its pages where the source states them, else
 * left out: never `0` for a count it doesn't give, never a number read from the title.
 * @param {any} c
 * @returns {import('@manga-list/plugin-sdk').PluginChapterSummary}
 */
function chapterSummary(c) {
    const number = typeof c.number === 'number' && Number.isFinite(c.number) && c.number >= 0 ? c.number : undefined;
    const pages = Number.isInteger(c.pages) && c.pages >= 0 ? c.pages : undefined;
    return {
        id: String(c.id),
        label: c.title || `Chapter ${c.number}`,
        ordering: Number(c.number) || 0,
        language: c.lang || '',
        ...(number !== undefined ? { chapterNumber: number } : {}),
        ...(pages !== undefined ? { pageCount: pages } : {}),
    };
}

module.exports = {
    /** @param {any[]} results */
    search: (results) => (results || []).map((s) => ({
        pluginEntryId: String(s.id),
        title: s.name,
        altTitles: Array.isArray(s.altNames) ? s.altNames : [],
        confidence: typeof s.score === 'number' ? Math.max(0, Math.min(1, s.score / 100)) : 0.5,
        canonicalUrl: canonicalUrl(s),
        detail: record(s),
    })),
    /** `search.lookup`: the entry in full, its display part included. @param {any} s */
    lookup: (s) => ({ ...contribution(s), canonicalUrl: canonicalUrl(s), display: display(s) }),
    /** @param {any} s */
    enrich: (s) => ({ contribution: contribution(s) }),
    /** @param {any[]} covers */
    searchCovers: (covers) => (covers || []).map((c) => ({ coverId: String(c.id), imageUrl: c.url, volumeNumber: c.volume ?? undefined })),
    /** @param {any} e @param {string} id */
    pullProgress: (e, id) => ({
        pluginEntryId: String(id),
        status: e ? e.state ?? null : null,
        chapter: e && typeof e.chapter === 'number' ? e.chapter : null,
        rating: e && typeof e.rating === 'number' ? e.rating : null,
        lastUpdated: e ? e.updatedAt ?? null : null,
    }),
    /** @param {any} e */
    pushProgress: (e) => ({ applied: { chapter: e.chapter, rating: e.rating } }),
    /** @param {any[]} entries */
    getReadingList: (entries) => (entries || []).map(readingListEntry),
    /** @param {any} e @param {{ status: string }} entry */
    subscribe: (e, entry) => ({ listId: null, status: e && e.state ? e.state : entry.status }),
    /** @param {any} s @param {string} id */
    queryLive: (s, id) => ({
        status: 'ok',
        data: {
            pluginEntryId: String(id),
            displayTitle: s.name,
            statusLabel: s.status,
            fetchedAt: new Date().toISOString(),
            sections: [{ type: 'stat-grid', fields: [{ label: 'Latest chapter', value: s.latestChapter ?? '—' }] }],
        },
    }),
    /** @param {any} s */
    summarizeEntries: (s) => ({ summary: volatileSummary(s) }),
    /** @param {any} data */
    listChapters: (data) => ({
        chapters: (data.chapters || []).map(chapterSummary),
        availableLanguages: Array.isArray(data.languages) ? data.languages : [],
    }),
    /** @param {any[]} pages */
    listPages: (pages) => pages.map((p) => ({ pageKey: String(p.key), pageNumber: Number(p.n), ...(typeof p.bytes === 'number' ? { sizeHint: p.bytes } : {}) })),
};
