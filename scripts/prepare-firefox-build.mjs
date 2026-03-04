import fs from 'node:fs';
import path from 'node:path';

const chromeBuildDir = path.resolve('build');
const firefoxBuildDir = path.resolve('build-firefox');

if (!fs.existsSync(chromeBuildDir)) {
  console.error('build directory not found. Run npm run build first.');
  process.exit(1);
}

fs.rmSync(firefoxBuildDir, { recursive: true, force: true });
fs.cpSync(chromeBuildDir, firefoxBuildDir, { recursive: true });

const manifestPath = path.join(firefoxBuildDir, 'manifest.json');
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));

manifest.background = {
  scripts: ['background.js']
};

manifest.browser_specific_settings = {
  ...(manifest.browser_specific_settings || {}),
  gecko: {
    ...(manifest.browser_specific_settings?.gecko || {}),
    strict_min_version: '140.0'
  },
  gecko_android: {
    ...(manifest.browser_specific_settings?.gecko_android || {}),
    strict_min_version: '142.0'
  }
};

const firefoxExtensionId = process.env.FIREFOX_EXTENSION_ID?.trim() || 'webcron@openweb.local';
manifest.browser_specific_settings.gecko.id = firefoxExtensionId;

manifest.browser_specific_settings.gecko.data_collection_permissions = {
  required: ['none'],
  optional: ['websiteActivity', 'websiteContent', 'searchTerms']
};

fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
console.log('Prepared Firefox build at build-firefox/');
