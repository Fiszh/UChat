import { messages, sanitizeInput } from "#lib/chat.js";
import { invalidChannel, WS_URL } from "#stores/global.js";
import { settings } from "#stores/settings.js";
import type { YTNodes } from "youtubei.js";
import {
    closeWebSocket,
    TypedEventEmitter,
} from "#lib/services/eventEmitter.js";

let modActions = false;

settings.subscribe((cfg) => {
    const foundSetting0 = cfg.find(
        (setting) => setting.param == "modAction",
    ) || {
        value: true,
    };

    if (typeof foundSetting0.value == "boolean")
        modActions = foundSetting0.value;
});

type Events = {
    open: () => void;
    opening: () => void;
    close: () => void;
    error: (data: any) => void;
    raw: (data: any) => void;
};

class TikTokSocket extends TypedEventEmitter<Events> {
    url: string;
    ws: WebSocket | null;
    reconnect_attempts: number;
    disconnect_timeout?: ReturnType<typeof setInterval>;
    max_reconnects: number;

    constructor() {
        super();
        this.url = WS_URL + "/tiktok";
        this.ws = null;

        this.reconnect_attempts = 0;
        this.max_reconnects = 10;

        this.disconnect_timeout;
    }

    connect() {
        this.ws = new WebSocket(this.url);

        this.ws.addEventListener("open", () => {
            console.log("TikTok WS OPEN");
            this.emit("opening");
        });

        this.ws.addEventListener("message", async (event) => {
            //console.log(event);
            let data;
            try {
                data = JSON.parse(event.data);
            } catch {
                return console.error("Failed to parse JSON:", event.data);
            }

            this.emit("raw", data);

            switch (data["type"]) {
                case "welcome":
                    this.emit("open");

                    break;
                case "chat":
                    (data["data"]["content"] as string) = sanitizeInput(
                        data["data"]["content"] as string,
                    );

                    messages.update((msgs) => {
                        const filtered = msgs.filter(
                            (m) => m.id != data["data"]["common"]["msgId"],
                        );
                        return [
                            ...filtered.slice(-99),
                            {
                                ...data["data"],
                                id: data["data"]["common"]["msgId"],
                                service: "TIKTOK",
                            },
                        ];
                    });

                    break;
                default:
                    break;
            }
        });

        this.ws.addEventListener("close", () => {
            console.log("Disconnected from TikTok WS");
            this.emit("close");

            this.reconnect_attempts++;

            if (this.reconnect_attempts <= this.max_reconnects)
                setTimeout(() => {
                    this.connect();
                }, 1000 * this.reconnect_attempts);
        });

        this.ws.addEventListener("error", (err) => {
            console.error("WebSocket error:", err);
            this.emit("error", err);
        });
    }

    subscribe(channel_id: string) {
        if (channel_id.startsWith("@")) return;
        if (!channel_id) throw new Error("Missing 'channel_id' parameter");

        if (this.ws)
            this.ws.send(
                JSON.stringify({ op: "subscribe", channel: channel_id }),
            );

        return true;
    }

    disconnect() {
        this.ws = closeWebSocket(this.ws);
    }
}

export default TikTokSocket;
