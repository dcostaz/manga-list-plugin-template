'use strict';

/**
 * An example client test: the client alone, against a recorded `view.http`, in the source's own shapes. A clone
 * replaces these cases with its source's (pagination, id encodings, the auth exchange).
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { isPluginError } = require('@manga-list/plugin-sdk');
const { locateTracker } = require('../../scripts/build-runtime-plugin-package.cjs');

const tracker = locateTracker();
const { createClient, auth } = require(path.join(tracker.dir, `client-${tracker.id}.cjs`));
const settings = JSON.parse(fs.readFileSync(path.join(tracker.dir, `${tracker.id}-api-settings.values.json`), 'utf8')).settings;

/** @param {(config: Record<string, any>) => any} answer */
function recordedHttp(answer) {
    /** @type {Array<Record<string, any>>} */
    const calls = [];
    const respond = async (/** @type {Record<string, any>} */ config) => { calls.push(config); return { data: answer(config) }; };
    return {
        calls,
        get: (/** @type {string} */ url, /** @type {any} */ config = {}) => respond({ ...config, method: 'get', url }),
        post: (/** @type {string} */ url, /** @type {any} */ data, /** @type {any} */ config = {}) => respond({ ...config, method: 'post', url, data }),
        authedRequest: respond,
    };
}

test('getReadingList walks every page: the host never sees pagination', async () => {
    const http = recordedHttp((config) => (config.params.page === 1
        ? { entries: [{ seriesId: 1 }], nextPage: 2 }
        : { entries: [{ seriesId: 2 }, { seriesId: 3 }], nextPage: null }));
    const client = createClient({ settings })({ http });
    const all = await client.getReadingList();
    assert.deepEqual(all.map((/** @type {any} */ e) => e.seriesId), [1, 2, 3]);
    assert.deepEqual(http.calls.map((c) => c.params.page), [1, 2]);
    assert.ok(http.calls.every((c) => c.endpoint === 'library'), 'every page is throttled as one endpoint');
});

test('getReadingList: a page it cannot read is source_error, never a short library', async () => {
    const http = recordedHttp((config) => (config.params.page === 1 ? { entries: [{ seriesId: 1 }], nextPage: 2 } : { error: 'busy' }));
    const client = createClient({ settings })({ http });
    await assert.rejects(client.getReadingList(), (/** @type {any} */ e) => isPluginError(e) && e.code === 'source_error');
});

test('the auth exchange turns the credential into a session token, applied as a bearer header', async () => {
    const http = recordedHttp(() => ({ session: 's-1', expiresIn: 60 }));
    const { tokens } = await auth.exchange({ username: 'u', password: 'p' }, { http, settings });
    assert.equal(tokens.session.value, 's-1');
    assert.match(http.calls[0].url, /\/auth\/login$/);
    assert.deepEqual(auth.apply(tokens, { url: '/x' }).headers, { Authorization: 'Bearer s-1' });
});
