<script lang="ts">
    import { onMount } from "svelte";

    import TwitchChatMessage from "#components/chat/twitch/message.svelte";
    import KickChatMessage from "#components/chat/kick/message.svelte";
    import YouTubeChatMessage from "#components/chat/youtube/message.svelte";
    import TikTokChatMessage from "#components/chat/tiktok/message.svelte";
    import GoogleFont from "./GoogleFont.svelte";

    import { messages, type ChatMessage } from "#lib/chat.js";
    import { settings, type Setting } from "#stores/settings.js";
    import { badges, globals, replySize } from "#stores/global.js";
    import { generateUUID } from "#lib/overlayIndex.js";
    import { normalizeFont } from "#lib/font.js";
    import { page } from "$app/state";
    import { stickToBottom } from "#lib/stickToBottom.js";

    type Props = {
        customStyle?: string;
        scrollSmoothness?: number;
        customMessages?: ChatMessage[];
        overlay?: boolean;
    };

    const {
        customStyle,
        scrollSmoothness = 0.15,
        customMessages,
        overlay = false,
        ...restProps
    }: Props = $props();

    let chatMessages: Record<string, any>[] = $state.raw([]);
    let chat: HTMLElement | undefined = $state();
    let chatContent: HTMLElement | undefined = $state();

    let instantScroll = $state(false);

    let mounted = $state(false);

    let styles: Record<string, string | number> = $state({});
    const chatStyle = $derived(
        Object.entries(styles)
            .map(([k, v]) => `${k}: ${v}`)
            .join("; "),
    );

    const unsubscribeMessages = messages.subscribe(
        (msgs) => (chatMessages = msgs.slice()),
    );

    type ChatSettings = Record<
        string,
        Record<string, Setting["value"] | string[]>
    >;

    let chatSettings: ChatSettings = $state({});
    let customFont = $state("");

    const unsubscribeSettings = settings.subscribe((config) => {
        chatSettings = config.reduce<ChatSettings>((acc, setting) => {
            acc[setting.param] = {
                value:
                    setting.type == "text" && setting.list
                        ? setting.value.split(" ").filter(Boolean)
                        : setting.value,
                default: setting.default!,
            };

            return acc;
        }, {});

        if (!window.location.search) {
            const localSettings = Object.entries(chatSettings).reduce<
                Record<string, ChatSettings[string][string]>
            >((acc, [key, value]) => {
                acc[key] = value.value;

                return acc;
            }, {});

            localStorage.setItem(
                "local-settings",
                JSON.stringify(localSettings),
            );
        }

        for (const setting of config) {
            if (
                !page.data.hasChannel && // CHECKS IF ITS PREVIEW
                typeof setting.previewReact != "undefined" &&
                !setting.previewReact // CHECKS IF SETTING IS REACTIVE IN PREVIEW
            )
                continue;

            switch (setting.param) {
                case "msgBold":
                    const boldness = Math.max(Number(setting.value), 1) * 100;

                    styles["--chat-bold"] = boldness;

                    break;
                case "msgCaps":
                    styles["--chat-case"] = setting.value
                        ? "uppercase"
                        : "unset";

                    break;
                case "font":
                    const font = normalizeFont(setting.value as string);

                    styles["--chat-font"] = font
                        ? `${font.includes(" ") ? `"${font}"` : font}, Geist`
                        : "Geist";

                    customFont = font;

                    break;
                case "fontSize":
                    styles["--chat-font-size"] = setting.value
                        ? `${setting.value}px`
                        : "20px";

                    const reply_font_size =
                        (setting.value ? Number(setting.value) : 20) * 0.75;

                    replySize.set(reply_font_size);

                    styles["--chat-reply-font-size"] = `${reply_font_size}px`;
                    styles["--chat-reply-emote-size"] =
                        `${reply_font_size + 5}px`;

                    break;
                case "fontStroke":
                    const shadowStyle = `1px 1px 0 black,
                               -1px 1px 0 black,
                               1px -1px 0 black,
                               -1px -1px 0 black`;

                    styles["--chat-font-stroke"] = setting.value
                        ? shadowStyle
                        : "unset";

                    break;
                case "fontShadow":
                    styles["--chat-shadow"] =
                        (typeof setting.value == "string"
                            ? Number(setting.value)
                            : 10) / 10;

                    break;
                case "emoteSize":
                    let emoteSize = setting.value;
                    const fontSize = chatSettings["fontSize"];

                    if (
                        emoteSize == setting.default &&
                        fontSize.value != fontSize.default &&
                        typeof fontSize.value == "number"
                    )
                        emoteSize = String(Number(fontSize.value) + 5);

                    styles["--chat-emote-size"] = emoteSize
                        ? `${emoteSize}px`
                        : "25px";

                    break;
                case "gifSize":
                    let gifSize = setting.value;
                    const emoteSizeSetting = chatSettings["emoteSize"];

                    if (
                        gifSize == setting.default &&
                        emoteSizeSetting.value != emoteSizeSetting.default &&
                        typeof emoteSizeSetting.value == "number"
                    )
                        gifSize = String(Number(emoteSizeSetting.value) * 4);

                    styles["--chat-gif-size"] = gifSize
                        ? `${gifSize}px`
                        : "25px";

                    break;
                case "fontColor":
                    styles["--chat-font-color"] =
                        setting.value && typeof setting?.value == "string"
                            ? `${!setting.value.startsWith("#") ? "#" : ""}${setting.value}`
                            : "white";

                    break;
                case "smoothScroll":
                    if (typeof setting.value == "boolean")
                        instantScroll = !setting.value;

                    break;
                default:
                    if (typeof setting.value == "string")
                        setting.value = setting.value.toLowerCase();

                    break;
            }
        }
    });

    function validateMessage(
        username: string,
        message: string,
        user_badges: Record<string, string>,
        tags: Record<string, string>,
    ): boolean {
        const FFZBadges = $badges["FFZ"]["global"].filter(
            (badge: Record<string, any>) => badge.owners.includes(username),
        ) as Record<string, any>;

        if (!username || !message) return false;

        return [
            Array.isArray(chatSettings["userBL"].value)
                ? !chatSettings["userBL"].value.includes(
                      username?.toLowerCase(),
                  )
                : true,
            Array.isArray(chatSettings["prefixBL"].value)
                ? !chatSettings["prefixBL"].value.some((prefix: string) =>
                      message?.toLowerCase().startsWith(prefix.toLowerCase()),
                  )
                : true,
            !chatSettings["bots"].value && user_badges
                ? !user_badges?.["bot-badge"]
                : true,
            !chatSettings["bots"].value
                ? !globals.custom_bots.includes(username)
                : true,
            !chatSettings["bots"].value
                ? !FFZBadges.find((badge: Record<string, any>) => badge.id == 2)
                : true,
            !chatSettings["bots"].value && tags
                ? $badges["FFZ"]["user"]["user"][tags["user-id"] ?? ""] != 2
                : true,
            !chatSettings["redeem"].value && tags
                ? !tags?.["custom-reward-id"]
                : true,
        ].every(Boolean);
    }

    function formatUsername(
        username: string,
        displayName: string,
        platform: Platforms = "TWITCH",
    ): string {
        const trimmedDisplayName = displayName.trim().toLowerCase();

        if (platform == "TWITCH" && username != trimmedDisplayName) {
            return `${username} (${displayName})`;
        }

        if (
            platform == "KICK" &&
            username.replace(/-/g, "_") != trimmedDisplayName
        ) {
            return `${username} (${displayName})`;
        }

        if (platform == "TIKTOK") return username; // i feel like its better to return the username since people might have weird characters

        return displayName;
    }

    type CachedMessage = {
        settings: ChatSettings;
        badges: object;
        channelId: unknown;
        removed: unknown;
        result?: Record<string, any>;
    };

    const messageCache = new WeakMap<object, CachedMessage>();

    let filteredMessages = $derived.by((): any[] => {
        const currentSettings = chatSettings;
        const currentBadges = $badges;
        const channelId = globals["channels"]["TWITCH"]["ID"];

        return chatMessages.flatMap((msg) => {
            const cached = messageCache.get(msg);

            if (
                cached &&
                cached.settings === currentSettings &&
                cached.badges === currentBadges &&
                cached.channelId === channelId &&
                cached.removed === msg.removed
            ) {
                return cached.result ? [cached.result] : [];
            }

            const rawUsername =
                msg?.tags?.username ??
                msg?.sender?.slug ??
                msg?.author?.name ??
                msg?.user?.displayId ??
                "INVALID NAME";

            const username = (typeof rawUsername == "string" ? rawUsername : "")
                .trim()
                .toLowerCase();

            const rawMessage =
                msg?.message?.text ??
                msg?.message ??
                msg?.content ??
                "INVALID MESSAGE";

            const message = (typeof rawMessage == "string" ? rawMessage : "")
                .trim()
                .toLowerCase();

            const displayName = String(
                msg?.tags?.["display-name"] ??
                    msg?.sender?.username ??
                    msg?.user?.nickname ??
                    rawUsername,
            );

            const valid =
                currentSettings &&
                validateMessage(
                    username,
                    message,
                    msg?.tags?.badges ?? {},
                    msg?.tags ?? {},
                );

            const result = valid
                ? {
                      ...msg,
                      id:
                          msg?.tags?.id ??
                          msg?.id ??
                          cached?.result?.id ??
                          generateUUID(),
                      room_id:
                          msg?.tags?.["source-room-id"] ??
                          msg?.["chatroom_id"] ??
                          channelId ??
                          0,
                      formattedUser: formatUsername(
                          username,
                          displayName,
                          msg["service"],
                      ),
                  }
                : undefined;

            messageCache.set(msg, {
                settings: currentSettings,
                badges: currentBadges,
                channelId,
                removed: msg.removed,
                result,
            });

            return result ? [result] : [];
        });
    });

    $effect(() => {
        if (!chat || !chatContent) return;

        return stickToBottom(chat, {
            content: chatContent,
            instant: () => instantScroll,
            smoothness: () => scrollSmoothness,
        });
    });

    onMount(() => {
        mounted = true;

        return () => {
            unsubscribeMessages();
            unsubscribeSettings();
        };
    });
