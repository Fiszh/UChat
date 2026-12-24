export type StickToBottomOptions = {
    instant?: () => boolean;
    smoothness?: () => number;
    content: HTMLElement;
};

const FRAME_MS = 1000 / 60;
const BUCKET_MS = 50;
const BUCKET_COUNT = 10;

function smoothstep(low: number, high: number, value: number) {
    const t = Math.min(1, Math.max(0, (value - low) / (high - low)));
    return t * t * (3 - 2 * t);
}

export function stickToBottom(
    viewport: HTMLElement,
    {
        instant = () => false,
        smoothness = () => 0.15,
        content,
    }: StickToBottomOptions,
): () => void {
    const previousBehavior = viewport.style.scrollBehavior;
    viewport.style.scrollBehavior = "auto";

    let frame = 0;
    let lastTime: number | undefined;
    let anchor: Element | null = null;
    let anchorY: number | undefined;
    let disposed = false;
    let boost = 0;
    let lastBoostTime: number | undefined;
    const arrivalCounts = new Uint32Array(BUCKET_COUNT);
    const arrivalBuckets = new Float64Array(BUCKET_COUNT).fill(-1);

    function recordArrivals(records: MutationRecord[]) {
        let count = 0;
        for (const record of records) {
            for (const node of record.addedNodes) {
                if (node.nodeType === 1) count++;
            }
        }
        if (!count) return;
        const bucket = Math.floor(performance.now() / BUCKET_MS);
        const index = bucket % BUCKET_COUNT;
        if (arrivalBuckets[index] !== bucket) {
            arrivalBuckets[index] = bucket;
            arrivalCounts[index] = 0;
        }
        arrivalCounts[index] += count;
    }

    function messagesPerSecond() {
        const bucket = Math.floor(performance.now() / BUCKET_MS);
        let count = 0;
        for (let i = 0; i < BUCKET_COUNT; i++) {
            const age = bucket - arrivalBuckets[i];
            if (age >= 0 && age < BUCKET_COUNT) count += arrivalCounts[i];
        }
        return count * (1000 / (BUCKET_MS * BUCKET_COUNT));
    }

    const bottom = () =>
        Math.max(0, viewport.scrollHeight - viewport.clientHeight);
    const clamp = (value: number, max: number) =>
        Math.min(max, Math.max(0, value));

    function rememberAnchor() {
        anchor = content.lastElementChild;
        anchorY = anchor
            ? anchor.getBoundingClientRect().top -
              viewport.getBoundingClientRect().top
            : undefined;
    }

    function tick(now: number) {
        frame = 0;
        if (disposed) return;

        const max = bottom();
        const top = viewport.scrollTop;
        const viewportY = viewport.getBoundingClientRect().top;
        const oldAnchorY =
            anchor?.parentElement === content
                ? anchor.getBoundingClientRect().top - viewportY
                : undefined;
        const correction =
            oldAnchorY !== undefined && anchorY !== undefined
                ? oldAnchorY - anchorY
                : 0;
        const start = clamp(
            top + (Math.abs(correction) > 1 ? correction : 0),
            max,
        );
        const remaining = max - start;
        const elapsed =
            lastTime === undefined ? FRAME_MS : Math.min(64, now - lastTime);
        const base = Math.min(1, Math.max(0.01, smoothness()));
        const height = Math.max(1, viewport.clientHeight);
        const desiredBoost = Math.max(
            smoothstep(12, 55, messagesPerSecond()),
            smoothstep(0.08, 0.65, remaining / height),
        );
        const boostElapsed =
            lastBoostTime === undefined
                ? FRAME_MS
                : Math.min(500, Math.max(0, now - lastBoostTime));
        const boostTime = desiredBoost > boost ? 90 : 180;
        boost +=
            (desiredBoost - boost) * (1 - Math.exp(-boostElapsed / boostTime));
        lastBoostTime = now;
        const smoothing = base + (1 - base) * 0.55 * boost;
        const ease = 1 - Math.pow(1 - smoothing, elapsed / FRAME_MS);
        const maxStep = Math.max(1, (height * 0.18 * elapsed) / FRAME_MS);
        const candidate =
            instant() || base >= 1 || remaining <= 1
                ? max
                : Math.min(
                      max,
                      start + Math.min(maxStep, Math.max(1, remaining * ease)),
                  );
        const next = max - candidate <= 0.5 ? max : candidate;

        const nextAnchor = content.lastElementChild;
        const nextAnchorY = nextAnchor
            ? nextAnchor.getBoundingClientRect().top - viewportY
            : undefined;
        if (Math.abs(next - top) > 0.01) viewport.scrollTop = next;

        anchor = nextAnchor;
        anchorY =
            nextAnchorY === undefined ? undefined : nextAnchorY - (next - top);

        if (max - next > 0.5) {
            lastTime = now;
            frame = requestAnimationFrame(tick);
        } else {
            lastTime = undefined;
        }
    }

    function refresh() {
        if (!disposed && !frame) frame = requestAnimationFrame(tick);
    }

    viewport.scrollTop = bottom();
    rememberAnchor();

    const resizeObserver = new ResizeObserver(refresh);
    resizeObserver.observe(viewport);
    resizeObserver.observe(content);
    const mutationObserver = new MutationObserver((records) => {
        recordArrivals(records);
        refresh();
    });
    mutationObserver.observe(content, { childList: true });

    return () => {
        disposed = true;
        if (frame) cancelAnimationFrame(frame);
        resizeObserver.disconnect();
        mutationObserver.disconnect();
        viewport.style.scrollBehavior = previousBehavior;
    };
}
