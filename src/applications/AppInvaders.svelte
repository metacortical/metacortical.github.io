<script>
    import { onMount } from 'svelte';

    import {
        WIDTH,
        HEIGHT,
        createGame,
        updateGame,
        movePlayer,
        firePlayer
    } from './appInvaders/engine.js';

    const STEP = 1 / 120;

    const PLAYER_SPRITE = [
        '000010000',
        '000111000',
        '011111110',
        '111111111'
    ];

    const BONUS_SPRITE = [
        '0011111100',
        '0111111110',
        '1110110111',
        '0101001010'
    ];

    const INVADER_SPRITES = [
        [
            [
                '00111100',
                '01111110',
                '11011011',
                '11111111',
                '00100100'
            ],
            [
                '00111100',
                '01111110',
                '11011011',
                '11111111',
                '01000010'
            ]
        ],
        [
            [
                '01000010',
                '00111100',
                '01111110',
                '11011011',
                '10100101'
            ],
            [
                '01000010',
                '10111101',
                '11111111',
                '01011010',
                '00100100'
            ]
        ],
        [
            [
                '00100100',
                '01111110',
                '11011011',
                '11111111',
                '01000010'
            ],
            [
                '00100100',
                '01111110',
                '11011011',
                '11111111',
                '00100100'
            ]
        ]
    ];

    const KEY_ACTIONS = {
        arrowleft: 'left',
        a: 'left',
        arrowright: 'right',
        d: 'right',
        ' ': 'fire'
    };

    let canvas;
    let surface;
    let context;

    let game = createGame();

    let status = $state('ready');
    let score = $state(0);
    let lives = $state(3);
    let wave = $state(1);

    let frameId = null;
    let previousTime = null;
    let accumulator = 0;

    const heldKeys = new Set();
    const heldPointers = new Map();

    function syncInterface() {
        status = game.status;
        score = game.score;
        lives = game.lives;
        wave = game.wave;
    }

    function focusSurface() {
        surface?.focus({
            preventScroll: true
        });
    }

    function drawSprite(
        sprite,
        x,
        y,
        color,
        scale = 2
    ) {
        context.fillStyle = color;

        sprite.forEach((row, rowIndex) => {
            [...row].forEach((pixel, columnIndex) => {
                if (pixel === '1') {
                    context.fillRect(
                        Math.round(x) + columnIndex * scale,
                        Math.round(y) + rowIndex * scale,
                        scale,
                        scale
                    );
                }
            });
        });
    }

    function drawRectangle(object, color) {
        context.fillStyle = color;

        context.fillRect(
            Math.round(object.x),
            Math.round(object.y),
            object.w,
            object.h
        );
    }

    function drawInvaders() {
        const animationFrame =
            Math.floor(
                game.elapsed *
                (
                    3 +
                    (1 - game.invaders.length / 55) * 5
                )
            ) % 2;

        for (const invader of game.invaders) {
            const type =
                invader.row === 0
                    ? 0
                    : invader.row <= 2
                        ? 1
                        : 2;

            const color = [
                '#ffffff',
                '#55ffff',
                '#ffff55'
            ][type];

            drawSprite(
                INVADER_SPRITES[type][animationFrame],
                invader.x,
                invader.y,
                color
            );
        }
    }

    function drawOverlay(title, subtitle) {
        context.fillStyle = 'rgba(0, 0, 0, 0.88)';

        context.fillRect(
            10,
            HEIGHT / 2 - 34,
            WIDTH - 20,
            68
        );

        context.strokeStyle = '#55ff55';

        context.strokeRect(
            10.5,
            HEIGHT / 2 - 33.5,
            WIDTH - 21,
            67
        );

        context.textAlign = 'center';
        context.textBaseline = 'middle';

        context.fillStyle = '#55ff55';
        context.font = 'bold 16px monospace';

        context.fillText(
            title,
            WIDTH / 2,
            HEIGHT / 2 - 10
        );

        context.fillStyle = '#ffffff';
        context.font = '10px monospace';

        context.fillText(
            subtitle,
            WIDTH / 2,
            HEIGHT / 2 + 13
        );
    }

    function renderGame() {
        if (!context) return;

        context.fillStyle = '#000000';
        context.fillRect(0, 0, WIDTH, HEIGHT);

        drawInvaders();

        for (const block of game.bunkers) {
            drawRectangle(block, '#00cc44');
        }

        const playerVisible =
            game.invulnerability === 0 ||
            Math.floor(game.invulnerability * 12) % 2 === 0;

        if (playerVisible && game.lives > 0) {
            drawSprite(
                PLAYER_SPRITE,
                game.player.x,
                game.player.y,
                '#55ff55'
            );
        }

        if (game.bonusShip) {
            drawSprite(
                BONUS_SPRITE,
                game.bonusShip.x,
                game.bonusShip.y,
                '#ff5555'
            );
        }

        for (const projectile of game.playerShots) {
            drawRectangle(projectile, '#ffffff');
        }

        for (const projectile of game.enemyShots) {
            drawRectangle(projectile, '#ff5555');
        }

        context.fillStyle = '#008833';

        context.fillRect(
            3,
            HEIGHT - 7,
            WIDTH - 6,
            1
        );

        if (game.status === 'ready') {
            drawOverlay(
                'APP INVADERS',
                'Press Start to play'
            );
        }

        if (game.status === 'paused') {
            drawOverlay(
                'PAUSED',
                'Press Resume to continue'
            );
        }

        if (game.status === 'game-over') {
            drawOverlay(
                'GAME OVER',
                `FINAL SCORE: ${game.score}`
            );
        }
    }

    function isActionHeld(action) {
        for (const key of heldKeys) {
            if (KEY_ACTIONS[key] === action) {
                return true;
            }
        }

        for (const value of heldPointers.values()) {
            if (value === action) {
                return true;
            }
        }

        return false;
    }

    function getControls() {
        return {
            left: isActionHeld('left'),
            right: isActionHeld('right'),
            fire: isActionHeld('fire')
        };
    }

    function performAction(action) {
        if (game.status !== 'running') return;

        if (action === 'left') {
            movePlayer(game, -5);
        }

        if (action === 'right') {
            movePlayer(game, 5);
        }

        if (action === 'fire') {
            firePlayer(game);
        }
    }

    function clearInputs() {
        heldKeys.clear();
        heldPointers.clear();
    }

    function stopLoop() {
        if (frameId !== null) {
            cancelAnimationFrame(frameId);
        }

        frameId = null;
        previousTime = null;
        accumulator = 0;
    }

    function frame(timestamp) {
        frameId = null;

        if (game.status !== 'running') return;

        if (previousTime === null) {
            previousTime = timestamp;
        }

        const elapsed = Math.min(
            0.05,
            Math.max(
                0,
                (timestamp - previousTime) / 1000
            )
        );

        previousTime = timestamp;
        accumulator += elapsed;

        const controls = getControls();

        while (
            accumulator >= STEP &&
            game.status === 'running'
        ) {
            updateGame(game, STEP, controls);
            accumulator -= STEP;
        }

        syncInterface();
        renderGame();

        if (game.status === 'running') {
            frameId = requestAnimationFrame(frame);
        } else {
            clearInputs();
            stopLoop();
        }
    }

    function startLoop() {
        stopLoop();

        frameId = requestAnimationFrame(frame);
    }

    function startGame() {
        if (!context) return;

        stopLoop();
        clearInputs();

        game = createGame();
        game.status = 'running';

        syncInterface();
        renderGame();
        focusSurface();
        startLoop();
    }

    function pauseGame() {
        if (game.status !== 'running') return;

        game.status = 'paused';

        clearInputs();
        stopLoop();

        syncInterface();
        renderGame();
    }

    function resumeGame() {
        if (
            !context ||
            game.status !== 'paused' ||
            document.hidden
        ) {
            return;
        }

        clearInputs();

        game.status = 'running';

        syncInterface();
        renderGame();
        focusSurface();
        startLoop();
    }

    function togglePause() {
        if (game.status === 'running') {
            pauseGame();
        } else if (game.status === 'paused') {
            resumeGame();
        }
    }

    function handleKeyDown(event) {
        if (
            document.activeElement !== surface ||
            event.ctrlKey ||
            event.metaKey ||
            event.altKey ||
            event.isComposing
        ) {
            return;
        }

        const key = event.key.toLowerCase();

        if (
            key === 'p' ||
            key === 'escape'
        ) {
            if (
                game.status === 'running' ||
                game.status === 'paused'
            ) {
                event.preventDefault();

                if (!event.repeat) {
                    togglePause();
                }
            }

            return;
        }

        if (
            game.status !== 'running' ||
            !Object.hasOwn(KEY_ACTIONS, key)
        ) {
            return;
        }

        event.preventDefault();

        if (!heldKeys.has(key)) {
            performAction(KEY_ACTIONS[key]);
        }

        heldKeys.add(key);
    }

    function handleKeyUp(event) {
        heldKeys.delete(
            event.key.toLowerCase()
        );
    }

    function handleSurfaceBlur() {
        heldKeys.clear();
    }

    function handlePointerDown(event, action) {
        if (
            game.status !== 'running' ||
            event.button !== 0
        ) {
            return;
        }

        event.preventDefault();

        focusSurface();

        event.currentTarget.setPointerCapture(
            event.pointerId
        );

        heldPointers.set(
            event.pointerId,
            action
        );

        performAction(action);
    }

    function handlePointerRelease(event) {
        heldPointers.delete(event.pointerId);
    }

    function handleControlClick(event, action) {
        // Support keyboard and assistive-technology
        // activation without duplicating pointer input.

        if (event.detail === 0) {
            performAction(action);
        }
    }

    function handleVisibilityChange() {
        if (document.hidden) {
            pauseGame();
        }
    }

    onMount(() => {
        context = canvas.getContext('2d');

        if (!context) return;

        context.imageSmoothingEnabled = false;

        renderGame();

        window.addEventListener(
            'keydown',
            handleKeyDown
        );

        window.addEventListener(
            'keyup',
            handleKeyUp
        );

        window.addEventListener(
            'blur',
            pauseGame
        );

        document.addEventListener(
            'visibilitychange',
            handleVisibilityChange
        );

        surface.addEventListener(
            'blur',
            handleSurfaceBlur
        );

        surface.addEventListener(
            'pointerdown',
            focusSurface
        );

        return () => {
            stopLoop();
            clearInputs();

            window.removeEventListener(
                'keydown',
                handleKeyDown
            );

            window.removeEventListener(
                'keyup',
                handleKeyUp
            );

            window.removeEventListener(
                'blur',
                pauseGame
            );

            document.removeEventListener(
                'visibilitychange',
                handleVisibilityChange
            );

            surface.removeEventListener(
                'blur',
                handleSurfaceBlur
            );

            surface.removeEventListener(
                'pointerdown',
                focusSurface
            );
        };
    });
