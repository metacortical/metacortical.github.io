
<script>
    import { onMount } from 'svelte';

    // Original ASCII donut concept: Andy Sloane.
    // https://www.a1k0n.net/2011/07/20/donut-math.html
    // https://www.youtube.com/watch?v=iEpC-xLIAng
    // Independent implementation of the mathematical rendering technique.

    const COLUMNS = 60;
    const ROWS = 30;

    const MAJOR_RADIUS = 2;
    const MINOR_RADIUS = 1;
    const CAMERA_DISTANCE = 6;

    const PROJECTION_X = 45;
    const PROJECTION_Y = 22.5;

    const FRAME_INTERVAL = 1000 / 30;
    const SHADES = '.,-~:;=!*#$@';

    const pixels = new Array(COLUMNS * ROWS);
    const depthBuffer = new Float32Array(COLUMNS * ROWS);

    const samples = [];

    let angleA = 0.55;
    let angleB = 0.3;

    let frame = $state('');
    let running = $state(false);

    let frameId = null;
    let lastFrameTime = null;
    let nextFrameTime = null;

    function generateGeometry() {
        for (let phi = 0; phi < Math.PI * 2; phi += 0.045) {
            const cosPhi = Math.cos(phi);
            const sinPhi = Math.sin(phi);

            for (let theta = 0; theta < Math.PI * 2; theta += 0.07) {
                const cosTheta = Math.cos(theta);
                const sinTheta = Math.sin(theta);

                const radius =
                    MAJOR_RADIUS + MINOR_RADIUS * cosTheta;

                samples.push([
                    radius * cosPhi,
                    radius * sinPhi,
                    MINOR_RADIUS * sinTheta,

                    cosTheta * cosPhi,
                    cosTheta * sinPhi,
                    sinTheta
                ]);
            }
        }
    }

    function renderFrame() {
        pixels.fill(' ');
        depthBuffer.fill(0);

        const cosA = Math.cos(angleA);
        const sinA = Math.sin(angleA);
        const cosB = Math.cos(angleB);
        const sinB = Math.sin(angleB);

        for (const [x, y, z, nx, ny, nz] of samples) {
            // Rotate the surface around two axes.
            const rotatedY = y * cosA - z * sinA;
            const rotatedZ = y * sinA + z * cosA;

            const finalX = x * cosB - rotatedY * sinB;
            const finalY = x * sinB + rotatedY * cosB;

            // Perspective projection.
            const cameraDepth = CAMERA_DISTANCE + rotatedZ;

            if (cameraDepth <= 0) continue;

            const inverseDepth = 1 / cameraDepth;

            const screenX = Math.round(
                (COLUMNS - 1) / 2 +
                finalX * inverseDepth * PROJECTION_X
            );

            const screenY = Math.round(
                (ROWS - 1) / 2 -
                finalY * inverseDepth * PROJECTION_Y
            );

            if (
                screenX < 0 ||
                screenX >= COLUMNS ||
                screenY < 0 ||
                screenY >= ROWS
            ) continue;

            const index = screenX + screenY * COLUMNS;

            // Retain the closest visible surface.
            if (inverseDepth <= depthBuffer[index]) continue;

            depthBuffer[index] = inverseDepth;

            // Transform the surface normal.
            const normalY = ny * cosA - nz * sinA;
            const normalZ = ny * sinA + nz * cosA;

            const finalNormalY =
                nx * sinB + normalY * cosB;

            // Fixed directional illumination.
            const luminance =
                (finalNormalY - normalZ) * Math.SQRT1_2;

            const shadeIndex = Math.min(
                SHADES.length - 1,
                Math.floor(
                    Math.max(0, luminance) * SHADES.length
                )
            );

            pixels[index] = SHADES[shadeIndex];
        }

        const rows = [];

        for (let row = 0; row < ROWS; row++) {
            const start = row * COLUMNS;

            rows.push(
                pixels.slice(start, start + COLUMNS).join('')
            );
        }

        frame = rows.join('\n');
    }

    function animate(timestamp) {
        if (!running) return;

        if (nextFrameTime === null) {
            nextFrameTime = timestamp;
        }

        if (timestamp >= nextFrameTime - 0.5) {
            const elapsed = lastFrameTime === null
                ? 0
                : timestamp - lastFrameTime;

            // Avoid large jumps after browser inactivity.
            const delta = elapsed > 250
                ? 0
                : elapsed / 1000;

            angleA += delta * 1.25;
            angleB += delta * 0.65;

            renderFrame();

            lastFrameTime = timestamp;
            nextFrameTime += FRAME_INTERVAL;

            if (nextFrameTime <= timestamp) {
                nextFrameTime = timestamp + FRAME_INTERVAL;
            }
        }

        frameId = requestAnimationFrame(animate);
    }

    function startAnimation() {
        if (running) return;

        running = true;
        lastFrameTime = null;
        nextFrameTime = null;

        frameId = requestAnimationFrame(animate);
    }

    function stopAnimation() {
        running = false;

        if (frameId !== null) {
            cancelAnimationFrame(frameId);
            frameId = null;
        }

        lastFrameTime = null;
        nextFrameTime = null;
    }

    function toggleAnimation() {
        if (running) {
            stopAnimation();
        } else {
            startAnimation();
        }
    }

    onMount(() => {
        generateGeometry();
        renderFrame();

        if (!window.matchMedia(
            '(prefers-reduced-motion: reduce)'
        ).matches) {
            startAnimation();
        }

        return stopAnimation;
    });
</script>

<div class="donut-screen">
    <pre
        role="img"
        aria-label="Three-dimensional ASCII torus"
    >{frame}</pre>
</div>

<div class="mt-3 flex justify-center">
    <button
        type="button"
        onclick={toggleAnimation}
        class="cursor-pointer rounded-md border border-slate-500 bg-slate-800 px-5 py-1.5 text-xs text-slate-100 hover:bg-slate-700 focus-visible:outline-2 focus-visible:outline-blue-400"
    >
        {running ? 'Pause' : 'Resume'}
    </button>
</div>

<style>
    .donut-screen {
        container-type: inline-size;
        display: flex;
        justify-content: center;
        align-items: center;
        padding: 0.5rem;
        overflow: hidden;
        border: 1px solid #334155;
        border-radius: 0.5rem;
        background: #020617;
    }

    pre {
        margin: 0;
        color: #86EFAC;
        font-family: "Courier New", monospace;
        font-size: min(
            14px,
            2.5cqw,
            max(1px, calc((100dvh - 9rem) / 36))
        );
        font-weight: 400;
        font-variant-ligatures: none;
        line-height: 1.2;
        letter-spacing: 0;
        white-space: pre;
        user-select: none;
        -webkit-text-size-adjust: 100%;
        text-size-adjust: 100%;
    }
</style>
