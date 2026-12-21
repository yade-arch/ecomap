// app.json stays the main config. The Firebase file for Android push is added only when it exists,
// so builds keep working until it has been downloaded into the project folder.
/* global __dirname */
const fs = require('fs');
const path = require('path');

module.exports = ({ config }) => {
  // an EAS "file" environment variable, for building from a fresh clone (e.g. from GitHub)
  if (process.env.GOOGLE_SERVICES_JSON) {
    return { ...config, android: { ...config.android, googleServicesFile: process.env.GOOGLE_SERVICES_JSON } };
  }
  if (fs.existsSync(path.join(__dirname, 'google-services.json'))) {
    return { ...config, android: { ...config.android, googleServicesFile: './google-services.json' } };
  }
  if (process.env.EAS_BUILD_PLATFORM === 'android') {
    console.warn('WARNING: google-services.json is missing. This Android build will receive NO push notifications.');
  }
  return config;
};
