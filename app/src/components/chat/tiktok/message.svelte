<script lang="ts">
    import MessageWrapper from "../messageWrapper.svelte";
    import type { ComponentProps } from "svelte";

    type WrapperProps = ComponentProps<typeof MessageWrapper>;
    type Props = Omit<WrapperProps, "tags"> & {
        tags: Record<string, any>;
    };

    let { tags, message_id, room_id, ...rest }: Props = $props();

    // svelte-ignore state_referenced_locally
    const userstate: WrapperProps["tags"] = {
        id: message_id,
        color: undefined,
        "source-room-id": String(room_id),
        "user-id-raw": String(tags["user"]["id"]),
        "user-id": tags["user"]["id"],
        username: tags["user"]["displayId"],
        badges: [],
    };
</script>

<MessageWrapper {...rest} tags={userstate} {message_id} {room_id} />
