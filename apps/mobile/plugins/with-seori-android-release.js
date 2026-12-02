const { withAppBuildGradle } = require("@expo/config-plugins");

const SEORI_SIGNING_MARKER = "// [seorilabs-release-signing]";
const SEORI_VERSION_MARKER = "// [seorilabs-version-override]";

/**
 * Aligns Expo prebuilt android/app/build.gradle with seorilabs/.github rn-deploy-google-play.yml:
 * 1. Reads android/key.properties for release signing (fail-closed if release bundle runs without it).
 * 2. Honors -PversionNameOverride and -PversionCodeOverride injected from the GitHub release tag.
 */
function withSeoriAndroidRelease(config) {
  return withAppBuildGradle(config, (modConfig) => {
    let contents = modConfig.modResults.contents;

    if (!contents.includes(SEORI_SIGNING_MARKER)) {
      const propertiesHeader = `${SEORI_SIGNING_MARKER}
import java.util.Properties
def seoriKeystorePropsFile = rootProject.file("key.properties")
def seoriKeystoreProps = new Properties()
if (seoriKeystorePropsFile.exists()) {
    seoriKeystorePropsFile.withInputStream { stream -> seoriKeystoreProps.load(stream) }
}
`;
      contents = `${propertiesHeader}\n${contents}`;
    }

    if (!contents.includes(SEORI_VERSION_MARKER)) {
      contents = contents.replace(
        /versionCode\s+\d+/,
        `${SEORI_VERSION_MARKER}\n        versionCode (project.hasProperty("versionCodeOverride") ? project.property("versionCodeOverride").toString().toInteger() : 1)`,
      );
      contents = contents.replace(
        /versionName\s+"[^"]*"/,
        `versionName (project.hasProperty("versionNameOverride") ? project.property("versionNameOverride").toString() : "0.1.0")`,
      );
    }

    if (!contents.includes("signingConfigs.release")) {
      contents = contents.replace(
        /signingConfigs\s*\{/,
        `signingConfigs {
        release {
            if (seoriKeystorePropsFile.exists()) {
                storeFile file(seoriKeystoreProps.getProperty("storeFile"))
                storePassword seoriKeystoreProps.getProperty("storePassword")
                keyAlias seoriKeystoreProps.getProperty("keyAlias")
                keyPassword seoriKeystoreProps.getProperty("keyPassword")
            }
        }`,
      );

      contents = contents.replace(
        /(buildTypes\s*\{[\s\S]*?release\s*\{[\s\S]*?)signingConfig\s+signingConfigs\.debug/,
        `$1if (System.getenv("CI") == "true" && !seoriKeystorePropsFile.exists()) {
                throw new GradleException("key.properties is required for CI release signing.")
            }
            signingConfig (seoriKeystorePropsFile.exists() ? signingConfigs.release : signingConfigs.debug)`,
      );
    }

    modConfig.modResults.contents = contents;
    return modConfig;
  });
}

module.exports = withSeoriAndroidRelease;
