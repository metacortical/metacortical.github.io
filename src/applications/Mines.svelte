<script>
    import { onDestroy } from 'svelte';

    const ROWS = 8;
    const COLS = 8;
    const MINE_COUNT = 10;

    const clueColors = [
        '',
        '#0000FF',
        '#008000',
        '#FF0000',
        '#000080',
        '#800000',
        '#008080',
        '#000000',
        '#64748B'
    ];

    const statusLabels = {
        ready: 'Ready',
        playing: 'Playing',
        won: 'You won!',
        lost: 'Game over'
    };

    function createBoard() {
        return Array.from(
            { length: ROWS * COLS },
            () => ({
                mine: false,
                adjacent: 0,
                revealed: false,
                flagged: false
            })
        );
    }

    let board = $state(createBoard());
    let gameState = $state('ready');
    let interactionMode = $state('reveal');
    let elapsedTime = $state(0);
    let detonatedIndex = $state(-1);

    let startTime = 0;
    let timer;

    let remainingMines = $derived(
        MINE_COUNT - board.filter(cell => cell.flagged).length
    );

    let gameEnded = $derived(
        gameState === 'won' || gameState === 'lost'
    );

    function getNeighbors(index) {
        const row = Math.floor(index / COLS);
        const col = index % COLS;
        const neighbors = [];

        for (let dr = -1; dr <= 1; dr++) {
            for (let dc = -1; dc <= 1; dc++) {
                if (dr === 0 && dc === 0) continue;

                const r = row + dr;
                const c = col + dc;

                if (
                    r >= 0 && r < ROWS &&
                    c >= 0 && c < COLS
                ) {
                    neighbors.push(r * COLS + c);
                }
            }
        }

        return neighbors;
    }

    function placeMines(safeIndex) {
        let placed = 0;

        while (placed < MINE_COUNT) {
            const index = Math.floor(
                Math.random() * board.length
            );

            if (index === safeIndex || board[index].mine) {
                continue;
            }

            board[index].mine = true;
            placed++;
        }

        board.forEach((cell, index) => {
            if (!cell.mine) {
                cell.adjacent = getNeighbors(index)
                    .filter(i => board[i].mine)
                    .length;
            }
        });
    }

    function startTimer() {
        startTime = Date.now();

        timer = setInterval(() => {
            elapsedTime = Math.floor(
                (Date.now() - startTime) / 1000
            );
        }, 1000);
    }

    function stopTimer() {
        clearInterval(timer);
        timer = undefined;
    }

    function finishGame(result) {
        elapsedTime = Math.floor(
            (Date.now() - startTime) / 1000
        );

        gameState = result;
        stopTimer();
    }

    function resetGame() {
        stopTimer();

        board = createBoard();
        gameState = 'ready';
        interactionMode = 'reveal';
        elapsedTime = 0;
        detonatedIndex = -1;
        startTime = 0;
    }

    function expandEmptyCells(index) {
        const pending = [index];

        while (pending.length > 0) {
            const current = pending.pop();
            const cell = board[current];

            if (
                cell.revealed ||
                cell.flagged ||
                cell.mine
            ) {
                continue;
            }

            cell.revealed = true;

            if (cell.adjacent === 0) {
                pending.push(...getNeighbors(current));
            }
        }
    }

    function revealCell(index) {
        const cell = board[index];

        if (
            gameEnded ||
            cell.revealed ||
            cell.flagged
        ) {
            return;
        }

        if (gameState === 'ready') {
            placeMines(index);
            gameState = 'playing';
            startTimer();
        }

        if (cell.mine) {
            cell.revealed = true;
            detonatedIndex = index;
            finishGame('lost');
            return;
        }

        expandEmptyCells(index);

        if (
            board.every(cell =>
                cell.mine || cell.revealed
            )
        ) {
            finishGame('won');
        }
    }

    function toggleFlag(index) {
        const cell = board[index];

        if (gameEnded || cell.revealed) return;

        cell.flagged = !cell.flagged;
    }

    function activateCell(index) {
        if (interactionMode === 'flag') {
            toggleFlag(index);
        } else {
            revealCell(index);
        }
    }

    function handleContextMenu(event, index) {
        event.preventDefault();
        toggleFlag(index);
    }

    function formatCounter(value) {
        if (value < 0) {
            return '-' + String(-value).padStart(2, '0');
        }

        return String(value).padStart(3, '0');
    }

    function getCellLabel(cell, index) {
        const row = Math.floor(index / COLS) + 1;
        const col = index % COLS + 1;

        let description = 'Unopened';

        if (index === detonatedIndex) {
            description = 'Detonated mine';
        } else if (gameState === 'lost' && cell.mine) {
            description = 'Mine';
        } else if (cell.flagged) {
            description = 'Flagged';
        } else if (cell.revealed) {
            description = cell.adjacent === 0
                ? 'Empty'
                : `${cell.adjacent} adjacent mines`;
        }

        return `Row ${row}, column ${col}: ${description}`;
    }

    onDestroy(stopTimer);
</script>

