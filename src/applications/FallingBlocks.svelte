<script>
    import { onMount } from 'svelte';

    import {
        COLS,
        ROWS,
        TETROMINOES,
        createGame,
        startGame,
        pauseGame,
        resumeGame,
        restartGame,
        movePiece,
        rotatePiece,
        tick,
        softDrop,
        hardDrop,
        getCells,
        getGhostPosition,
        getDropInterval
    } from './fallingBlocks/engine.js';

    const COLORS = {
        I: '#38BDF8',
        O: '#FBBF24',
        T: '#A78BFA',
        S: '#22C55E',
        Z: '#EF4444',
        J: '#3B82F6',
        L: '#F97316'
    };

    const controls = [
        { action: 'left', symbol: '←', label: 'Move left', repeat: true },
        { action: 'right', symbol: '→', label: 'Move right', repeat: true },
        { action: 'down', symbol: '↓', label: 'Soft drop', repeat: true },
        { action: 'ccw', symbol: '↶', label: 'Rotate counterclockwise' },
        { action: 'cw', symbol: '↷', label: 'Rotate clockwise' },
        { action: 'drop', symbol: '⇊', label: 'Hard drop' }
    ];

    const keyboardActions = {
        ArrowLeft: 'left',
        ArrowRight: 'right',
        ArrowDown: 'down',
        ArrowUp: 'cw',
        x: 'cw',
        z: 'ccw',
        ' ': 'drop',
        p: 'pause',
        r: 'restart'
    };

    let game = $state(createGame());
    let gameRoot = $state(null);

    let gravityTimer;
    let repeatTimer;
    let heldPointer = null;

    let displayBoard = $derived(
        buildDisplayBoard(game)
    );

    let previewBoard = $derived(
        buildPreview(game.nextPiece)
    );

    let playing = $derived(
        game.status === 'playing'
    );

    function buildDisplayBoard(state) {
        const board = state.board.map(row =>
            row.map(type => ({
                type,
                ghost: false
            }))
        );

        const ghost = getGhostPosition(state);

        if (ghost) {
            for (const { x, y } of getCells(ghost)) {
                if (!board[y][x].type) {
                    board[y][x] = {
                        type: ghost.type,
                        ghost: true
                    };
                }
            }
        }

        for (const { x, y } of getCells(state.activePiece)) {
            board[y][x] = {
                type: state.activePiece.type,
                ghost: false
            };
        }

        return board.flat();
    }

    function buildPreview(type) {
        const cells = Array(16).fill(null);

        if (!type) return cells;

        const geometry = TETROMINOES[type][0];

        const minX = Math.min(...geometry.map(([x]) => x));
        const maxX = Math.max(...geometry.map(([x]) => x));
        const minY = Math.min(...geometry.map(([, y]) => y));
        const maxY = Math.max(...geometry.map(([, y]) => y));

        const offsetX = Math.floor((3 - maxX + minX) / 2);
        const offsetY = Math.floor((3 - maxY + minY) / 2);

        for (const [x, y] of geometry) {
            const column = x - minX + offsetX;
            const row = y - minY + offsetY;

            cells[row * 4 + column] = type;
        }

        return cells;
    }

    function stopGravity() {
        clearTimeout(gravityTimer);
        gravityTimer = undefined;
    }

    function stopRepeat() {
        clearTimeout(repeatTimer);
        repeatTimer = undefined;
        heldPointer = null;
    }

    function stopTimers() {
        stopGravity();
        stopRepeat();
    }

    function scheduleGravity() {
        stopGravity();

        if (game.status !== 'playing') return;

        gravityTimer = setTimeout(() => {
            gravityTimer = undefined;

            game = tick(game);

            if (game.status === 'playing') {
                scheduleGravity();
            } else {
                stopTimers();
            }
        }, getDropInterval(game.level));
    }

    function applyGame(nextGame) {
        const previousStatus = game.status;
        const previousLevel = game.level;

        game = nextGame;

        if (game.status !== 'playing') {
            stopTimers();
            return;
        }

        if (
            previousStatus !== game.status ||
            previousLevel !== game.level
        ) {
            scheduleGravity();
        }
    }

    function focusGame() {
        gameRoot?.focus({ preventScroll: true });
    }

    function start() {
        stopTimers();
        game = startGame(game);
        scheduleGravity();
        focusGame();
    }

    function restart() {
        stopTimers();
        game = restartGame();
        scheduleGravity();
        focusGame();
    }

    function togglePause() {
        if (game.status === 'playing') {
            applyGame(pauseGame(game));
        } else if (game.status === 'paused') {
            applyGame(resumeGame(game));
        }

        focusGame();
    }

    function executeAction(action) {
        switch (action) {
            case 'start':
                start();
                break;

            case 'restart':
                restart();
                break;

            case 'pause':
                togglePause();
                break;

            case 'left':
                applyGame(movePiece(game, -1));
                break;

            case 'right':
                applyGame(movePiece(game, 1));
                break;

            case 'down':
                applyGame(softDrop(game));
                break;

            case 'cw':
                applyGame(rotatePiece(game, 1));
                break;

            case 'ccw':
                applyGame(rotatePiece(game, -1));
                break;

            case 'drop':
                applyGame(hardDrop(game));
                break;
        }
    }

    function handleKeyDown(event) {
        if (
            !gameRoot?.contains(document.activeElement) ||
            event.defaultPrevented ||
            event.ctrlKey ||
            event.altKey ||
            event.metaKey
        ) {
            return;
        }

        const key = event.key.length === 1
            ? event.key.toLowerCase()
            : event.key;

        const action = keyboardActions[key];

        if (!action) return;

        if (
            event.target instanceof HTMLButtonElement &&
            key === ' '
        ) {
            return;
        }

        if (
            game.status !== 'playing' &&
            action !== 'pause' &&
            action !== 'restart'
        ) {
            return;
        }

        event.preventDefault();

        if (
            event.repeat &&
            !['left', 'right', 'down'].includes(action)
        ) {
            return;
        }

        executeAction(action);
    }

    function handlePointerDown(event, control) {
        if (
            !event.isPrimary ||
            event.button !== 0 ||
            game.status !== 'playing'
        ) {
            return;
        }

        event.preventDefault();

        stopRepeat();
        focusGame();

        if (control.repeat) {
            event.currentTarget.setPointerCapture(
                event.pointerId
            );

            heldPointer = event.pointerId;
        }

        executeAction(control.action);

        if (
            !control.repeat ||
            game.status !== 'playing'
        ) {
            return;
        }

        function repeatAction() {
            if (
                heldPointer === null ||
                game.status !== 'playing'
            ) {
                stopRepeat();
                return;
            }

            executeAction(control.action);

            if (
                heldPointer !== null &&
                game.status === 'playing'
            ) {
                repeatTimer = setTimeout(
                    repeatAction,
                    65
                );
            }
        }

        repeatTimer = setTimeout(
            repeatAction,
            180
        );
    }

    function handlePointerEnd(event) {
        if (event.pointerId === heldPointer) {
            stopRepeat();
        }
    }

    function handleControlClick(event, action) {
        // Pointer input is handled by pointerdown.
        // Keyboard and assistive technology activation use click.
        if (event.detail === 0) {
            executeAction(action);
        }
    }

    function handleFocusOut(event) {
        if (!gameRoot?.contains(event.relatedTarget)) {
            stopRepeat();
        }
    }

    function handleVisibilityChange() {
        if (document.hidden) {
            stopRepeat();

            if (game.status === 'playing') {
                applyGame(pauseGame(game));
            }
        }
    }

    onMount(() => {
        focusGame();

        window.addEventListener(
            'keydown',
            handleKeyDown
        );

        window.addEventListener(
            'blur',
            stopRepeat
        );

        document.addEventListener(
            'visibilitychange',
            handleVisibilityChange
        );

        return () => {
            stopTimers();

            window.removeEventListener(
                'keydown',
                handleKeyDown
            );

            window.removeEventListener(
                'blur',
                stopRepeat
            );

            document.removeEventListener(
                'visibilitychange',
                handleVisibilityChange
            );
        };
    });
