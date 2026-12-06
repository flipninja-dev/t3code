const { withEntitlementsPlist } = require("expo/config-plugins");

// FlipNinja build: signed by a paid team, so push stays (our server sends the notifications).
// Apple sign-in, App Groups and the T3 universal-link domains belong to T3's own team and go.
module.exports = function withoutIosPersonalTeamCapabilities(config) {
  return withEntitlementsPlist(config, (modConfig) => {
    if (process.env.T3CODE_IOS_KEEP_PUSH !== "1") delete modConfig.modResults["aps-environment"];
    delete modConfig.modResults["com.apple.developer.applesignin"];
    delete modConfig.modResults["com.apple.security.application-groups"];
    delete modConfig.modResults["com.apple.developer.associated-domains"];
    return modConfig;
  });
};
