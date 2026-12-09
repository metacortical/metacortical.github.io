<script>
    import { onMount } from 'svelte';

    import {
        createSimulation,
        stepSimulation,
        getDiagnostics,
        deactivateBody,
        setReferenceFrame,
        exportWorld,
        importWorld
    } from './gravitySim/engine.js';

    import {
        scenarios,
        createScenario
    } from './gravitySim/scenarios.js';

    let canvas = $state();
    let container = $state();
    let importInput = $state();

    let scenarioId = $state('solar-system');

    let running = $state(false);
    let gravity = $state(100);
    let timeStep = $state(0.005);
    let speed = $state(4);
    let zoom = $state(1);

    let projection = $state('XY');

    let showTrails = $state(true);
    let showVectors = $state(false);
    let showLabels = $state(false);
    let showSizes = $state(true);

    let collisions = $state(true);
    let stopOnCollision = $state(false);

    let followBody = $state(false);
    let selectedId = $state(0);

    let autoClearTrails = $state(false);
    let clearInterval = $state(500);

    let simulation = createSimulation(
        createScenario(scenarioId)
    );

    let diagnostics = $state(
        getDiagnostics(simulation, gravity)
    );

    let inspectedBody = $state(null);
    let bodyOptions = $state([]);
    let statusMessage = $state('Ready');

    let animationFrame;
    let resizeObserver;
    let context;

    let width = 1;
    let height = 1;
    let pixelRatio = 1;

    let panX = 0;
    let panY = 0;

    let dragging = false;
    let dragX = 0;
    let dragY = 0;
    let dragDistance = 0;

    let previousTime = null;
    let accumulator = 0;
    let previousDiagnosticsTime = 0;
    let previousTrailCycle = -1;

    const trails = new Map();

    const MAX_TRAIL_POINTS = 250;
    const MAX_STEPS_PER_FRAME = 16;

    function selectedBody() {
        return simulation.bodies.find(
            body =>
                body.id === Number(selectedId) &&
                body.active
        );
    }

    function refreshDiagnostics() {
        diagnostics = getDiagnostics(
            simulation,
            gravity
        );

        const body = selectedBody();

        inspectedBody = body
            ? { ...body }
            : null;

        bodyOptions = simulation.bodies
            .filter(body => body.active)
            .map(body => ({
                id: body.id,
                name: body.name
            }));
    }

    function resizeCanvas() {
        if (!canvas || !container) return;

        const rect = container.getBoundingClientRect();

        width = Math.max(1, rect.width);
        height = Math.max(1, rect.height);

        pixelRatio = Math.min(
            window.devicePixelRatio || 1,
            2
        );

        canvas.width = Math.round(
            width * pixelRatio
        );

        canvas.height = Math.round(
            height * pixelRatio
        );

        context = canvas.getContext('2d');

        context.setTransform(
            pixelRatio,
            0,
            0,
            pixelRatio,
            0,
            0
        );

        renderWorld();
    }

    function project(point) {
        switch (projection) {
            case 'XZ':
                return [point.x, point.z];

            case 'YZ':
                return [point.y, point.z];

            default:
                return [point.x, point.y];
        }
    }

    function velocityProjection(body) {
        return project({
            x: body.vx,
            y: body.vy,
            z: body.vz
        });
    }

    function getViewOrigin() {
        const body = followBody
            ? selectedBody()
            : null;

        return body
            ? project(body)
            : [0, 0];
    }

    function screenPosition(point, origin) {
        const [x, y] = project(point);

        const scale =
            zoom * Math.min(width, height) / 650;

        return [
            width / 2 + panX + (x - origin[0]) * scale,

            height / 2 + panY - (y - origin[1]) * scale
        ];
    }

    function bodyRadius(body) {
        return showSizes
            ? Math.max(2, Math.min(18, body.size))
            : 2;
    }

    function recordTrails() {
        if (!showTrails) return;

        if (previousTrailCycle === simulation.cycles) {
            return;
        }

        previousTrailCycle = simulation.cycles;

        for (const body of simulation.bodies) {
            if (!body.active) {
                trails.delete(body.id);
                continue;
            }

            if (!trails.has(body.id)) {
                trails.set(body.id, []);
            }

            const points = trails.get(body.id);

            points.push({
                x: body.x,
                y: body.y,
                z: body.z
            });

            if (points.length > MAX_TRAIL_POINTS) {
                points.shift();
            }
        }
    }

    function clearTrails() {
        trails.clear();
        previousTrailCycle = -1;
    }

    function renderWorld() {
        if (!context) return;

        context.fillStyle = '#020617';
        context.fillRect(0, 0, width, height);

        const origin = getViewOrigin();

        const [axisX, axisY] = screenPosition({
            x: 0,
            y: 0,
            z: 0
        }, origin);

        context.strokeStyle = '#1E293B';
        context.lineWidth = 1;

        context.beginPath();

        context.moveTo(0, axisY);
        context.lineTo(width, axisY);

        context.moveTo(axisX, 0);
        context.lineTo(axisX, height);

        context.stroke();

        for (const body of simulation.bodies) {
            if (!body.active) continue;

            const [x, y] = screenPosition(
                body,
                origin
            );

            if (showTrails) {
                const points = trails.get(body.id);

                if (points?.length > 1) {
                    context.strokeStyle = body.color;
                    context.globalAlpha = 0.55;
                    context.beginPath();

                    points.forEach((point, index) => {
                        const [tx, ty] = screenPosition(
                            point,
                            origin
                        );

                        if (index === 0) {
                            context.moveTo(tx, ty);
                        } else {
                            context.lineTo(tx, ty);
                        }
                    });

                    context.stroke();
                    context.globalAlpha = 1;
                }
            }

            const radius = bodyRadius(body);

            context.fillStyle = body.color;
            context.beginPath();

            context.arc(
                x,
                y,
                radius,
                0,
                Math.PI * 2
            );

            context.fill();

            if (body.id === Number(selectedId)) {
                context.strokeStyle = '#FFFFFF';
                context.lineWidth = 1;

                context.beginPath();

                context.arc(
                    x,
                    y,
                    radius + 4,
                    0,
                    Math.PI * 2
                );

                context.stroke();
            }

            if (showVectors) {
                const [vx, vy] =
                    velocityProjection(body);

                const factor =
                    0.08 * zoom *
                    Math.min(width, height) / 650;

                context.strokeStyle = '#86EFAC';

                context.beginPath();

                context.moveTo(x, y);

                context.lineTo(
                    x + vx * factor,
                    y - vy * factor
                );

                context.stroke();
            }

            if (showLabels) {
                context.fillStyle = '#CBD5E1';
                context.font = '11px monospace';

                context.fillText(
                    `${body.id}: ${body.name}`,
                    x + radius + 5,
                    y - 4
                );
            }
        }

        context.fillStyle = '#94A3B8';
        context.font = '12px monospace';

        context.fillText(
            `${projection} PLANE`,
            12,
            20
        );

        context.fillText(
            `ZOOM ${zoom.toFixed(2)}x`,
            12,
            38
        );
    }

    function frame(now) {
        const elapsed = previousTime === null
            ? 0
            : Math.min(now - previousTime, 100);

        previousTime = now;

        if (running) {
            accumulator += elapsed * speed;

            let steps = 0;

            while (
                accumulator >= 16.6667 &&
                steps < MAX_STEPS_PER_FRAME &&
                running
            ) {
                const stopRequested = stepSimulation(
                    simulation,
                    {
                        gravity,
                        timeStep,
                        collisions,
                        stopOnCollision,
                        collisionDistance: 1
                    }
                );

                accumulator -= 16.6667;
                steps++;

                if (
                    autoClearTrails &&
                    simulation.cycles %
                    Math.max(1, Number(clearInterval)) === 0
                ) {
                    clearTrails();
                }

                if (stopRequested) {
                    running = false;

                    statusMessage =
                        'Paused: collision detected';

                    accumulator = 0;
                }
            }

            if (steps === MAX_STEPS_PER_FRAME) {
                accumulator = 0;
            }

            recordTrails();
        } else {
            accumulator = 0;
        }

        if (now - previousDiagnosticsTime >= 200) {
            refreshDiagnostics();
            previousDiagnosticsTime = now;
        }

        renderWorld();

        animationFrame = requestAnimationFrame(frame);
    }

    function startSimulation() {
        running = true;
        statusMessage = 'Running';
    }

    function pauseSimulation() {
        running = false;
        statusMessage = 'Paused';
    }

    function resetView() {
        zoom = 1;
        panX = 0;
        panY = 0;
    }

    function restartSimulation() {
        running = false;

        simulation = createSimulation(
            createScenario(scenarioId)
        );

        selectedId =
            simulation.bodies[0]?.id ?? 0;

        accumulator = 0;

        clearTrails();
        resetView();
        refreshDiagnostics();

        statusMessage = 'World initialized';
    }

    function moveReferenceFrame() {
        if (setReferenceFrame(
            simulation,
            Number(selectedId)
        )) {
            clearTrails();
            resetView();
            refreshDiagnostics();

            statusMessage =
                'Reference frame updated';
        }
    }

    function removeSelectedBody() {
        deactivateBody(
            simulation,
            Number(selectedId)
        );

        trails.delete(Number(selectedId));

        selectedId = simulation.bodies.find(
            body => body.active
        )?.id ?? -1;

        refreshDiagnostics();

        statusMessage = 'Body deactivated';
    }

    function pointerDown(event) {
        dragging = true;
        dragDistance = 0;

        dragX = event.clientX;
        dragY = event.clientY;

        canvas.setPointerCapture(
            event.pointerId
        );
    }

    function pointerMove(event) {
        if (!dragging) return;

        const dx = event.clientX - dragX;
        const dy = event.clientY - dragY;

        panX += dx;
        panY += dy;

        dragDistance += Math.abs(dx) + Math.abs(dy);

        dragX = event.clientX;
        dragY = event.clientY;
    }

    function pointerUp(event) {
        dragging = false;

        if (dragDistance > 5) return;

        const rect = canvas.getBoundingClientRect();

        const px = event.clientX - rect.left;
        const py = event.clientY - rect.top;

        const origin = getViewOrigin();

        let closest = null;
        let minimumDistance = 18;

        for (const body of simulation.bodies) {
            if (!body.active) continue;

            const [x, y] = screenPosition(
                body,
                origin
            );

            const distance = Math.hypot(
                px - x,
                py - y
            );

            if (distance < minimumDistance) {
                closest = body;
                minimumDistance = distance;
            }
        }

        if (closest) {
            selectedId = closest.id;
            refreshDiagnostics();
        }
    }

    function saveWorld() {
        const blob = new Blob(
            [exportWorld(simulation)],
            { type: 'application/json' }
        );

        const url = URL.createObjectURL(blob);

        const link = document.createElement('a');

        link.href = url;
        link.download = 'gravitysim-world.json';
        link.click();

        setTimeout(() => {
            URL.revokeObjectURL(url);
        }, 1000);

        statusMessage = 'World exported';
    }

    let mounted = false;

    async function loadWorld(event) {
        const file = event.currentTarget.files?.[0];

        if (!file) return;

        running = false;

        try {
            if (file.size > 1024 * 1024) {
                throw new Error('World file is too large.');
            }

            const imported = importWorld(
                await file.text()
            );

            if (!mounted) return;

            simulation = imported;

            selectedId = simulation.bodies.find(
                body => body.active
            )?.id ?? -1;

            accumulator = 0;

            clearTrails();
            resetView();
            refreshDiagnostics();

            statusMessage = 'World restored';
        } catch (error) {
            statusMessage = error.message;
        } finally {
            if (importInput) {
                importInput.value = '';
            }
        }
    }

    function formatNumber(value) {
        if (!Number.isFinite(value)) return '—';

        if (
            Math.abs(value) >= 1000000 ||
            (
                Math.abs(value) > 0 &&
                Math.abs(value) < 0.001
            )
        ) {
            return value.toExponential(3);
        }

        return value.toFixed(3);
    }

    onMount(() => {
        mounted = true;

        resizeObserver = new ResizeObserver(
            resizeCanvas
        );

        resizeObserver.observe(container);

        resizeCanvas();
        refreshDiagnostics();

        animationFrame = requestAnimationFrame(frame);

        return () => {
            mounted = false;
            running = false;

            cancelAnimationFrame(animationFrame);
            resizeObserver.disconnect();

            trails.clear();
        };
    });
