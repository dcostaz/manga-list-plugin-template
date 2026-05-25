'use strict';

const path = require('path');
const WrapperClass = require(path.join(__dirname, 'api-wrapper-example.cjs'));
const SettingsClass = require(path.join(__dirname, 'api-settings-example.cjs'));
const MapperClass = require(path.join(__dirname, 'mapper-example.cjs'));
const { TRACKER_DTO_CONTRACT_VERSION } = require(path.join(__dirname, '..', 'trackerdtocontract.cjs'));

/** @typedef {import('../../../../types/trackertypedefs').TrackerModuleDescriptor} TrackerModuleDescriptor */

const serviceName = typeof WrapperClass.serviceName === 'string'
  ? WrapperClass.serviceName
  : 'example';

/** @type {TrackerModuleDescriptor} */
const trackerModule = {
  serviceName,
  wrapperId: 'example',
  dtoContractVersion: TRACKER_DTO_CONTRACT_VERSION,
  mapperEntry: 'apiwrappers/reg-example/mapper-example.cjs',
  supportsCoverSearch: false,
  supportsCoverDownload: false,
  supportsCoverUpload: false,
  maxUploadSize: null,
  acceptedMimeTypes: [],
  supportsCoverInSearchResult: false,
  supportsCoverByIdLookup: false,
  supportsMultiCoverPerId: false,
  supportsBatchCoverByIdLookup: false,
  preferredCoverHydrationCount: null,
  WrapperClass,
  MapperClass,
  SettingsClass,
};

module.exports = trackerModule;
