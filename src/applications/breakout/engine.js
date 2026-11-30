export const CONFIG = {
    WIDTH: 420,
    HEIGHT: 500,

    BRICK_ROWS: 8,
    BRICK_COLUMNS: 14,
    BRICK_HEIGHT: 12,
    BRICK_GAP: 3,
    BRICK_TOP: 36,
    BRICK_SIDE_MARGIN: 10,

    PADDLE_WIDTH: 80,
    PADDLE_REDUCED_WIDTH: 40,
    PADDLE_HEIGHT: 10,
    PADDLE_SPEED: 420,
    PADDLE_Y: 465,

    BALL_RADIUS: 4,
    BALL_INITIAL_SPEED: 220,
    BALL_MAX_SPEED: 480,

    INITIAL_LIVES: 3,
    MAX_BOARDS: 2,

    FIXED_TIMESTEP: 1 / 240
};

const BRICK_TYPES = [
    { color: '#EF4444', points: 7 },
    { color: '#F97316', points: 5 },
    { color: '#22C55E', points: 3 },
    { color: '#EAB308', points: 1 }
];

const ACCELERATION = 1.2;
const MIN_VERTICAL_RATIO = 0.25;
const MAX_REFLECTION_ANGLE = Math.PI / 3;
const SEPARATION = 0.01;

function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
}

export function createBricks() {
    const bricks = [];

    const width = (
        CONFIG.WIDTH -
        CONFIG.BRICK_SIDE_MARGIN * 2 -
        CONFIG.BRICK_GAP * (CONFIG.BRICK_COLUMNS - 1)
    ) / CONFIG.BRICK_COLUMNS;

    for (let row = 0; row < CONFIG.BRICK_ROWS; row++) {
        const type = BRICK_TYPES[Math.floor(row / 2)];

        for (
            let column = 0;
            column < CONFIG.BRICK_COLUMNS;
            column++
        ) {
            bricks.push({
                id: row * CONFIG.BRICK_COLUMNS + column,
                row,
                column,

                x: CONFIG.BRICK_SIDE_MARGIN +
                    column * (width + CONFIG.BRICK_GAP),

                y: CONFIG.BRICK_TOP +
                    row * (
                        CONFIG.BRICK_HEIGHT +
                        CONFIG.BRICK_GAP
                    ),

                width,
                height: CONFIG.BRICK_HEIGHT,
                color: type.color,
                points: type.points,
                destroyed: false
            });
        }
    }

    return bricks;
}

export function createGame() {
    const state = {
        status: 'ready',
        previousStatus: null,

        score: 0,
        lives: CONFIG.INITIAL_LIVES,
        board: 1,

        paddle: {
            x: 0,
            y: CONFIG.PADDLE_Y,
            width: CONFIG.PADDLE_WIDTH,
            height: CONFIG.PADDLE_HEIGHT
        },

        ball: {
            x: 0,
            y: 0,
            vx: 0,
            vy: 0,
            radius: CONFIG.BALL_RADIUS,
            speed: CONFIG.BALL_INITIAL_SPEED
        },

        bricks: createBricks(),

        paddleHits: 0,

        milestones: {
            fourHits: false,
            twelveHits: false,
            orange: false,
            red: false
        },

        redBrickDestroyed: false,
        paddleReduced: false
    };

    resetServe(state);

    state.status = 'ready';

    return state;
}

function attachBall(state) {
    state.ball.x =
        state.paddle.x + state.paddle.width / 2;

    state.ball.y =
        state.paddle.y - state.ball.radius;
}

function resetServe(state) {
    const { paddle, ball } = state;

    paddle.width = CONFIG.PADDLE_WIDTH;

    paddle.x =
        (CONFIG.WIDTH - paddle.width) / 2;

    ball.vx = 0;
    ball.vy = 0;
    ball.speed = CONFIG.BALL_INITIAL_SPEED;

    state.paddleHits = 0;

    state.milestones = {
        fourHits: false,
        twelveHits: false,
        orange: false,
        red: false
    };

    state.redBrickDestroyed = false;
    state.paddleReduced = false;

    state.previousStatus = null;
    state.status = 'serving';

    attachBall(state);
}