</script>

<div class="app-invaders">

    <div class="game-header">
        <span>APP INVADERS</span>
        <span>ARCADE</span>
    </div>

    <div class="game-hud">

        <div>
            <span class="hud-label">SCORE</span>
            <strong>
                {String(score).padStart(5, '0')}
            </strong>
        </div>

        <div>
            <span class="hud-label">LIVES</span>
            <strong>{lives}</strong>
        </div>

        <div>
            <span class="hud-label">WAVE</span>
            <strong>
                {String(wave).padStart(2, '0')}
            </strong>
        </div>

    </div>

    <div
        class="game-surface"
        role="group"
        aria-label="App Invaders game area"
        tabindex="-1"
        bind:this={surface}
    >
        <canvas
            bind:this={canvas}
            width={WIDTH}
            height={HEIGHT}
            role="img"
            aria-label="App Invaders arcade playing field"
        >
            Your browser does not support Canvas.
        </canvas>
    </div>

    <div class="movement-controls">

        {#each [
            { action: 'left', label: '◀', name: 'Move left' },
            { action: 'fire', label: 'FIRE', name: 'Fire' },
            { action: 'right', label: '▶', name: 'Move right' }
        ] as control}

            <button
                type="button"
                class="game-button movement-button"
                aria-label={control.name}
                disabled={status !== 'running'}
                onpointerdown={(event) =>
                    handlePointerDown(
                        event,
                        control.action
                    )}
                onpointerup={handlePointerRelease}
                onpointercancel={handlePointerRelease}
                onlostpointercapture={handlePointerRelease}
                onclick={(event) =>
                    handleControlClick(
                        event,
                        control.action
                    )}
            >
                {control.label}
            </button>

        {/each}

    </div>

    <div class="game-actions">

        <button
            type="button"
            class="game-button"
            onclick={startGame}
            disabled={
                status === 'running' ||
                status === 'paused'
            }
        >
            Start
        </button>

        <button
            type="button"
            class="game-button"
            onclick={togglePause}
            disabled={
                status !== 'running' &&
                status !== 'paused'
            }
        >
            {status === 'paused' ? 'Resume' : 'Pause'}
        </button>

        <button
            type="button"
            class="game-button"
            onclick={startGame}
            disabled={status === 'ready'}
        >
            Restart
        </button>

    </div>

    <div class="game-instructions">

        <span>← → / A D : Move</span>
        <span>Space : Fire</span>
        <span>P / Esc : Pause</span>

    </div>

    <div
        class="game-status"
        role="status"
        aria-live="polite"
    >
        {#if status === 'ready'}
            READY
        {:else if status === 'running'}
            GAME IN PROGRESS
        {:else if status === 'paused'}
            PAUSED
        {:else}
            GAME OVER — SCORE: {score}
        {/if}
    </div>

</div>

<style>
    .app-invaders {
        min-width: 0;
        padding: 10px;
        background: #000000;
        color: #55ff55;
        font-family: "Courier New", monospace;
        font-size: 12px;
    }

    .game-header {
        display: flex;
        justify-content: space-between;
        gap: 8px;
        padding: 6px 8px;
        background: #003311;
        border: 1px solid #008833;
        font-weight: bold;
    }

    .game-hud {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 8px;
        padding: 10px 4px;
        text-align: center;
    }

    .game-hud strong {
        display: block;
        color: #ffffff;
        font-size: 16px;
        overflow-wrap: anywhere;
    }

    .hud-label {
        display: block;
        margin-bottom: 3px;
        font-size: 10px;
    }

    .game-surface {
        display: flex;
        justify-content: center;
        min-width: 0;
        border: 1px solid #008833;
        background: #000000;
    }

    .game-surface:focus-visible {
        outline: 2px solid #ffff55;
        outline-offset: 2px;
    }

    canvas {
        display: block;
        width: min(100%, 69.33dvh, 480px);
        height: auto;
        aspect-ratio: 4 / 3;
        image-rendering: pixelated;
    }

    .movement-controls,
    .game-actions {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 8px;
        margin-top: 10px;
    }

    .game-button {
        min-width: 0;
        min-height: 36px;
        padding: 6px 4px;
        border: 1px solid #55ff55;
        background: #002211;
        color: #55ff55;
        font-family: inherit;
        font-size: 12px;
        font-weight: bold;
        cursor: pointer;
    }

    .movement-button {
        min-height: 44px;
        touch-action: none;
        user-select: none;
    }

    .game-button:active:not(:disabled),
    .game-button:hover:not(:disabled) {
        background: #55ff55;
        color: #000000;
    }

    .game-button:focus-visible {
        outline: 2px solid #ffff55;
        outline-offset: 2px;
    }

    .game-button:disabled {
        opacity: 0.35;
        cursor: not-allowed;
    }

    .game-instructions {
        display: flex;
        flex-wrap: wrap;
        justify-content: center;
        gap: 6px 12px;
        margin-top: 10px;
        color: #aaaaaa;
        font-size: 10px;
    }

    .game-status {
        margin-top: 10px;
        padding: 6px;
        border-top: 1px solid #008833;
        color: #ffff55;
        text-align: center;
        font-size: 11px;
    }
</style>