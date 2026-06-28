'use strict';

const path = require('path');
const WrapperClass = require(path.join(__dirname, 'api-wrapper-adapter-example.cjs'));
const SettingsClass = require(path.join(__dirname, 'api-settings-adapter-example.cjs'));

/** @typedef {import('../../../../types/plugintypedefs').PluginModuleDescriptor} PluginModuleDescriptor */

/** @type {PluginModuleDescriptor} */
const pluginModule = {
  WrapperClass,
  SettingsClass,
};

module.exports = pluginModule;
