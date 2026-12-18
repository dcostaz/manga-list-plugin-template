'use strict';

/**
 * The adapter example: the contract suite with the adapter
 * cases against a fixture data file, its own behaviour, and its package.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const JSZip = require('jszip');
const { runConformance, createStubContext, callContext } = require('@manga-list/plugin-sdk/testing');
const { isPluginError } = require('@manga-list/plugin-sdk');

const EXAMPLE_DIR = path.join(__dirname, '..', '..', 'src', 'runtime', 'apiwrappers', 'reg-adapter-example');
const manifest = require(path.join(EXAMPLE_DIR, 'plugin-package.json'));
const descriptor = require(path.join(EXAMPLE_DIR, 'plugin-adapter-example.cjs'));
const { buildAdapterExamplePackage } = require('../../scripts/build-adapter-example-package.cjs');

const DATA = path.join(__dirname, '..', 'fixtures', 'adapter-example-data.json');
const grant = { dataSourcePath: DATA };
const ctx = () => callContext({ credential: grant, identity: 'system-label', scope: 'system' });

async function instance() {
    return descriptor.WrapperClass.init({ context: createStubContext() });
}

test('the adapter example passes the contract suite with 0 failures, the adapter cases among them', async () => {
    const report = await runConformance({
        WrapperClass: descriptor.WrapperClass,
        descriptor,
        manifest,
        credentials: [grant, grant],
    });
    assert.deepEqual(report.failed, []);
    for (const id of [
        'A19.enrich-refuses-a-call-without-its-path-grant',
        'A25.listEntries-never-answers-an-unreadable-source-empty',
        'A4.summarizeEntries-unknown-entry-is-not_found',
        'A21.a-filter-naming-no-schema-field-is-not-applicable',
        'own.getEntry-unknown-id-is-null',
    ]) {
        assert.ok(report.passed.includes(id), `ran and passed ${id}`);
    }
});

test('the descriptor is the loader\'s shape, and the manifest is 4.10.0 with one access offer', () => {
    assert.equal(descriptor.pluginName, 'adapter-example');
    assert.equal(typeof descriptor.WrapperClass, 'function');
    assert.equal(typeof descriptor.SettingsClass, 'function');
    assert.equal(manifest.pluginContractVersion, '4.10.0');
    assert.deepEqual(manifest.capabilities.filter((/** @type {string} */ c) => c === 'credential' || c === 'file-path'), ['file-path']);
});

test('enrich contributes each entry; an unknown one fails alone with not_found', async () => {
    const out = await (await instance()).enrich(['entry-1', 'nope'], ctx());
    assert.equal(out[0].success, true);
    assert.equal(out[0].contribution.displayTitle, 'A Title');
    assert.deepEqual(out[1], { pluginEntryId: 'nope', success: false, error: { code: 'not_found', message: "the source has no entry 'nope'" } });
});

test('queryFilter matches on the schema field; queryLive and the summary carry no link state', async () => {
    const inst = await instance();
    assert.deepEqual(await inst.queryFilter({ fields: { entryStatus: 'completed' } }, ctx()), { applicable: true, pluginEntryIds: ['entry-2'] });
    const live = await inst.queryLive('entry-1', ctx());
    assert.equal(live.status, 'ok');
    assert.ok(!('linkState' in live.data));
    assert.deepEqual(await inst.queryLive('nope', ctx()), { status: 'not_found' });
});

test('listEntries pages and searches the plugin\'s own catalog', async () => {
    const inst = await instance();
    const page = await inst.listEntries({}, { page: 2, pageSize: 2 }, ctx());
    assert.deepEqual([page.totalCount, page.page, page.entries.map((/** @type {any} */ e) => e.pluginEntryId)], [3, 2, ['entry-3']]);
    const found = await inst.listEntries({ search: 'second' }, { page: 1, pageSize: 10 }, ctx());
    assert.deepEqual(found.entries.map((/** @type {any} */ e) => e.title), ['Second Title']);
});

test('the path never comes from settings: a call without its grant is refused', async () => {
    const inst = await descriptor.WrapperClass.init({ context: createStubContext(), serviceSettings: { dataSourcePath: DATA } });
    await assert.rejects(inst.listEntries({}, { page: 1, pageSize: 10 }, callContext({ credential: null })), (e) => isPluginError(e) && e.code === 'host_contract_violation');
});

test('the package carries the definition, its layers, the manifest twice, the settings document and the surface, never the SDK', async () => {
    const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'adapter-example-')), 'example.zip');
    await buildAdapterExamplePackage({ outputPath: out });
    const zip = await JSZip.loadAsync(fs.readFileSync(out));
    const names = Object.keys(zip.files).filter((n) => !zip.files[n].dir).sort();
    assert.deepEqual(names, [
        'apiwrappers/reg-adapter-example/adapter-example-settings.json',
        'apiwrappers/reg-adapter-example/mapping-adapter-example.cjs',
        'apiwrappers/reg-adapter-example/plugin-adapter-example.cjs',
        'apiwrappers/reg-adapter-example/plugin-package.json',
        'apiwrappers/reg-adapter-example/source-adapter-example.cjs',
        'plugin-package.json',
        'web/index.html',
    ]);
    const packed = JSON.parse(await zip.file('plugin-package.json').async('string'));
    assert.equal(packed.entrypoints.pluginModule, 'apiwrappers/reg-adapter-example/plugin-adapter-example.cjs');
    // Beside the module too, which requires it: the host's loader reads the root's.
    assert.deepEqual(JSON.parse(await zip.file('apiwrappers/reg-adapter-example/plugin-package.json').async('string')), packed);
});

test("the workspace declares read-now; its page reads it, asks its question, and shows only the user's acts", () => {
    assert.deepEqual(manifest.workspace.callbacks, ['get-info', 'find-in-mangalist', 'read-now']);
    assert.ok(!manifest.capabilities.some((/** @type {string} */ c) => c.startsWith('retrieve.')), "no content of its own: Read opens Manga List's");
    const page = fs.readFileSync(path.join(EXAMPLE_DIR, 'web', 'index.html'), 'utf8');
    for (const needle of [
        "request('read-now', { pluginEntryId: id })",
        "request('read-now', { pluginEntryId: id, openEntry: uuid })",
        "request('find-in-mangalist'",
        'getUserActs()',
        'onUserActsChanged(',
        "canUse('read-now')",
        "canUse('find-in-mangalist')",
    ]) {
        assert.ok(page.includes(needle), `the page has ${needle}`);
    }
});
