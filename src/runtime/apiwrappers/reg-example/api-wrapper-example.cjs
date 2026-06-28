'use strict';

const ExampleAPISettings = require('./api-settings-example.cjs');
const { PLUGIN_CONTRACT_VERSION } = require('../plugindtocontract.cjs');

const PLUGIN_NAME = 'example';
const PLUGIN_TYPE = Object.freeze(['tracker']);
const CAPABILITIES = Object.freeze(['tracker.search', 'plugin.live']);

/** @typedef {import('../../../../types/plugintypedefs').PluginInitResult} PluginInitResult */
/** @typedef {import('../../../../types/plugintypedefs').PluginStatus} PluginStatus */
/** @typedef {import('../../../../types/plugintypedefs').PluginSearchResult} PluginSearchResult */
/** @typedef {import('../../../../types/plugintypedefs').PluginSearchOptions} PluginSearchOptions */
/** @typedef {import('../../../../types/plugintypedefs').PluginLiveQueryResult} PluginLiveQueryResult */
/** @typedef {import('../../../../types/plugintypedefs').PluginActionResult} PluginActionResult */
/** @typedef {import('../../../../types/plugintypedefs').PluginAPISettingsLike} PluginAPISettingsLike */
/** @typedef {import('../../../../types/plugintypedefs').PluginServiceSettings} PluginServiceSettings */
/** @typedef {import('../../../../types/plugincontexttypedefs').PluginContextLike} PluginContextLike */

class ExamplePluginWrapper {
  static get pluginName() {
    return PLUGIN_NAME;
  }

  /**
   * @param {{
   *   context: PluginContextLike | null,
   *   apiSettings?: PluginAPISettingsLike | null,
   *   serviceSettings?: PluginServiceSettings | null,
   * }} params
   */
  constructor(params = {}) {
    const p = params && typeof params === 'object' ? params : {};

    this._context = p.context || null;

    this._apiSettings = p.apiSettings && typeof p.apiSettings === 'object' && typeof p.apiSettings.toLegacyFormat === 'function'
      ? p.apiSettings
      : null;

    this._settings = p.serviceSettings && typeof p.serviceSettings === 'object' && !Array.isArray(p.serviceSettings)
      ? p.serviceSettings
      : {};

    this._status = 'initializing';
  }

  get pluginName() { return PLUGIN_NAME; }
  get pluginType() { return PLUGIN_TYPE; }
  get capabilities() { return CAPABILITIES; }
  get contractVersion() { return PLUGIN_CONTRACT_VERSION; }

  get apiSettings() { return this._apiSettings; }
  get settings() { return this._settings; }

  /**
   * Called by the host once after init(). Perform any async setup here.
   * @returns {Promise<PluginInitResult>}
   */
  async initialize() {
    this._status = 'ok';
    return { status: 'ok' };
  }

  /**
   * Returns the current operational status of the plugin.
   * @returns {PluginStatus}
   */
  getStatus() {
    return { status: this._status };
  }

  /**
   * Factory — called by PluginService with the host-injected context.
   *
   * @param {{
   *   context?: PluginContextLike | null,
   *   apiSettings?: PluginAPISettingsLike | null,
   *   serviceSettings?: PluginServiceSettings | null,
   *   settingsPath?: string,
   * }} [options]
   * @returns {Promise<ExamplePluginWrapper>}
   */
  static async init(options = {}) {
    const opts = options && typeof options === 'object' ? options : {};

    let apiSettings = null;
    if (opts.apiSettings && typeof opts.apiSettings === 'object' && typeof opts.apiSettings.toLegacyFormat === 'function') {
      apiSettings = opts.apiSettings;
    } else if (opts.settingsPath && typeof opts.settingsPath === 'string') {
      apiSettings = await ExampleAPISettings.init({ settingsPath: opts.settingsPath });
    }

    const serviceSettings = opts.serviceSettings && typeof opts.serviceSettings === 'object' && !Array.isArray(opts.serviceSettings)
      ? opts.serviceSettings
      : {};

    return new ExamplePluginWrapper({
      context: opts.context || null,
      apiSettings,
      serviceSettings,
    });
  }

  // ---------------------------------------------------------------------------
  // tracker.search
  // ---------------------------------------------------------------------------

  /**
   * Search for series by title.
   * @param {string} query
   * @param {PluginSearchOptions} [_options]
   * @returns {Promise<PluginSearchResult[]>}
   */
  async search(query, _options) {
    const normalised = this._context
      ? this._context.utils.sanitizeForSearch(query)
      : String(query || '');
    // TODO: implement API call using normalised query
    void normalised;
    return [];
  }

  // ---------------------------------------------------------------------------
  // plugin.live
  // ---------------------------------------------------------------------------

  /**
   * Query live data for a plugin entry.
   * @param {string} pluginEntryId
   * @returns {Promise<PluginLiveQueryResult>}
   */
  async queryLive(pluginEntryId) {
    // TODO: implement live data fetch
    return {
      status: 'ok',
      data: {
        pluginEntryId,
        linkState: 'linked',
        fetchedAt: new Date().toISOString(),
        sections: [],
      },
    };
  }

  /**
   * Execute a named action for a plugin entry.
   * @param {string} actionId
   * @param {string} _pluginEntryId
   * @returns {Promise<PluginActionResult>}
   */
  async executeAction(actionId, _pluginEntryId) {
    // TODO: implement action handling
    return { status: 'error', message: `Unknown action: ${actionId}`, retryable: false };
  }
}

module.exports = ExamplePluginWrapper;
