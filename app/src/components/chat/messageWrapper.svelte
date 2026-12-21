<script lang="ts">
    import { onMount } from "svelte";

    import { replaceWithEmotes } from "#lib/emotes/parser.js";
    import { parseBadges } from "#lib/badges/parser.js";
    import { fixNameColor } from "#lib/overlayIndex.js";

    import Badge from "#components/chat/Badge.svelte";

    import { chatSettings, settings } from "#stores/settings.js";
    import {
        emotes,
        globals,
        multiplatformBadge,
        replySize,
    } from "#stores/global.js";
    import { cosmetics } from "#stores/cosmetics.js";
    import Twitch from "#components/logos/twitch.svelte";
    import Kick from "#components/logos/kick.svelte";
    import YouTube from "#components/logos/youtube.svelte";
    import Paint from "./paint.svelte";
    import { removeMessage } from "#lib/message.js";
    import Gif from "./gif.svelte";
    import TikTok from "#components/logos/tiktok.svelte";
    import Reply from "#components/icons/reply.svelte";
    import RenderedMessage from "./renderedMessage.svelte";

    interface MessageReply {
        "reply-parent-display-name": string;
        "reply-parent-msg-body": string;
        "reply-parent-msg-body-raw": string;
        "reply-parent-msg-id": string;
        "reply-parent-user-id": number;
        "reply-parent-user-id-raw": number;
        "reply-parent-user-login": string;
    }

    type Userstate = {
        id: string;
        color?: string;
        action?: boolean;
    } & (
        | MessageReply
        | {
              "reply-parent-display-name"?: never;
              "reply-parent-msg-body"?: never;
              "reply-parent-msg-body-raw"?: never;
              "reply-parent-msg-id"?: never;
              "reply-parent-user-id"?: never;
              "reply-parent-user-id-raw"?: never;
              "reply-parent-user-login"?: never;
          }
    );

    type Props = {
        user: string;
        text: string;
        tags: Parameters<typeof parseBadges>[0] & Userstate;
        message_id: string;
        room_id: number;
        platform: Platforms;
        removed?: boolean;
        first?: boolean;
    };

    let {
        user,
        text,
        tags,
        message_id,
        room_id,
        platform,
        removed,
        first,
    }: Props = $props();

    let username = $state<Lowercase<string>>("");
    let nameColor = $state<string>("");

    let parsedBadges = $derived<parsedBadge[]>(
        $cosmetics && parseBadges(tags, platform),
    );

    let chatMessage: HTMLElement;

    onMount(() => {
        if (Number(chatSettings["fadeOut"]) && window.location.search) {
            const delay = Number(chatSettings["fadeOut"]) * 1000;

            setTimeout(() => {
                if (!chatMessage) return;
                chatMessage.classList.add("fadeOut");
                setTimeout(() => removeMessage(message_id), 2600);
            }, delay);
        }

        username =
            (tags.username.toLowerCase().trim() as Lowercase<string>) ?? "";
        nameColor = tags.color
            ? fixNameColor(tags.color)
            : usernameColor(username);

        globals.userNameColor[username] = nameColor;
    });

    let parsedMessage = $state<Awaited<ReturnType<typeof replaceWithEmotes>>>();
    const parse = async () =>
        (parsedMessage = await replaceWithEmotes(
            "reply-parent-msg-body" in tags && chatSettings["reply"]
                ? text.substring(text.indexOf(" ") + 1)
                : text, // there is prob a easier way to do this, but fuck it
            tags,
            room_id,
            platform,
        ));

    parse();

    if (!window.location.search) {
        emotes.subscribe(() => parse());
        settings.subscribe(() => parse());
    }

    function usernameColor(name: string) {
        const colors = [
            "#0000FF", // Blue
            "#8A2BE2", // Blue Violet
            "#5F9EA0", // Cadet Blue
            "#D2691E", // Chocolate
            "#FF7F50", // Coral
            "#1E90FF", // Dodger Blue
            "#B22222", // Firebrick
            "#DAA520", // Golden Rod
            "#008000", // Green
            "#FF69B4", // Hot Pink
            "#FF4500", // Orange Red
            "#FF0000", // Red
            "#2E8B57", // Sea Green
            "#00FF7F", // Spring Green
            "#9ACD32", // Yellow Green
        ];

        let hash = 0;
        for (let i = 0; i < name.length; i++)
            hash = name.charCodeAt(i) + ((hash << 5) - hash);
        return colors[Math.abs(hash) % colors.length];
    }

    let isReply = $derived<boolean>(
        !!("reply-parent-msg-body" in tags && chatSettings["reply"]),
    );

    const moreThanOneService =
        Object.values(globals["channels"]).filter((s) =>
            Object.values(s).find((c) => c != null),
        ).length > 1;
</script>

{#snippet Badges()}
    <strong class="badge-wrapper">
        {#if moreThanOneService && $multiplatformBadge}
            <Badge>
                {#if platform == "TWITCH"}
                    <Twitch brandColor />
                {:else if platform == "KICK"}
                    <Kick brandColor />
                {:else if platform == "GOOGLE"}
                    <YouTube brandColor />
                {:else if platform == "TIKTOK"}
                    <TikTok brandColor />
                {/if}
            </Badge>
        {/if}
        {#each parsedBadges as badge, i (i)}
            <Badge
                badge_url={badge.badge_url}
                alt={badge.alt}
                background_color={badge.background_color ?? ""}
            />
        {/each}
    </strong>
{/snippet}

<div class="chat-message" bind:this={chatMessage} class:removed>
    {#if isReply}
        <span class="message-reply">
            <Reply size={$replySize + "px"} />
            <span>
                <Paint
                    {platform}
                    platformID={String(tags["reply-parent-user-id"])}
                    backgroundColor={"white"}
                >
                    {@html tags["reply-parent-user-login"]}
                </Paint>:
                <RenderedMessage
                    text={tags["reply-parent-msg-body-raw"] as string}
                    user={{
                        tags: {
                            "user-id-raw": tags["reply-parent-user-id-raw"],
                        },
                    }}
                    wrap={false}
                />
            </span>
        </span>
    {/if}
    <span class="message" class:first>
        {#if (parsedBadges && parsedBadges.length) || (moreThanOneService && $multiplatformBadge)}{@render Badges()}{/if}
        <Paint
            {platform}
            platformID={tags["user-id-raw"]}
            backgroundColor={nameColor ?? ""}
        >
            {@html user}
        </Paint>{#if !tags.action}:{/if}
        <RenderedMessage
            {text}
            reply={isReply}
            {room_id}
            gif={"gifs" in tags && chatSettings["gifs"]
                ? (tags["gifs"] as string)
                : ""}
            user={{
                color: nameColor,
                tags,
            }}
            {platform}
        />
    </span>
</div>

<style lang="scss">
    :global(*) {
        --flex-gap: calc(var(--chat-font-size) * 0.2);
    }

    .chat-message {
        display: flex;
        flex-direction: column;

        &.removed {
            opacity: 0;
        }
    }

    .message-reply {
        display: flex;
        align-items: center;

        gap: var(--flex-gap);
        font-size: var(--chat-reply-font-size);
        --chat-emote-size: var(--chat-reply-emote-size);

        span {
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
            width: 75%;
        }
    }

    .message {
        display: block;
        padding: 0.15rem 0rem;

        &.first {
            background-color: rgba(0, 255, 0, 0.25);
        }

        .badge-wrapper {
            display: inline-flex;
            line-height: normal;
            vertical-align: middle;
            gap: var(--flex-gap);
            flex-wrap: wrap;
        }
    }
</style>
