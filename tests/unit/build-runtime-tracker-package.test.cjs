'use strict';

const assert = require('node:assert/strict');
const { describe, it, before, after } = require('node:test');
const path = require('path');
const fs = require('fs');
const os = require('os');
const JSZip = require('jszip');

const {
  buildEffectiveSettingsDocument,
  buildManifest,
  buildRuntimeTrackerPackage,
} = require('../../scripts/build-runtime-tracker-package.cjs');
const {
  TRACKER_DTO_CONTRACT_VERSION,
  TRACKER_SETTINGS_CONTRACT_VERSION,
} = require('../../src/runtime/apiwrappers/trackerdtocontract.cjs');

describe('build-runtime-tracker-package', () => {
  describe('TRACKER_SETTINGS_CONTRACT_VERSION', () => {
    it('is "1.0.0"', () => {
      assert.strictEqual(TRACKER_SETTINGS_CONTRACT_VERSION, '1.0.0');
    });
  });

  describe('buildManifest()', () => {
    it('returns expected serviceName', () => {
      const manifest = buildManifest('1.0.0');
      assert.strictEqual(manifest.serviceName, 'example');
    });

    it('returns expected wrapperId', () => {
      const manifest = buildManifest('1.0.0');
      assert.strictEqual(manifest.wrapperId, 'example');
    });

    it('reflects the supplied hostApiVersion', () => {
      const manifest = buildManifest('2.5.0');
      assert.strictEqual(manifest.hostApiVersion, '2.5.0');
    });

    it('embeds TRACKER_DTO_CONTRACT_VERSION', () => {
      const manifest = buildManifest('1.0.0');
      assert.strictEqual(manifest.dtoContractVersion, TRACKER_DTO_CONTRACT_VERSION);
    });

    it('embeds TRACKER_SETTINGS_CONTRACT_VERSION', () => {
      const manifest = buildManifest('1.0.0');
      assert.strictEqual(manifest.settingsContractVersion, TRACKER_SETTINGS_CONTRACT_VERSION);
    });

    it('has entrypoints.trackerModule pointing at reg-example', () => {
      const manifest = buildManifest('1.0.0');
      assert.ok(
        typeof manifest.entrypoints === 'object' && manifest.entrypoints !== null,
        'entrypoints must be an object',
      );
      assert.strictEqual(
        manifest.entrypoints.trackerModule,
        'apiwrappers/reg-example/tracker-module.cjs',
      );
    });

    it('has entrypoints.mapperModule pointing at reg-example', () => {
      const manifest = buildManifest('1.0.0');
      assert.strictEqual(
        manifest.entrypoints.mapperModule,
        'apiwrappers/reg-example/mapper-example.cjs',
      );
    });

    it('has entrypoints.settingsFile pointing at reg-example effective settings', () => {
      const manifest = buildManifest('1.0.0');
      assert.strictEqual(
        manifest.entrypoints.settingsFile,
        'apiwrappers/reg-example/example-api-settings.json',
      );
    });
  });

  describe('buildEffectiveSettingsDocument()', () => {
    it('returns an object with metadata, schema, and settings', () => {
      const doc = buildEffectiveSettingsDocument();
      assert.ok(doc && typeof doc === 'object', 'must return object');
      assert.ok(doc.metadata && typeof doc.metadata === 'object', 'must have metadata');
      assert.ok(doc.schema && typeof doc.schema === 'object', 'must have schema');
      assert.ok(doc.settings && typeof doc.settings === 'object', 'must have settings');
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

    it('settings["statusMapping.READING"] is "reading"', () => {
      const doc = buildEffectiveSettingsDocument();
      assert.strictEqual(doc.settings['statusMapping.READING'], 'reading');
    });

    it('settings["statusMapping.COMPLETED"] is "completed"', () => {
      const doc = buildEffectiveSettingsDocument();
      assert.strictEqual(doc.settings['statusMapping.COMPLETED'], 'completed');
    });

    it('settings["search.fuzzyThreshold"] is 0.6', () => {
      const doc = buildEffectiveSettingsDocument();
      assert.strictEqual(doc.settings['search.fuzzyThreshold'], 0.6);
    });

    it('settings["search.candidateLimit"] is 5', () => {
      const doc = buildEffectiveSettingsDocument();
      assert.strictEqual(doc.settings['search.candidateLimit'], 5);
    });

    it('settings["cache.ttl.seriesMetadata"] is 86400', () => {
      const doc = buildEffectiveSettingsDocument();
      assert.strictEqual(doc.settings['cache.ttl.seriesMetadata'], 86400);
    });
  });

  describe('buildRuntimeTrackerPackage()', () => {
    let tmpDir = '';
    let outputPath = '';

    before(async () => {
      tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'example-tracker-test-'));
      outputPath = path.join(tmpDir, 'test-output.zip');
      await buildRuntimeTrackerPackage({ outputPath, hostApiVersion: '1.0.0' });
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
        'apiwrappers/reg-example/api-settings-example.cjs',
        'apiwrappers/reg-example/api-wrapper-example.cjs',
        'apiwrappers/reg-example/example-api-settings.json',
        'apiwrappers/reg-example/mapper-example.cjs',
        'apiwrappers/reg-example/tracker-module.cjs',
        'apiwrappers/trackerdtocontract.cjs',
        'tracker-package.json',
      ].sort();

      assert.deepStrictEqual(entries, expected);
    });

    it('tracker-package.json has serviceName "example"', async () => {
      const data = fs.readFileSync(outputPath);
      const zip = await JSZip.loadAsync(data);
      const raw = await zip.file('tracker-package.json').async('string');
      const manifest = JSON.parse(raw);
      assert.strictEqual(manifest.serviceName, 'example');
    });

    it('tracker-package.json has correct entrypoints', async () => {
      const data = fs.readFileSync(outputPath);
      const zip = await JSZip.loadAsync(data);
      const raw = await zip.file('tracker-package.json').async('string');
      const manifest = JSON.parse(raw);
      assert.strictEqual(manifest.entrypoints.trackerModule, 'apiwrappers/reg-example/tracker-module.cjs');
      assert.strictEqual(manifest.entrypoints.settingsFile, 'apiwrappers/reg-example/example-api-settings.json');
    });

    it('effective settings doc has metadata.componentName "ExampleTrackerAPI"', async () => {
      const data = fs.readFileSync(outputPath);
      const zip = await JSZip.loadAsync(data);
      const raw = await zip.file('apiwrappers/reg-example/example-api-settings.json').async('string');
      const doc = JSON.parse(raw);
      assert.strictEqual(doc.metadata.componentName, 'ExampleTrackerAPI');
    });

    it('effective settings doc has settings["api.baseUrl"]', async () => {
      const data = fs.readFileSync(outputPath);
      const zip = await JSZip.loadAsync(data);
      const raw = await zip.file('apiwrappers/reg-example/example-api-settings.json').async('string');
      const doc = JSON.parse(raw);
      assert.strictEqual(doc.settings['api.baseUrl'], 'https://api.example.com');
    });
  });
});
