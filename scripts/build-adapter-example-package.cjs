#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const archiver = require('archiver');

const ROOT_DIR = path.resolve(__dirname, '..');
const EXAMPLE_DIR = path.join(ROOT_DIR, 'src', 'runtime', 'apiwrappers', 'reg-adapter-example');
const BUILD_DIR = path.join(EXAMPLE_DIR, 'build');
const MANIFEST_SOURCE_PATH = path.join(EXAMPLE_DIR, 'plugin-package.json');

const {
  PLUGIN_CONTRACT_VERSION,
} = require(path.join(ROOT_DIR, 'src', 'runtime', 'apiwrappers', 'plugindtocontract.cjs'));

/** @typedef {{ src: string, dest: string }} RuntimePackageFileMapping */

/** @type {RuntimePackageFileMapping[]} */
const FILE_MAPPINGS = [
  {
    src: path.join(ROOT_DIR, 'src', 'runtime', 'apiwrappers', 'plugindtocontract.cjs'),
    dest: 'apiwrappers/plugindtocontract.cjs',
  },
  {
    src: path.join(EXAMPLE_DIR, 'plugin-module.cjs'),
    dest: 'apiwrappers/reg-adapter-example/plugin-module.cjs',
  },
  {
    src: path.join(EXAMPLE_DIR, 'api-wrapper-adapter-example.cjs'),
    dest: 'apiwrappers/reg-adapter-example/api-wrapper-adapter-example.cjs',
  },
  {
    src: path.join(EXAMPLE_DIR, 'api-settings-adapter-example.cjs'),
    dest: 'apiwrappers/reg-adapter-example/api-settings-adapter-example.cjs',
  },
  {
    src: path.join(EXAMPLE_DIR, 'plugin-settings.json'),
    dest: 'apiwrappers/reg-adapter-example/plugin-settings.json',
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
  return path.join(BUILD_DIR, 'reg-adapter-example.zip');
}

/**
 * Read source plugin-package.json, validate pluginContractVersion, and stamp
 * hostApiVersion. Returns the manifest object to write into the zip.
 *
 * @param {string} hostApiVersion
 * @returns {Record<string, unknown>}
 */
function buildManifest(hostApiVersion) {
  if (!fs.existsSync(MANIFEST_SOURCE_PATH)) {
    throw new Error(`Missing plugin-package.json: ${MANIFEST_SOURCE_PATH}`);
  }
  const source = JSON.parse(fs.readFileSync(MANIFEST_SOURCE_PATH, 'utf8'));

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

  return { ...source, hostApiVersion };
}

/**
 * Build the adapter example runtime package zip.
 *
 * @param {{ outputPath?: string | null, hostApiVersion?: string | null }} [options]
 * @returns {Promise<{ outputPath: string }>}
 */
async function buildAdapterExamplePackage(options = {}) {
  const opts = options && typeof options === 'object' ? options : {};
  const resolvedOutputPath = resolveOutputPath(opts.outputPath || null);
  const resolvedHostApiVersion = resolveHostApiVersion(opts.hostApiVersion || null);

  if (!fs.existsSync(BUILD_DIR)) {
    fs.mkdirSync(BUILD_DIR, { recursive: true });
  }

  const manifest = buildManifest(resolvedHostApiVersion);

  return new Promise((resolve, reject) => {
    const output = fs.createWriteStream(resolvedOutputPath);
    const archive = archiver('zip', { zlib: { level: 9 } });

    output.on('close', () => resolve({ outputPath: resolvedOutputPath }));
    archive.on('error', reject);
    archive.pipe(output);

    for (const { src, dest } of FILE_MAPPINGS) {
      archive.file(src, { name: dest });
    }

    archive.append(JSON.stringify(manifest, null, 2), { name: 'plugin-package.json' });
    archive.finalize();
  });
}

module.exports = {
  buildManifest,
  buildAdapterExamplePackage,
};

if (require.main === module) {
  const { outputPath, hostApiVersion } = parseCliArgs(process.argv.slice(2));

  buildAdapterExamplePackage({ outputPath, hostApiVersion })
    .then(({ outputPath: out }) => {
      const manifest = buildManifest(resolveHostApiVersion(hostApiVersion));
      console.log(`Adapter example package built: ${out}`);
      console.log(`Manifest pluginName=${manifest.pluginName} hostApiVersion=${manifest.hostApiVersion} pluginContractVersion=${manifest.pluginContractVersion}`);
    })
    .catch((error) => {
      console.error('Build failed:', error instanceof Error ? error.message : String(error));
      process.exit(1);
    });
}
