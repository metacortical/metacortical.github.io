export const COLS = 10;
export const ROWS = 20;

export const TETROMINOES = {
    I: [
        [[0, 1], [1, 1], [2, 1], [3, 1]],
        [[2, 0], [2, 1], [2, 2], [2, 3]],
        [[0, 2], [1, 2], [2, 2], [3, 2]],
        [[1, 0], [1, 1], [1, 2], [1, 3]]
    ],

    O: [
        [[0, 0], [1, 0], [0, 1], [1, 1]],
        [[0, 0], [1, 0], [0, 1], [1, 1]],
        [[0, 0], [1, 0], [0, 1], [1, 1]],
        [[0, 0], [1, 0], [0, 1], [1, 1]]
    ],

    T: [
        [[1, 0], [0, 1], [1, 1], [2, 1]],
        [[1, 0], [1, 1], [2, 1], [1, 2]],
        [[0, 1], [1, 1], [2, 1], [1, 2]],
        [[1, 0], [0, 1], [1, 1], [1, 2]]
    ],

    S: [
        [[1, 0], [2, 0], [0, 1], [1, 1]],
        [[1, 0], [1, 1], [2, 1], [2, 2]],
        [[1, 1], [2, 1], [0, 2], [1, 2]],
        [[0, 0], [0, 1], [1, 1], [1, 2]]
    ],

    Z: [
        [[0, 0], [1, 0], [1, 1], [2, 1]],
        [[2, 0], [1, 1], [2, 1], [1, 2]],
        [[0, 1], [1, 1], [1, 2], [2, 2]],
        [[1, 0], [0, 1], [1, 1], [0, 2]]
    ],

    J: [
        [[0, 0], [0, 1], [1, 1], [2, 1]],
        [[1, 0], [2, 0], [1, 1], [1, 2]],
        [[0, 1], [1, 1], [2, 1], [2, 2]],
        [[1, 0], [1, 1], [0, 2], [1, 2]]
    ],

    L: [
        [[2, 0], [0, 1], [1, 1], [2, 1]],
        [[1, 0], [1, 1], [1, 2], [2, 2]],
        [[0, 1], [1, 1], [2, 1], [0, 2]],
        [[0, 0], [1, 0], [1, 1], [1, 2]]
    ]
};

const WALL_KICKS = [0, -1, 1, -2, 2];
const LINE_POINTS = [0, 100, 300, 500, 800];

export function createBoard() {
    return Array.from(
        { length: ROWS },
        () => Array(COLS).fill(null)
    );
}

export function createGame() {
    return {
        board: createBoard(),
        activePiece: null,
        nextPiece: null,
        bag: [],
        score: 0,
        lines: 0,
        level: 1,
        status: 'ready'
    };
}

export function shuffleBag(random = Math.random) {
    const bag = Object.keys(TETROMINOES);

    for (let i = bag.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));

        [bag[i], bag[j]] = [bag[j], bag[i]];
    }

    return bag;
}

function takePiece(bag, random) {
    const available = bag.length
        ? [...bag]
        : shuffleBag(random);

    return {
        type: available.shift(),
        bag: available
    };
}

export function getCells(piece) {
    if (!piece) return [];

    const geometry =
        TETROMINOES[piece.type]?.[piece.rotation];

    if (!geometry) return [];

    return geometry.map(([x, y]) => ({
        x: piece.x + x,
        y: piece.y + y
    }));
}

export function canPlace(board, piece) {
    const cells = getCells(piece);

    return cells.length === 4 && cells.every(
        ({ x, y }) =>
            x >= 0 &&
            x < COLS &&
            y >= 0 &&
            y < ROWS &&
            board[y][x] === null
    );
}

export function spawnPiece(
    game,
    random = Math.random
) {
    let type = game.nextPiece;
    let bag = game.bag;

    if (!type) {
        const first = takePiece(bag, random);

        type = first.type;
        bag = first.bag;
    }

    const next = takePiece(bag, random);

    const piece = {
        type,
        rotation: 0,
        x: type === 'O' ? 4 : 3,
        y: 0
    };

    const valid = canPlace(game.board, piece);

    return {
        ...game,
        activePiece: valid ? piece : null,
        nextPiece: next.type,
        bag: next.bag,
        status: valid ? 'playing' : 'gameover'
    };
}

