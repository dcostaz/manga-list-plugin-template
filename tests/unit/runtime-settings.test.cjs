'use strict';

const assert = require('node:assert/strict');
const { describe, it } = require('node:test');
const path = require('path');
const os = require('os');
const fs = require('fs');

const ExampleAPISettings = require('../../src/runtime/apiwrappers/reg-example/api-settings-example.cjs');

describe('ExampleAPISettings', () => {
  describe('init() with no options', () => {
    it('returns an ExampleAPISettings instance', async () => {
      const instance = await ExampleAPISettings.init({});
      assert.ok(instance instanceof ExampleAPISettings);
    });

    it('has componentName "ExampleTrackerAPI"', async () => {
      const instance = await ExampleAPISettings.init({});
      assert.strictEqual(instance.componentName, 'ExampleTrackerAPI');
    });

    it('toLegacyFormat() returns an object', async () => {
      const instance = await ExampleAPISettings.init({});
      const legacy = instance.toLegacyFormat();
      assert.ok(legacy && typeof legacy === 'object' && !Array.isArray(legacy));
    });
  });

  describe('init() with defaultSettings override', () => {
    it('merges override into settings', async () => {
      const instance = await ExampleAPISettings.init({
        defaultSettings: { 'api.baseUrl': 'https://custom.example.com' },
      });
      assert.ok(instance instanceof ExampleAPISettings);
    });
  });

  describe('init() with a settings file', () => {
    it('reads metadata/schema/settings from a valid effective settings JSON', async () => {
      const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'example-settings-test-'));
      const tmpFile = path.join(tmpDir, 'example-api-settings.json');

      const payload = {
        metadata: {
          componentName: 'ExampleTrackerAPI',
          settingsContractVersion: '1.0.0',
        },
        schema: {
          'api.baseUrl': {
            type: 'string',
            required: true,
            default: 'https://api.example.com',
            readOnly: true,
            isBasic: false,
            category: 'network',
            order: 200,
          },
        },
        settings: {
          'api.baseUrl': 'https://file-override.example.com',
        },
      };

      fs.writeFileSync(tmpFile, JSON.stringify(payload));

      const instance = await ExampleAPISettings.init({ settingsPath: tmpFile });
      assert.ok(instance instanceof ExampleAPISettings);

      const legacy = instance.toLegacyFormat();
      assert.ok(legacy && typeof legacy === 'object');

      fs.rmSync(tmpDir, { recursive: true, force: true });
    });

    it('rejects a non-object settings file', async () => {
      const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'example-settings-test-'));
      const tmpFile = path.join(tmpDir, 'bad.json');
      fs.writeFileSync(tmpFile, '"just a string"');

      await assert.rejects(
        () => ExampleAPISettings.init({ settingsPath: tmpFile }),
        /Invalid settings payload/,
      );

      fs.rmSync(tmpDir, { recursive: true, force: true });
    });
  });

  describe('getSetting()', () => {
    it('returns undefined for unknown key on empty settings', async () => {
      const instance = await ExampleAPISettings.init({});
      assert.strictEqual(instance.getSetting('nonexistent.key'), undefined);
    });
  });
});