</script>

{#if customFont && mounted}
    <GoogleFont fontName={customFont} />
{/if}

<div
    class="chat"
    class:overlay
    bind:this={chat}
    style="{chatStyle}; {customStyle}"
    {...restProps}
>
    <div class="chat-content" bind:this={chatContent}>
        {#each filteredMessages as msg (msg.id)}
            {#if msg.service == "KICK"}
                <KickChatMessage
                    user={msg.formattedUser}
                    text={msg.content}
                    tags={msg.sender}
                    message_id={msg.id}
                    room_id={globals["channels"]["KICK"]["userID"] ??
                        msg.room_id}
                    /*
                    random id
                    user id
                    and room id
                    ngl, we need more ids to confuse the devs instead of a unified one like twitch
                    */
                    platform={msg.service}
                    removed={msg.removed}
                />
            {:else if msg.service == "GOOGLE"}
                <YouTubeChatMessage
                    user={msg.author}
                    text={msg.text}
                    tags={msg}
                    message_id={msg.id}
                    room_id={0}
                    platform={msg.service}
                    removed={msg.removed}
                />
            {:else if msg.service == "TIKTOK"}
                <TikTokChatMessage
                    user={msg.formattedUser}
                    text={msg.content}
                    tags={msg}
                    message_id={msg.id}
                    room_id={0}
                    platform={msg.service}
                    removed={msg.removed}
                />
            {:else}
                <TwitchChatMessage
                    user={msg.formattedUser}
                    text={msg.message}
                    tags={msg.tags}
                    message_id={msg.id}
                    room_id={msg.room_id}
                    platform={msg.service}
                    removed={msg.removed}
                />
            {/if}
        {/each}
    </div>
</div>

<style lang="scss">
    // this is uneeded but good for fallback
    :global(.chat) {
        --chat-bold: 900;
        --chat-case: unset;
        --chat-font: "Inter";
        --chat-font-size: 20px;
        --chat-reply-font-size: 15px;
        --chat-font-stroke: unset;
        --chat-shadow: 10;
        --chat-emote-size: 20px;
        --chat-reply-emote-size: 20px;
        --chat-gif-size: 100px;
        --chat-font-color: #ffffff;
    }

    .chat {
        height: 100%;
        max-height: 100%;
        width: 100%;
        overflow: hidden;
        overflow-anchor: none;

        &.overlay::before {
            content: "";
            display: block;
            height: 100%;
        }

        .chat-content {
            display: flow-root;
        }

        word-wrap: break-word;
        word-break: break-word;
        overflow-wrap: break-word;
        position: absolute;
        bottom: 0;

        padding: 0.25rem 0.5rem;
        box-sizing: border-box;

        /* SETTING */
        font-weight: var(--chat-bold);
        text-transform: var(--chat-case);
        font-family: var(--chat-font);
        font-size: var(--chat-font-size);
        text-shadow: var(--chat-font-stroke);
        color: var(--chat-font-color);

        & > :global(*) {
            filter: drop-shadow(
                calc(var(--chat-font-size) * 0.08)
                    calc(var(--chat-font-size) * 0.08)
                    calc(var(--chat-font-size) * 0.12)
                    rgba(0, 0, 0, var(--chat-shadow))
            );
            // filter: drop-shadow(1px 1px 1px rgba(0, 0, 0, 0.95));
        }
    }
</style>
