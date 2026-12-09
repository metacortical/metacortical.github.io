import { createBody } from './engine.js';

const G = 100;

const COLORS = [
    '#60A5FA',
    '#34D399',
    '#F97316',
    '#A78BFA',
    '#F472B6',
    '#22D3EE'
];

function centerWorld(bodies) {
    let mass = 0;

    const center = {
        x: 0,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0
    };

    for (const body of bodies) {
        mass += body.mass;

        for (const key of Object.keys(center)) {
            center[key] += body[key] * body.mass;
        }
    }

    for (const key of Object.keys(center)) {
        center[key] /= mass;
    }

    return bodies.map(body => {
        const result = { ...body };

        for (const key of Object.keys(center)) {
            result[key] -= center[key];
        }

        return result;
    });
}

function solarSystem() {
    const starMass = 100000;

    const bodies = [
        createBody({
            id: 0,
            name: 'Star',
            mass: starMass,
            size: 10,
            color: '#FACC15'
        })
    ];

    const radii = [70, 110, 155, 210, 275];

    radii.forEach((radius, index) => {
        const phase = index * 1.4;
        const inclination = index * 0.12;

        const speed = Math.sqrt(
            G * starMass / radius
        );

        bodies.push(createBody({
            id: index + 1,
            name: `Planet ${index + 1}`,

            x: radius * Math.cos(phase),

            y: radius * Math.sin(phase) *
                Math.cos(inclination),

            z: radius * Math.sin(phase) *
                Math.sin(inclination),

            vx: -speed * Math.sin(phase),

            vy: speed * Math.cos(phase) *
                Math.cos(inclination),

            vz: speed * Math.cos(phase) *
                Math.sin(inclination),

            mass: 10 + index * 5,
            size: 3 + index,
            color: COLORS[index]
        }));
    });

    return centerWorld(bodies);
}

function binaryStars() {
    const mass = 70000;
    const radius = 95;

    const speed = Math.sqrt(
        G * mass / (4 * radius)
    );

    return [
        createBody({
            id: 0,
            name: 'Star A',
            x: -radius,
            vy: -speed,
            mass,
            size: 10,
            color: '#FACC15'
        }),

        createBody({
            id: 1,
            name: 'Star B',
            x: radius,
            vy: speed,
            mass,
            size: 10,
            color: '#60A5FA'
        })
    ];
}

function threeBodySystem() {
    const mass = 30000;
    const radius = 140;

    const speed = Math.sqrt(
        G * mass / (Math.sqrt(3) * radius)
    );

    return Array.from({ length: 3 }, (_, index) => {
        const angle = index * 2 * Math.PI / 3;

        return createBody({
            id: index,
            name: `Star ${index + 1}`,
            x: radius * Math.cos(angle),
            y: radius * Math.sin(angle),
            vx: -speed * Math.sin(angle),
            vy: speed * Math.cos(angle),
            mass,
            size: 8,
            color: COLORS[index]
        });
    });
}

function particleCloud() {
    const centralMass = 120000;

    const bodies = [
        createBody({
            id: 0,
            name: 'Central mass',
            mass: centralMass,
            size: 10,
            color: '#FACC15'
        })
    ];

    for (let index = 1; index <= 100; index++) {
        const angle = Math.random() * Math.PI * 2;

        const radius =
            40 + Math.random() * 240;

        const inclination =
            (Math.random() - 0.5) * 0.8;

        const speed = Math.sqrt(
            G * centralMass / radius
        );

        bodies.push(createBody({
            id: index,
            name: `Particle ${index}`,

            x: radius * Math.cos(angle),

            y: radius * Math.sin(angle) *
                Math.cos(inclination),

            z: radius * Math.sin(angle) *
                Math.sin(inclination),

            vx: -speed * Math.sin(angle),

            vy: speed * Math.cos(angle) *
                Math.cos(inclination),

            vz: speed * Math.cos(angle) *
                Math.sin(inclination),

            mass: 1 + Math.random() * 4,
            size: 2,
            color: COLORS[index % COLORS.length]
        }));
    }

    return centerWorld(bodies);
}

function collisionExperiment() {
    return [
        createBody({
            id: 0,
            name: 'Body A',
            x: -100,
            vx: 40,
            mass: 100,
            size: 6,
            color: '#60A5FA'
        }),

        createBody({
            id: 1,
            name: 'Body B',
            x: 100,
            vx: -40,
            mass: 100,
            size: 6,
            color: '#F97316'
        })
    ];
}

export const scenarios = [
    {
        id: 'solar-system',
        name: 'Planetary System',
        create: solarSystem
    },
    {
        id: 'binary-stars',
        name: 'Binary Stars',
        create: binaryStars
    },
    {
        id: 'three-body',
        name: 'Three-Body System',
        create: threeBodySystem
    },
    {
        id: 'particle-cloud',
        name: 'Particle Cloud',
        create: particleCloud
    },
    {
        id: 'collision',
        name: 'Collision Experiment',
        create: collisionExperiment
    }
];

export function createScenario(id) {
    const scenario = scenarios.find(
        item => item.id === id
    );

    if (!scenario) {
        throw new Error(`Unknown scenario: ${id}`);
    }

    return scenario.create();
}