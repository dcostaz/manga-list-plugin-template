'use strict';

const AdapterExampleAPISettings = require('./api-settings-adapter-example.cjs');
const { PLUGIN_CONTRACT_VERSION, FilterNotApplicableError } = require('../plugindtocontract.cjs');

const PLUGIN_NAME = 'adapter-example';
const PLUGIN_TYPE = Object.freeze(['adapter']);
const CAPABILITIES = Object.freeze([
  'adapter.enrich',
  'workspace.list',
  'workspace.get',
  'plugin.live',
  'plugin.cardBadge',
  'plugin.filter',
]);

/** @typedef {import('../../../../types/plugintypedefs').PluginInitResult} PluginInitResult */
/** @typedef {import('../../../../types/plugintypedefs').PluginStatus} PluginStatus */
/** @typedef {import('../../../../types/plugintypedefs').PluginMatchOptions} PluginMatchOptions */
/** @typedef {import('../../../../types/plugintypedefs').PluginMatchCandidate} PluginMatchCandidate */
/** @typedef {import('../../../../types/plugintypedefs').PluginLinkContribution} PluginLinkContribution */
/** @typedef {import('../../../../types/plugintypedefs').LocalTrackerEntry} LocalTrackerEntry */
/** @typedef {import('../../../../types/plugintypedefs').PluginEntryFilters} PluginEntryFilters */
/** @typedef {import('../../../../types/plugintypedefs').Pagination} Pagination */
/** @typedef {import('../../../../types/plugintypedefs').PluginEntryPage} PluginEntryPage */
/** @typedef {import('../../../../types/plugintypedefs').PluginWorkspaceEntry} PluginWorkspaceEntry */
/** @typedef {import('../../../../types/plugintypedefs').PluginLiveQueryResult} PluginLiveQueryResult */
/** @typedef {import('../../../../types/plugintypedefs').PluginActionResult} PluginActionResult */
/** @typedef {import('../../../../types/plugintypedefs').PluginCardSummary} PluginCardSummary */
/** @typedef {import('../../../../types/plugintypedefs').PluginFilterSpec} PluginFilterSpec */
/** @typedef {import('../../../../types/plugintypedefs').PluginAPISettingsLike} PluginAPISettingsLike */
/** @typedef {import('../../../../types/plugintypedefs').PluginServiceSettings} PluginServiceSettings */
/** @typedef {import('../../../../types/plugincontexttypedefs').PluginContextLike} PluginContextLike */

