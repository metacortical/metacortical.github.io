export const WIDTH = 320;
export const HEIGHT = 240;

const PLAYER_SPEED = 115;
const PLAYER_Y = 218;
const FIRE_INTERVAL = 0.25;

function clamp(value, minimum, maximum) {
    return Math.max(minimum, Math.min(maximum, value));
}

function overlaps(a, b) {
    return (
        a.x < b.x + b.w &&
        a.x + a.w > b.x &&
        a.y < b.y + b.h &&
        a.y + a.h > b.y
    );
}

function createPlayer() {
    return {
        x: (WIDTH - 18) / 2,
        y: PLAYER_Y,
        w: 18,
        h: 8
    };
}

function createInvaders(wave) {
    const invaders = [];
    const offset = Math.min((wave - 1) * 5, 30);

    for (let row = 0; row < 5; row++) {
        for (let column = 0; column < 11; column++) {
            invaders.push({
                x: 37 + column * 23,
                y: 28 + row * 15 + offset,
                w: 16,
                h: 10,
                row,
                column,
                points:
                    row === 0
                        ? 30
                        : row <= 2
                            ? 20
                            : 10
            });
        }
    }

    return invaders;
}

function createBunkers() {
    const bunkers = [];

    const pattern = [
        '011111110',
        '111111111',
        '111111111',
        '111000111',
        '110000011'
    ];

    for (let bunker = 0; bunker < 4; bunker++) {
        const originX = 25 + bunker * 78;

        for (let row = 0; row < pattern.length; row++) {
            for (let column = 0; column < 9; column++) {
                if (pattern[row][column] !== '1') {
                    continue;
                }

                bunkers.push({
                    x: originX + column * 4,
                    y: 183 + row * 4,
                    w: 4,
                    h: 4
                });
            }
        }
    }

    return bunkers;
}

export function createGame() {
    return {
        status: 'ready',
        score: 0,
        lives: 3,
        wave: 1,
        elapsed: 0,

        player: createPlayer(),
        invaders: createInvaders(1),
        bunkers: createBunkers(),

        playerShots: [],
        enemyShots: [],

        direction: 1,
        fireCooldown: 0,
        enemyFireCooldown: 1,
        invulnerability: 0,

        bonusShip: null,
        bonusDelay: 12
    };
}

function beginNextWave(game) {
    game.wave++;

    game.player = createPlayer();
    game.invaders = createInvaders(game.wave);
    game.bunkers = createBunkers();

    game.playerShots = [];
    game.enemyShots = [];

    game.direction = 1;
    game.fireCooldown = 0;
    game.enemyFireCooldown = 1;
    game.invulnerability = 0.75;

    game.bonusShip = null;
    game.bonusDelay = 12;
}

export function movePlayer(game, distance) {
    if (game.status !== 'running') return;

    game.player.x = clamp(
        game.player.x + distance,
        3,
        WIDTH - game.player.w - 3
    );
}

export function firePlayer(game) {
    if (
        game.status !== 'running' ||
        game.fireCooldown > 0 ||
        game.playerShots.length >= 2
    ) {
        return;
    }

    game.playerShots.push({
        x: game.player.x + game.player.w / 2 - 1,
        y: game.player.y - 6,
        w: 2,
        h: 6
    });

    game.fireCooldown = FIRE_INTERVAL;
}

function fireEnemy(game) {
    const bottomInvaders = new Map();

    for (const invader of game.invaders) {
        const previous = bottomInvaders.get(
            invader.column
        );

        if (!previous || invader.y > previous.y) {
            bottomInvaders.set(
                invader.column,
                invader
            );
        }
    }

    const candidates = [...bottomInvaders.values()];

    if (!candidates.length) return;

    const shooter = candidates[
        Math.floor(Math.random() * candidates.length)
    ];

    game.enemyShots.push({
        x: shooter.x + shooter.w / 2 - 1,
        y: shooter.y + shooter.h,
        w: 2,
        h: 5
    });
}

