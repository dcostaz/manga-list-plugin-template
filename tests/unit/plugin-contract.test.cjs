'use strict';

const assert = require('node:assert/strict');
const { describe, it, before, after } = require('node:test');
const path = require('path');
const fs = require('fs');
const os = require('os');
const JSZip = require('jszip');

const {
  PLUGIN_CONTRACT_VERSION,
  PLUGIN_SETTINGS_CONTRACT_VERSION,
  CAPABILITY_TRACKER_SEARCH,
  CAPABILITY_TRACKER_SYNC,
  CAPABILITY_TRACKER_FILE,
  CAPABILITY_TRACKER_COVER,
  CAPABILITY_TRACKER_COVER_UPLOAD,
  CAPABILITY_ADAPTER_ENRICH,
  CAPABILITY_ADAPTER_IMPORT,
  CAPABILITY_ADAPTER_DISCOVER,
  CAPABILITY_WORKSPACE_LIST,
  CAPABILITY_WORKSPACE_GET,
  CAPABILITY_WORKSPACE_IMPORT,
  CAPABILITY_WORKSPACE_DISCOVER,
  CAPABILITY_PLUGIN_LIVE,
  CAPABILITY_PLUGIN_CARD_BADGE,
  CAPABILITY_PLUGIN_FILTER,
  FilterNotApplicableError,
} = require('../../src/runtime/apiwrappers/plugindtocontract.cjs');

const {
  buildEffectiveSettingsDocument,
  buildManifest,
  buildRuntimePluginPackage,
} = require('../../scripts/build-runtime-plugin-package.cjs');

const pluginModule = require('../../src/runtime/apiwrappers/reg-example/plugin-module.cjs');

describe('plugindtocontract.cjs — capability constants', () => {
  it('PLUGIN_CONTRACT_VERSION is "1.0.0"', () => {
    assert.strictEqual(PLUGIN_CONTRACT_VERSION, '1.0.0');
  });

  it('PLUGIN_SETTINGS_CONTRACT_VERSION is "1.0.0"', () => {
    assert.strictEqual(PLUGIN_SETTINGS_CONTRACT_VERSION, '1.0.0');
  });

  it('all tracker capability constants are correct strings', () => {
    assert.strictEqual(CAPABILITY_TRACKER_SEARCH,       'tracker.search');
    assert.strictEqual(CAPABILITY_TRACKER_SYNC,         'tracker.sync');
    assert.strictEqual(CAPABILITY_TRACKER_FILE,         'tracker.file');
    assert.strictEqual(CAPABILITY_TRACKER_COVER,        'tracker.cover');
    assert.strictEqual(CAPABILITY_TRACKER_COVER_UPLOAD, 'tracker.cover.upload');
  });

  it('all adapter capability constants are correct strings', () => {
    assert.strictEqual(CAPABILITY_ADAPTER_ENRICH,   'adapter.enrich');
    assert.strictEqual(CAPABILITY_ADAPTER_IMPORT,   'adapter.import');
    assert.strictEqual(CAPABILITY_ADAPTER_DISCOVER, 'adapter.discover');
  });

  it('all workspace capability constants are correct strings', () => {
    assert.strictEqual(CAPABILITY_WORKSPACE_LIST,     'workspace.list');
    assert.strictEqual(CAPABILITY_WORKSPACE_GET,      'workspace.get');
    assert.strictEqual(CAPABILITY_WORKSPACE_IMPORT,   'workspace.import');
    assert.strictEqual(CAPABILITY_WORKSPACE_DISCOVER, 'workspace.discover');
  });

  it('all plugin capability constants are correct strings', () => {
    assert.strictEqual(CAPABILITY_PLUGIN_LIVE,       'plugin.live');
    assert.strictEqual(CAPABILITY_PLUGIN_CARD_BADGE, 'plugin.cardBadge');
    assert.strictEqual(CAPABILITY_PLUGIN_FILTER,     'plugin.filter');
  });

  it('FilterNotApplicableError is a class extending Error', () => {
    const err = new FilterNotApplicableError('test');
    assert.ok(err instanceof Error);
    assert.ok(err instanceof FilterNotApplicableError);
    assert.strictEqual(err.name, 'FilterNotApplicableError');
  });

  it('FilterNotApplicableError has a default message', () => {
    const err = new FilterNotApplicableError();
    assert.ok(err.message.length > 0);
  });
});

describe('plugin-module.cjs — PluginModuleDescriptor shape', () => {
  it('exports WrapperClass', () => {
    assert.ok(typeof pluginModule.WrapperClass === 'function');
  });

  it('exports SettingsClass', () => {
    assert.ok(typeof pluginModule.SettingsClass === 'function');
  });

  it('WrapperClass has static pluginName "example"', () => {
    assert.strictEqual(pluginModule.WrapperClass.pluginName, 'example');
  });

  it('WrapperClass has static init() method', () => {
    assert.ok(typeof pluginModule.WrapperClass.init === 'function');
  });

  it('WrapperClass instance exposes initialize(), getStatus(), search(), queryLive(), executeAction()', async () => {
    const instance = await pluginModule.WrapperClass.init();
    assert.ok(typeof instance.initialize === 'function');
    assert.ok(typeof instance.getStatus === 'function');
    assert.ok(typeof instance.search === 'function');
    assert.ok(typeof instance.queryLive === 'function');
    assert.ok(typeof instance.executeAction === 'function');
  });
});

