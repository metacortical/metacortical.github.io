<script>
    import { onMount } from 'svelte';
    import {
        WIDTH, HEIGHT, ROW_HEIGHT, TIME_LIMIT, HOME_CENTERS,
        HOME_HALF_WIDTH, LANES, createGame, laneObjects, moveFrog, updateGame
    } from './guideAFrog/engine.js';

    const STEP = 1 / 120;
    const KEYS = {
        arrowup: 'up', w: 'up', arrowdown: 'down', s: 'down',
        arrowleft: 'left', a: 'left', arrowright: 'right', d: 'right'
    };
    const CONTROLS = [
        { action: 'left', label: '◀' }, { action: 'up', label: '▲' },
        { action: 'down', label: '▼' }, { action: 'right', label: '▶' }
    ];
    const FROG = [
        '0110110', '1111111', '1011101', '0111110',
        '0011100', '0110110', '1100011'
    ];

    let canvas, surface, context;
    let game = createGame();
    let status = $state('ready');
    let score = $state(0);
    let lives = $state(3);
    let level = $state(1);
    let seconds = $state(TIME_LIMIT);
    let message = $state('READY');
    let available = $state(true);
    let frameId = null;
    let previousTime = null;
    let accumulator = 0;

    function sync() {
        status = game.status;
        score = game.score;
        lives = game.lives;
        level = game.level;
        seconds = Math.ceil(game.remaining);
        message = game.message;
    }

    function rect(x, y, w, h, color) {
        context.fillStyle = color;
        context.fillRect(Math.round(x), Math.round(y), w, h);
    }

    function frogSprite(x, row, color = '#55ff55') {
        FROG.forEach((line, r) => {
            [...line].forEach((pixel, c) => {
                if (pixel === '1') {
                    rect(x - 7 + c * 2, row * ROW_HEIGHT + 5 + r * 2, 2, 2, color);
                }
            });
        });
    }

    function render() {
        if (!context) return;
        rect(0, 0, WIDTH, HEIGHT, '#000000');
        rect(0, 0, WIDTH, ROW_HEIGHT, '#005500');
        rect(0, ROW_HEIGHT, WIDTH, 5 * ROW_HEIGHT, '#000077');
        rect(0, 6 * ROW_HEIGHT, WIDTH, ROW_HEIGHT, '#225522');
        rect(0, 7 * ROW_HEIGHT, WIDTH, 4 * ROW_HEIGHT, '#252525');
        rect(0, 11 * ROW_HEIGHT, WIDTH, ROW_HEIGHT, '#225522');

        HOME_CENTERS.forEach((center, i) => {
            rect(center - HOME_HALF_WIDTH, 2, HOME_HALF_WIDTH * 2, 20, '#000077');
            if (game.homes[i]) frogSprite(center, 0, '#ffff55');
        });
        for (let row = 8; row <= 10; row++) {
            for (let x = 0; x < WIDTH; x += 24) {
                rect(x, row * ROW_HEIGHT, 12, 1, '#aaaaaa');
            }
        }
        for (const lane of LANES) {
            const y = lane.row * ROW_HEIGHT;
            for (const object of laneObjects(game, lane)) {
                const { x, width } = object;
                if (lane.kind === 'log') {
                    rect(x, y + 4, width, 16, '#995522');
                    rect(x + 3, y + 7, width - 6, 2, '#dd9944');
                    rect(x + 3, y + 16, width - 6, 1, '#663311');
                } else if (lane.kind === 'turtle') {
                    for (let i = 0; i < 3; i++) {
                        rect(x + i * 24, y + 4, 24, 16, '#008855');
                        rect(x + i * 24 + 3, y + 7, 18, 10, '#33bb66');
                    }
                } else {
                    rect(x, y + 5, width, 14, lane.color);
                    rect(x + 5, y + 7, width - 10, 4, '#222222');
                    rect(x + 4, y + 3, 7, 3, '#777777');
                    rect(x + width - 11, y + 18, 7, 3, '#777777');
                }
            }
        }
        if (game.status !== 'gameover') frogSprite(game.frog.x, game.frog.row);
    }

    function stopLoop() {
        if (frameId !== null) cancelAnimationFrame(frameId);
        frameId = null;
        previousTime = null;
        accumulator = 0;
    }

    function frame(now) {
        frameId = null;
        if (game.status !== 'running') return;
        if (previousTime !== null) {
            accumulator += Math.min((now - previousTime) / 1000, 0.1);
        }
        previousTime = now;
        while (accumulator >= STEP && game.status === 'running') {
            updateGame(game, STEP);
            accumulator -= STEP;
        }
        sync();
        render();
        if (game.status === 'running') frameId = requestAnimationFrame(frame);
        else stopLoop();
    }

    function startLoop() {
        stopLoop();
        frameId = requestAnimationFrame(frame);
    }

    function focusSurface() {
        surface?.focus({ preventScroll: true });
    }

    function startGame() {
        if (!context || document.hidden) return;
        stopLoop();
        game = createGame();
        game.status = 'running';
        game.message = 'GAME IN PROGRESS';
        sync();
        render();
        focusSurface();
        startLoop();
    }

    function pauseGame() {
        if (game.status !== 'running') return;
        game.status = 'paused';
        stopLoop();
        sync();
        render();
    }

    function togglePause() {
        if (game.status === 'running') pauseGame();
        else if (game.status === 'paused' && !document.hidden) {
            game.status = 'running';
            sync();
            render();
            focusSurface();
            startLoop();
        }
    }

    function hop(action) {
        if (game.status !== 'running') return;
        moveFrog(game, action);
        sync();
        render();
        if (game.status !== 'running') stopLoop();
    }

    function handleKeyDown(event) {
        if (document.activeElement !== surface || event.ctrlKey ||
            event.altKey || event.metaKey || event.isComposing) return;
        const key = event.key.toLowerCase();
        if ((key === 'p' || key === 'escape') &&
            (game.status === 'running' || game.status === 'paused')) {
            event.preventDefault();
            if (!event.repeat) togglePause();
        } else if (game.status === 'running' && Object.hasOwn(KEYS, key)) {
            event.preventDefault();
            if (!event.repeat) hop(KEYS[key]);
        }
    }

    function handleControl(event, action) {
        hop(action);
        if (event.detail !== 0) focusSurface();
    }

    function handleVisibility() {
        if (document.hidden) pauseGame();
    }

    onMount(() => {
        context = canvas.getContext('2d');
        if (!context) {
            available = false;
            return;
        }
        context.imageSmoothingEnabled = false;
        render();
        window.addEventListener('keydown', handleKeyDown);
        window.addEventListener('blur', pauseGame);
        document.addEventListener('visibilitychange', handleVisibility);
        return () => {
            stopLoop();
            window.removeEventListener('keydown', handleKeyDown);
            window.removeEventListener('blur', pauseGame);
            document.removeEventListener('visibilitychange', handleVisibility);
        };
    });
