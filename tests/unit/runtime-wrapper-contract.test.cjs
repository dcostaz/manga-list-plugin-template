'use strict';

const assert = require('node:assert/strict');
const { describe, it } = require('node:test');

const ExamplePluginWrapper = require('../../src/runtime/apiwrappers/reg-example/api-wrapper-example.cjs');
const ExampleAPISettings = require('../../src/runtime/apiwrappers/reg-example/api-settings-example.cjs');

describe('ExamplePluginWrapper', () => {
  describe('static pluginName', () => {
    it('is "example"', () => {
      assert.strictEqual(ExamplePluginWrapper.pluginName, 'example');
    });
  });

  describe('init() with context, apiSettings, and serviceSettings', () => {
    it('returns an ExamplePluginWrapper instance', async () => {
      const apiSettings = await ExampleAPISettings.init({});
      const wrapper = await ExamplePluginWrapper.init({ apiSettings, serviceSettings: { key: 'value' } });
      assert.ok(wrapper instanceof ExamplePluginWrapper);
    });

    it('wrapper.apiSettings is the passed ExampleAPISettings instance', async () => {
      const apiSettings = await ExampleAPISettings.init({});
      const wrapper = await ExamplePluginWrapper.init({ apiSettings, serviceSettings: { key: 'value' } });
      assert.strictEqual(wrapper.apiSettings, apiSettings);
    });

    it('wrapper.settings is the passed serviceSettings object', async () => {
      const apiSettings = await ExampleAPISettings.init({});
      const serviceSettings = { foo: 'bar' };
      const wrapper = await ExamplePluginWrapper.init({ apiSettings, serviceSettings });
      assert.deepStrictEqual(wrapper.settings, serviceSettings);
    });
  });

  describe('init() with invalid apiSettings type', () => {
    it('normalises invalid apiSettings to null', async () => {
      const wrapper = await ExamplePluginWrapper.init({ apiSettings: { not: 'an-instance' } });
      assert.strictEqual(wrapper.apiSettings, null);
    });
  });

  describe('init() with invalid serviceSettings type', () => {
    it('normalises invalid serviceSettings to {}', async () => {
      const wrapper = await ExamplePluginWrapper.init({ serviceSettings: 'invalid' });
      assert.deepStrictEqual(wrapper.settings, {});
    });
  });

  describe('init() with no arguments', () => {
    it('returns an instance with null apiSettings and empty settings', async () => {
      const wrapper = await ExamplePluginWrapper.init();
      assert.ok(wrapper instanceof ExamplePluginWrapper);
      assert.strictEqual(wrapper.apiSettings, null);
      assert.deepStrictEqual(wrapper.settings, {});
    });
  });

  describe('PluginAPILike base contract', () => {
    it('pluginName is "example"', async () => {
      const wrapper = await ExamplePluginWrapper.init();
      assert.strictEqual(wrapper.pluginName, 'example');
    });

    it('pluginType is an array', async () => {
      const wrapper = await ExamplePluginWrapper.init();
      assert.ok(Array.isArray(wrapper.pluginType));
    });

    it('pluginType includes "tracker"', async () => {
      const wrapper = await ExamplePluginWrapper.init();
      assert.ok(wrapper.pluginType.includes('tracker'));
    });

    it('capabilities is an array', async () => {
      const wrapper = await ExamplePluginWrapper.init();
      assert.ok(Array.isArray(wrapper.capabilities));
    });

    it('capabilities includes "tracker.search"', async () => {
      const wrapper = await ExamplePluginWrapper.init();
      assert.ok(wrapper.capabilities.includes('tracker.search'));
    });

    it('capabilities includes "plugin.live"', async () => {
      const wrapper = await ExamplePluginWrapper.init();
      assert.ok(wrapper.capabilities.includes('plugin.live'));
    });
  });

  describe('initialize()', () => {
    it('resolves with { status: "ok" }', async () => {
      const wrapper = await ExamplePluginWrapper.init();
      const result = await wrapper.initialize();
      assert.deepStrictEqual(result, { status: 'ok' });
    });
  });

  describe('getStatus()', () => {
    it('returns { status: "initializing" } before initialize() is called', async () => {
      const wrapper = await ExamplePluginWrapper.init();
      const status = wrapper.getStatus();
      assert.strictEqual(status.status, 'initializing');
    });

    it('returns { status: "ok" } after initialize() resolves', async () => {
      const wrapper = await ExamplePluginWrapper.init();
      await wrapper.initialize();
      const status = wrapper.getStatus();
      assert.strictEqual(status.status, 'ok');
    });
  });

  describe('search() [tracker.search]', () => {
    it('returns an array', async () => {
      const wrapper = await ExamplePluginWrapper.init();
      const results = await wrapper.search('one piece');
      assert.ok(Array.isArray(results));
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
      const wrapper = await ExamplePluginWrapper.init({ context: fakeContext });
      await wrapper.search('One Piece');
      assert.ok(sanitizeCalled, 'sanitizeForSearch should be called');
    });
  });

  describe('queryLive() [plugin.live]', () => {
    it('returns a PluginLiveQueryResult with status "ok"', async () => {
      const wrapper = await ExamplePluginWrapper.init();
      const result = await wrapper.queryLive('entry-123');
      assert.strictEqual(result.status, 'ok');
    });

    it('ok result.data.pluginEntryId matches the argument', async () => {
      const wrapper = await ExamplePluginWrapper.init();
      const result = await wrapper.queryLive('entry-123');
      assert.ok(result.status === 'ok' && result.data);
      assert.strictEqual(result.data.pluginEntryId, 'entry-123');
    });

    it('ok result.data has a fetchedAt string', async () => {
      const wrapper = await ExamplePluginWrapper.init();
      const result = await wrapper.queryLive('entry-123');
      assert.ok(result.status === 'ok' && result.data);
      assert.strictEqual(typeof result.data.fetchedAt, 'string');
    });

    it('ok result.data.sections is an array', async () => {
      const wrapper = await ExamplePluginWrapper.init();
      const result = await wrapper.queryLive('entry-123');
      assert.ok(result.status === 'ok' && result.data);
      assert.ok(Array.isArray(result.data.sections));
    });
  });

  describe('executeAction() [plugin.live]', () => {
    it('returns a PluginActionResult', async () => {
      const wrapper = await ExamplePluginWrapper.init();
      const result = await wrapper.executeAction('unknown-action', 'entry-123');
      assert.ok(result && typeof result.status === 'string');
    });

    it('returns status "error" for an unknown action', async () => {
      const wrapper = await ExamplePluginWrapper.init();
      const result = await wrapper.executeAction('does-not-exist', 'entry-123');
      assert.strictEqual(result.status, 'error');
    });
  });
});