function updateFormation(game, dt) {
    if (!game.invaders.length) return;

    const destroyedRatio =
        1 - game.invaders.length / 55;

    const speed = Math.min(
        125,
        18 +
        destroyedRatio * 65 +
        (game.wave - 1) * 6
    );

    const movement =
        speed * dt * game.direction;

    const left = Math.min(
        ...game.invaders.map(invader => invader.x)
    );

    const right = Math.max(
        ...game.invaders.map(
            invader => invader.x + invader.w
        )
    );

    if (
        left + movement < 4 ||
        right + movement > WIDTH - 4
    ) {
        game.direction *= -1;

        for (const invader of game.invaders) {
            invader.y += 7;
        }
    } else {
        for (const invader of game.invaders) {
            invader.x += movement;
        }
    }

    game.bunkers = game.bunkers.filter(
        block => !game.invaders.some(
            invader => overlaps(invader, block)
        )
    );

    if (
        game.invaders.some(
            invader =>
                invader.y + invader.h >= PLAYER_Y
        )
    ) {
        game.status = 'game-over';
    }
}

function destroyBunkerBlock(game, projectile) {
    const index = game.bunkers.findIndex(
        block => overlaps(block, projectile)
    );

    if (index === -1) return false;

    game.bunkers.splice(index, 1);

    return true;
}

function updatePlayerShots(game, dt) {
    game.playerShots = game.playerShots.filter(
        projectile => {
            projectile.y -= 190 * dt;

            if (
                projectile.y + projectile.h < 0
            ) {
                return false;
            }

            if (destroyBunkerBlock(game, projectile)) {
                return false;
            }

            const index = game.invaders.findIndex(
                invader => overlaps(
                    invader,
                    projectile
                )
            );

            if (index !== -1) {
                game.score +=
                    game.invaders[index].points;

                game.invaders.splice(index, 1);

                return false;
            }

            if (
                game.bonusShip &&
                overlaps(game.bonusShip, projectile)
            ) {
                game.score += 100;
                game.bonusShip = null;
                game.bonusDelay = 10 + Math.random() * 8;

                return false;
            }

            return true;
        }
    );
}

function hitPlayer(game) {
    if (game.invulnerability > 0) return;

    game.lives--;

    if (game.lives <= 0) {
        game.lives = 0;
        game.status = 'game-over';

        return;
    }

    game.player = createPlayer();
    game.playerShots = [];
    game.invulnerability = 1.5;
}

function updateEnemyShots(game, dt) {
    const speed = Math.min(
        145,
        75 + game.wave * 5
    );

    const remaining = [];

    for (const projectile of game.enemyShots) {
        projectile.y += speed * dt;

        if (projectile.y > HEIGHT) {
            continue;
        }

        if (destroyBunkerBlock(game, projectile)) {
            continue;
        }

        if (overlaps(projectile, game.player)) {
            hitPlayer(game);

            if (game.status === 'game-over') {
                break;
            }

            continue;
        }

        remaining.push(projectile);
    }

    game.enemyShots = remaining;
}

function updateBonusShip(game, dt) {
    if (game.bonusShip) {
        game.bonusShip.x += 55 * dt;

        if (game.bonusShip.x > WIDTH) {
            game.bonusShip = null;
            game.bonusDelay = 10 + Math.random() * 8;
        }

        return;
    }

    game.bonusDelay -= dt;

    if (game.bonusDelay <= 0) {
        game.bonusShip = {
            x: -20,
            y: 10,
            w: 20,
            h: 8
        };
    }
}

export function updateGame(game, dt, controls = {}) {
    if (game.status !== 'running') return;

    if (!Number.isFinite(dt) || dt <= 0) return;

    dt = Math.min(dt, 0.05);

    game.elapsed += dt;

    game.fireCooldown = Math.max(
        0,
        game.fireCooldown - dt
    );

    game.invulnerability = Math.max(
        0,
        game.invulnerability - dt
    );

    const direction =
        Number(Boolean(controls.right)) -
        Number(Boolean(controls.left));

    movePlayer(
        game,
        direction * PLAYER_SPEED * dt
    );

    if (controls.fire) {
        firePlayer(game);
    }

    updateFormation(game, dt);

    if (game.status !== 'running') return;

    game.enemyFireCooldown -= dt;

    if (game.enemyFireCooldown <= 0) {
        if (game.enemyShots.length < 6) {
            fireEnemy(game);
        }

        game.enemyFireCooldown =
            Math.max(
                0.28,
                1.25 -
                (game.wave - 1) * 0.07 -
                (1 - game.invaders.length / 55) * 0.45
            ) *
            (0.8 + Math.random() * 0.4);
    }

    updateBonusShip(game, dt);
    updatePlayerShots(game, dt);
    updateEnemyShots(game, dt);

    if (game.status !== 'running') return;

    if (game.invaders.length === 0) {
        beginNextWave(game);
    }
}