class AdapterExamplePluginWrapper {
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
   * Called by the host once after init(). Perform any async setup here
   * (open file handles, validate dataSource.path, etc.).
   * @returns {Promise<PluginInitResult>}
   */
  async initialize() {
    // TODO: validate this._settings['dataSource.path'] exists and is readable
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
   * @returns {Promise<AdapterExamplePluginWrapper>}
   */
  static async init(options = {}) {
    const opts = options && typeof options === 'object' ? options : {};

    let apiSettings = null;
    if (opts.apiSettings && typeof opts.apiSettings === 'object' && typeof opts.apiSettings.toLegacyFormat === 'function') {
      apiSettings = opts.apiSettings;
    } else if (opts.settingsPath && typeof opts.settingsPath === 'string') {
      apiSettings = await AdapterExampleAPISettings.init({ settingsPath: opts.settingsPath });
    }

    const serviceSettings = opts.serviceSettings && typeof opts.serviceSettings === 'object' && !Array.isArray(opts.serviceSettings)
      ? opts.serviceSettings
      : {};

    return new AdapterExamplePluginWrapper({
      context: opts.context || null,
      apiSettings,
      serviceSettings,
    });
  }

  // ---------------------------------------------------------------------------
  // adapter.enrich
  // ---------------------------------------------------------------------------

  /**
   * Find candidate LocalTracker entries that could match the given title.
   * Used by the host during the link workflow to populate the candidate list.
   *
   * @param {string} title
   * @param {PluginMatchOptions} [_options]
   * @returns {Promise<PluginMatchCandidate[]>}
   */
  async findMatches(title, _options) {
    const normalised = this._context
      ? this._context.utils.sanitizeForSearch(title)
      : String(title || '');
    // TODO: search adapter data source for entries matching normalised title
    void normalised;
    return [];
  }

  /**
   * Build stable metadata for a confirmed link. Called once per link confirmation.
   * Return value is written to localtracker columns by the host.
   *
   * @param {string} pluginEntryId
   * @returns {Promise<PluginLinkContribution>}
   */
  async buildLinkContribution(pluginEntryId) {
    // TODO: fetch full entry from adapter data source and map to PluginLinkContribution
    return {
      pluginEntryId,
      syncedAt: new Date().toISOString(),
    };
  }

  /**
   * Refresh stable metadata for an existing link. Called on startup staleness
   * check and on-demand. Return value overwrites localtracker columns.
   *
   * @param {LocalTrackerEntry} localTrackerEntry
   * @returns {Promise<PluginLinkContribution>}
   */
  async syncEnrichment(localTrackerEntry) {
    // TODO: fetch updated metadata for localTrackerEntry.pluginEntryId
    return {
      pluginEntryId: localTrackerEntry.pluginEntryId || '',
      syncedAt: new Date().toISOString(),
    };
  }

  // ---------------------------------------------------------------------------
  // workspace.list + workspace.get (required pair)
  // ---------------------------------------------------------------------------

  /**
   * Return a paginated, filterable list of entries from the adapter data source.
   * The host passes includeIds/excludeIds for the link-status quick-filter;
   * filtering MUST be applied before pagination. totalCount MUST reflect the
   * post-filter count, not the unfiltered total.
   *
   * @param {PluginEntryFilters} filters
   * @param {Pagination} pagination
   * @returns {Promise<PluginEntryPage>}
   */
  async listEntries(filters, pagination) {
    const page = pagination && typeof pagination.page === 'number' ? pagination.page : 1;
    const pageSize = pagination && typeof pagination.pageSize === 'number' ? pagination.pageSize : 25;

    // TODO: read from adapter data source, apply filters.search / includeIds / excludeIds,
    // then paginate. Return totalCount of the post-filter set, not the raw total.
    void filters;

    return {
      entries: [],
      totalCount: 0,
      page,
      pageSize,
    };
  }

  /**
   * Return full detail for a single entry. Field names must match the names
   * declared in workspace.cardDisplay and workspace.detailLayout.
   *
   * @param {string} pluginEntryId
   * @returns {Promise<PluginWorkspaceEntry>}
   */
  async getEntry(pluginEntryId) {
    // TODO: fetch entry by pluginEntryId from adapter data source
    return {
      pluginEntryId,
      fields: {
        title:        { type: 'text',      value: '' },
        altTitles:    { type: 'alt-names', value: [] },
        entryStatus:  { type: 'status',    value: 'unknown' },
        chapterCount: { type: 'number',    value: 0 },
        lastUpdated:  { type: 'date',      value: null },
      },
    };
  }

  // ---------------------------------------------------------------------------
  // plugin.live
  // ---------------------------------------------------------------------------

  /**
   * Fetch live/volatile data for a single entry. Called when the detail panel
   * renders a live-embed section or the Properties modal plugins tab opens.
   * Timeout: 10 s. Stale plugin_data cache rendered on timeout.
   *
   * @param {string} pluginEntryId
   * @returns {Promise<PluginLiveQueryResult>}
   */
  async queryLive(pluginEntryId) {
    // TODO: fetch live state from adapter data source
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
   * Execute a named action for a plugin entry (e.g. "open-site", "download").
   * Called when the user clicks a per-row action button in the detail panel.
   * Timeout: 30 s.
   *
   * @param {string} actionId
   * @param {string} _pluginEntryId
   * @returns {Promise<PluginActionResult>}
   */
  async executeAction(actionId, _pluginEntryId) {
    // TODO: implement named actions declared in workspace.detailLayout actions[]
    return { status: 'error', message: `Unknown action: ${actionId}`, retryable: false };
  }

  // ---------------------------------------------------------------------------
  // plugin.cardBadge
  // ---------------------------------------------------------------------------

  /**
   * Return badge state for multiple entries in one batched call.
   * Called reactively when the card grid renders. Timeout: 5 s.
   * Silent fallback to stored plugin_data on timeout/error.
   *
   * @param {string[]} pluginEntryIds
   * @returns {Promise<Record<string, PluginCardSummary>>}
   */
  async queryBatch(pluginEntryIds) {
    // TODO: batch-fetch badge state for all ids from adapter data source
    /** @type {Record<string, PluginCardSummary>} */
    const result = {};
    for (const id of pluginEntryIds) {
      result[id] = { linkState: 'linked' };
    }
    return result;
  }

  // ---------------------------------------------------------------------------
  // plugin.filter
  // ---------------------------------------------------------------------------

  /**
   * Return UUIDs of LocalTracker entries that match the given filter spec.
   * Throw FilterNotApplicableError when no field in spec matches filterSchema —
   * the host catches it and treats the filter as pass-through (fail-open).
   * Return [] for zero matches (restrictive). Never return null.
   *
   * @param {PluginFilterSpec} spec
   * @returns {Promise<string[]>}
   */
  async queryFilter(spec) {
    const fields = spec && spec.fields ? spec.fields : {};
    const knownFields = ['entryStatus'];

    const hasApplicableField = Object.keys(fields).some(k => knownFields.includes(k));
    if (!spec.presetId && !hasApplicableField) {
      throw new FilterNotApplicableError(
        `No filter spec fields match adapter-example filterSchema (known: ${knownFields.join(', ')})`,
      );
    }

    // TODO: query adapter data source and return matching LocalTracker UUIDs
    return [];
  }
}

module.exports = AdapterExamplePluginWrapper;
