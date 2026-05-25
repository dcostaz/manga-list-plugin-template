'use strict';

const { TRACKER_DTO_CONTRACT_VERSION } = require('../trackerdtocontract.cjs');

/** @typedef {import('../../../../types/trackertypedefs').TrackerRawSearchResponse} TrackerRawSearchResponse */
/** @typedef {import('../../../../types/trackertypedefs').TrackerRawEntityResponse} TrackerRawEntityResponse */

class ExampleTrackerMapper {
  /**
   * @param {Record<string, unknown> | null} [initContext]
   */
  constructor(initContext = null) {
    this.trackerId = 'example';
    this.dtoContractVersion = TRACKER_DTO_CONTRACT_VERSION;
    this.initContext = initContext;
  }

  /**
   * Map raw search response to an array of search result DTOs.
   * @param {TrackerRawSearchResponse | null} raw
   * @returns {Array<Record<string, unknown>>}
   */
  toSearchResultDtos(raw) {
    const payload = raw && typeof raw === 'object' ? raw.payload : null;
    const rows = payload && Array.isArray(payload.data) ? payload.data : [];

    return rows
      .map((row) => {
        const trackerId = row && (typeof row.id === 'string' || typeof row.id === 'number')
          ? String(row.id)
          : null;
        const title = row && typeof row.title === 'string' ? row.title : null;

        if (!trackerId || !title) {
          return null;
        }

        return {
          trackerId,
          source: 'example',
          title,
          url: null,
          cover: null,
        };
      })
      .filter(Boolean);
  }

  /**
   * Map raw entity response to a series detail DTO.
   * @param {TrackerRawEntityResponse | null} raw
   * @returns {Record<string, unknown>}
   */
  toSeriesDetailDto(raw) {
    const payload = raw && typeof raw === 'object' && raw.payload && typeof raw.payload === 'object'
      ? raw.payload
      : {};

    return {
      trackerId: typeof payload.id === 'string' ? payload.id : '',
      source: 'example',
      title: typeof payload.title === 'string' ? payload.title : '',
      alternativeTitles: Array.isArray(payload.alternativeTitles) ? payload.alternativeTitles : [],
      description: typeof payload.description === 'string' ? payload.description : null,
      status: typeof payload.status === 'string' ? payload.status : null,
      year: typeof payload.year === 'number' ? payload.year : null,
      genres: Array.isArray(payload.genres) ? payload.genres : [],
      authors: Array.isArray(payload.authors) ? payload.authors : [],
      publishers: Array.isArray(payload.publishers) ? payload.publishers : [],
      url: typeof payload.url === 'string' ? payload.url : null,
      cover: null,
      metadata: null,
    };
  }

  /**
   * Map raw progress response to a status DTO.
   * @param {Record<string, unknown> | null} raw
   * @returns {Record<string, unknown>}
   */
  toStatusDto(raw) {
    const payload = raw && typeof raw === 'object' && raw.payload && typeof raw.payload === 'object'
      ? raw.payload
      : {};

    return {
      status: typeof payload.status === 'string' ? payload.status : null,
      chapter: typeof payload.chapter === 'number' ? payload.chapter : null,
      volume: typeof payload.volume === 'number' ? payload.volume : null,
      rating: typeof payload.rating === 'number' ? payload.rating : null,
      lastUpdated: typeof payload.lastUpdated === 'string' ? payload.lastUpdated : null,
    };
  }
}

module.exports = ExampleTrackerMapper;
