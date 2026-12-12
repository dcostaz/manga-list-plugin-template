'use strict';

/**
 * The fixture set: the example source ("example.invalid") as an axios-shaped handler for the SDK's
 * createStubAxios(). Source-shaped answers, so the conformance suite exercises the real client and mapping.
 * Replace with your source's answers when you clone the template.
 *
 * The library is two pages, three entries: the suite's `sync.list.returns-the-whole-library` case expects 3.
 */

const BASE = 'https://api.example.invalid/v1';
const SERIES = {
    id: 1, name: 'One', altNames: ['Uno'], description: 'A series.\nIn two lines.', status: 'ongoing', latestChapter: 10, score: 92,
    genres: ['Action', 'Fantasy'], year: 2017, contentRating: 'suggestive', rating: 8.1, follows: 1200, coverUrl: `${BASE}/covers/c-1`,
    covers: [{ id: 'c-1', url: `${BASE}/covers/c-1`, volume: 1 }],
};
/** A thin result: the source answers a title and nothing else (what it does not hold is absent). */
const THIN = { id: 4, name: 'Four', score: 81 };
/** A cancelled series. */
const CANCELLED = { id: 5, name: 'Five', status: 'cancelled', score: 60 };
const LIBRARY = [
    { seriesId: 1, name: 'One', altNames: ['Uno'], state: 'reading', chapter: 3, rating: 8, updatedAt: '2026-01-01T00:00:00Z' },
    { seriesId: 2, name: 'Two', state: 'considering', chapter: null, rating: null, updatedAt: null },
    { seriesId: 3, name: 'Three', state: 'completed', chapter: 120, rating: 9, updatedAt: null },
];

/** @param {Record<string, any>} config */
function authorized(config) {
    return !!(config.headers && /^Bearer session-/.test(config.headers.Authorization || ''));
}

/**
 * @param {Record<string, any>} config
 * @returns {{ status: number, data?: unknown }}
 */
function sourceHandler(config) {
    const url = String(config.url || '');
    const method = String(config.method || 'get').toLowerCase();
    const path = url.startsWith(BASE) ? url.slice(BASE.length) : url;

    if (path === '/auth/login') {
        const ok = config.data && config.data.username && config.data.password === 'right';
        return ok ? { status: 200, data: { session: `session-${config.data.username}`, expiresIn: 3600 } } : { status: 401, data: {} };
    }
    if (path.startsWith('/me/')) {
        if (!authorized(config)) return { status: 401, data: {} };
        if (path === '/me/library') {
            const page = Number(config.params && config.params.page) || 1;
            return { status: 200, data: page === 1 ? { entries: LIBRARY.slice(0, 2), nextPage: 2 } : { entries: LIBRARY.slice(2), nextPage: null } };
        }
        const id = decodeURIComponent(path.split('/').pop() || '');
        if (id === 'missing') return { status: 404, data: {} };
        if (method === 'put') return { status: 200, data: { seriesId: id, ...(config.data || {}) } };
        if (method === 'delete') return { status: 204, data: null };
        return { status: 200, data: { ...LIBRARY[0], seriesId: id } };
    }
    if (path === '/series') {
        // The source's own page is two hits; `limit` (sent with allHits) asks for up to that many.
        const all = [SERIES, THIN, CANCELLED];
        const limit = Number(config.params && config.params.limit) || 2;
        return { status: 200, data: { results: all.slice(0, limit) } };
    }
    if (/^\/series\/[^/]+\/chapters$/.test(path)) {
        return { status: 200, data: { chapters: [{ id: 'ch-1', title: 'Chapter 1', number: 1, lang: '', pages: 18 }], languages: [] } };
    }
    if (/^\/series\/[^/]+$/.test(path)) {
        const id = decodeURIComponent(path.split('/').pop() || '');
        if (id === 'missing') return { status: 404, data: {} };
        const known = [SERIES, THIN, CANCELLED].find((x) => String(x.id) === id);
        return { status: 200, data: known ? { ...known } : { ...SERIES, id } };
    }
    if (/^\/chapters\/[^/]+\/pages$/.test(path)) return { status: 200, data: { pages: [{ key: 'p-1', n: 1, bytes: 1024 }] } };
    if (/^\/(covers|pages)\//.test(path)) return { status: 200, data: new Uint8Array([1, 2, 3]) };
    return { status: 404, data: {} };
}

module.exports = { sourceHandler, BASE, LIBRARY, SERIES, THIN, CANCELLED };
