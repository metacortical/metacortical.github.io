import test from 'node:test';
import assert from 'node:assert/strict';

import {
    COLS,
    ROWS,
    TETROMINOES,
    createBoard,
    createGame,
    shuffleBag,
    getCells,
    canPlace,
    spawnPiece,
    startGame,
    pauseGame,
    resumeGame,
    restartGame,
    movePiece,
    rotatePiece,
    clearLines,
    calculateScore,
    getDropInterval,
    getGhostPosition,
    lockPiece,
    tick,
    softDrop,
    hardDrop
} from '../src/applications/fallingBlocks/engine.js';

const random = () => 0.5;

const TYPES = Object.keys(TETROMINOES).sort();

function playingGame(type = 'T', x = 3, y = 0, rotation = 0) {
    return {
        ...createGame(),
        status: 'playing',
        activePiece: {
            type,
            x,
            y,
            rotation
        },
        nextPiece: 'O',
        bag: ['I', 'J', 'L', 'S', 'Z', 'T']
    };
}

function occupiedCount(board) {
    return board.flat().filter(cell => cell !== null).length;
}

function completeRow(type = 'I') {
    return Array(COLS).fill(type);
}

function freezeDeep(value) {
    if (value && typeof value === 'object') {
        Object.values(value).forEach(freezeDeep);
        Object.freeze(value);
    }

    return value;
}

// --------------------------------------------------
// Board initialization
// --------------------------------------------------

test('UT-001 - Board dimensions are 10 x 20', () => {
    const board = createBoard();

    assert.equal(COLS, 10);
    assert.equal(ROWS, 20);
    assert.equal(board.length, 20);

    for (const row of board) {
        assert.equal(row.length, 10);
    }
});

test('UT-002 - Board initializes with empty independent cells', () => {
    const board = createBoard();

    assert.ok(board.flat().every(cell => cell === null));

    board[0][0] = 'T';

    assert.equal(board[1][0], null);
    assert.equal(occupiedCount(board), 1);
});

// --------------------------------------------------
// Tetromino geometries and bag generation
// --------------------------------------------------

test('UT-003 - Seven tetrominoes contain four connected cells', () => {
    assert.deepEqual(
        TYPES,
        ['I', 'J', 'L', 'O', 'S', 'T', 'Z']
    );

    for (const rotations of Object.values(TETROMINOES)) {
        assert.equal(rotations.length, 4);

        for (const geometry of rotations) {
            assert.equal(geometry.length, 4);

            const unique = new Set(
                geometry.map(([x, y]) => `${x},${y}`)
            );

            assert.equal(unique.size, 4);

            const visited = new Set();
            const pending = [geometry[0]];

            while (pending.length) {
                const [x, y] = pending.pop();
                const key = `${x},${y}`;

                if (visited.has(key)) continue;

                visited.add(key);

                for (const [nx, ny] of geometry) {
                    const distance =
                        Math.abs(nx - x) +
                        Math.abs(ny - y);

                    if (distance === 1) {
                        pending.push([nx, ny]);
                    }
                }
            }

            assert.equal(visited.size, 4);
        }
    }
});

test('UT-004 - Seven-piece bag contains each type once', () => {
    const bag = shuffleBag(random);

    assert.equal(bag.length, 7);
    assert.deepEqual([...bag].sort(), TYPES);
});

test('UT-005 - Bag exhaustion generates another valid bag', () => {
    const game = spawnPiece({
        ...createGame(),
        nextPiece: 'T',
        bag: []
    }, random);

    assert.equal(game.activePiece.type, 'T');
    assert.equal(game.bag.length, 6);

    assert.deepEqual(
        [game.nextPiece, ...game.bag].sort(),
        TYPES
    );
});

// --------------------------------------------------
// Horizontal movement and collision detection
// --------------------------------------------------

test('UT-006 - Valid horizontal movement succeeds', () => {
    const game = playingGame();

    const left = movePiece(game, -1);
    const right = movePiece(game, 1);

    assert.equal(left.activePiece.x, 2);
    assert.equal(right.activePiece.x, 4);
    assert.equal(game.activePiece.x, 3);
});

test('UT-007 - Left boundary prevents movement', () => {
    const game = playingGame('T', 0);

    assert.strictEqual(
        movePiece(game, -1),
        game
    );
});

