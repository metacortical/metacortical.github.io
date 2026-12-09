const EPSILON = 1e-9;

const DEFAULT_SETTINGS = {
    gravity: 100,
    timeStep: 0.005,
    collisions: true,
    collisionDistance: 1,
    stopOnCollision: false
};

export function createBody({
    id,
    name,
    x = 0,
    y = 0,
    z = 0,
    vx = 0,
    vy = 0,
    vz = 0,
    mass = 1,
    size = 2,
    color = '#FFFFFF',
    active = true
}) {
    return {
        id,
        name: name ?? `Body ${id}`,
        x,
        y,
        z,
        vx,
        vy,
        vz,
        mass,
        size,
        color,
        active
    };
}

export function createSimulation(bodies) {
    return {
        bodies: bodies.map(body => ({ ...body })),
        cycles: 0,
        elapsedTime: 0,
        collisions: 0,
        minimumSeparation: Infinity,
        lastCollision: null
    };
}

function calculateAccelerations(bodies, gravity) {
    const accelerations = bodies.map(() => ({
        x: 0,
        y: 0,
        z: 0
    }));

    for (let i = 0; i < bodies.length; i++) {
        const a = bodies[i];

        if (!a.active) continue;

        for (let j = i + 1; j < bodies.length; j++) {
            const b = bodies[j];

            if (!b.active) continue;

            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const dz = b.z - a.z;

            const distanceSquared =
                dx * dx +
                dy * dy +
                dz * dz;

            const softenedDistanceSquared =
                distanceSquared + EPSILON;

            const distance = Math.sqrt(
                softenedDistanceSquared
            );

            const factor =
                gravity /
                (softenedDistanceSquared * distance);

            accelerations[i].x += factor * b.mass * dx;
            accelerations[i].y += factor * b.mass * dy;
            accelerations[i].z += factor * b.mass * dz;

            accelerations[j].x -= factor * a.mass * dx;
            accelerations[j].y -= factor * a.mass * dy;
            accelerations[j].z -= factor * a.mass * dz;
        }
    }

    return accelerations;
}

function mergeBodies(a, b) {
    const totalMass = a.mass + b.mass;

    a.x = (a.x * a.mass + b.x * b.mass) / totalMass;
    a.y = (a.y * a.mass + b.y * b.mass) / totalMass;
    a.z = (a.z * a.mass + b.z * b.mass) / totalMass;

    a.vx = (a.vx * a.mass + b.vx * b.mass) / totalMass;
    a.vy = (a.vy * a.mass + b.vy * b.mass) / totalMass;
    a.vz = (a.vz * a.mass + b.vz * b.mass) / totalMass;

    a.mass = totalMass;
    a.size += b.size;
    a.color = '#EF4444';

    b.active = false;
}

function processCollisions(simulation, settings) {
    const bodies = simulation.bodies;

    const thresholdSquared =
        settings.collisionDistance *
        settings.collisionDistance;

    let stopRequested = false;

    for (let i = 0; i < bodies.length; i++) {
        const a = bodies[i];

        if (!a.active) continue;

        for (let j = i + 1; j < bodies.length; j++) {
            const b = bodies[j];

            if (!b.active) continue;

            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const dz = b.z - a.z;

            const distanceSquared =
                dx * dx +
                dy * dy +
                dz * dz;

            simulation.minimumSeparation = Math.min(
                simulation.minimumSeparation,
                Math.sqrt(distanceSquared)
            );

            if (
                settings.collisions &&
                distanceSquared <= thresholdSquared
            ) {
                const massA = a.mass;
                const massB = b.mass;

                mergeBodies(a, b);

                simulation.collisions++;

                simulation.lastCollision = {
                    cycle: simulation.cycles + 1,
                    survivor: a.id,
                    absorbed: b.id,
                    massA,
                    massB,
                    resultingMass: a.mass
                };

                if (settings.stopOnCollision) {
                    stopRequested = true;
                }
            }
        }
    }

    return stopRequested;
}

export function stepSimulation(
    simulation,
    suppliedSettings = {}
) {
    const settings = {
        ...DEFAULT_SETTINGS,
        ...suppliedSettings
    };

    const bodies = simulation.bodies;
    const dt = settings.timeStep;

    const accelerationBefore = calculateAccelerations(
        bodies,
        settings.gravity
    );

    const halfDtSquared = 0.5 * dt * dt;

    for (let i = 0; i < bodies.length; i++) {
        const body = bodies[i];

        if (!body.active) continue;

        const acceleration = accelerationBefore[i];

        body.x +=
            body.vx * dt +
            acceleration.x * halfDtSquared;

        body.y +=
            body.vy * dt +
            acceleration.y * halfDtSquared;

        body.z +=
            body.vz * dt +
            acceleration.z * halfDtSquared;
    }

    const accelerationAfter = calculateAccelerations(
        bodies,
        settings.gravity
    );

    for (let i = 0; i < bodies.length; i++) {
        const body = bodies[i];

        if (!body.active) continue;

        body.vx += 0.5 * dt * (
            accelerationBefore[i].x +
            accelerationAfter[i].x
        );

        body.vy += 0.5 * dt * (
            accelerationBefore[i].y +
            accelerationAfter[i].y
        );

        body.vz += 0.5 * dt * (
            accelerationBefore[i].z +
            accelerationAfter[i].z
        );
    }

    const stopRequested = processCollisions(
        simulation,
        settings
    );

    simulation.cycles++;
    simulation.elapsedTime += dt;

    return stopRequested;
}

