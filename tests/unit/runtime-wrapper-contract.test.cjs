'use strict';

const assert = require('node:assert/strict');
const { describe, it } = require('node:test');

const ExampleAPIWrapper = require('../../src/runtime/apiwrappers/reg-example/api-wrapper-example.cjs');
const ExampleAPISettings = require('../../src/runtime/apiwrappers/reg-example/api-settings-example.cjs');

describe('ExampleAPIWrapper', () => {
  describe('static serviceName', () => {
    it('is "example"', () => {
      assert.strictEqual(ExampleAPIWrapper.serviceName, 'example');
    });
  });

  describe('init() with valid apiSettings and serviceSettings', () => {
    it('returns an ExampleAPIWrapper instance', async () => {
      const apiSettings = await ExampleAPISettings.init({});
      const wrapper = await ExampleAPIWrapper.init({ apiSettings, serviceSettings: { key: 'value' } });
      assert.ok(wrapper instanceof ExampleAPIWrapper);
    });

    it('wrapper.apiSettings is the passed ExampleAPISettings instance', async () => {
      const apiSettings = await ExampleAPISettings.init({});
      const wrapper = await ExampleAPIWrapper.init({ apiSettings, serviceSettings: { key: 'value' } });
      assert.strictEqual(wrapper.apiSettings, apiSettings);
    });

    it('wrapper.settings is the passed serviceSettings object', async () => {
      const apiSettings = await ExampleAPISettings.init({});
      const serviceSettings = { foo: 'bar' };
      const wrapper = await ExampleAPIWrapper.init({ apiSettings, serviceSettings });
      assert.deepStrictEqual(wrapper.settings, serviceSettings);
    });
  });

  describe('init() with invalid apiSettings type', () => {
    it('normalises invalid apiSettings to null', async () => {
      const wrapper = await ExampleAPIWrapper.init({ apiSettings: { not: 'an-instance' } });
      assert.strictEqual(wrapper.apiSettings, null);
    });
  });

  describe('init() with invalid serviceSettings type', () => {
    it('normalises invalid serviceSettings to {}', async () => {
      const wrapper = await ExampleAPIWrapper.init({ serviceSettings: 'invalid' });
      assert.deepStrictEqual(wrapper.settings, {});
    });
  });

  describe('init() with no arguments', () => {
    it('returns an instance with null apiSettings and empty settings', async () => {
      const wrapper = await ExampleAPIWrapper.init();
      assert.ok(wrapper instanceof ExampleAPIWrapper);
      assert.strictEqual(wrapper.apiSettings, null);
      assert.deepStrictEqual(wrapper.settings, {});
    });
  });

  describe('getSeriesByIdRaw()', () => {
    it('returns an object with operation "getSeriesByIdRaw"', async () => {
      const wrapper = await ExampleAPIWrapper.init();
      const result = await wrapper.getSeriesByIdRaw('test-id');
      assert.strictEqual(result.operation, 'getSeriesByIdRaw');
    });

    it('payload.id matches the passed id', async () => {
      const wrapper = await ExampleAPIWrapper.init();
      const result = await wrapper.getSeriesByIdRaw('test-id');
      assert.ok(result.payload && typeof result.payload === 'object');
      assert.strictEqual(result.payload.id, 'test-id');
    });

    it('payload.title is an empty string', async () => {
      const wrapper = await ExampleAPIWrapper.init();
      const result = await wrapper.getSeriesByIdRaw('test-id');
      assert.strictEqual(result.payload.title, '');
    });
  });

  describe('getSeriesByIdRaw() with null input', () => {
    it('payload.id is an empty string when null is passed', async () => {
      const wrapper = await ExampleAPIWrapper.init();
      const result = await wrapper.getSeriesByIdRaw(null);
      assert.strictEqual(result.payload.id, '');
    });
  });

  describe('getUserProgressRaw()', () => {
    it('returns an object with operation "getUserProgressRaw"', async () => {
      const wrapper = await ExampleAPIWrapper.init();
      const result = await wrapper.getUserProgressRaw('test-id');
      assert.strictEqual(result.operation, 'getUserProgressRaw');
    });

    it('payload has expected null fields', async () => {
      const wrapper = await ExampleAPIWrapper.init();
      const result = await wrapper.getUserProgressRaw('test-id');
      const payload = result.payload;
      assert.ok(payload && typeof payload === 'object');
      assert.strictEqual(payload.status, null);
      assert.strictEqual(payload.chapter, null);
      assert.strictEqual(payload.volume, null);
      assert.strictEqual(payload.rating, null);
      assert.strictEqual(payload.lastUpdated, null);
    });
  });

  describe('getUserProgressRaw() with null input', () => {
    it('payload.trackerId is empty string when null is passed', async () => {
      const wrapper = await ExampleAPIWrapper.init();
      const result = await wrapper.getUserProgressRaw(null);
      assert.strictEqual(result.payload.trackerId, '');
    });
  });

  describe('search()', () => {
    it('returns an array', async () => {
      const wrapper = await ExampleAPIWrapper.init();
      const results = await wrapper.search('one piece');
      assert.ok(Array.isArray(results));
    });
  });

  describe('updateUserProgress()', () => {
    it('resolves without throwing', async () => {
      const wrapper = await ExampleAPIWrapper.init();
      await assert.doesNotReject(() => wrapper.updateUserProgress('test-id', { status: 'reading' }));
    });
  });
});
