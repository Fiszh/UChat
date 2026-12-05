<script lang="ts">
    import Dialog from "#components/Dialog.svelte";
    import Button from "#components/Inputs/Button.svelte";
    import Checkbox from "#components/Inputs/Checkbox.svelte";
    import Input from "#components/Inputs/Input.svelte";
    import Kick from "#components/logos/kick.svelte";
    import Tiktok from "#components/logos/tiktok.svelte";
    import Twitch from "#components/logos/twitch.svelte";
    import Youtube from "#components/logos/youtube.svelte";
    import { addToast } from "#lib/toast.js";
    import { API_URL } from "#stores/global.js";
    import { t } from "svelte-i18n";
    import { slide } from "svelte/transition";

    type InputMode = "name" | "id" | string; // im to lazy to fix this rn so i will leave string here

    interface PlatformInput {
        input: {
            name: string;
            id: string;
        };
        mode: InputMode;
    }

    type Props = {
        show: boolean;
        inputs: Record<Lowercase<Platforms>, PlatformInput>;
    };

    let { show = $bindable(false), inputs = $bindable() }: Props = $props();

    interface PastedName {
        name: string;
        platform: Platforms;
        input: Platforms;
    }

    const emptyPastedName: PastedName = {
        name: "",
        platform: "TWITCH",
        input: "TWITCH",
    };

    let pastedName = $state(emptyPastedName);

    const patterns: Record<string, string> = {
        number: "[^0-9]",
        twitch_name: "[^a-zA-Z0-9_]",
        kick_name: "[^a-zA-Z0-9-]",
        youtube_id: "[^a-zA-Z0-9_-]",
        youtube_handle: "[^a-zA-Z0-9_.@-]",
        tiktok_handle: "[^a-zA-Z0-9_.]",
    };

    const validateInput = (value: string, type: string): string =>
        type in patterns
            ? value.replace(new RegExp(patterns[type] + "+", "g"), "")
            : value;

    const detectType = (value: string): string[] =>
        Object.entries(patterns)
            .filter(([, p]) =>
                new RegExp("^" + p.replace("^", "") + "+$").test(value),
            )
            .map(([type]) => type);

    function checkForChannelLink(e: ClipboardEvent) {
        if (e.clipboardData && e.target instanceof HTMLInputElement) {
            const pastedText = e.clipboardData.getData("text").trim();

            let pasted_url: URL;
            try {
                pasted_url = new URL(pastedText);
            } catch {
                return;
            }

            const pastedUsername = pasted_url.pathname
                .split("/")
                .filter(Boolean)[0];

            if (!pastedUsername) return;

            if (pasted_url.host.endsWith("twitch.tv")) {
                pastedName = {
                    name: pastedUsername,
                    platform: "TWITCH",
                    input: e.target.dataset.platform as Platforms,
                };
            } else if (pasted_url.host.endsWith("kick.com")) {
                pastedName = {
                    name: pastedUsername,
                    platform: "KICK",
                    input: e.target.dataset.platform as Platforms,
                };
            } else if (pasted_url.host.endsWith("youtube.com")) {
                pastedName = {
                    name: pastedUsername,
                    platform: "GOOGLE",
                    input: e.target.dataset.platform as Platforms,
                };
            }
        }
    }

    const toTitleCase = (str: string): string =>
        str.charAt(0).toUpperCase() + str.slice(1).toLowerCase();

    function setPastedName() {
        if (pastedName["platform"] == "TWITCH")
            inputs["twitch"]["input"]["name"] = pastedName["name"];

        if (pastedName["platform"] == "KICK")
            inputs["kick"]["input"]["name"] = pastedName["name"];

        if (pastedName["platform"] == "GOOGLE") {
            inputs["google"]["input"]["name"] = pastedName["name"];

            const detectedTypes = detectType(pastedName["name"]);

            if (detectedTypes.includes("youtube_handle")) {
                inputs["google"]["input"]["id"] = "";
                inputs["google"]["mode"] = "name";
            } else {
                inputs["google"]["input"]["name"] = "";
                inputs["google"]["mode"] = "id";
            }
        }

        if (pastedName["input"] != pastedName["platform"]) {
            inputs[pastedName["input"].toLowerCase() as Lowercase<Platforms>][
                "input"
            ]["name"] = "";
        }

        pastedName = emptyPastedName;
    }

    async function handleSave() {
        if (inputs["google"]["mode"] == "name") {
            let handle = inputs["google"]["input"]["name"].trim();

            if (!handle.length)
                return addToast({
                    msg: $t("toasts.no_youtube_handle"),
                    type: "error",
                    timeout: 5,
                });

            addToast({
                msg: $t("toasts.resolving_youtube_handle"),
                timeout: 5,
            });

            if (!handle.startsWith("@")) handle = "@" + handle;

            const res = await fetch(
                API_URL + "/youtube/resolve/" + encodeURIComponent(handle),
            );

            if (!res.ok)
                return addToast({
                    msg: $t("toasts.failed_resolving_youtube_handle"),
                    type: "error",
                    timeout: 5,
                });

            inputs["google"]["input"]["id"] = await res.text();
            inputs["google"]["input"]["name"] = "";
            inputs["google"]["mode"] = "id";
        }

        addToast({
            msg: $t("toasts.saved_channel_info"),
            type: "success",
            timeout: 5,
        });

        show = false;
    }