export function getDiagnostics(
    simulation,
    gravity = 100
) {
    const bodies = simulation.bodies.filter(
        body => body.active
    );

    let totalMass = 0;
    let kineticEnergy = 0;
    let potentialEnergy = 0;

    let momentumX = 0;
    let momentumY = 0;
    let momentumZ = 0;

    for (const body of bodies) {
        totalMass += body.mass;

        momentumX += body.mass * body.vx;
        momentumY += body.mass * body.vy;
        momentumZ += body.mass * body.vz;

        kineticEnergy += 0.5 * body.mass * (
            body.vx * body.vx +
            body.vy * body.vy +
            body.vz * body.vz
        );
    }

    for (let i = 0; i < bodies.length; i++) {
        for (let j = i + 1; j < bodies.length; j++) {
            const a = bodies[i];
            const b = bodies[j];

            const distance = Math.sqrt(
                (b.x - a.x) ** 2 +
                (b.y - a.y) ** 2 +
                (b.z - a.z) ** 2 +
                EPSILON
            );

            potentialEnergy -=
                gravity * a.mass * b.mass / distance;
        }
    }

    return {
        totalBodies: simulation.bodies.length,
        activeBodies: bodies.length,
        totalMass,
        kineticEnergy,
        potentialEnergy,
        totalEnergy: kineticEnergy + potentialEnergy,
        momentum: Math.hypot(
            momentumX,
            momentumY,
            momentumZ
        ),
        cycles: simulation.cycles,
        elapsedTime: simulation.elapsedTime,
        collisions: simulation.collisions,
        minimumSeparation: simulation.minimumSeparation
    };
}

export function deactivateBody(simulation, id) {
    const body = simulation.bodies.find(
        body => body.id === id
    );

    if (body) {
        body.active = false;
    }
}

export function setReferenceFrame(simulation, id) {
    const reference = simulation.bodies.find(
        body => body.id === id && body.active
    );

    if (!reference) return false;

    const origin = {
        x: reference.x,
        y: reference.y,
        z: reference.z,
        vx: reference.vx,
        vy: reference.vy,
        vz: reference.vz
    };

    for (const body of simulation.bodies) {
        body.x -= origin.x;
        body.y -= origin.y;
        body.z -= origin.z;

        body.vx -= origin.vx;
        body.vy -= origin.vy;
        body.vz -= origin.vz;
    }

    return true;
}

export function exportWorld(simulation) {
    return JSON.stringify({
        format: 'GravitySim',
        version: 1,
        cycles: simulation.cycles,
        elapsedTime: simulation.elapsedTime,
        collisions: simulation.collisions,
        bodies: simulation.bodies
    }, null, 2);
}

export function importWorld(text) {
    const data = JSON.parse(text);

    if (
        data.format !== 'GravitySim' ||
        data.version !== 1 ||
        !Array.isArray(data.bodies) ||
        data.bodies.length === 0 ||
        data.bodies.length > 250
    ) {
        throw new Error('Invalid GravitySim world.');
    }

    const ids = new Set();

    for (const body of data.bodies) {
        if (
            !body ||
            !Number.isSafeInteger(body.id) ||
            ids.has(body.id)
        ) {
            throw new Error('Invalid or duplicate body ID.');
        }

        ids.add(body.id);

        for (const property of [
            'x', 'y', 'z',
            'vx', 'vy', 'vz',
            'mass', 'size'
        ]) {
            if (!Number.isFinite(body[property])) {
                throw new Error(
                    `Invalid body property: ${property}`
                );
            }
        }

        if (
            body.mass <= 0 ||
            body.size <= 0 ||
            typeof body.active !== 'boolean'
        ) {
            throw new Error('Invalid physical body.');
        }

        if (
            typeof body.name !== 'string' ||
            typeof body.color !== 'string' ||
            !/^#[0-9a-f]{6}$/i.test(body.color)
        ) {
            throw new Error('Invalid body appearance.');
        }
    }

    const simulation = createSimulation(
        data.bodies.map(createBody)
    );

    simulation.cycles =
        Number.isSafeInteger(data.cycles) &&
        data.cycles >= 0
            ? data.cycles
            : 0;

    simulation.elapsedTime =
        Number.isFinite(data.elapsedTime) &&
        data.elapsedTime >= 0
            ? data.elapsedTime
            : 0;

    simulation.collisions =
        Number.isSafeInteger(data.collisions) &&
        data.collisions >= 0
            ? data.collisions
            : 0;

    return simulation;
}