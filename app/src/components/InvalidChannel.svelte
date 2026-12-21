<script lang="ts">
    import { invalidChannel } from "#stores/global.ts";
</script>

{#if $invalidChannel}
    <div>Invalid channel...</div>
{/if}

<style lang="scss">
    div {
        background-color: red;
        padding: 0.25rem 0.5rem;
        position: fixed;
        bottom: 0.5rem;
        right: 0.5rem;
        z-index: 1000000;
        border-radius: 0.5rem;
        font-weight: bold;

        animation: blink 1.5s ease-in-out infinite;
    }

    @keyframes blink {
        0% {
            opacity: 1;
        }
        50% {
            opacity: 0.05;
        }
        100% {
            opacity: 1;
        }
    }
</style>
