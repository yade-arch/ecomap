// app.json stays the main config. The Firebase file for Android push is added only when it exists,
// so builds keep working until it has been downloaded into the project folder.
const fs = require('fs');
const path = require('path');

module.exports = ({ config }) => {
  if (fs.existsSync(path.join(__dirname, 'google-services.json'))) {
    return { ...config, android: { ...config.android, googleServicesFile: './google-services.json' } };
  }
  if (process.env.EAS_BUILD_PLATFORM === 'android') {
    console.warn('WARNING: google-services.json is missing. This Android build will receive NO push notifications.');
  }
  return config;
};
