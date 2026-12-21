<script lang="ts">
    let { size = 1.2 * 16 }: { size?: number | string } = $props();
</script>

<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 200" width={size}>
    <path
        d="M44 190c0-87 58-127 146-127h200"
        fill="none"
        stroke="#fff"
        stroke-linecap="round"
    />
</svg>

<style lang="scss">
    path {
        stroke-width: max(20, calc(var(--chat-bold) * 0.05));
    }
</style>