</script>

<div
    class="falling-blocks"
    role="region"
    aria-label="Falling Blocks game"
    tabindex="-1"
    bind:this={gameRoot}
    onfocusout={handleFocusOut}
>
    <div class="game-layout">

        <!-- Playfield -->

        <div class="playfield-container">

            <div
                class="playfield"
                style:grid-template-columns={`repeat(${COLS}, 1fr)`}
                style:grid-template-rows={`repeat(${ROWS}, 1fr)`}
                aria-label="Game playfield"
            >
                {#each displayBoard as cell}
                    <div
                        class="cell"
                        class:occupied={cell.type && !cell.ghost}
                        class:ghost={cell.ghost}
                        style:--piece-color={COLORS[cell.type] ?? 'transparent'}
                    ></div>
                {/each}
            </div>

            {#if game.status !== 'playing'}
                <div class="game-overlay">

                    {#if game.status === 'ready'}
                        <h2>Falling Blocks</h2>
                        <p>Complete horizontal lines.</p>

                        <button
                            type="button"
                            class="primary-button"
                            onclick={start}
                        >
                            Start Game
                        </button>

                    {:else if game.status === 'paused'}
                        <h2>Paused</h2>

                        <button
                            type="button"
                            class="primary-button"
                            onclick={togglePause}
                        >
                            Resume
                        </button>

                    {:else if game.status === 'gameover'}
                        <h2>Game Over</h2>

                        <p>Score: {game.score}</p>

                        <button
                            type="button"
                            class="primary-button"
                            onclick={restart}
                        >
                            Play Again
                        </button>
                    {/if}

                </div>
            {/if}

        </div>

        <!-- Information panel -->

        <aside class="information-panel">

            <div class="panel">
                <div class="panel-label">Score</div>
                <div class="panel-value">{game.score}</div>
            </div>

            <div class="panel">
                <div class="panel-label">Level</div>
                <div class="panel-value">{game.level}</div>
            </div>

            <div class="panel">
                <div class="panel-label">Lines</div>
                <div class="panel-value">{game.lines}</div>
            </div>

            <div class="panel">
                <div class="panel-label">Next</div>

                <div
                    class="preview-grid"
                    aria-label={`Next piece: ${game.nextPiece ?? 'None'}`}
                >
                    {#each previewBoard as type}
                        <div
                            class="preview-cell"
                            class:occupied={type}
                            style:--piece-color={COLORS[type] ?? 'transparent'}
                        ></div>
                    {/each}
                </div>
            </div>

            <div class="game-status" role="status">
                {#if game.status === 'ready'}
                    Ready
                {:else if game.status === 'playing'}
                    Playing
                {:else if game.status === 'paused'}
                    Paused
                {:else}
                    Game Over
                {/if}
            </div>

        </aside>
    </div>

    <!-- Gameplay controls -->

    <div class="game-controls">
        {#each controls as control}
            <button
                type="button"
                class="control-button"
                aria-label={control.label}
                title={control.label}
                disabled={!playing}
                onpointerdown={(event) =>
                    handlePointerDown(event, control)}
                onpointerup={handlePointerEnd}
                onpointercancel={handlePointerEnd}
                onlostpointercapture={handlePointerEnd}
                onclick={(event) =>
                    handleControlClick(event, control.action)}
            >
                {control.symbol}
            </button>
        {/each}
    </div>

    <!-- Session controls -->

    <div class="session-controls">

        <button
            type="button"
            class="session-button"
            disabled={
                game.status === 'ready' ||
                game.status === 'gameover'
            }
            onclick={togglePause}
        >
            {game.status === 'paused' ? 'Resume' : 'Pause'}
        </button>

        <button
            type="button"
            class="session-button"
            onclick={restart}
        >
            Restart
        </button>

    </div>

    <!-- Keyboard reference -->

    <div class="keyboard-reference">
        <span>← → Move</span>
        <span>↓ Soft drop</span>
        <span>↑ / X Rotate</span>
        <span>Z Reverse</span>
        <span>Space Drop</span>
        <span>P Pause</span>
        <span>R Restart</span>
    </div>

</div>

<style>
    .falling-blocks {
        width: 100%;
        max-width: 440px;
        margin: 0 auto;
        padding: 12px;
        outline: none;
        user-select: none;
        box-sizing: border-box;
    }

    .game-layout {
        display: grid;
        grid-template-columns: minmax(0, 1fr) 96px;
        gap: 10px;
        align-items: start;
    }

    .playfield-container {
        position: relative;
        width: 100%;
        max-width: 240px;
        margin: 0 auto;
    }

    .playfield {
        display: grid;
        aspect-ratio: 1 / 2;
        width: 100%;
        gap: 1px;
        padding: 3px;
        overflow: hidden;
        border: 2px solid #64748b;
        border-radius: 5px;
        background: #020617;
        box-sizing: border-box;
    }

    .cell {
        min-width: 0;
        min-height: 0;
        background: #101b30;
        border-radius: 2px;
    }

    .occupied {
        background: var(--piece-color);
        box-shadow:
            inset 0 1px 1px #ffffff50,
            inset 0 -2px 2px #00000040;
    }

    .ghost {
        background: transparent;
        border: 1px solid var(--piece-color);
        opacity: 0.45;
        box-sizing: border-box;
    }

    .information-panel {
        display: flex;
        flex-direction: column;
        gap: 8px;
        min-width: 0;
    }

    .panel {
        padding: 8px;
        border: 1px solid var(--desktop-border);
        border-radius: 6px;
        background: var(--desktop-background);
    }

    .panel-label {
        margin-bottom: 4px;
        font-size: 10px;
        font-weight: 600;
        text-transform: uppercase;
        letter-spacing: 0.06em;
        color: var(--desktop-accent);
    }

    .panel-value {
        font-family: monospace;
        font-size: 17px;
        font-weight: 700;
        overflow-wrap: anywhere;
    }

    .preview-grid {
        display: grid;
        grid-template-columns: repeat(4, 1fr);
        grid-template-rows: repeat(4, 1fr);
        aspect-ratio: 1;
        gap: 2px;
        padding: 4px;
        border-radius: 4px;
        background: #020617;
    }

    .preview-cell {
        min-width: 0;
        min-height: 0;
        border-radius: 2px;
    }

    .game-status {
        padding: 5px;
        font-size: 11px;
        text-align: center;
        color: var(--desktop-accent);
    }

    .game-overlay {
        position: absolute;
        inset: 2px;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 12px;
        padding: 10px;
        border-radius: 4px;
        background: rgb(2 6 23 / 88%);
        color: #f8fafc;
        text-align: center;
    }

    .game-overlay h2 {
        font-size: 20px;
        font-weight: 700;
    }

    .game-overlay p {
        font-size: 12px;
        color: #cbd5e1;
    }

    .primary-button {
        padding: 10px 16px;
        border-radius: 5px;
        background: #2563eb;
        color: white;
        font-size: 13px;
        font-weight: 600;
        cursor: pointer;
        touch-action: manipulation;
    }

    .game-controls {
        display: grid;
        grid-template-columns: repeat(6, minmax(0, 1fr));
        gap: 5px;
        margin-top: 10px;
    }

    .control-button,
    .session-button {
        min-width: 0;
        min-height: 40px;
        border: 1px solid var(--desktop-border);
        border-radius: 6px;
        background: var(--desktop-background);
        color: var(--desktop-text);
        cursor: pointer;
        touch-action: manipulation;
        -webkit-tap-highlight-color: transparent;
    }

    .control-button {
        font-size: 24px;
        line-height: 1;
    }

    .control-button:active,
    .session-button:active,
    .primary-button:active {
        background: #2563eb;
        color: white;
    }

    button:focus-visible {
        outline: 2px solid var(--desktop-accent);
        outline-offset: 2px;
    }

    button:disabled {
        opacity: 0.4;
        cursor: default;
    }

    .session-controls {
        display: grid;
        grid-template-columns: repeat(2, 1fr);
        gap: 8px;
        margin-top: 8px;
    }

    .session-button {
        font-size: 12px;
        font-weight: 600;
    }

    .keyboard-reference {
        display: flex;
        flex-wrap: wrap;
        justify-content: center;
        gap: 4px 10px;
        margin-top: 10px;
        font-size: 10px;
        color: var(--desktop-accent);
    }

    @media (pointer: coarse) {
        .keyboard-reference {
            display: none;
        }

        .control-button,
        .session-button {
            min-height: 44px;
        }
    }

    @media (max-width: 480px) {
        .falling-blocks {
            padding: 8px;
        }

        .game-layout {
            grid-template-columns: minmax(0, 1fr) 76px;
            gap: 8px;
        }

        .playfield-container {
            max-width: 200px;
        }

        .panel {
            padding: 6px;
        }

        .panel-value {
            font-size: 15px;
        }

        .information-panel {
            gap: 6px;
        }

        .game-controls {
            grid-template-columns: repeat(3, minmax(0, 1fr));
        }

        .game-overlay h2 {
            font-size: 16px;
        }
    }

    @media (max-height: 740px) {
        .playfield-container {
            max-width: min(
                200px,
                max(100px, calc((100dvh - 220px) / 2))
            );
        }

        .keyboard-reference {
            display: none;
        }
    }
</style>