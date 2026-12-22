<script lang="ts">
    import { replaceWithEmotes } from "#lib/emotes/parser.ts";
    import { emotes, globals } from "#stores/global.ts";
    import { chatSettings, settings } from "#stores/settings.ts";
    import Emote from "./emote.svelte";
    import GIF from "./gif.svelte";
    import Paint from "./paint.svelte";

    type Props = {
        text: string;
        reply?: boolean;
        action?: boolean;

        room_id?: number | string;

        gif?: string;

        user?: {
            color?: string;
            tags?: Parameters<typeof replaceWithEmotes>[1];
        };

        platform?: Platforms;

        wrap?: boolean;
    };

    const twitchID = globals["channels"]["TWITCH"]["ID"];

    const {
        text,
        reply,
        action,
        room_id = typeof twitchID == "string" ? twitchID : "0",
        gif,
        user,
        platform = "TWITCH",
        wrap = true,
    }: Props = $props();

    let parsedMessage =
        $derived<Awaited<ReturnType<typeof replaceWithEmotes>>>(text);

    $effect(() => {
        $emotes;
        $settings;

        let cancelled = false;

        replaceWithEmotes(
            reply ? text.substring(text.indexOf(" ") + 1) : text, // there is prob a easier way to do this, but fuck it
            user?.["tags"] ?? {},
            room_id,
            platform,
        ).then((result) => {
            if (!cancelled) parsedMessage = result;
        });

        return () => {
            cancelled = true;
        };
    });
</script>

<span
    style:color={action ? (user?.["color"] ?? "white") : "defaultColor"}
    data-first-type={Array.isArray(parsedMessage) &&
    parsedMessage.length &&
    "type" in parsedMessage[0]
        ? parsedMessage[0]["type"]
        : undefined}
    class:wrap
>
    {#if typeof (parsedMessage ?? text) == "string"}
        <span class="text-part">{@html parsedMessage ?? text}</span>
    {:else if Array.isArray(parsedMessage)}
        {#if gif && chatSettings["gifs"]}
            <GIF url={gif} />
        {:else}
            {#each parsedMessage as part}
                {#if part["type"] == "emote" || part["type"] == "bits" || part["type"] == "emoji"}
                    <Emote emoteInfo={part} />
                {:else if part["type"] == "user"}
                    <Paint
                        {platform}
                        platformID={part["name"]}
                        backgroundColor={part["nameColor"]}
                    >
                        {@html part["input"]}
                    </Paint>
                {:else if part["type"] == "other"}
                    {@html part["part"]}
                {:else}
                    <p id="unkown">UNKNOWN TYPE: {part["type"]}</p>
                {/if}
            {/each}
        {/if}
    {/if}
</span>

{#if __DEBUG__}
    <style lang="scss">
        span:has([data-first-type]) {
            & > span[data-first-type="other"] {
                outline: red solid 1px;

                &::after {
                    content: "text";
                    color: red;
                }
            }

            & > span:not([data-first-type="other"]) {
                outline: blue solid 1px;

                &::after {
                    content: "non text";
                    color: blue;
                }
            }
        }
    </style>
{/if}

<style lang="scss">
    span {
        &.wrap {
            display: inline;
            vertical-align: baseline;
            white-space: normal;
            overflow-wrap: anywhere;
            word-break: break-word;
        }

        & > :global(*) {
            margin-inline: var(--flex-gap);
        }

        &:not([data-first-type="other"]) > :global(*:first-child) {
            margin-left: 0;
        }

        /* EMTOTE SIZE SETTINGS */
        :global(.emote-wrapper) {
            min-height: var(--chat-emote-size);
        }

        :global(.emote) {
            min-height: 5px;
            max-height: var(--chat-emote-size);
        }

        /* EMTOTE SIZE SETTINGS */
        :global(.gif-wrapper) {
            min-height: var(--chat-gif-size);
        }

        :global(.gif) {
            min-height: 5px;
            max-height: var(--chat-gif-size);
        }
    }

    #unkown {
        margin: 0;
        display: contents;
        color: red;
    }
</style>
