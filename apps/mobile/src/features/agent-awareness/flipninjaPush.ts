// FlipNinja build only: phone notifications without T3 Connect.
//
// T3's own notifications come from T3's relay, signed with T3's Apple key, so they cannot reach a
// build signed by another Apple team. This build registers its Apple push token with our own
// server instead; the server sends the same notifications (title, body, and the environment and
// thread ids that notificationNavigation.ts already opens on tap) for agent turns that finish,
// fail or need an answer.
import * as Notifications from "expo-notifications";
import Constants from "expo-constants";
import { AppState, Platform } from "react-native";

import { reportFlipNinjaLaunchStage } from "./flipninjaLaunchReport";

const REGISTER_URL = "https://vmi3731044.taild1edb.ts.net:8443/_autopair/push/register";
const RETRY_MS = 60_000;

let lastRegistered: string | null = null;
let inFlight = false;

async function register(askPermission: boolean): Promise<void> {
  if (Platform.OS !== "ios" || inFlight) return;
  inFlight = true;
  try {
    let permission = await Notifications.getPermissionsAsync();
    if (!permission.granted && askPermission && permission.canAskAgain) {
      permission = await Notifications.requestPermissionsAsync({
        ios: { allowAlert: true, allowSound: true, allowBadge: true },
      });
    }
    if (!permission.granted) return;
    const token = await Notifications.getDevicePushTokenAsync();
    const value = typeof token.data === "string" ? token.data : null;
    if (!value || value === lastRegistered) return;
    const response = await fetch(REGISTER_URL, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        token: value,
        platform: "ios",
        bundleId: Constants.expoConfig?.ios?.bundleIdentifier ?? null,
        deviceName: Constants.deviceName ?? null,
        appVersion: Constants.expoConfig?.version ?? null,
      }),
    });
    if (response.ok) lastRegistered = value;
  } catch {
    // Off the tailnet or the server is down: the next foreground or retry registers.
  } finally {
    inFlight = false;
  }
}

/** Registers on launch, on every return to the foreground, and every minute until it succeeds. */
export function installFlipNinjaPush(): () => void {
  reportFlipNinjaLaunchStage("app-services-installed");
  if (Platform.OS !== "ios") return () => undefined;
  void register(true);
  const subscription = AppState.addEventListener("change", (state) => {
    if (state === "active") void register(false);
  });
  const timer = setInterval(() => {
    if (lastRegistered === null) void register(false);
  }, RETRY_MS);
  return () => {
    subscription.remove();
    clearInterval(timer);
  };
}
