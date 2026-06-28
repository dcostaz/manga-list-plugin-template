'use strict';

const fs = require('fs').promises;

/** @typedef {import('../../../../types/plugintypedefs').PluginAPISettingsLike} PluginAPISettingsLike */
/** @typedef {import('../../../../types/plugintypedefs').PluginServiceSettings} PluginServiceSettings */

class AdapterExampleAPISettings {
  /**
   * @param {{ settingsPath?: string, settings?: Record<string, unknown> }} [params]
   */
  constructor(params = {}) {
    const p = params && typeof params === 'object' ? params : {};
    this.componentName = 'AdapterExampleAPI';
    this._settings = p.settings && typeof p.settings === 'object' ? p.settings : {};
    this._settingsPath = typeof p.settingsPath === 'string' ? p.settingsPath : '';
  }

  /**
   * Initialise from a settings file path or a pre-loaded settings object.
   * The settings document must have the shape { metadata, schema, settings }.
   *
   * @param {{ settingsPath?: string, defaultSettings?: Record<string, unknown> }} [options]
   * @returns {Promise<AdapterExampleAPISettings>}
   */
  static async init(options = {}) {
    const opts = options && typeof options === 'object' ? options : {};
    const settingsPath = typeof opts.settingsPath === 'string' ? opts.settingsPath : '';
    const defaults = opts.defaultSettings && typeof opts.defaultSettings === 'object' ? opts.defaultSettings : {};

    /** @type {Record<string, unknown>} */
    let fileSettings = {};
    if (settingsPath) {
      const raw = await fs.readFile(settingsPath, 'utf8');
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error(`Invalid settings payload at ${settingsPath}`);
      }

      const metadata = parsed.metadata && typeof parsed.metadata === 'object' && !Array.isArray(parsed.metadata)
        ? parsed.metadata : null;
      const schema = parsed.schema && typeof parsed.schema === 'object' && !Array.isArray(parsed.schema)
        ? parsed.schema : null;
      const settings = parsed.settings && typeof parsed.settings === 'object' && !Array.isArray(parsed.settings)
        ? parsed.settings : null;

      if (!metadata || !schema || !settings) {
        throw new Error(`Expected settings payload with metadata/schema/settings sections at ${settingsPath}`);
      }

      fileSettings = parsed;
    }

    return new AdapterExampleAPISettings({
      settingsPath,
      settings: { ...fileSettings, ...defaults },
    });
  }

  /**
   * Returns the flat key→value settings map for use by the wrapper.
   * @returns {PluginServiceSettings}
   */
  toLegacyFormat() {
    const settingsSection = this._settings && typeof this._settings === 'object' && !Array.isArray(this._settings)
      ? this._settings.settings
      : null;
    if (settingsSection && typeof settingsSection === 'object' && !Array.isArray(settingsSection)) {
      return /** @type {PluginServiceSettings} */ (settingsSection);
    }
    return /** @type {PluginServiceSettings} */ (this._settings || {});
  }

  /**
   * @param {string} key
   * @returns {unknown}
   */
  getSetting(key) {
    return this.toLegacyFormat()[key];
  }
}

module.exports = AdapterExampleAPISettings;