export function startGame(
    game,
    random = Math.random
) {
    if (game.status !== 'ready') {
        return game;
    }

    return spawnPiece(game, random);
}

export function pauseGame(game) {
    return game.status === 'playing'
        ? { ...game, status: 'paused' }
        : game;
}

export function resumeGame(game) {
    return game.status === 'paused'
        ? { ...game, status: 'playing' }
        : game;
}

export function restartGame(
    random = Math.random
) {
    return startGame(createGame(), random);
}

export function movePiece(game, direction) {
    if (
        game.status !== 'playing' ||
        !game.activePiece ||
        ![-1, 1].includes(direction)
    ) {
        return game;
    }

    const piece = {
        ...game.activePiece,
        x: game.activePiece.x + direction
    };

    return canPlace(game.board, piece)
        ? { ...game, activePiece: piece }
        : game;
}

export function rotatePiece(game, direction = 1) {
    if (
        game.status !== 'playing' ||
        !game.activePiece ||
        ![-1, 1].includes(direction)
    ) {
        return game;
    }

    if (game.activePiece.type === 'O') {
        return game;
    }

    const rotation = (
        game.activePiece.rotation + direction + 4
    ) % 4;

    for (const offset of WALL_KICKS) {
        const piece = {
            ...game.activePiece,
            rotation,
            x: game.activePiece.x + offset
        };

        if (canPlace(game.board, piece)) {
            return {
                ...game,
                activePiece: piece
            };
        }
    }

    return game;
}

export function clearLines(board) {
    const remaining = board
        .filter(row => row.some(cell => cell === null))
        .map(row => [...row]);

    const cleared = ROWS - remaining.length;

    const emptyRows = Array.from(
        { length: cleared },
        () => Array(COLS).fill(null)
    );

    return {
        board: [...emptyRows, ...remaining],
        cleared
    };
}

export function calculateScore(lines, level) {
    return (LINE_POINTS[lines] ?? 0) * level;
}

export function getDropInterval(level) {
    return Math.max(
        80,
        Math.round(
            1000 * Math.pow(0.85, level - 1)
        )
    );
}

export function getGhostPosition(game) {
    if (!game.activePiece) return null;

    const piece = { ...game.activePiece };

    while (
        canPlace(game.board, {
            ...piece,
            y: piece.y + 1
        })
    ) {
        piece.y++;
    }

    return piece;
}

export function lockPiece(
    game,
    random = Math.random
) {
    if (
        game.status !== 'playing' ||
        !game.activePiece ||
        !canPlace(game.board, game.activePiece)
    ) {
        return game;
    }

    const board = game.board.map(
        row => [...row]
    );

    for (const { x, y } of getCells(game.activePiece)) {
        board[y][x] = game.activePiece.type;
    }

    const result = clearLines(board);

    const lines = game.lines + result.cleared;

    const score = game.score + calculateScore(
        result.cleared,
        game.level
    );

    return spawnPiece({
        ...game,
        board: result.board,
        activePiece: null,
        score,
        lines,
        level: 1 + Math.floor(lines / 10)
    }, random);
}

function descend(game, points, random) {
    if (
        game.status !== 'playing' ||
        !game.activePiece
    ) {
        return game;
    }

    const piece = {
        ...game.activePiece,
        y: game.activePiece.y + 1
    };

    if (canPlace(game.board, piece)) {
        return {
            ...game,
            activePiece: piece,
            score: game.score + points
        };
    }

    return lockPiece(game, random);
}

export function tick(
    game,
    random = Math.random
) {
    return descend(game, 0, random);
}

export function softDrop(
    game,
    random = Math.random
) {
    return descend(game, 1, random);
}

export function hardDrop(
    game,
    random = Math.random
) {
    if (
        game.status !== 'playing' ||
        !game.activePiece
    ) {
        return game;
    }

    const piece = getGhostPosition(game);

    const distance = piece.y - game.activePiece.y;

    return lockPiece({
        ...game,
        activePiece: piece,
        score: game.score + distance * 2
    }, random);
}