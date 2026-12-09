export const WIDTH = 320;
export const HEIGHT = 288;
export const ROW_HEIGHT = 24;
export const HOP = 20;
export const FROG_RADIUS = 7;
export const TIME_LIMIT = 30;
export const HOME_CENTERS = [40, 100, 160, 220, 280];
export const HOME_HALF_WIDTH = 14;

// Positive speed moves right; negative speed moves left.
export const LANES = [
    { row: 1, kind: 'log',    speed: 32,  width: 76, offset: 20 },
    { row: 2, kind: 'turtle', speed: -38, width: 72, offset: 66 },
    { row: 3, kind: 'log',    speed: 48,  width: 80, offset: 10 },
    { row: 4, kind: 'turtle', speed: -30, width: 72, offset: 48 },
    { row: 5, kind: 'log',    speed: 26,  width: 76, offset: 35 },
{ row: 7, kind: 'car',    speed: -32, width: 38, offset: 20, color: '#ff5555' },
{ row: 8, kind: 'truck',  speed: 21,  width: 56, offset: 64, color: '#ffff55' },
{ row: 9, kind: 'car',    speed: -39, width: 30, offset: 40, color: '#ff55ff' },
{ row: 10, kind: 'car',   speed: 26,  width: 40, offset: 5, color: '#55ffff' }
];

const PERIOD = 400;
const SPACING = 100;
const START_ROW = 11;
const START_X = WIDTH / 2;

function modulo(value, period) {
    return ((value % period) + period) % period;
}

export function createGame() {
    return {
        status: 'ready', score: 0, lives: 3, level: 1,
        elapsed: 0, remaining: TIME_LIMIT, bonusAwarded: false,
        homes: HOME_CENTERS.map(() => false),
        frog: { x: START_X, row: START_ROW },
        furthestRow: START_ROW, message: 'READY'
    };
}

function laneSpeed(game, lane) {
    return lane.speed * Math.min(2.5, 1 + (game.level - 1) * 0.12);
}

export function laneObjects(game, lane) {
    return Array.from({ length: PERIOD / SPACING }, (_, i) => ({
        x: modulo(lane.offset + i * SPACING +
            game.elapsed * laneSpeed(game, lane), PERIOD) - lane.width,
        width: lane.width
    }));
}

function addScore(game, points) {
    game.score += points;
    if (!game.bonusAwarded && game.score >= 20000) {
        game.bonusAwarded = true;
        game.lives += 1;
    }
}

function resetFrog(game) {
    game.frog = { x: START_X, row: START_ROW };
    game.furthestRow = START_ROW;
    game.remaining = TIME_LIMIT;
}

function loseLife(game, reason) {
    game.lives -= 1;
    resetFrog(game);
    game.message = reason;
    if (game.lives === 0) game.status = 'gameover';
}

function supportingObject(game, lane) {
    return laneObjects(game, lane).find(object =>
        game.frog.x - FROG_RADIUS >= object.x &&
        game.frog.x + FROG_RADIUS <= object.x + object.width
    );
}

function checkPosition(game) {
    const { x, row } = game.frog;
    if (x - FROG_RADIUS < 0 || x + FROG_RADIUS > WIDTH) {
        loseLife(game, 'SWEPT OFF SCREEN');
        return false;
    }
    if (row === 0) {
        const home = HOME_CENTERS.findIndex(center =>
            Math.abs(x - center) + FROG_RADIUS <= HOME_HALF_WIDTH
        );
        if (home === -1 || game.homes[home]) {
            loseLife(game, 'INVALID OR OCCUPIED HOME');
            return false;
        }
        game.homes[home] = true;
        addScore(game, 50 + Math.floor(game.remaining * 2) * 10);
        game.message = 'FROG HOME!';
        if (game.homes.every(Boolean)) {
            addScore(game, 1000);
            game.level += 1;
            game.homes.fill(false);
            game.elapsed = 0;
            game.message = 'NEXT LEVEL!';
        }
        resetFrog(game);
        return false;
    }
    const lane = LANES.find(item => item.row === row);
    if (!lane) return true;
    if (lane.kind === 'log' || lane.kind === 'turtle') {
        if (!supportingObject(game, lane)) {
            loseLife(game, 'FELL INTO WATER');
            return false;
        }
    } else if (laneObjects(game, lane).some(object =>
        x + FROG_RADIUS > object.x &&
        x - FROG_RADIUS < object.x + object.width
    )) {
        loseLife(game, 'HIT BY TRAFFIC');
        return false;
    }
    return true;
}

export function moveFrog(game, direction) {
    if (game.status !== 'running') return;
    const offsets = {
        up: [0, -1], down: [0, 1], left: [-HOP, 0], right: [HOP, 0]
    };
    if (!Object.hasOwn(offsets, direction)) return;
    const [dx, dr] = offsets[direction];
    const x = game.frog.x + dx;
    const row = game.frog.row + dr;
    if (row < 0 || row > START_ROW ||
        x - FROG_RADIUS < 0 || x + FROG_RADIUS > WIDTH) return;
    game.frog = { x, row };
    game.message = 'GAME IN PROGRESS';
    // Count each newly reached forward row only once per frog attempt.
    if (row < game.furthestRow) {
        game.furthestRow = row;
        addScore(game, 10);
    }
    checkPosition(game);
}

// Called by the view with small, fixed simulation steps (seconds).
export function updateGame(game, dt) {
    if (game.status !== 'running' || !Number.isFinite(dt) || dt <= 0) return;
    game.remaining = Math.max(0, game.remaining - dt);
    if (game.remaining <= 0) {
        loseLife(game, 'TIME EXPIRED');
        return;
    }
    const lane = LANES.find(item => item.row === game.frog.row);
    if (lane && (lane.kind === 'log' || lane.kind === 'turtle')) {
        if (!supportingObject(game, lane)) {
            loseLife(game, 'FELL INTO WATER');
            return;
        }
        game.frog.x += laneSpeed(game, lane) * dt;
    }
    game.elapsed += dt;
    checkPosition(game);
}
