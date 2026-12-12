'use strict';

/**
 * The client: REACH and EXCHANGE.
 *
 * Talks to the source and nothing else: endpoints, the auth strategy, throttle names, pagination. Returns the
 * source's own shapes, untouched; never imports the contract. Everything about the call — the credential, the
 * identity, the signal — reaches it through `view.http`, which the SDK binds per call; the client keeps no state.
 *
 * Convention (the template's): one source call per contract method, named after it, so the SDK binds
 * `mapping.<method>(await client.<method>(...args))` with no hand-written bindings. A source that needs a
 * different shape can still give explicit bindings in plugin-<id>.cjs.
 *
 * The example source ("example.invalid"): a session login, series reads, a paginated library, chapters and
 * pages. Replace every call with your source's.
 */

const { PluginError, isPluginError, resultCapOf } = require('@manga-list/plugin-sdk');

/**
 * The auth strategy: a session login. `exchange` turns the credential into tokens; `apply` puts them on a
 * request; the SDK caches them per identity and re-exchanges once on a 401.
 */
const auth = {
    /**
     * @param {{ username?: string, password?: string } | null} credential
     * @param {{ http: any, settings: Record<string, unknown> }} ctx
     */
    async exchange(credential, { http, settings }) {
        const response = await http.post(endpoint(settings, 'login'), {
            username: credential && credential.username,
            password: credential && credential.password,
        }, { endpoint: 'login' });
        const session = response && response.data && response.data.session;
        if (typeof session !== 'string' || !session) {
            throw new PluginError('source_error', 'the login answer carried no session');
        }
        const expiresIn = Number(response.data.expiresIn) || 3600;
        return { tokens: { session: { value: session, expiresAt: Date.now() + expiresIn * 1000 } } };
    },
    /**
     * @param {Record<string, { value: string }>} tokens
     * @param {Record<string, any>} config
     */
    apply(tokens, config) {
        return { ...config, headers: { ...(config.headers || {}), Authorization: `Bearer ${tokens.session.value}` } };
    },
};

/**
 * @param {Record<string, unknown>} settings
 * @param {string} name
 * @param {Record<string, string>} [params]
 * @returns {string}
 */
function endpoint(settings, name, params = {}) {
    const base = String(settings['api.baseUrl'] || '');
    let url = String(settings[`api.endpoints.${name}.template`] || '').replace('${baseUrl}', base);
    for (const [key, value] of Object.entries(params)) {
        url = url.replace(`{${key}}`, encodeURIComponent(value));
    }
    return url;
}

/**
 * Called once per plugin instance; returns the per-call client factory.
 * @param {{ settings: Record<string, unknown> }} deps
 */
function createClient({ settings }) {
    const perPage = Number(settings['api.endpoints.library.perPage']) || 50;
    /** @param {string} name @param {Record<string, string>} [params] */
    const url = (name, params) => endpoint(settings, name, params);

    /** @param {any} view */
    return (view) => {
        const http = view.http;
        /** @param {Record<string, any>} config */
        const authed = (config) => http.authedRequest(config);
        /** @param {string} target */
        const bytes = async (target) => Buffer.from((await http.get(target, { responseType: 'arraybuffer', endpoint: 'image' })).data);

        return {
            /**
             * `allHits` (Tracker Search only) asks the source for every hit up to the plugin's result cap;
             * without it, the source's own answer as always.
             * @param {string} query @param {import('@manga-list/plugin-sdk').PluginSearchOptions} [options]
             */
            async search(query, options = {}) {
                const params = options.allHits ? { q: query, limit: resultCapOf(settings) } : { q: query };
                return (await http.get(url('search'), { params, endpoint: 'search', timeoutKind: 'search' })).data.results;
            },
            /** @param {string} id */
            async lookup(id) {
                return (await http.get(url('series', { id }), { endpoint: 'series' })).data;
            },
            /** @param {string} id */
            async enrich(id) {
                return (await http.get(url('series', { id }), { endpoint: 'series' })).data;
            },
            /** @param {{ title: string }} query @param {{ pluginEntryId?: string }} [options] */
            async searchCovers(query, options = {}) {
                const id = options.pluginEntryId || (await this.search(query.title))[0]?.id;
                return id ? (await this.lookup(String(id))).covers || [] : [];
            },
            /** @param {string} coverId */
            async downloadCover(coverId) {
                return bytes(`${settings['api.baseUrl']}/covers/${encodeURIComponent(coverId)}`);
            },
            /** @param {string} id */
            async pullProgress(id) {
                try {
                    return (await authed({ method: 'get', url: url('libraryEntry', { id }), endpoint: 'library' })).data;
                } catch (error) {
                    if (isPluginError(error) && error.code === 'not_found') return null; // not on the list
                    throw error;
                }
            },
            /** @param {{ pluginEntryId: string, chapter?: number, rating?: number }} entry */
            async pushProgress(entry) {
                return (await authed({ method: 'put', url: url('libraryEntry', { id: entry.pluginEntryId }), data: { chapter: entry.chapter, rating: entry.rating }, endpoint: 'library' })).data;
            },
            /**
             * The whole library: the source pages it, the host never sees pages. A page the client cannot
             * read is `source_error`, never a short or empty library: the host would take the missing entries
             * for entries gone from the list.
             */
            async getReadingList() {
                /** @type {any[]} */
                const all = [];
                for (let page = 1; page; ) {
                    const data = (await authed({ method: 'get', url: url('library'), params: { page, perPage }, endpoint: 'library' })).data;
                    if (!data || !Array.isArray(data.entries)) throw new PluginError('source_error', `the library answered no entries for page ${page}`);
                    all.push(...data.entries);
                    page = data.nextPage || 0;
                }
                return all;
            },
            /** @param {{ pluginEntryId: string, status: string }} entry */
            async subscribe(entry) {
                return (await authed({ method: 'put', url: url('libraryEntry', { id: entry.pluginEntryId }), data: { state: entry.status }, endpoint: 'library' })).data;
            },
            /**
             * Removed means on none of the user's lists at the source: whatever the list read returns. A source
             * with several lists removes the entry from each, or from the one the source says holds it.
             * @param {string} id
             */
            async unsubscribe(id) {
                try {
                    await authed({ method: 'delete', url: url('libraryEntry', { id }), endpoint: 'library' });
                } catch (error) {
                    if (!(isPluginError(error) && error.code === 'not_found')) throw error; // already absent: idempotent
                }
                return {};
            },
            /** @param {string} id */
            async queryLive(id) {
                return (await http.get(url('series', { id }), { endpoint: 'series' })).data;
            },
            /** @param {string} id */
            async summarizeEntries(id) {
                return (await http.get(url('series', { id }), { endpoint: 'series' })).data;
            },
            /** @param {string} id @param {{ language?: string }} [options] */
            async listChapters(id, options = {}) {
                return (await http.get(url('chapters', { id }), { params: { lang: options.language }, endpoint: 'chapters' })).data;
            },
            /** @param {string} id @param {string} chapterId */
            async listPages(id, chapterId) {
                return (await http.get(url('pages', { chapterId }), { endpoint: 'pages' })).data.pages || [];
            },
            /** @param {string} id @param {string} chapterId @param {string} pageKey */
            async downloadPage(id, chapterId, pageKey) {
                return bytes(`${settings['api.baseUrl']}/pages/${encodeURIComponent(pageKey)}`);
            },
        };
    };
}

module.exports = { createClient, auth, endpoint };
