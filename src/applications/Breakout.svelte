<script>
    import { onMount } from 'svelte';

    import {
        CONFIG,
        createGame,
        startGame,
        launchBall,
        pauseGame,
        resumeGame,
        restartGame,
        movePaddle,
        setPaddlePosition,
        step
    } from './breakout/engine.js';

    const MAX_FRAME_TIME = 0.05;
    const MAX_SUBSTEPS = 12;

    let game = $state(createGame());

    let gameElement;
    let playingField;

    let animationFrame = null;
    let previousTime = null;
    let accumulator = 0;

    let mounted = false;

    const heldKeys = new Set();
    const heldPointers = new Map();

    let fieldPointer = null;

    let running = $derived(
        game.status === 'playing' ||
        game.status === 'serving'
    );

    const messages = {
        ready: 'Press Start Game',
        serving: 'Tap field or press Space to launch',
        paused: 'Paused',
        gameOver: 'Game Over',
        won: 'You Win!'
    };

    let message = $derived(
        messages[game.status] ?? ''
    );

    function focusGame() {
        gameElement?.focus({
            preventScroll: true
        });
    }

    function releasePointer(element, pointerId) {
        if (element?.hasPointerCapture(pointerId)) {
            element.releasePointerCapture(pointerId);
        }
    }

    function clearInput() {
        heldKeys.clear();

        for (const [pointerId, input] of heldPointers) {
            releasePointer(input.element, pointerId);
        }

        heldPointers.clear();

        if (fieldPointer) {
            releasePointer(
                playingField,
                fieldPointer.id
            );

            fieldPointer = null;
        }
    }

    function getDirection() {
        const left =
            heldKeys.has('arrowleft') ||
            heldKeys.has('a') ||
            [...heldPointers.values()].some(
                input => input.direction === -1
            );

        const right =
            heldKeys.has('arrowright') ||
            heldKeys.has('d') ||
            [...heldPointers.values()].some(
                input => input.direction === 1
            );

        return Number(right) - Number(left);
    }

    function stopAnimation() {
        if (animationFrame !== null) {
            cancelAnimationFrame(animationFrame);
            animationFrame = null;
        }

        previousTime = null;
        accumulator = 0;
    }

    function scheduleAnimation() {
        if (
            !mounted ||
            !running ||
            document.hidden ||
            animationFrame !== null
        ) {
            return;
        }

        animationFrame =
            requestAnimationFrame(animate);
    }

    function animate(time) {
        animationFrame = null;

        if (
            !mounted ||
            !running ||
            document.hidden
        ) {
            stopAnimation();
            return;
        }

        if (previousTime === null) {
            previousTime = time;
        }

        const elapsed = Math.min(
            (time - previousTime) / 1000,
            MAX_FRAME_TIME
        );

        previousTime = time;
        accumulator += elapsed;

        let substeps = 0;

        const direction = getDirection();

        while (
            accumulator >= CONFIG.FIXED_TIMESTEP &&
            substeps < MAX_SUBSTEPS &&
            running
        ) {
            if (direction !== 0) {
                movePaddle(
                    game,
                    direction,
                    CONFIG.FIXED_TIMESTEP
                );
            }

            step(
                game,
                CONFIG.FIXED_TIMESTEP
            );

            accumulator -= CONFIG.FIXED_TIMESTEP;
            substeps++;
        }

        if (substeps === MAX_SUBSTEPS) {
            accumulator = 0;
        }

        if (running) {
            scheduleAnimation();
        } else {
            clearInput();
            stopAnimation();
        }
    }

    function handleStart() {
        if (game.status !== 'ready') return;

        startGame(game);

        focusGame();
        scheduleAnimation();
    }

    function handleLaunch() {
        if (game.status !== 'serving') return;

        launchBall(game);

        focusGame();
        scheduleAnimation();
    }

    function handlePause() {
        if (!running) return;

        pauseGame(game);

        clearInput();
        stopAnimation();
    }

    function handleResume() {
        if (
            game.status !== 'paused' ||
            document.hidden
        ) {
            return;
        }

        resumeGame(game);

        previousTime = null;
        accumulator = 0;

        focusGame();
        scheduleAnimation();
    }

    function togglePause() {
        if (game.status === 'paused') {
            handleResume();
        } else {
            handlePause();
            focusGame();
        }
    }

    function handleRestart() {
        clearInput();
        stopAnimation();

        game = restartGame();

        focusGame();
    }

    function handleKeyDown(event) {
        const key = event.key.toLowerCase();

        if (
            event.ctrlKey ||
            event.altKey ||
            event.metaKey
        ) {
            return;
        }

        if (
            key === 'arrowleft' ||
            key === 'arrowright' ||
            key === 'a' ||
            key === 'd'
        ) {
            if (!running) return;

            event.preventDefault();

            heldKeys.add(key);

            return;
        }

        if (key === ' ') {
            // Preserve native keyboard activation
            // when a control button has focus.

            if (event.target.closest('button')) {
                return;
            }

            event.preventDefault();

            if (!event.repeat) {
                handleLaunch();
            }

            return;
        }

        if (key === 'p') {
            event.preventDefault();

            if (!event.repeat) {
                togglePause();
            }

            return;
        }

        if (key === 'r') {
            event.preventDefault();

            if (!event.repeat) {
                handleRestart();
            }
        }
    }

    function handleKeyUp(event) {
        heldKeys.delete(
            event.key.toLowerCase()
        );
    }

    function handleFocusOut(event) {
        if (
            !gameElement?.contains(
                event.relatedTarget
            )
        ) {
            clearInput();
        }
    }

    function updatePointerPosition(event) {
        if (!running || !playingField) {
            return;
        }

        const matrix =
            playingField.getScreenCTM();

        if (!matrix) return;

        const point =
            playingField.createSVGPoint();

        point.x = event.clientX;
        point.y = event.clientY;

        const position = point.matrixTransform(
            matrix.inverse()
        );

        setPaddlePosition(
            game,
            position.x
        );
    }

    function handleFieldPointerDown(event) {
        if (
            !running ||
            !event.isPrimary ||
            event.button !== 0
        ) {
            return;
        }

        event.preventDefault();

        focusGame();

        fieldPointer = {
            id: event.pointerId,
            x: event.clientX,
            y: event.clientY,
            dragged: false,
            canLaunch: game.status === 'serving'
        };

        playingField.setPointerCapture(
            event.pointerId
        );

        updatePointerPosition(event);
    }

    function handleFieldPointerMove(event) {
        if (
            fieldPointer &&
            fieldPointer.id === event.pointerId
        ) {
            if (
                Math.hypot(
                    event.clientX - fieldPointer.x,
                    event.clientY - fieldPointer.y
                ) > 6
            ) {
                fieldPointer.dragged = true;
            }

            updatePointerPosition(event);

            return;
        }

        if (event.pointerType === 'mouse') {
            updatePointerPosition(event);
        }
    }

    function handleFieldPointerUp(event) {
        if (
            !fieldPointer ||
            fieldPointer.id !== event.pointerId
        ) {
            return;
        }

        const shouldLaunch =
            fieldPointer.canLaunch &&
            !fieldPointer.dragged &&
            game.status === 'serving';

        fieldPointer = null;

        releasePointer(
            playingField,
            event.pointerId
        );

        if (shouldLaunch) {
            handleLaunch();
        }
    }

    function handleFieldPointerCancel(event) {
        if (
            fieldPointer?.id === event.pointerId
        ) {
            fieldPointer = null;
        }
    }

    function handleDirectionDown(event, direction) {
        if (
            !running ||
            event.button !== 0
        ) {
            return;
        }

        event.preventDefault();

        focusGame();

        const element = event.currentTarget;

        heldPointers.set(
            event.pointerId,
            { direction, element }
        );

        element.setPointerCapture(
            event.pointerId
        );
    }

    function handleDirectionUp(event) {
        const input = heldPointers.get(
            event.pointerId
        );

        if (!input) return;

        heldPointers.delete(
            event.pointerId
        );

        releasePointer(
            input.element,
            event.pointerId
        );
    }

    function handleVisibilityChange() {
        if (document.hidden) {
            handlePause();
        }
    }

    onMount(() => {
        mounted = true;

        document.addEventListener(
            'visibilitychange',
            handleVisibilityChange
        );

        window.addEventListener(
            'blur',
            clearInput
        );

        focusGame();

        return () => {
            mounted = false;

            clearInput();
            stopAnimation();

            document.removeEventListener(
                'visibilitychange',
                handleVisibilityChange
            );

            window.removeEventListener(
                'blur',
                clearInput
            );
        };
    });
