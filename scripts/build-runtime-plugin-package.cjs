#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const archiver = require('archiver');
const pkg = require('../package.json');
const {
  PLUGIN_CONTRACT_VERSION,
  PLUGIN_SETTINGS_CONTRACT_VERSION,
} = require(path.join(__dirname, '..', 'src', 'runtime', 'apiwrappers', 'plugindtocontract.cjs'));

const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const MANIFEST_SOURCE_PATH = path.join(ROOT_DIR, 'plugin-package.json');
const SETTINGS_DEFINITION_SOURCE = path.join('src', 'runtime', 'apiwrappers', 'reg-example', 'example-api-settings.definition.json');
const SETTINGS_VALUES_SOURCE = path.join('src', 'runtime', 'apiwrappers', 'reg-example', 'example-api-settings.values.json');
const SETTINGS_EFFECTIVE_DEST = 'apiwrappers/reg-example/example-api-settings.json';

/** @typedef {{ src: string, dest: string }} RuntimePackageFileMapping */

/** @type {RuntimePackageFileMapping[]} */
const FILE_MAPPINGS = [
  {
    src: path.join('src', 'runtime', 'apiwrappers', 'plugindtocontract.cjs'),
    dest: 'apiwrappers/plugindtocontract.cjs',
  },
  {
    src: path.join('src', 'runtime', 'apiwrappers', 'reg-example', 'api-wrapper-example.cjs'),
    dest: 'apiwrappers/reg-example/api-wrapper-example.cjs',
  },
  {
    src: path.join('src', 'runtime', 'apiwrappers', 'reg-example', 'api-settings-example.cjs'),
    dest: 'apiwrappers/reg-example/api-settings-example.cjs',
  },
  {
    src: path.join('src', 'runtime', 'apiwrappers', 'reg-example', 'plugin-module.cjs'),
    dest: 'apiwrappers/reg-example/plugin-module.cjs',
  },
];

/** @param {string[]} argv */
function parseCliArgs(argv) {
  let outputPath = null;
  let hostApiVersion = null;
  /** @type {string[]} */
  const positional = [];

  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (token === '--output') {
      outputPath = argv[index + 1] || null;
      index += 1;
      continue;
    }
    if (token === '--host-api-version') {
      hostApiVersion = argv[index + 1] || null;
      index += 1;
      continue;
    }
    positional.push(token);
  }

  if (!outputPath && positional.length > 0) outputPath = positional[0];
  if (!hostApiVersion && positional.length > 1) hostApiVersion = positional[1];

  return { outputPath, hostApiVersion };
}

/** @param {string | null} explicitVersion */
function resolveHostApiVersion(explicitVersion) {
  const candidate = explicitVersion || process.env.MANGALIST_HOST_API_VERSION || '1.0.0';
  return String(candidate).trim() || '1.0.0';
}

/** @param {string | null} explicitPath */
function resolveOutputPath(explicitPath) {
  if (explicitPath && explicitPath.trim()) {
    return path.resolve(explicitPath.trim());
  }
  const fileName = `manga-list-plugin-template-runtime-${pkg.version}.zip`;
  return path.join(DIST_DIR, fileName);
}

function ensureDistDir() {
  if (!fs.existsSync(DIST_DIR)) {
    fs.mkdirSync(DIST_DIR, { recursive: true });
  }
}

/**
 * @param {string} fullPath
 * @param {string} label
 * @returns {Record<string, unknown>}
 */
function readJsonObjectFile(fullPath, label) {
  if (!fs.existsSync(fullPath)) {
    throw new Error(`Missing ${label} file: ${fullPath}`);
  }
  const raw = fs.readFileSync(fullPath, 'utf8');
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch (error) {
    throw new Error(`Invalid JSON in ${label} file '${fullPath}': ${error instanceof Error ? error.message : String(error)}`);
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error(`Expected ${label} file to contain an object: ${fullPath}`);
  }
  return /** @type {Record<string, unknown>} */ (parsed);
}

/**
 * @param {Record<string, unknown>} source
 * @param {string} key
 * @param {string} label
 * @returns {Record<string, unknown>}
 */
function getObjectProperty(source, key, label) {
  const value = source[key];
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error(`Expected object property '${key}' in ${label}`);
  }
  return /** @type {Record<string, unknown>} */ (value);
}

/**
 * Reads source plugin-package.json, validates pluginContractVersion, and stamps
 * hostApiVersion. Returns the manifest object to be written into the zip.
 *
 * @param {string} hostApiVersion
 * @returns {Record<string, unknown>}
 */
function buildManifest(hostApiVersion) {
  const source = readJsonObjectFile(MANIFEST_SOURCE_PATH, 'plugin-package.json');

  const declared = typeof source.pluginContractVersion === 'string'
    ? source.pluginContractVersion.trim()
    : '';
  if (!declared) {
    throw new Error('plugin-package.json must include pluginContractVersion');
  }
  const declaredMajor = declared.split('.')[0];
  const contractMajor = PLUGIN_CONTRACT_VERSION.split('.')[0];
  if (declaredMajor !== contractMajor) {
    throw new Error(
      `plugin-package.json pluginContractVersion major (${declared}) does not match ` +
      `PLUGIN_CONTRACT_VERSION major (${PLUGIN_CONTRACT_VERSION})`,
    );
  }

  return {
    ...source,
    hostApiVersion,
    pluginContractVersion: declared,
  };
}

