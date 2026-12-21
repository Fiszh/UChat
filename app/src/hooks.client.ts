import { dev } from "$app/env";
import * as Sentry from "@sentry/svelte";
import type { HandleClientError } from "@sveltejs/kit/hooks";

const params = new URLSearchParams(location.search);
const trackingParam = params.get("track");
const DSN = import.meta.env.PUBLIC_SENTRY_DSN;

if ((!trackingParam || trackingParam != "0") && !dev && DSN) {
    Sentry.init({
        dsn: DSN,

        environment: __DEBUG__ ? "development" : "production",
        release: __APP_VERSION,

        integrations: [Sentry.browserTracingIntegration()],

        tracesSampleRate: 0.2,
        tracePropagationTargets: ["localhost", /^https:\/\/api\.unii\.dev/],
    });
}

let logged = false;

export const handleError: HandleClientError = ({ error }) => {
    if (logged) return;
    logged = true;
    console.log("FIRST:", error instanceof Error ? error.stack : error);
};
