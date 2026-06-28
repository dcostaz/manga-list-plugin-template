'use strict';

const assert = require('node:assert/strict');
const { describe, it } = require('node:test');
const os = require('os');
const path = require('path');
const fs = require('fs');

const AdapterExamplePluginWrapper = require('../../src/runtime/apiwrappers/reg-adapter-example/api-wrapper-adapter-example.cjs');
const AdapterExampleAPISettings = require('../../src/runtime/apiwrappers/reg-adapter-example/api-settings-adapter-example.cjs');
const { FilterNotApplicableError } = require('../../src/runtime/apiwrappers/plugindtocontract.cjs');

const adapterPluginModule = require('../../src/runtime/apiwrappers/reg-adapter-example/plugin-module.cjs');

describe('adapter-plugin-module.cjs — PluginModuleDescriptor shape', () => {
  it('exports WrapperClass', () => {
    assert.ok(typeof adapterPluginModule.WrapperClass === 'function');
  });

  it('exports SettingsClass', () => {
    assert.ok(typeof adapterPluginModule.SettingsClass === 'function');
  });

  it('WrapperClass has static pluginName "adapter-example"', () => {
    assert.strictEqual(adapterPluginModule.WrapperClass.pluginName, 'adapter-example');
  });

  it('WrapperClass has static init() method', () => {
    assert.ok(typeof adapterPluginModule.WrapperClass.init === 'function');
  });

  it('WrapperClass instance exposes all required adapter methods', async () => {
    const instance = await adapterPluginModule.WrapperClass.init();
    assert.ok(typeof instance.initialize === 'function');
    assert.ok(typeof instance.getStatus === 'function');
    // adapter.enrich
    assert.ok(typeof instance.findMatches === 'function');
    assert.ok(typeof instance.buildLinkContribution === 'function');
    assert.ok(typeof instance.syncEnrichment === 'function');
    // workspace.list + workspace.get
    assert.ok(typeof instance.listEntries === 'function');
    assert.ok(typeof instance.getEntry === 'function');
    // plugin.live
    assert.ok(typeof instance.queryLive === 'function');
    assert.ok(typeof instance.executeAction === 'function');
    // plugin.cardBadge
    assert.ok(typeof instance.queryBatch === 'function');
    // plugin.filter
    assert.ok(typeof instance.queryFilter === 'function');
  });
});