</script>

<div
    class="breakout-app"
    role="application"
    aria-label="Breakout game"
    tabindex="0"
    bind:this={gameElement}
    onkeydown={handleKeyDown}
    onkeyup={handleKeyUp}
    onfocusout={handleFocusOut}
>
    <div class="game-indicators">
        <div>
            SCORE:
            {String(game.score).padStart(3, '0')}
        </div>

        <div>
            LIVES: {game.lives}
        </div>

        <div>
            BOARD: {game.board}/{CONFIG.MAX_BOARDS}
        </div>
    </div>

    <svg
        bind:this={playingField}
        class="playing-field"
        viewBox={`0 0 ${CONFIG.WIDTH} ${CONFIG.HEIGHT}`}
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label="Breakout playing field"
        onpointerdown={handleFieldPointerDown}
        onpointermove={handleFieldPointerMove}
        onpointerup={handleFieldPointerUp}
        onpointercancel={handleFieldPointerCancel}
        onlostpointercapture={handleFieldPointerCancel}
    >
        <rect
            width={CONFIG.WIDTH}
            height={CONFIG.HEIGHT}
            fill="#020617"
        />

        {#each game.bricks as brick (brick.id)}
            {#if !brick.destroyed}
                <rect
                    x={brick.x}
                    y={brick.y}
                    width={brick.width}
                    height={brick.height}
                    fill={brick.color}
                />
            {/if}
        {/each}

        <rect
            x={game.paddle.x}
            y={game.paddle.y}
            width={game.paddle.width}
            height={game.paddle.height}
            rx="2"
            fill="#CBD5E1"
            stroke="#F1F5F9"
            stroke-width="0.5"
        />

        <circle
            cx={game.ball.x}
            cy={game.ball.y}
            r={game.ball.radius}
            fill="#FFFFFF"
        />

        {#if message}
            <g pointer-events="none">
                <rect
                    x="20"
                    y="221"
                    width="380"
                    height="58"
                    rx="6"
                    fill="#0F172A"
                    fill-opacity="0.94"
                    stroke="#475569"
                />

                <text
                    x={CONFIG.WIDTH / 2}
                    y="250"
                    text-anchor="middle"
                    dominant-baseline="middle"
                    fill="#F8FAFC"
                    font-size="14"
                    font-family="monospace"
                >
                    {message}
                </text>
            </g>
        {/if}
    </svg>

    <div class="game-controls">
        <button
            type="button"
            class="primary-control"
            onclick={
                game.status === 'ready'
                    ? handleStart
                    : handleLaunch
            }
            disabled={
                game.status !== 'ready' &&
                game.status !== 'serving'
            }
        >
            {game.status === 'serving'
                ? 'Launch Ball'
                : 'Start Game'}
        </button>

        <button
            type="button"
            onclick={togglePause}
            disabled={
                !running &&
                game.status !== 'paused'
            }
        >
            {game.status === 'paused'
                ? 'Resume'
                : 'Pause'}
        </button>

        <button
            type="button"
            onclick={handleRestart}
        >
            Restart
        </button>
    </div>

    <div class="direction-controls">
        <button
            type="button"
            aria-label="Move paddle left"
            disabled={!running}
            onpointerdown={(event) =>
                handleDirectionDown(event, -1)}
            onpointerup={handleDirectionUp}
            onpointercancel={handleDirectionUp}
            onlostpointercapture={handleDirectionUp}
        >
            ←
        </button>

        <button
            type="button"
            aria-label="Move paddle right"
            disabled={!running}
            onpointerdown={(event) =>
                handleDirectionDown(event, 1)}
            onpointerup={handleDirectionUp}
            onpointercancel={handleDirectionUp}
            onlostpointercapture={handleDirectionUp}
        >
            →
        </button>
    </div>

    <div class="keyboard-instructions">
        ← → / A D · Space: Launch
        <br />
        P: Pause / Resume · R: Restart
    </div>

    <span class="sr-only" aria-live="polite">
        {message}
    </span>
</div>

<style>
    .breakout-app {
        display: flex;
        flex-direction: column;
        gap: 10px;

        padding: 12px;

        min-width: 0;

        color: var(--desktop-text);
        background: var(--desktop-surface);

        outline: none;

        user-select: none;
        -webkit-user-select: none;
    }

    .game-indicators {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 4px;

        padding: 9px 6px;

        border: 1px solid #334155;
        border-radius: 5px;

        background: #0F172A;
        color: #F1F5F9;

        font-family: monospace;
        font-size: clamp(10px, 2.8vw, 12px);
        font-weight: 600;

        white-space: nowrap;
    }

    .playing-field {
        display: block;

        width: 100%;
        height: auto;

        box-sizing: border-box;

        border: 1px solid #475569;
        border-radius: 5px;

        background: #020617;

        touch-action: none;

        cursor: crosshair;

        -webkit-tap-highlight-color: transparent;
    }

    .game-controls,
    .direction-controls {
        display: flex;
        justify-content: center;
        gap: 8px;

        touch-action: manipulation;
    }

    button {
        flex: 1;

        min-width: 0;
        min-height: 38px;

        padding: 7px 6px;

        border: 1px solid #64748B;
        border-radius: 5px;

        background: #334155;
        color: #F8FAFC;

        font-size: 12px;
        font-weight: 600;

        cursor: pointer;

        touch-action: manipulation;

        -webkit-tap-highlight-color: transparent;
    }

    button:hover:not(:disabled) {
        background: #475569;
    }

    button:active:not(:disabled) {
        background: #2563EB;
    }

    button:focus-visible {
        outline: 2px solid #60A5FA;
        outline-offset: 2px;
    }

    button:disabled {
        opacity: 0.4;
        cursor: default;
    }

    .primary-control {
        background: #1D4ED8;
        border-color: #3B82F6;
    }

    .primary-control:hover:not(:disabled) {
        background: #2563EB;
    }

    .direction-controls button {
        flex: 0 1 110px;

        min-height: 44px;

        font-size: 22px;

        touch-action: none;
    }

    .keyboard-instructions {
        color: var(--desktop-text);
        opacity: 0.7;

        text-align: center;

        font-family: monospace;
        font-size: 10px;
        line-height: 1.6;
    }

    @media (pointer: coarse) {
        .keyboard-instructions {
            display: none;
        }
    }
</style>