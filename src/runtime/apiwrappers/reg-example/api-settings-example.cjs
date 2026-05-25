'use strict';

const fs = require('fs').promises;

/** @typedef {import('../../../../types/trackertypedefs').TrackerServiceSettings} TrackerServiceSettings */
/** @typedef {import('../../../../types/trackertypedefs').TrackerSettingsDocument} TrackerSettingsDocument */
/** @typedef {import('../../../../types/trackertypedefs').TrackerAPISettingsConstructorParams} TrackerAPISettingsConstructorParams */
/** @typedef {import('../../../../types/trackertypedefs').TrackerAPISettingsInitOptions} TrackerAPISettingsInitOptions */

class ExampleAPISettings {
  /**
   * @param {TrackerAPISettingsConstructorParams} [params]
   */
  constructor(params = {}) {
    const settings = params && typeof params === 'object' && params.settings && typeof params.settings === 'object'
      ? params.settings
      : {};

    this.componentName = 'ExampleTrackerAPI';
    this._settings = settings;
    this._settingsPath = params && typeof params === 'object' && typeof params.settingsPath === 'string'
      ? params.settingsPath
      : '';
  }

  /**
   * @param {TrackerAPISettingsInitOptions} [options]
   * @returns {Promise<ExampleAPISettings>}
   */
  static async init(options = {}) {
    const settingsPath = options && typeof options === 'object' && typeof options.settingsPath === 'string'
      ? options.settingsPath
      : '';
    const defaults = options && typeof options === 'object' ? options.defaultSettings : null;

    /** @type {Record<string, unknown>} */
    let fileSettings = {};
    if (settingsPath) {
      const raw = await fs.readFile(settingsPath, 'utf8');
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error(`Invalid settings payload at ${settingsPath}`);
      }

      const metadata = parsed.metadata && typeof parsed.metadata === 'object' && !Array.isArray(parsed.metadata)
        ? parsed.metadata
        : null;
      const schema = parsed.schema && typeof parsed.schema === 'object' && !Array.isArray(parsed.schema)
        ? parsed.schema
        : null;
      const settings = parsed.settings && typeof parsed.settings === 'object' && !Array.isArray(parsed.settings)
        ? parsed.settings
        : null;

      if (!metadata || !schema || !settings) {
        throw new Error(`Expected settings payload with metadata/schema/settings sections at ${settingsPath}`);
      }

      fileSettings = parsed;
    }

    const defaultSettings = defaults && typeof defaults === 'object' ? defaults : {};
    return new ExampleAPISettings({
      settingsPath,
      settings: {
        ...fileSettings,
        ...defaultSettings,
      },
    });
  }

  /**
   * Returns the flat settings map (key → value) for use by the wrapper.
   * @returns {TrackerServiceSettings}
   */
  toLegacyFormat() {
    const settingsSection = this._settings && typeof this._settings === 'object' && !Array.isArray(this._settings)
      ? this._settings.settings
      : null;
    if (settingsSection && typeof settingsSection === 'object' && !Array.isArray(settingsSection)) {
      return /** @type {TrackerServiceSettings} */ (settingsSection);
    }
    return /** @type {TrackerServiceSettings} */ (this._settings || {});
  }

  /**
   * @param {string} key
   * @returns {unknown}
   */
  getSetting(key) {
    const flat = this.toLegacyFormat();
    return flat[key];
  }
}

module.exports = ExampleAPISettings;