describe('build-runtime-plugin-package — buildManifest()', () => {
  it('reflects the supplied hostApiVersion', () => {
    const manifest = buildManifest('2.5.0');
    assert.strictEqual(manifest.hostApiVersion, '2.5.0');
  });

  it('has pluginName "example"', () => {
    const manifest = buildManifest('1.0.0');
    assert.strictEqual(manifest.pluginName, 'example');
  });

  it('has pluginContractVersion matching PLUGIN_CONTRACT_VERSION', () => {
    const manifest = buildManifest('1.0.0');
    assert.strictEqual(manifest.pluginContractVersion, PLUGIN_CONTRACT_VERSION);
  });

  it('entrypoints.pluginModule points at reg-example', () => {
    const manifest = buildManifest('1.0.0');
    assert.ok(typeof manifest.entrypoints === 'object' && manifest.entrypoints !== null);
    assert.strictEqual(
      manifest.entrypoints.pluginModule,
      'apiwrappers/reg-example/plugin-module.cjs',
    );
  });

  it('entrypoints.settingsFile points at reg-example effective settings', () => {
    const manifest = buildManifest('1.0.0');
    assert.strictEqual(
      manifest.entrypoints.settingsFile,
      'apiwrappers/reg-example/example-api-settings.json',
    );
  });

  it('capabilities array includes tracker.search and plugin.live', () => {
    const manifest = buildManifest('1.0.0');
    assert.ok(Array.isArray(manifest.capabilities));
    assert.ok(manifest.capabilities.includes('tracker.search'));
    assert.ok(manifest.capabilities.includes('plugin.live'));
  });
});

describe('build-runtime-plugin-package — buildEffectiveSettingsDocument()', () => {
  it('returns an object with metadata, schema, and settings', () => {
    const doc = buildEffectiveSettingsDocument();
    assert.ok(doc && typeof doc === 'object');
    assert.ok(doc.metadata && typeof doc.metadata === 'object');
    assert.ok(doc.schema && typeof doc.schema === 'object');
    assert.ok(doc.settings && typeof doc.settings === 'object');
  });

  it('metadata.componentName is "ExampleTrackerAPI"', () => {
    const doc = buildEffectiveSettingsDocument();
    assert.strictEqual(doc.metadata.componentName, 'ExampleTrackerAPI');
  });

  it('metadata.settingsContractVersion is "1.0.0"', () => {
    const doc = buildEffectiveSettingsDocument();
    assert.strictEqual(doc.metadata.settingsContractVersion, '1.0.0');
  });

  it('settings["api.baseUrl"] is "https://api.example.com"', () => {
    const doc = buildEffectiveSettingsDocument();
    assert.strictEqual(doc.settings['api.baseUrl'], 'https://api.example.com');
  });
});

describe('build-runtime-plugin-package — buildRuntimePluginPackage()', () => {
  let tmpDir = '';
  let outputPath = '';

  before(async () => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'plugin-template-test-'));
    outputPath = path.join(tmpDir, 'test-output.zip');
    await buildRuntimePluginPackage({ outputPath, hostApiVersion: '1.0.0' });
  });

  after(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('creates a zip file at the output path', () => {
    assert.ok(fs.existsSync(outputPath), 'output zip must exist');
  });

  it('zip contains all required entries', async () => {
    const data = fs.readFileSync(outputPath);
    const zip = await JSZip.loadAsync(data);
    const entries = Object.keys(zip.files).sort();

    const expected = [
      'apiwrappers/plugindtocontract.cjs',
      'apiwrappers/reg-example/api-settings-example.cjs',
      'apiwrappers/reg-example/api-wrapper-example.cjs',
      'apiwrappers/reg-example/example-api-settings.json',
      'apiwrappers/reg-example/plugin-module.cjs',
      'plugin-package.json',
    ].sort();

    assert.deepStrictEqual(entries, expected);
  });

  it('plugin-package.json has pluginName "example"', async () => {
    const data = fs.readFileSync(outputPath);
    const zip = await JSZip.loadAsync(data);
    const raw = await zip.file('plugin-package.json').async('string');
    const manifest = JSON.parse(raw);
    assert.strictEqual(manifest.pluginName, 'example');
  });

  it('plugin-package.json has correct pluginContractVersion', async () => {
    const data = fs.readFileSync(outputPath);
    const zip = await JSZip.loadAsync(data);
    const raw = await zip.file('plugin-package.json').async('string');
    const manifest = JSON.parse(raw);
    assert.strictEqual(manifest.pluginContractVersion, PLUGIN_CONTRACT_VERSION);
  });

  it('plugin-package.json has entrypoints.pluginModule pointing at plugin-module.cjs', async () => {
    const data = fs.readFileSync(outputPath);
    const zip = await JSZip.loadAsync(data);
    const raw = await zip.file('plugin-package.json').async('string');
    const manifest = JSON.parse(raw);
    assert.strictEqual(manifest.entrypoints.pluginModule, 'apiwrappers/reg-example/plugin-module.cjs');
    assert.strictEqual(manifest.entrypoints.settingsFile, 'apiwrappers/reg-example/example-api-settings.json');
  });

  it('effective settings doc has metadata.componentName "ExampleTrackerAPI"', async () => {
    const data = fs.readFileSync(outputPath);
    const zip = await JSZip.loadAsync(data);
    const raw = await zip.file('apiwrappers/reg-example/example-api-settings.json').async('string');
    const doc = JSON.parse(raw);
    assert.strictEqual(doc.metadata.componentName, 'ExampleTrackerAPI');
  });

  it('zip does not contain tracker-package.json or trackerdtocontract.cjs', async () => {
    const data = fs.readFileSync(outputPath);
    const zip = await JSZip.loadAsync(data);
    assert.strictEqual(zip.file('tracker-package.json'), null);
    assert.strictEqual(zip.file('apiwrappers/trackerdtocontract.cjs'), null);
  });
});