export function startGame(state) {
    if (state.status === 'ready') {
        state.status = 'serving';
    }

    return state;
}

export function launchBall(state) {
    if (state.status !== 'serving') {
        return state;
    }

    const angle = Math.PI / 6;

    state.ball.vx =
        Math.sin(angle) * state.ball.speed;

    state.ball.vy =
        -Math.cos(angle) * state.ball.speed;

    state.status = 'playing';

    return state;
}

export function pauseGame(state) {
    if (
        state.status === 'playing' ||
        state.status === 'serving'
    ) {
        state.previousStatus = state.status;
        state.status = 'paused';
    }

    return state;
}

export function resumeGame(state) {
    if (state.status === 'paused') {
        state.status = state.previousStatus;
        state.previousStatus = null;
    }

    return state;
}

export function restartGame() {
    return createGame();
}

function paddleCanMove(state) {
    return (
        state.status === 'serving' ||
        state.status === 'playing'
    );
}

export function setPaddlePosition(state, x) {
    if (!paddleCanMove(state)) {
        return state;
    }

    const { paddle } = state;

    paddle.x = clamp(
        x - paddle.width / 2,
        0,
        CONFIG.WIDTH - paddle.width
    );

    if (state.status === 'serving') {
        attachBall(state);
    }

    return state;
}

export function movePaddle(state, direction, dt) {
    if (!paddleCanMove(state)) {
        return state;
    }

    return setPaddlePosition(
        state,
        state.paddle.x +
        state.paddle.width / 2 +
        clamp(direction, -1, 1) *
        CONFIG.PADDLE_SPEED * dt
    );
}

function normalizeVelocity(ball) {
    const magnitude = Math.hypot(
        ball.vx,
        ball.vy
    );

    if (magnitude === 0) {
        ball.vy = -ball.speed;
        return;
    }

    ball.vx =
        ball.vx / magnitude * ball.speed;

    ball.vy =
        ball.vy / magnitude * ball.speed;

    const minimumVertical =
        ball.speed * MIN_VERTICAL_RATIO;

    if (Math.abs(ball.vy) < minimumVertical) {
        const verticalDirection =
            ball.vy < 0 ? -1 : 1;

        const horizontalDirection =
            ball.vx < 0 ? -1 : 1;

        ball.vy =
            verticalDirection * minimumVertical;

        ball.vx =
            horizontalDirection *
            Math.sqrt(
                ball.speed ** 2 -
                ball.vy ** 2
            );
    }
}

function accelerateBall(state, milestone) {
    if (state.milestones[milestone]) {
        return;
    }

    state.milestones[milestone] = true;

    state.ball.speed = Math.min(
        CONFIG.BALL_MAX_SPEED,
        state.ball.speed * ACCELERATION
    );

    normalizeVelocity(state.ball);
}

function reducePaddle(state) {
    if (state.paddleReduced) {
        return;
    }

    const { paddle } = state;

    const center =
        paddle.x + paddle.width / 2;

    paddle.width = CONFIG.PADDLE_REDUCED_WIDTH;

    paddle.x = clamp(
        center - paddle.width / 2,
        0,
        CONFIG.WIDTH - paddle.width
    );

    state.paddleReduced = true;
}

function resolveWalls(state) {
    const { ball } = state;

    if (ball.x < ball.radius) {
        ball.x = ball.radius;
        ball.vx = Math.abs(ball.vx);
    }

    if (ball.x > CONFIG.WIDTH - ball.radius) {
        ball.x = CONFIG.WIDTH - ball.radius;
        ball.vx = -Math.abs(ball.vx);
    }

    if (ball.y < ball.radius) {
        ball.y = ball.radius;

        if (ball.vy < 0) {
            ball.vy = Math.abs(ball.vy);

            if (state.redBrickDestroyed) {
                reducePaddle(state);
            }
        }
    }
}

