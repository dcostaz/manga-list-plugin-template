'use strict';

const ExampleAPISettings = require('./api-settings-example.cjs');
const { TRACKER_DTO_CONTRACT_VERSION } = require('../trackerdtocontract.cjs');

const SERVICE_NAME = 'example';

/** @typedef {import('../../../../types/trackertypedefs').TrackerServiceSettings} TrackerServiceSettings */
/** @typedef {import('../../../../types/trackertypedefs').TrackerAPIWrapperCtorParams} TrackerAPIWrapperCtorParams */
/** @typedef {import('../../../../types/trackertypedefs').TrackerAPIWrapperInitOptions} TrackerAPIWrapperInitOptions */
/** @typedef {import('../../../../types/trackertypedefs').TrackerHttpClientLike} TrackerHttpClientLike */
/** @typedef {import('../../../../types/trackertypedefs').TrackerCredentials} TrackerCredentials */
/** @typedef {import('../../../../types/trackertypedefs').CredentialsRequiredCallback} CredentialsRequiredCallback */
/** @typedef {import('../../../../types/trackertypedefs').TrackerCacheAdapterLike} TrackerCacheAdapterLike */

class ExampleAPIWrapper {
  static get serviceName() {
    return SERVICE_NAME;
  }

  /**
   * @param {TrackerAPIWrapperCtorParams} [params]
   */
  constructor(params = {}) {
    const p = params && typeof params === 'object' ? params : {};

    this._apiSettings = p.apiSettings && typeof p.apiSettings === 'object' && typeof p.apiSettings.toLegacyFormat === 'function'
      ? p.apiSettings
      : null;

    this._settings = p.serviceSettings && typeof p.serviceSettings === 'object' && !Array.isArray(p.serviceSettings)
      ? p.serviceSettings
      : {};

    this._onCredentialsRequired = typeof p.onCredentialsRequired === 'function'
      ? p.onCredentialsRequired
      : null;

    this._httpClient = p.httpClient && typeof p.httpClient === 'object'
      ? p.httpClient
      : null;

    this._cacheAdapter = p.cacheAdapter && typeof p.cacheAdapter === 'object'
      ? p.cacheAdapter
      : null;
  }

  get apiSettings() {
    return this._apiSettings;
  }

  get settings() {
    return this._settings;
  }

  get serviceName() {
    return SERVICE_NAME;
  }

  get dtoContractVersion() {
    return TRACKER_DTO_CONTRACT_VERSION;
  }

  /**
   * @param {TrackerAPIWrapperInitOptions} [options]
   * @returns {Promise<ExampleAPIWrapper>}
   */
  static async init(options = {}) {
    const opts = options && typeof options === 'object' ? options : {};

    let apiSettings = null;
    if (opts.apiSettings && typeof opts.apiSettings === 'object' && typeof opts.apiSettings.toLegacyFormat === 'function') {
      apiSettings = opts.apiSettings;
    } else if (opts.settingsPath && typeof opts.settingsPath === 'string') {
      apiSettings = await ExampleAPISettings.init({ settingsPath: opts.settingsPath });
    }

    const httpClient = opts.httpClient && typeof opts.httpClient === 'object'
      ? opts.httpClient
      : typeof opts.httpClientFactory === 'function'
        ? opts.httpClientFactory()
        : null;

    const cacheAdapter = opts.cacheAdapter && typeof opts.cacheAdapter === 'object'
      ? opts.cacheAdapter
      : typeof opts.cacheAdapterFactory === 'function'
        ? opts.cacheAdapterFactory()
        : null;

    const serviceSettings = opts.serviceSettings && typeof opts.serviceSettings === 'object' && !Array.isArray(opts.serviceSettings)
      ? opts.serviceSettings
      : {};

    return new ExampleAPIWrapper({
      apiSettings,
      serviceSettings,
      onCredentialsRequired: typeof opts.onCredentialsRequired === 'function' ? opts.onCredentialsRequired : undefined,
      httpClient,
      cacheAdapter,
    });
  }

  /**
   * Search for series by title.
   * @param {string} query
   * @returns {Promise<Array<Record<string, unknown>>>}
   */
  async search(query) {
    // TODO: implement API call
    return [];
  }

  /**
   * Get series details by tracker ID — returns the raw API payload envelope.
   * @param {string | null} trackerId
   * @returns {Promise<Record<string, unknown>>}
   */
  async getSeriesByIdRaw(trackerId) {
    const id = typeof trackerId === 'string' ? trackerId : '';
    // TODO: implement API call; return raw payload wrapped in the standard envelope
    return {
      trackerId: id,
      operation: 'getSeriesByIdRaw',
      payload: {
        id,
        title: '',
        alternativeTitles: [],
        description: null,
        status: null,
        year: null,
        genres: [],
        authors: [],
        publishers: [],
        url: null,
        cover: null,
        metadata: null,
      },
    };
  }

  /**
   * Get reading progress for a series — returns the raw API payload envelope.
   * @param {string | null} trackerId
   * @returns {Promise<Record<string, unknown>>}
   */
  async getUserProgressRaw(trackerId) {
    const id = typeof trackerId === 'string' ? trackerId : '';
    // TODO: implement API call
    return {
      trackerId: id,
      operation: 'getUserProgressRaw',
      payload: {
        trackerId: id,
        status: null,
        chapter: null,
        volume: null,
        rating: null,
        lastUpdated: null,
      },
    };
  }

  /**
   * Update reading progress for a series.
   * @param {string} trackerId
   * @param {Record<string, unknown>} progress
   * @returns {Promise<void>}
   */
  async updateUserProgress(trackerId, progress) {
    // TODO: implement API call
  }
}

module.exports = ExampleAPIWrapper;