</script>

<div class="frog-game">
    <div class="game-header"><strong>GUIDE A FROG</strong><span>ARCADE</span></div>
    <div class="hud">
        <div>SCORE<strong>{String(score).padStart(5, '0')}</strong></div>
        <div>LIVES<strong>{lives}</strong></div>
        <div>LEVEL<strong>{level}</strong></div>
        <div>TIME<strong>{seconds}s</strong></div>
    </div>
    <div class="game-surface" role="group" aria-label="Guide A Frog game area"
        tabindex="-1" bind:this={surface}>
        <canvas bind:this={canvas} width={WIDTH} height={HEIGHT}
            aria-label="Arcade playing field with traffic, river and five frog homes">
            Your browser does not support Canvas.
        </canvas>
    </div>
    <div class="directions">
        {#each CONTROLS as control}
            <button type="button" aria-label={`Hop ${control.action}`}
                disabled={status !== 'running'}
                onclick={(event) => handleControl(event, control.action)}>{control.label}</button>
        {/each}
    </div>
    <div class="actions">
        <button type="button" onclick={startGame}
            disabled={!available || status === 'running' || status === 'paused'}>Start</button>
        <button type="button" onclick={togglePause}
            disabled={status !== 'running' && status !== 'paused'}>
            {status === 'paused' ? 'Resume' : 'Pause'}
        </button>
        <button type="button" onclick={startGame}
            disabled={!available || status === 'ready'}>Restart</button>
    </div>
    <p class="instructions">Arrows / WASD: hop · P / Esc: pause</p>
    <p class="game-status" role="status" aria-live="polite">
        {#if !available}CANVAS UNAVAILABLE
        {:else if status === 'paused'}PAUSED
        {:else if status === 'gameover'}GAME OVER — SCORE: {score}
        {:else}{message}{/if}
    </p>
</div>

<style>
    .frog-game { padding: 12px; background: #000; color: #55ff55; font: 12px monospace; }
    .game-header { display: flex; justify-content: space-between; gap: 8px; padding: 4px 0 8px; }
    .hud { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); text-align: center; gap: 4px; padding: 6px 0; }
    .hud strong { display: block; color: #ffff55; font-size: 14px; overflow-wrap: anywhere; }
    .game-surface { display: flex; justify-content: center; border: 1px solid #008833; background: #000; }
    .game-surface:focus-visible { outline: 2px solid #ffff55; outline-offset: 2px; }
    canvas { display: block; width: min(100%, 52dvh, 480px); height: auto; aspect-ratio: 10 / 9; image-rendering: pixelated; }
    .directions, .actions { display: grid; gap: 6px; margin-top: 8px; }
    .directions { grid-template-columns: repeat(4, minmax(0, 1fr)); }
    .actions { grid-template-columns: repeat(3, minmax(0, 1fr)); }
    button { min-width: 0; min-height: 36px; border: 1px solid #55ff55; background: #002211; color: inherit; font: inherit; cursor: pointer; }
    .directions button { min-height: 44px; touch-action: manipulation; }
    button:hover:not(:disabled), button:active:not(:disabled) { background: #55ff55; color: #000; }
    button:focus-visible { outline: 2px solid #ffff55; outline-offset: 2px; }
    button:disabled { opacity: .4; cursor: not-allowed; }
    .instructions, .game-status { margin: 8px 0 0; text-align: center; overflow-wrap: anywhere; }
    .instructions { color: #aaa; }
    .game-status { border-top: 1px solid #008833; padding-top: 6px; color: #ffff55; }
</style>