/**
 * Merges definition (schema) and values (settings) into a single effective
 * settings document for the zip.
 *
 * @returns {{ metadata: Record<string, unknown>, schema: Record<string, unknown>, settings: Record<string, unknown> }}
 */
function buildEffectiveSettingsDocument() {
  const definitionPath = path.join(ROOT_DIR, SETTINGS_DEFINITION_SOURCE);
  const valuesPath = path.join(ROOT_DIR, SETTINGS_VALUES_SOURCE);

  const definitionDocument = readJsonObjectFile(definitionPath, 'settings definition');
  const valuesDocument = readJsonObjectFile(valuesPath, 'settings values');

  const definitionMetadata = getObjectProperty(definitionDocument, 'metadata', 'settings definition');
  const definitionSchema = getObjectProperty(definitionDocument, 'schema', 'settings definition');
  const valuesMetadata = getObjectProperty(valuesDocument, 'metadata', 'settings values');
  const valuesSettings = getObjectProperty(valuesDocument, 'settings', 'settings values');

  const definitionContractVersion = typeof definitionMetadata.settingsContractVersion === 'string'
    ? definitionMetadata.settingsContractVersion.trim()
    : '';
  const valuesContractVersion = typeof valuesMetadata.settingsContractVersion === 'string'
    ? valuesMetadata.settingsContractVersion.trim()
    : '';

  if (!definitionContractVersion) {
    throw new Error('settings definition metadata.settingsContractVersion is required');
  }
  if (!valuesContractVersion) {
    throw new Error('settings values metadata.settingsContractVersion is required');
  }
  if (definitionContractVersion !== PLUGIN_SETTINGS_CONTRACT_VERSION) {
    throw new Error(
      `settings definition metadata.settingsContractVersion must match PLUGIN_SETTINGS_CONTRACT_VERSION (${PLUGIN_SETTINGS_CONTRACT_VERSION}), got '${definitionContractVersion}'`,
    );
  }
  if (valuesContractVersion !== PLUGIN_SETTINGS_CONTRACT_VERSION) {
    throw new Error(
      `settings values metadata.settingsContractVersion must match PLUGIN_SETTINGS_CONTRACT_VERSION (${PLUGIN_SETTINGS_CONTRACT_VERSION}), got '${valuesContractVersion}'`,
    );
  }

  /** @type {Record<string, unknown>} */
  const effectiveSettings = {};

  for (const [settingKey, schemaEntryRaw] of Object.entries(definitionSchema)) {
    const schemaEntry = schemaEntryRaw && typeof schemaEntryRaw === 'object' && !Array.isArray(schemaEntryRaw)
      ? /** @type {Record<string, unknown>} */ (schemaEntryRaw)
      : null;
    if (!schemaEntry) continue;

    if (Object.prototype.hasOwnProperty.call(valuesSettings, settingKey)) {
      effectiveSettings[settingKey] = valuesSettings[settingKey];
    } else if (Object.prototype.hasOwnProperty.call(schemaEntry, 'default')) {
      effectiveSettings[settingKey] = schemaEntry.default;
    }
  }

  return {
    metadata: { ...definitionMetadata },
    schema: { ...definitionSchema },
    settings: effectiveSettings,
  };
}

/**
 * Build the runtime plugin package zip.
 *
 * @param {{ outputPath?: string | null, hostApiVersion?: string | null }} [options]
 * @returns {Promise<{ outputPath: string }>}
 */
async function buildRuntimePluginPackage(options = {}) {
  const opts = options && typeof options === 'object' ? options : {};
  const resolvedOutputPath = resolveOutputPath(opts.outputPath || null);
  const resolvedHostApiVersion = resolveHostApiVersion(opts.hostApiVersion || null);

  ensureDistDir();

  const effectiveSettings = buildEffectiveSettingsDocument();
  const manifest = buildManifest(resolvedHostApiVersion);

  return new Promise((resolve, reject) => {
    const output = fs.createWriteStream(resolvedOutputPath);
    const archive = archiver('zip', { zlib: { level: 9 } });

    output.on('close', () => resolve({ outputPath: resolvedOutputPath }));
    archive.on('error', reject);
    archive.pipe(output);

    for (const { src, dest } of FILE_MAPPINGS) {
      const srcPath = path.join(ROOT_DIR, src);
      archive.file(srcPath, { name: dest });
    }

    archive.append(JSON.stringify(effectiveSettings, null, 2), { name: SETTINGS_EFFECTIVE_DEST });
    archive.append(JSON.stringify(manifest, null, 2), { name: 'plugin-package.json' });

    archive.finalize();
  });
}

module.exports = {
  buildEffectiveSettingsDocument,
  buildManifest,
  buildRuntimePluginPackage,
};

if (require.main === module) {
  const { outputPath, hostApiVersion } = parseCliArgs(process.argv.slice(2));

  buildRuntimePluginPackage({ outputPath, hostApiVersion })
    .then(({ outputPath: out }) => {
      const manifest = buildManifest(resolveHostApiVersion(hostApiVersion));
      console.log(`Runtime plugin package built: ${out}`);
      console.log(`Manifest pluginName=${manifest.pluginName} hostApiVersion=${manifest.hostApiVersion} pluginContractVersion=${manifest.pluginContractVersion}`);
    })
    .catch((error) => {
      console.error('Build failed:', error instanceof Error ? error.message : String(error));
      process.exit(1);
    });
}
