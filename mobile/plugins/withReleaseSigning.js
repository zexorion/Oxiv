const { withAppBuildGradle } = require('expo/config-plugins');

const RELEASE_SIGNING_BLOCK = `        release {
            if (project.hasProperty('OXIV_UPLOAD_STORE_FILE')) {
                storeFile file(OXIV_UPLOAD_STORE_FILE)
                storePassword OXIV_UPLOAD_STORE_PASSWORD
                keyAlias OXIV_UPLOAD_KEY_ALIAS
                keyPassword OXIV_UPLOAD_KEY_PASSWORD
            }
        }`;

/**
 * Expo Config Plugin that injects a release signingConfig into android/app/build.gradle.
 * When OXIV_UPLOAD_* Gradle properties are provided (e.g. in GitHub Actions),
 * assembleRelease signs the APK with Oxiv's persistent Release Keystore.
 * Otherwise it falls back cleanly to signingConfigs.debug for local builds.
 */
module.exports = function withReleaseSigning(config) {
  return withAppBuildGradle(config, (mod) => {
    let contents = mod.modResults.contents;

    // 1. Add `release { ... }` inside `signingConfigs { ... }` right after `debug { ... }`
    if (!contents.includes("project.hasProperty('OXIV_UPLOAD_STORE_FILE')")) {
      const signingConfigsRegex = /(signingConfigs\s*\{\s*debug\s*\{[\s\S]*?\n\s*\})/;
      if (!signingConfigsRegex.test(contents)) {
        throw new Error(
          '[withReleaseSigning] Could not locate signingConfigs.debug block in android/app/build.gradle'
        );
      }
      contents = contents.replace(signingConfigsRegex, `$1\n${RELEASE_SIGNING_BLOCK}`);
    }

    // 2. Point buildTypes.release.signingConfig to signingConfigs.release when keystore property is set
    const releaseSigningLineRegex =
      /(buildTypes\s*\{[\s\S]*?release\s*\{[\s\S]*?)signingConfig\s+signingConfigs\.debug/;
    if (releaseSigningLineRegex.test(contents)) {
      contents = contents.replace(
        releaseSigningLineRegex,
        "$1signingConfig project.hasProperty('OXIV_UPLOAD_STORE_FILE') ? signingConfigs.release : signingConfigs.debug"
      );
    }

    mod.modResults.contents = contents;
    return mod;
  });
};