describe('AdapterExamplePluginWrapper', () => {
  describe('static pluginName', () => {
    it('is "adapter-example"', () => {
      assert.strictEqual(AdapterExamplePluginWrapper.pluginName, 'adapter-example');
    });
  });

  describe('PluginAPILike base contract', () => {
    it('pluginName is "adapter-example"', async () => {
      const wrapper = await AdapterExamplePluginWrapper.init();
      assert.strictEqual(wrapper.pluginName, 'adapter-example');
    });

    it('pluginType is an array containing "adapter"', async () => {
      const wrapper = await AdapterExamplePluginWrapper.init();
      assert.ok(Array.isArray(wrapper.pluginType));
      assert.ok(wrapper.pluginType.includes('adapter'));
    });

    it('capabilities is an array containing all declared capabilities', async () => {
      const wrapper = await AdapterExamplePluginWrapper.init();
      assert.ok(Array.isArray(wrapper.capabilities));
      assert.ok(wrapper.capabilities.includes('adapter.enrich'));
      assert.ok(wrapper.capabilities.includes('workspace.list'));
      assert.ok(wrapper.capabilities.includes('workspace.get'));
      assert.ok(wrapper.capabilities.includes('plugin.live'));
      assert.ok(wrapper.capabilities.includes('plugin.cardBadge'));
      assert.ok(wrapper.capabilities.includes('plugin.filter'));
    });
  });

  describe('initialize()', () => {
    it('resolves with { status: "ok" }', async () => {
      const wrapper = await AdapterExamplePluginWrapper.init();
      const result = await wrapper.initialize();
      assert.deepStrictEqual(result, { status: 'ok' });
    });
  });

  describe('getStatus()', () => {
    it('returns { status: "initializing" } before initialize() is called', async () => {
      const wrapper = await AdapterExamplePluginWrapper.init();
      assert.strictEqual(wrapper.getStatus().status, 'initializing');
    });

    it('returns { status: "ok" } after initialize() resolves', async () => {
      const wrapper = await AdapterExamplePluginWrapper.init();
      await wrapper.initialize();
      assert.strictEqual(wrapper.getStatus().status, 'ok');
    });
  });

  describe('init() — settings normalisation', () => {
    it('returns an instance with null apiSettings when none supplied', async () => {
      const wrapper = await AdapterExamplePluginWrapper.init();
      assert.strictEqual(wrapper.apiSettings, null);
    });

    it('stores supplied apiSettings instance', async () => {
      const settings = await AdapterExampleAPISettings.init({});
      const wrapper = await AdapterExamplePluginWrapper.init({ apiSettings: settings });
      assert.strictEqual(wrapper.apiSettings, settings);
    });

    it('normalises invalid apiSettings to null', async () => {
      const wrapper = await AdapterExamplePluginWrapper.init({ apiSettings: { not: 'valid' } });
      assert.strictEqual(wrapper.apiSettings, null);
    });

    it('normalises invalid serviceSettings to {}', async () => {
      const wrapper = await AdapterExamplePluginWrapper.init({ serviceSettings: 'bad' });
      assert.deepStrictEqual(wrapper.settings, {});
    });
  });

  describe('findMatches() [adapter.enrich]', () => {
    it('returns an array', async () => {
      const wrapper = await AdapterExamplePluginWrapper.init();
      const result = await wrapper.findMatches('One Piece');
      assert.ok(Array.isArray(result));
    });

    it('uses sanitizeForSearch when context is provided', async () => {
      let sanitizeCalled = false;
      const fakeContext = {
        utils: {
          sanitizeForSearch(text) {
            sanitizeCalled = true;
            return String(text || '').toLowerCase().trim();
          },
        },
        cache: null,
      };
      const wrapper = await AdapterExamplePluginWrapper.init({ context: fakeContext });
      await wrapper.findMatches('One Piece');
      assert.ok(sanitizeCalled, 'sanitizeForSearch should be called');
    });
  });

  describe('buildLinkContribution() [adapter.enrich]', () => {
    it('returns an object with pluginEntryId and syncedAt', async () => {
      const wrapper = await AdapterExamplePluginWrapper.init();
      const result = await wrapper.buildLinkContribution('entry-42');
      assert.strictEqual(result.pluginEntryId, 'entry-42');
      assert.ok(typeof result.syncedAt === 'string');
    });
  });

  describe('syncEnrichment() [adapter.enrich]', () => {
    it('returns an object with pluginEntryId and syncedAt', async () => {
      const wrapper = await AdapterExamplePluginWrapper.init();
      const result = await wrapper.syncEnrichment({ pluginEntryId: 'entry-99' });
      assert.ok(typeof result.pluginEntryId === 'string');
      assert.ok(typeof result.syncedAt === 'string');
    });
  });

  describe('listEntries() [workspace.list]', () => {
    it('returns an object with entries array and totalCount', async () => {
      const wrapper = await AdapterExamplePluginWrapper.init();
      const result = await wrapper.listEntries({}, { page: 1, pageSize: 25 });
      assert.ok(Array.isArray(result.entries));
      assert.ok(typeof result.totalCount === 'number');
      assert.strictEqual(result.page, 1);
      assert.strictEqual(result.pageSize, 25);
    });
  });

  describe('getEntry() [workspace.get]', () => {
    it('returns a PluginWorkspaceEntry with pluginEntryId and fields', async () => {
      const wrapper = await AdapterExamplePluginWrapper.init();
      const result = await wrapper.getEntry('entry-1');
      assert.strictEqual(result.pluginEntryId, 'entry-1');
      assert.ok(result.fields && typeof result.fields === 'object');
      assert.ok('title' in result.fields);
      assert.ok('entryStatus' in result.fields);
    });
  });

  describe('queryLive() [plugin.live]', () => {
    it('returns a PluginLiveQueryResult with status "ok"', async () => {
      const wrapper = await AdapterExamplePluginWrapper.init();
      const result = await wrapper.queryLive('entry-1');
      assert.strictEqual(result.status, 'ok');
    });

    it('ok result.data.pluginEntryId matches argument', async () => {
      const wrapper = await AdapterExamplePluginWrapper.init();
      const result = await wrapper.queryLive('entry-1');
      assert.ok(result.status === 'ok' && result.data);
      assert.strictEqual(result.data.pluginEntryId, 'entry-1');
    });

    it('ok result.data has fetchedAt string and sections array', async () => {
      const wrapper = await AdapterExamplePluginWrapper.init();
      const result = await wrapper.queryLive('entry-1');
      assert.ok(result.status === 'ok' && result.data);
      assert.strictEqual(typeof result.data.fetchedAt, 'string');
      assert.ok(Array.isArray(result.data.sections));
    });
  });

  describe('executeAction() [plugin.live]', () => {
    it('returns status "error" for an unknown action', async () => {
      const wrapper = await AdapterExamplePluginWrapper.init();
      const result = await wrapper.executeAction('does-not-exist', 'entry-1');
      assert.strictEqual(result.status, 'error');
    });
  });

  describe('queryBatch() [plugin.cardBadge]', () => {
    it('returns a record keyed by pluginEntryId', async () => {
      const wrapper = await AdapterExamplePluginWrapper.init();
      const result = await wrapper.queryBatch(['e1', 'e2']);
      assert.ok(result && typeof result === 'object');
      assert.ok('e1' in result);
      assert.ok('e2' in result);
    });

    it('each entry has a linkState string', async () => {
      const wrapper = await AdapterExamplePluginWrapper.init();
      const result = await wrapper.queryBatch(['e1']);
      assert.ok(typeof result.e1.linkState === 'string');
    });
  });

  describe('queryFilter() [plugin.filter]', () => {
    it('returns an array when a known field is in spec', async () => {
      const wrapper = await AdapterExamplePluginWrapper.init();
      const result = await wrapper.queryFilter({ fields: { entryStatus: 'active' } });
      assert.ok(Array.isArray(result));
    });

    it('throws FilterNotApplicableError when no known field is in spec', async () => {
      const wrapper = await AdapterExamplePluginWrapper.init();
      await assert.rejects(
        () => wrapper.queryFilter({ fields: { unknownField: 'x' } }),
        FilterNotApplicableError,
      );
    });

    it('does not throw when presetId is provided', async () => {
      const wrapper = await AdapterExamplePluginWrapper.init();
      const result = await wrapper.queryFilter({ presetId: 'some-preset' });
      assert.ok(Array.isArray(result));
    });
  });
});

