import { API_URL } from "#stores/global.js";
import type { LoadEvent } from "@sveltejs/kit";
import { browser } from "$app/env";
import "#lib/i18n.js";
import { waitLocale } from "svelte-i18n";

export const load = async ({ fetch }: LoadEvent) => {
    const isEmbedded = browser ? window.top !== window.self : false;
    const embedderUrl = browser && isEmbedded ? document.referrer : null;

    const params = new URLSearchParams(
        browser ? window.location.search : "https://chat.unii.dev/",
    );
    const hasChannel =
        params.has("channel") ||
        params.has("id") ||
        params.has("kick") ||
        params.has("youtube") ||
        params.has("tiktok");

    try {
        await waitLocale();
        const res = await fetch(API_URL + `/status`);
        const data = await res.json();
        return {
            statusMessage: data as StatusMessage,
            isEmbedded,
            embedderUrl,
            hasChannel,
        };
    } catch {
        return { statusMessage: null, isEmbedded, embedderUrl, hasChannel };
    }
};