test('UT-008 - Right boundary prevents movement', () => {
    const game = playingGame('T', 7);

    assert.strictEqual(
        movePiece(game, 1),
        game
    );
});

test('UT-009 - Occupied cells prevent movement', () => {
    const game = playingGame('O', 3, 5);

    game.board[5][5] = 'I';

    assert.strictEqual(
        movePiece(game, 1),
        game
    );
});

// --------------------------------------------------
// Rotation and wall kicks
// --------------------------------------------------

test('UT-010 - Clockwise rotation succeeds', () => {
    const game = playingGame();

    const result = rotatePiece(game, 1);

    assert.equal(result.activePiece.rotation, 1);
});

test('UT-011 - Counterclockwise rotation succeeds', () => {
    const game = playingGame();

    const result = rotatePiece(game, -1);

    assert.equal(result.activePiece.rotation, 3);
});

test('UT-012 - Four rotations restore original orientation', () => {
    const original = playingGame();

    let game = original;

    for (let i = 0; i < 4; i++) {
        game = rotatePiece(game, 1);
    }

    assert.deepEqual(
        game.activePiece,
        original.activePiece
    );
});

test('UT-013 - Square rotation preserves geometry', () => {
    const game = playingGame('O');

    assert.deepEqual(
        rotatePiece(game, 1).activePiece,
        game.activePiece
    );

    assert.deepEqual(
        rotatePiece(game, -1).activePiece,
        game.activePiece
    );
});

test('UT-014 - Horizontal wall kick corrects rotation', () => {
    const game = playingGame('I', -2, 5, 1);

    assert.ok(canPlace(game.board, game.activePiece));

    const result = rotatePiece(game, 1);

    assert.equal(result.activePiece.rotation, 2);
    assert.equal(result.activePiece.x, 0);

    assert.ok(
        canPlace(result.board, result.activePiece)
    );
});

test('UT-015 - Invalid rotation preserves previous state', () => {
    const game = playingGame('T', 3, ROWS - 2);

    assert.ok(canPlace(game.board, game.activePiece));

    assert.strictEqual(
        rotatePiece(game, 1),
        game
    );
});

// --------------------------------------------------
// Gravity and piece settlement
// --------------------------------------------------

test('UT-016 - Gravity moves the active piece downward', () => {
    const game = playingGame();

    const result = tick(game, random);

    assert.equal(result.activePiece.y, 1);
    assert.equal(result.score, 0);
});

test('UT-017 - Bottom collision settles the active piece', () => {
    const game = playingGame('O', 4, ROWS - 2);

    const result = tick(game, random);

    assert.equal(occupiedCount(result.board), 4);
    assert.equal(result.board[ROWS - 1][4], 'O');
    assert.equal(result.activePiece.type, game.nextPiece);
});

test('UT-018 - Collision with settled blocks settles the piece', () => {
    const game = playingGame('O', 4, 10);

    game.board[12][4] = 'I';

    const result = tick(game, random);

    assert.equal(result.board[10][4], 'O');
    assert.equal(result.board[11][4], 'O');
    assert.equal(result.board[12][4], 'I');
    assert.equal(occupiedCount(result.board), 5);
});

// --------------------------------------------------
// Soft drop and hard drop
// --------------------------------------------------

test('UT-019 - Soft drop moves downward and awards one point', () => {
    const game = playingGame();

    const result = softDrop(game, random);

    assert.equal(result.activePiece.y, 1);
    assert.equal(result.score, 1);
});

test('UT-020 - Hard drop reaches the lowest valid position', () => {
    const game = playingGame('O', 4);

    const result = hardDrop(game, random);

    assert.equal(result.board[18][4], 'O');
    assert.equal(result.board[18][5], 'O');
    assert.equal(result.board[19][4], 'O');
    assert.equal(result.board[19][5], 'O');
});

test('UT-021 - Hard drop immediately settles the piece', () => {
    const game = playingGame('T');

    const result = hardDrop(game, random);

    assert.equal(occupiedCount(result.board), 4);
    assert.equal(result.activePiece.type, game.nextPiece);
    assert.equal(result.activePiece.y, 0);
});