describe('AdapterExampleAPISettings', () => {
  it('init() with no args returns an instance', async () => {
    const settings = await AdapterExampleAPISettings.init({});
    assert.ok(settings instanceof AdapterExampleAPISettings);
  });

  it('toLegacyFormat() returns an object', async () => {
    const settings = await AdapterExampleAPISettings.init({});
    const flat = settings.toLegacyFormat();
    assert.ok(flat && typeof flat === 'object');
  });

  it('init() from plugin-settings.json file loads correctly', async () => {
    const settingsPath = path.join(
      __dirname, '..', '..', 'src', 'runtime', 'apiwrappers',
      'reg-adapter-example', 'plugin-settings.json',
    );
    const settings = await AdapterExampleAPISettings.init({ settingsPath });
    const flat = settings.toLegacyFormat();
    assert.strictEqual(flat['ui.label'], 'Adapter Example');
    assert.strictEqual(flat['reconcile.confidenceThreshold'], 0.85);
  });

  it('rejects a settings file missing required sections', async () => {
    const tmpFile = path.join(os.tmpdir(), `bad-settings-${Date.now()}.json`);
    fs.writeFileSync(tmpFile, JSON.stringify({ foo: 'bar' }));
    try {
      await assert.rejects(
        () => AdapterExampleAPISettings.init({ settingsPath: tmpFile }),
        /metadata\/schema\/settings/,
      );
    } finally {
      fs.unlinkSync(tmpFile);
    }
  });
});
