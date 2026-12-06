const { withXcodeProject } = require("expo/config-plugins");

// FlipNinja build: manual distribution signing on the app target only (CocoaPods targets keep
// their own settings). The profile is installed on the build machine by the workflow.
module.exports = function withFlipNinjaSigning(config) {
  return withXcodeProject(config, (modConfig) => {
    const bundleId = modConfig.ios?.bundleIdentifier;
    const teamId = process.env.T3CODE_IOS_TEAM_ID;
    const profile = process.env.T3CODE_IOS_PROFILE_NAME;
    const configurations = modConfig.modResults.pbxXCBuildConfigurationSection();
    for (const entry of Object.values(configurations)) {
      const settings = entry && typeof entry === "object" ? entry.buildSettings : null;
      if (!settings || !settings.PRODUCT_BUNDLE_IDENTIFIER) continue;
      const id = String(settings.PRODUCT_BUNDLE_IDENTIFIER).replace(/"/g, "");
      if (id !== bundleId) continue;
      settings.CODE_SIGN_STYLE = "Manual";
      settings.DEVELOPMENT_TEAM = teamId;
      settings.CODE_SIGN_IDENTITY = '"Apple Distribution"';
      // Keys with brackets are stored quoted in project.pbxproj.
      settings['"CODE_SIGN_IDENTITY[sdk=iphoneos*]"'] = '"Apple Distribution"';
      settings.PROVISIONING_PROFILE_SPECIFIER = `"${profile}"`;
    }
    return modConfig;
  });
};