test('UT-022 - Hard drop awards two points per descended row', () => {
    const game = playingGame('O', 4, 0);

    const result = hardDrop(game, random);

    assert.equal(result.score, 36);
});

// --------------------------------------------------
// Ghost piece
// --------------------------------------------------

test('UT-023 - Ghost prediction matches hard-drop destination', () => {
    const game = playingGame('T', 3);

    game.board[15][4] = 'I';

    const ghost = getGhostPosition(game);
    const destination = getCells(ghost);

    const result = hardDrop(game, random);

    for (const { x, y } of destination) {
        assert.equal(result.board[y][x], 'T');
    }

    assert.equal(result.board[15][4], 'I');
});

test('UT-024 - Ghost calculation does not modify game state', () => {
    const game = freezeDeep(playingGame());
    const original = structuredClone(game);

    getGhostPosition(game);

    assert.deepEqual(game, original);
});

// --------------------------------------------------
// Line elimination
// --------------------------------------------------

test('UT-025 - Single completed line is eliminated', () => {
    const board = createBoard();

    board[19] = completeRow();

    const result = clearLines(board);

    assert.equal(result.cleared, 1);
    assert.equal(occupiedCount(result.board), 0);

    // Original board remains unchanged.
    assert.equal(occupiedCount(board), 10);
});

test('UT-026 - Adjacent completed lines are eliminated', () => {
    const board = createBoard();

    board[18] = completeRow();
    board[19] = completeRow();

    const result = clearLines(board);

    assert.equal(result.cleared, 2);
    assert.equal(occupiedCount(result.board), 0);
});

test('UT-027 - Non-adjacent completed lines are eliminated', () => {
    const board = createBoard();

    board[16] = completeRow();
    board[19] = completeRow();

    board[17][0] = 'T';

    const result = clearLines(board);

    assert.equal(result.cleared, 2);
    assert.equal(occupiedCount(result.board), 1);
    assert.equal(result.board[18][0], 'T');
});

test('UT-028 - Remaining rows descend correctly', () => {
    const board = createBoard();

    board[17][2] = 'T';
    board[18][3] = 'J';
    board[19] = completeRow();

    const result = clearLines(board);

    assert.equal(result.board[18][2], 'T');
    assert.equal(result.board[19][3], 'J');
    assert.equal(result.board[17][2], null);
});

test('UT-029 - Board dimensions remain constant after clearing', () => {
    const board = createBoard();

    for (let y = 16; y < 20; y++) {
        board[y] = completeRow();
    }

    const result = clearLines(board);

    assert.equal(result.cleared, 4);
    assert.equal(result.board.length, ROWS);

    for (const row of result.board) {
        assert.equal(row.length, COLS);
    }
});

// --------------------------------------------------
// Scoring
// --------------------------------------------------

test('UT-030 - Single-line scoring is correct', () => {
    assert.equal(calculateScore(1, 1), 100);
    assert.equal(calculateScore(1, 3), 300);
});

test('UT-031 - Double-line scoring is correct', () => {
    assert.equal(calculateScore(2, 1), 300);
    assert.equal(calculateScore(2, 3), 900);
});

test('UT-032 - Triple-line scoring is correct', () => {
    assert.equal(calculateScore(3, 1), 500);
    assert.equal(calculateScore(3, 3), 1500);
});

test('UT-033 - Four-line scoring is correct', () => {
    assert.equal(calculateScore(4, 1), 800);
    assert.equal(calculateScore(4, 3), 2400);
});

// --------------------------------------------------
// Progressive difficulty
// --------------------------------------------------

test('UT-034 - Level increases after every ten lines', () => {
    for (const previousLines of [9, 19, 29]) {
        const game = playingGame('I', 6, 18);

        game.lines = previousLines;
        game.level = 1 + Math.floor(previousLines / 10);

        for (let x = 0; x < 6; x++) {
            game.board[19][x] = 'J';
        }

        const result = lockPiece(game, random);

        assert.equal(result.lines, previousLines + 1);
        assert.equal(result.level, game.level + 1);
        assert.equal(result.score, 100 * game.level);
        assert.equal(occupiedCount(result.board), 0);
    }
});

test('UT-035 - Gravity interval decreases as level increases', () => {
    assert.equal(getDropInterval(1), 1000);
    assert.equal(getDropInterval(2), 850);

    for (let level = 1; level < 15; level++) {
        assert.ok(
            getDropInterval(level + 1) <
            getDropInterval(level)
        );
    }
});