</script>

<div class="gravity-app">

    <div class="toolbar">
        <select
            aria-label="Simulation scenario"
            bind:value={scenarioId}
            onchange={restartSimulation}
        >
            {#each scenarios as scenario}
                <option value={scenario.id}>
                    {scenario.name}
                </option>
            {/each}
        </select>

        <button
            onclick={startSimulation}
            disabled={running}
            class="primary"
        >
            Start
        </button>

        <button
            onclick={pauseSimulation}
            disabled={!running}
        >
            Pause
        </button>

        <button onclick={restartSimulation}>
            Restart
        </button>

        <span class="separator"></span>

        {#each ['XY', 'XZ', 'YZ'] as plane}
            <button
                class:active={projection === plane}
                aria-pressed={projection === plane}
                onclick={() => projection = plane}
            >
                {plane}
            </button>
        {/each}

        <button onclick={resetView}>
            Reset view
        </button>

        <button onclick={clearTrails}>
            Clear trails
        </button>
    </div>

    <div class="workspace">

        <div class="canvas-container" bind:this={container}>
            <canvas
                bind:this={canvas}
                aria-label="GravitySim particle visualization"
                role="img"
                onpointerdown={pointerDown}
                onpointermove={pointerMove}
                onpointerup={pointerUp}
                onpointercancel={() => dragging = false}
            ></canvas>

            <div class="canvas-status">
                {running ? 'RUNNING' : 'PAUSED'}
                · {diagnostics.activeBodies} bodies
            </div>
        </div>

        <aside class="control-panel">

            <section>
                <h3>Simulation</h3>

                <label class="range-label">
                    <span>Gravity</span>
                    <span>{gravity}</span>

                    <input
                        type="range"
                        min="0"
                        max="200"
                        step="1"
                        bind:value={gravity}
                    />
                </label>

                <label class="range-label">
                    <span>Time step</span>
                    <span>{timeStep.toFixed(3)}</span>

                    <input
                        type="range"
                        min="0.001"
                        max="0.020"
                        step="0.001"
                        bind:value={timeStep}
                    />
                </label>

                <label class="range-label">
                    <span>Execution speed</span>
                    <span>{speed}x</span>

                    <input
                        type="range"
                        min="1"
                        max="12"
                        step="1"
                        bind:value={speed}
                    />
                </label>

                <label class="range-label">
                    <span>Zoom</span>
                    <span>{zoom.toFixed(2)}x</span>

                    <input
                        type="range"
                        min="0.1"
                        max="8"
                        step="0.1"
                        bind:value={zoom}
                    />
                </label>
            </section>

            <section>
                <h3>Visualization</h3>

                <label class="check">
                    <input
                        type="checkbox"
                        bind:checked={showTrails}
                    />
                    Orbital trails
                </label>

                <label class="check">
                    <input
                        type="checkbox"
                        bind:checked={showVectors}
                    />
                    Velocity vectors
                </label>

                <label class="check">
                    <input
                        type="checkbox"
                        bind:checked={showLabels}
                    />
                    Body identifiers
                </label>

                <label class="check">
                    <input
                        type="checkbox"
                        bind:checked={showSizes}
                    />
                    Relative body sizes
                </label>

                <label class="check">
                    <input
                        type="checkbox"
                        bind:checked={autoClearTrails}
                    />
                    Automatically clear trails
                </label>

                {#if autoClearTrails}
                    <label class="range-label">
                        <span>Clear every N cycles</span>

                        <input
                            type="number"
                            min="1"
                            max="100000"
                            step="1"
                            bind:value={clearInterval}
                        />
                    </label>
                {/if}
            </section>

            <section>
                <h3>Collisions</h3>

                <label class="check">
                    <input
                        type="checkbox"
                        bind:checked={collisions}
                    />
                    Enable collisions
                </label>

                <label class="check">
                    <input
                        type="checkbox"
                        bind:checked={stopOnCollision}
                        disabled={!collisions}
                    />
                    Pause on collision
                </label>
            </section>

            <section>
                <h3>Body inspector</h3>

                <select
                    aria-label="Selected body"
                    bind:value={selectedId}
                    onchange={refreshDiagnostics}
                >
                    {#each bodyOptions as body}
                        <option value={body.id}>
                            {body.id}: {body.name}
                        </option>
                    {/each}
                </select>

                <label class="check">
                    <input
                        type="checkbox"
                        bind:checked={followBody}
                    />
                    Follow selected body
                </label>

                <div class="button-group">
                    <button
                        onclick={moveReferenceFrame}
                        disabled={!inspectedBody}
                    >
                        Set reference frame
                    </button>

                    <button
                        onclick={removeSelectedBody}
                        disabled={!inspectedBody}
                    >
                        Deactivate body
                    </button>
                </div>

                {#if inspectedBody}
                    <dl class="metrics">
                        <dt>Mass</dt>
                        <dd>{formatNumber(inspectedBody.mass)}</dd>

                        <dt>X</dt>
                        <dd>{formatNumber(inspectedBody.x)}</dd>

                        <dt>Y</dt>
                        <dd>{formatNumber(inspectedBody.y)}</dd>

                        <dt>Z</dt>
                        <dd>{formatNumber(inspectedBody.z)}</dd>

                        <dt>Vx</dt>
                        <dd>{formatNumber(inspectedBody.vx)}</dd>

                        <dt>Vy</dt>
                        <dd>{formatNumber(inspectedBody.vy)}</dd>

                        <dt>Vz</dt>
                        <dd>{formatNumber(inspectedBody.vz)}</dd>

                        <dt>Speed</dt>
                        <dd>
                            {formatNumber(Math.hypot(
                                inspectedBody.vx,
                                inspectedBody.vy,
                                inspectedBody.vz
                            ))}
                        </dd>
                    </dl>
                {/if}
            </section>

            <section>
                <h3>Diagnostics</h3>

                <dl class="metrics">
                    <dt>Active bodies</dt>
                    <dd>{diagnostics.activeBodies}</dd>

                    <dt>Cycles</dt>
                    <dd>{diagnostics.cycles}</dd>

                    <dt>Simulation time</dt>
                    <dd>
                        {formatNumber(diagnostics.elapsedTime)}
                    </dd>

                    <dt>Collisions</dt>
                    <dd>{diagnostics.collisions}</dd>

                    <dt>Total active mass</dt>
                    <dd>{formatNumber(diagnostics.totalMass)}</dd>

                    <dt>Momentum</dt>
                    <dd>{formatNumber(diagnostics.momentum)}</dd>

                    <dt>Kinetic energy</dt>
                    <dd>{formatNumber(diagnostics.kineticEnergy)}</dd>

                    <dt>Potential energy</dt>
                    <dd>{formatNumber(diagnostics.potentialEnergy)}</dd>

                    <dt>Total energy</dt>
                    <dd>{formatNumber(diagnostics.totalEnergy)}</dd>

                    <dt>Min. separation</dt>
                    <dd>
                        {formatNumber(diagnostics.minimumSeparation)}
                    </dd>
                </dl>
            </section>

            <section>
                <h3>World state</h3>

                <div class="button-group">
                    <button onclick={saveWorld}>
                        Export JSON
                    </button>

                    <button onclick={() => importInput.click()}>
                        Import JSON
                    </button>
                </div>

                <input
                    bind:this={importInput}
                    type="file"
                    accept=".json,application/json"
                    onchange={loadWorld}
                    hidden
                />
            </section>

        </aside>

    </div>

    <footer>
        <span role="status">{statusMessage}</span>

        <span>
            Newtonian 3D · Velocity Verlet · Simulation units
        </span>
    </footer>

</div>

<style>
    .gravity-app {
        display: flex;
        flex-direction: column;
        height: 100%;
        min-height: 420px;
        background: #0F172A;
        color: #E2E8F0;
        font-size: 12px;
        color-scheme: dark;
    }

    .toolbar {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 6px;
        padding: 8px;
        border-bottom: 1px solid #334155;
        background: #1E293B;
        flex-shrink: 0;
    }

    button,
    select,
    input[type="number"] {
        border: 1px solid #475569;
        border-radius: 4px;
        background: #1E293B;
        color: #E2E8F0;
        padding: 6px 9px;
        min-width: 0;
        font-size: 12px;
    }

    button {
        cursor: pointer;
    }

    button:hover:not(:disabled) {
        background: #334155;
    }

    button:focus-visible,
    select:focus-visible,
    input:focus-visible {
        outline: 2px solid #60A5FA;
        outline-offset: 2px;
    }

    button:disabled {
        opacity: 0.4;
        cursor: default;
    }

    button.primary,
    button.active {
        background: #1D4ED8;
        border-color: #3B82F6;
    }

    .separator {
        width: 1px;
        height: 24px;
        background: #475569;
        margin: 0 4px;
    }

    .workspace {
        display: grid;
        grid-template-columns:
            minmax(0, 1fr) 275px;

        min-height: 0;
        flex: 1;
    }

    .canvas-container {
        position: relative;
        overflow: hidden;
        min-height: 260px;
        background: #020617;
    }

    canvas {
        display: block;
        width: 100%;
        height: 100%;
        position: absolute;
        inset: 0;
        touch-action: none;
        cursor: crosshair;
    }

    .canvas-status {
        position: absolute;
        left: 12px;
        bottom: 12px;
        font: 11px monospace;
        color: #94A3B8;
        pointer-events: none;
    }

    .control-panel {
        min-width: 0;
        overflow-y: auto;
        border-left: 1px solid #334155;
        background: #0F172A;
        padding: 10px;
    }

    section {
        padding-bottom: 12px;
        margin-bottom: 12px;
        border-bottom: 1px solid #334155;
    }

    section:last-child {
        border-bottom: 0;
    }

    h3 {
        margin: 0 0 10px;
        font-size: 11px;
        font-weight: 600;
        color: #94A3B8;
        text-transform: uppercase;
        letter-spacing: 0.06em;
    }

    .range-label {
        display: grid;
        grid-template-columns: 1fr auto;
        gap: 5px;
        margin-bottom: 12px;
    }

    .range-label input {
        grid-column: 1 / -1;
        width: 100%;
        min-width: 0;
        accent-color: #60A5FA;
    }

    .check {
        display: flex;
        align-items: center;
        gap: 7px;
        margin: 7px 0;
    }

    .check input {
        accent-color: #3B82F6;
    }

    .control-panel select {
        width: 100%;
    }

    .button-group {
        display: flex;
        flex-wrap: wrap;
        gap: 5px;
        margin-top: 8px;
    }

    .metrics {
        display: grid;
        grid-template-columns:
            minmax(0, 1fr) minmax(0, 1fr);

        gap: 5px;
        margin-top: 10px;
    }

    dt {
        color: #94A3B8;
    }

    dd {
        margin: 0;
        text-align: right;
        font-family: monospace;
        overflow-wrap: anywhere;
    }

    footer {
        display: flex;
        flex-wrap: wrap;
        justify-content: space-between;
        gap: 5px;
        padding: 6px 10px;
        color: #94A3B8;
        border-top: 1px solid #334155;
        background: #1E293B;
        font-size: 11px;
        flex-shrink: 0;
    }

    @media (max-width: 700px) {
        .gravity-app {
            height: auto;
            min-height: 100%;
        }

        .workspace {
            display: flex;
            flex-direction: column;
        }

        .canvas-container {
            height: 55dvh;
            min-height: 260px;
            flex-shrink: 0;
        }

        .control-panel {
            border-left: 0;
            border-top: 1px solid #334155;
            overflow-y: visible;
        }

        .toolbar select {
            max-width: 100%;
        }

        button,
        select,
        input[type="number"] {
            font-size: 16px;
        }

        .separator {
            display: none;
        }
    }
</style>