</script>

{#snippet channelLinkButtons()}
    <Button onclick={() => (pastedName = emptyPastedName)}>
        {$t("labels.cancel")}
    </Button>

    <Button primary onclick={setPastedName}>{$t("labels.confirm")}</Button>
{/snippet}

<Dialog
    name={$t("dialogs.channel_link.title")}
    show={pastedName["name"].length > 0}
    buttons={channelLinkButtons}
    onClose={() => (pastedName = emptyPastedName)}
    index={1}
>
    <h3>
        {$t("dialogs.channel_link.description", {
            values: { platform: toTitleCase(pastedName["platform"]) },
        }).replace(/Google/g, "YouTube")}
    </h3>
    <p>
        {#if pastedName["platform"] == pastedName["input"]}
            {$t("dialogs.channel_link.channel_confirm", {
                values: {
                    name: pastedName["name"],
                },
            })}
        {:else}
            {$t("dialogs.channel_link.platform_change", {
                values: {
                    platform: toTitleCase(pastedName["platform"]),
                    name: pastedName["name"],
                },
            }).replace(/Google/g, "YouTube")}
        {/if}
    </p>
</Dialog>

{#snippet channelManagerButtons()}
    <Button primary wide center onclick={handleSave}>
        {$t("labels.save")}
    </Button>
{/snippet}

<Dialog
    bind:show
    name={$t("dialogs.manage_channels.title")}
    buttons={channelManagerButtons}
    hideClose
>
    <div id="layout">
        <section>
            <p>
                <Twitch brandColor />
                Twitch
            </p>

            {#if inputs.twitch.mode == "name"}
                <Input
                    bind:value={inputs["twitch"]["input"]["name"]}
                    placeholder={$t("channel_input.name", {
                        values: {
                            platform: "",
                        },
                    }).trim() + "..."}
                    data-platform="TWITCH"
                    onPaste={checkForChannelLink}
                    onChange={(e) =>
                        (inputs["twitch"]["input"]["name"] = validateInput(
                            (e.currentTarget as HTMLInputElement).value,
                            "twitch_name",
                        ))}
                />
            {:else}
                <Input
                    bind:value={inputs["twitch"]["input"]["id"]}
                    placeholder={$t("channel_input.id", {
                        values: {
                            platform: "",
                        },
                    }).trim() + "..."}
                    onChange={(e) =>
                        (inputs["twitch"]["input"]["id"] = validateInput(
                            (e.currentTarget as HTMLInputElement).value,
                            "number",
                        ))}
                />
            {/if}

            <Checkbox
                checked={inputs.twitch.mode == "id"}
                onchange={(e) =>
                    (inputs.twitch.mode = (e.target as HTMLInputElement).checked
                        ? "id"
                        : "name")}
            >
                {$t("dialogs.manage_channels.use_channel_id")}
            </Checkbox>
        </section>

        <section>
            <p>
                <Kick brandColor />
                Kick
            </p>

            {#if inputs.kick.mode == "name"}
                <Input
                    bind:value={inputs["kick"]["input"]["name"]}
                    placeholder={$t("channel_input.name", {
                        values: {
                            platform: "",
                        },
                    }).trim() + "..."}
                    data-platform="KICK"
                    onPaste={checkForChannelLink}
                    onChange={(e) =>
                        (inputs["kick"]["input"]["name"] = validateInput(
                            (e.currentTarget as HTMLInputElement).value,
                            "kick_name",
                        ))}
                />
            {:else}
                <Input
                    bind:value={inputs["kick"]["input"]["id"]}
                    placeholder={$t("channel_input.id", {
                        values: {
                            platform: "",
                        },
                    }).trim() + "..."}
                    onChange={(e) =>
                        (inputs["kick"]["input"]["id"] = validateInput(
                            (e.currentTarget as HTMLInputElement).value,
                            "number",
                        ))}
                />
            {/if}

            <Checkbox
                disabled
                checked={inputs.kick.mode == "id"}
                onchange={(e) =>
                    (inputs.kick.mode = (e.target as HTMLInputElement).checked
                        ? "id"
                        : "name")}
            >
                {$t("dialogs.manage_channels.use_channel_id")}
            </Checkbox>
        </section>

        <section>
            <p>
                <Youtube brandColor />
                YouTube
            </p>

            {#if inputs.google.mode == "id"}
                <Input
                    bind:value={inputs["google"]["input"]["id"]}
                    placeholder={$t("channel_input.id", {
                        values: {
                            platform: "",
                        },
                    }).trim() + "..."}
                    data-platform="GOOGLE"
                    invalid={inputs["google"]["input"]["id"].length > 0 &&
                        !inputs["google"]["input"]["id"].startsWith("UC")}
                    onPaste={checkForChannelLink}
                    onChange={(e) =>
                        (inputs["google"]["input"]["id"] = validateInput(
                            (e.currentTarget as HTMLInputElement).value,
                            "youtube_id",
                        ))}
                />
            {:else}
                <Input
                    bind:value={inputs["google"]["input"]["name"]}
                    placeholder={$t("channel_input.handle", {
                        values: {
                            platform: "",
                        },
                    }).trim() + "..."}
                    invalid={inputs["google"]["input"]["name"].length > 0 &&
                        inputs["google"]["input"]["name"].startsWith("@")}
                    onChange={(e) =>
                        (inputs["google"]["input"]["name"] = validateInput(
                            (e.currentTarget as HTMLInputElement).value,
                            "youtube_handle",
                        ))}
                />
            {/if}
            {#if inputs.google.mode == "name"}
                <small style="color: var(--danger-hover);" transition:slide>
                    {$t("dialogs.manage_channels.youtube_handle_note")}
                </small>
            {/if}

            <Checkbox
                // disabled
                checked={inputs.google.mode == "name"}
                onchange={(e) =>
                    (inputs.google.mode = (e.target as HTMLInputElement).checked
                        ? "name"
                        : "id")}
            >
                {$t("dialogs.manage_channels.use_channel_handle")}
            </Checkbox>
        </section>
        <section>
            <p>
                <Tiktok brandColor />
                TikTok (BETA)
            </p>

            <Input
                bind:value={inputs["tiktok"]["input"]["name"]}
                placeholder={$t("channel_input.name", {
                    values: {
                        platform: "",
                    },
                }).trim() + "..."}
                data-platform="TIKTOK"
                invalid={inputs["tiktok"]["input"]["name"].length > 0 &&
                    inputs["tiktok"]["input"]["name"].startsWith("@")}
                onPaste={checkForChannelLink}
                onChange={(e) =>
                    (inputs["tiktok"]["input"]["name"] = validateInput(
                        (e.currentTarget as HTMLInputElement).value,
                        "tiktok_handle",
                    ))}
            />
        </section>
    </div>
</Dialog>

<style lang="scss">
    #layout {
        section {
            display: flex;
            flex-direction: column;
            gap: 0.25rem;

            p {
                display: flex;
                align-items: center;
                gap: 0.25rem;
            }
        }
    }
</style>