test('UT-036 - Gravity interval respects minimum limit', () => {
    assert.equal(getDropInterval(100), 80);

    for (let level = 1; level <= 100; level++) {
        assert.ok(getDropInterval(level) >= 80);
    }
});

// --------------------------------------------------
// Next piece and Game Over
// --------------------------------------------------

test('UT-037 - Next piece becomes the next active piece', () => {
    const game = startGame(createGame(), random);

    const expected = game.nextPiece;

    const result = hardDrop(game, random);

    assert.equal(result.activePiece.type, expected);
    assert.ok(TYPES.includes(result.nextPiece));
});

test('UT-038 - Spawn collision triggers Game Over', () => {
    const game = createGame();

    game.nextPiece = 'O';
    game.board[0][4] = 'I';

    const result = spawnPiece(game, random);

    assert.equal(result.status, 'gameover');
    assert.equal(result.activePiece, null);
    assert.equal(result.board[0][4], 'I');
});

// --------------------------------------------------
// Game state transitions
// --------------------------------------------------

test('UT-039 - Gameplay operations do not modify paused game', () => {
    const game = freezeDeep(
        pauseGame(playingGame())
    );

    assert.equal(game.status, 'paused');

    assert.strictEqual(movePiece(game, -1), game);
    assert.strictEqual(movePiece(game, 1), game);
    assert.strictEqual(rotatePiece(game, 1), game);
    assert.strictEqual(rotatePiece(game, -1), game);
    assert.strictEqual(tick(game, random), game);
    assert.strictEqual(softDrop(game, random), game);
    assert.strictEqual(hardDrop(game, random), game);
    assert.strictEqual(lockPiece(game, random), game);

    const resumed = resumeGame(game);

    assert.equal(resumed.status, 'playing');
    assert.deepEqual(resumed.board, game.board);
    assert.deepEqual(resumed.activePiece, game.activePiece);
});

test('UT-040 - Gameplay operations do not modify terminated game', () => {
    const game = freezeDeep({
        ...playingGame(),
        activePiece: null,
        status: 'gameover'
    });

    assert.strictEqual(movePiece(game, 1), game);
    assert.strictEqual(rotatePiece(game, 1), game);
    assert.strictEqual(tick(game, random), game);
    assert.strictEqual(softDrop(game, random), game);
    assert.strictEqual(hardDrop(game, random), game);
    assert.strictEqual(lockPiece(game, random), game);
    assert.strictEqual(pauseGame(game), game);
    assert.strictEqual(resumeGame(game), game);
    assert.strictEqual(startGame(game, random), game);
});

test('UT-041 - Restart resets all gameplay counters and state', () => {
    const previous = playingGame();

    previous.board[19][0] = 'I';
    previous.score = 5000;
    previous.lines = 30;
    previous.level = 4;
    previous.status = 'gameover';

    const result = restartGame(random);

    assert.equal(result.status, 'playing');
    assert.equal(result.score, 0);
    assert.equal(result.lines, 0);
    assert.equal(result.level, 1);
    assert.equal(occupiedCount(result.board), 0);

    assert.ok(TYPES.includes(result.activePiece.type));
    assert.ok(TYPES.includes(result.nextPiece));

    assert.notStrictEqual(result.board, previous.board);

    assert.deepEqual(
        result,
        startGame(createGame(), random)
    );
});

test('UT-042 - Identical inputs produce identical results', () => {
    function executeSequence() {
        let game = startGame(
            freezeDeep(createGame()),
            random
        );

        game = movePiece(freezeDeep(game), -1);
        game = rotatePiece(freezeDeep(game), 1);
        game = softDrop(freezeDeep(game), random);
        game = tick(freezeDeep(game), random);
        game = hardDrop(freezeDeep(game), random);
        game = movePiece(freezeDeep(game), 1);
        game = rotatePiece(freezeDeep(game), -1);
        game = hardDrop(freezeDeep(game), random);
        game = pauseGame(freezeDeep(game));
        game = resumeGame(freezeDeep(game));

        return game;
    }

    assert.deepEqual(
        executeSequence(),
        executeSequence()
    );
});