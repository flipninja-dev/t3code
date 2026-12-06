// FlipNinja build only: reports launches and JavaScript errors to our own server, so a crash on
// launch can be diagnosed without the phone's owner sending logs. Loaded first in index.ts.
// Native crashes are not caught here; a launch that never reports "started" points at one.
import { Platform } from "react-native";

const REPORT_URL = "https://vmi3731044.taild1edb.ts.net:8443/_autopair/push/diag";
const launchId = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

function report(kind: string, detail: Record<string, unknown>): Promise<void> {
  try {
    return fetch(REPORT_URL, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        kind,
        launchId,
        at: new Date().toISOString(),
        os: Platform.OS,
        osVersion: String(Platform.Version),
        constants: (Platform as unknown as { constants?: unknown }).constants ?? null,
        ...detail,
      }),
    })
      .then(() => undefined)
      .catch(() => undefined);
  } catch {
    return Promise.resolve();
  }
}

type ErrorUtilsShape = {
  getGlobalHandler: () => (error: unknown, isFatal?: boolean) => void;
  setGlobalHandler: (handler: (error: unknown, isFatal?: boolean) => void) => void;
};

const errorUtils = (globalThis as unknown as { ErrorUtils?: ErrorUtilsShape }).ErrorUtils;
if (errorUtils) {
  const previous = errorUtils.getGlobalHandler();
  errorUtils.setGlobalHandler((error, isFatal) => {
    const e = error as { name?: string; message?: string; stack?: string } | null;
    const sent = report(isFatal ? "fatal" : "error", {
      name: e?.name ?? null,
      message: e?.message ?? String(error),
      stack: e?.stack?.slice(0, 8000) ?? null,
    });
    if (!isFatal) {
      previous(error, isFatal);
      return;
    }
    // Give the report up to 3 s to leave before the app is allowed to crash.
    void Promise.race([sent, new Promise((resolve) => setTimeout(resolve, 3000))]).then(() =>
      previous(error, isFatal),
    );
  });
}

const tracking = globalThis as unknown as {
  HermesInternal?: { enablePromiseRejectionTracker?: (o: unknown) => void };
};
tracking.HermesInternal?.enablePromiseRejectionTracker?.({
  allRejections: true,
  onUnhandled: (_id: number, rejection: unknown) => {
    const e = rejection as { message?: string; stack?: string } | null;
    void report("unhandled-rejection", { message: e?.message ?? String(rejection), stack: e?.stack?.slice(0, 4000) ?? null });
  },
});

void report("started", {});

export function reportFlipNinjaLaunchStage(stage: string): void {
  void report("stage", { stage });
}