function circleRectangleContact(ball, rectangle) {
    const nearestX = clamp(
        ball.x,
        rectangle.x,
        rectangle.x + rectangle.width
    );

    const nearestY = clamp(
        ball.y,
        rectangle.y,
        rectangle.y + rectangle.height
    );

    const dx = ball.x - nearestX;
    const dy = ball.y - nearestY;

    const distanceSquared = dx * dx + dy * dy;

    if (distanceSquared > ball.radius ** 2) {
        return null;
    }

    if (distanceSquared > 0) {
        const distance = Math.sqrt(distanceSquared);

        return {
            nx: dx / distance,
            ny: dy / distance,
            depth: ball.radius - distance
        };
    }

    // The ball center is inside the rectangle.
    // Resolve against the nearest face.

    const faces = [
        {
            nx: -1,
            ny: 0,
            distance: ball.x - rectangle.x
        },
        {
            nx: 1,
            ny: 0,
            distance:
                rectangle.x +
                rectangle.width -
                ball.x
        },
        {
            nx: 0,
            ny: -1,
            distance: ball.y - rectangle.y
        },
        {
            nx: 0,
            ny: 1,
            distance:
                rectangle.y +
                rectangle.height -
                ball.y
        }
    ];

    const face = faces.reduce(
        (nearest, current) =>
            current.distance < nearest.distance
                ? current
                : nearest
    );

    return {
        nx: face.nx,
        ny: face.ny,
        depth: ball.radius + face.distance
    };
}

function resolvePaddle(state) {
    const { ball, paddle } = state;

    if (ball.vy <= 0 || ball.y >= paddle.y) {
        return;
    }

    const contact =
        circleRectangleContact(ball, paddle);

    if (!contact) {
        return;
    }

    const center =
        paddle.x + paddle.width / 2;

    const offset = clamp(
        (ball.x - center) / (paddle.width / 2),
        -1,
        1
    );

    const angle =
        offset * MAX_REFLECTION_ANGLE;

    ball.y =
        paddle.y -
        ball.radius -
        SEPARATION;

    ball.vx =
        Math.sin(angle) * ball.speed;

    ball.vy =
        -Math.cos(angle) * ball.speed;

    state.paddleHits++;

    if (state.paddleHits === 4) {
        accelerateBall(state, 'fourHits');
    }

    if (state.paddleHits === 12) {
        accelerateBall(state, 'twelveHits');
    }
}

function resolveBricks(state) {
    const { ball } = state;

    for (const brick of state.bricks) {
        if (brick.destroyed) {
            continue;
        }

        const contact =
            circleRectangleContact(ball, brick);

        if (!contact) {
            continue;
        }

        const { nx, ny, depth } = contact;

        const projection =
            ball.vx * nx + ball.vy * ny;

        if (projection >= 0) {
            continue;
        }

        // Separate the ball from the brick.

        ball.x +=
            nx * (depth + SEPARATION);

        ball.y +=
            ny * (depth + SEPARATION);

        // Reflect velocity along the contact normal.

        ball.vx -= 2 * projection * nx;
        ball.vy -= 2 * projection * ny;

        normalizeVelocity(ball);

        brick.destroyed = true;
        state.score += brick.points;

        if (brick.points === 5) {
            accelerateBall(state, 'orange');
        }

        if (brick.points === 7) {
            state.redBrickDestroyed = true;
            accelerateBall(state, 'red');
        }

        // Resolve one brick collision per physics step.

        return true;
    }

    return false;
}

function stopBall(state) {
    state.ball.vx = 0;
    state.ball.vy = 0;
}

function loseLife(state) {
    state.lives--;

    if (state.lives <= 0) {
        state.lives = 0;
        state.status = 'gameOver';

        stopBall(state);

        return;
    }

    resetServe(state);
}

function advanceBoard(state) {
    if (state.board >= CONFIG.MAX_BOARDS) {
        state.status = 'won';

        stopBall(state);

        return;
    }

    state.board++;
    state.bricks = createBricks();

    resetServe(state);
}

export function step(state, dt) {
    if (state.status !== 'playing') {
        return state;
    }

    const { ball } = state;

    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;

    resolveWalls(state);
    resolvePaddle(state);

    const brickDestroyed =
        resolveBricks(state);

    if (
        brickDestroyed &&
        state.bricks.every(brick => brick.destroyed)
    ) {
        advanceBoard(state);

        return state;
    }

    if (ball.y - ball.radius >= CONFIG.HEIGHT) {
        loseLife(state);
    }

    return state;
}