<div class="mines">

    <!-- Header panel -->

    <div class="header-panel">

        <div
            class="counter"
            aria-label={`Remaining mines: ${remainingMines}`}
        >
            {formatCounter(remainingMines)}
        </div>

        <button
            type="button"
            class="restart-button"
            aria-label="Restart game"
            onclick={resetGame}
        >
            {gameState === 'lost'
                ? '☹'
                : gameState === 'won'
                    ? '☻'
                    : '☺'}
        </button>

        <div
            class="counter"
            aria-label={`Elapsed seconds: ${elapsedTime}`}
        >
            {formatCounter(elapsedTime)}
        </div>

    </div>

    <!-- Game board -->

    <div
        class="game-board"
        role="group"
        aria-label="Mines game board"
    >
        {#each board as cell, index}
            <button
                type="button"
                class="cell"
                class:opened={cell.revealed ||
                    (gameState === 'lost' && cell.mine)}
                class:detonated={index === detonatedIndex}
                disabled={gameEnded}
                aria-label={getCellLabel(cell, index)}
                onclick={() => activateCell(index)}
                oncontextmenu={(event) =>
                    handleContextMenu(event, index)}
            >
                {#if gameState === 'lost' && cell.mine}
                    <svg
                        viewBox="0 0 24 24"
                        class="cell-icon"
                        aria-hidden="true"
                    >
                        <path
                            d="M12 1V23M1 12H23
                               M4 4L20 20M20 4L4 20"
                            stroke="#111827"
                            stroke-width="2.5"
                        />

                        <circle
                            cx="12"
                            cy="12"
                            r="7"
                            fill="#111827"
                        />

                        <circle
                            cx="9.5"
                            cy="9"
                            r="2"
                            fill="#F8FAFC"
                        />
                    </svg>

                {:else if cell.flagged}
                    <svg
                        viewBox="0 0 24 24"
                        class="cell-icon"
                        aria-hidden="true"
                    >
                        <path
                            d="M12 3L3 8L12 13Z"
                            fill="#DC2626"
                        />

                        <path
                            d="M12 3V19M6 20H18"
                            stroke="#111827"
                            stroke-width="2.5"
                            stroke-linecap="round"
                        />
                    </svg>

                {:else if cell.revealed && cell.adjacent > 0}
                    <span
                        style:color={clueColors[cell.adjacent]}
                    >
                        {cell.adjacent}
                    </span>
                {/if}
            </button>
        {/each}
    </div>

    <!-- Interaction panel -->

    <div
        class="grid grid-cols-2 gap-2"
        role="group"
        aria-label="Interaction mode"
    >
        <button
            type="button"
            class="mode-button"
            class:active={interactionMode === 'reveal'}
            aria-pressed={interactionMode === 'reveal'}
            onclick={() => interactionMode = 'reveal'}
        >
            Reveal
        </button>

        <button
            type="button"
            class="mode-button"
            class:active={interactionMode === 'flag'}
            aria-pressed={interactionMode === 'flag'}
            onclick={() => interactionMode = 'flag'}
        >
            Flag
        </button>
    </div>

    <div
        class="game-status"
        class:won={gameState === 'won'}
        class:lost={gameState === 'lost'}
        role="status"
    >
        {statusLabels[gameState]}
    </div>

</div>

<style>
    .mines {
        display: grid;
        gap: 10px;
        min-width: 0;
        max-width: 100%;
        padding: 10px;
        border: 1px solid #94A3B8;
        border-radius: 8px;
        background: #CBD5E1;
        color: #1E293B;
        user-select: none;
        -webkit-user-select: none;
        touch-action: manipulation;
    }

    .header-panel {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding: 8px;
        border: 2px inset #94A3B8;
        background: #B8C2CF;
    }

    .counter {
        min-width: 3ch;
        padding: 2px 5px;
        background: #111827;
        color: #FF4141;
        font-family: monospace;
        font-size: 20px;
        font-weight: bold;
        line-height: 1.3;
        text-align: center;
        font-variant-numeric: tabular-nums;
    }

    .restart-button {
        display: grid;
        place-items: center;
        width: 36px;
        height: 36px;
        flex-shrink: 0;
        border: 3px outset #E2E8F0;
        background: #CBD5E1;
        color: #854D0E;
        font-size: 26px;
        line-height: 1;
        cursor: pointer;
    }

    .restart-button:active {
        border-style: inset;
    }

    .game-board {
        display: grid;
        grid-template-columns: repeat(8, minmax(0, 1fr));
        width: 100%;
        border: 3px inset #94A3B8;
    }

    .cell {
        display: grid;
        place-items: center;
        min-width: 0;
        aspect-ratio: 1;
        padding: 0;
        border: 3px outset #E2E8F0;
        background: #CBD5E1;
        font-family: monospace;
        font-size: clamp(12px, 4vw, 20px);
        font-weight: bold;
        line-height: 1;
        cursor: pointer;
        touch-action: manipulation;
    }

    .cell:not(.opened):not(:disabled):active {
        border-style: inset;
    }

    .cell.opened {
        border: 1px solid #94A3B8;
        background: #DCE3EB;
    }

    .cell.detonated {
        background: #F87171;
    }

    .cell:disabled {
        cursor: default;
        opacity: 1;
    }

    .cell-icon {
        width: 72%;
        height: 72%;
    }

    .mode-button {
        padding: 6px;
        border: 1px solid #94A3B8;
        border-radius: 5px;
        background: #E2E8F0;
        color: #334155;
        font-size: 13px;
        font-weight: 600;
        cursor: pointer;
    }

    .mode-button.active {
        border-color: #1D4ED8;
        background: #2563EB;
        color: white;
    }

    .game-status {
        min-height: 24px;
        padding: 3px;
        font-size: 13px;
        font-weight: 600;
        text-align: center;
    }

    .game-status.won {
        color: #166534;
    }

    .game-status.lost {
        color: #B91C1C;
    }

    button {
        touch-action: manipulation;
        -webkit-tap-highlight-color: transparent;
    }

    button:focus-visible {
        position: relative;
        z-index: 1;
        outline: 2px solid #2563EB;
        outline-offset: -2px;
    }
</style>