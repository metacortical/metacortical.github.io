export const SIZE = 20;
export const TILE_COUNT = SIZE * SIZE;
export const STARTING_FUNDS = 16000;
export const MAX_LEVEL = 3;
export const POWER_CAPACITY = 60;

export const ZONES = [
    'residential',
    'commercial',
    'industrial'
];

export const TOOLS = {
    inspect: {
        label: 'Inspect',
        symbol: '?',
        cost: 0
    },
    residential: {
        label: 'Residential',
        symbol: 'R',
        cost: 40
    },
    commercial: {
        label: 'Commercial',
        symbol: 'C',
        cost: 60
    },
    industrial: {
        label: 'Industrial',
        symbol: 'I',
        cost: 80
    },
    road: {
        label: 'Road',
        symbol: '═',
        cost: 20
    },
    power: {
        label: 'Power Plant',
        symbol: '⚡',
        cost: 1200
    },
    park: {
        label: 'Park',
        symbol: '♣',
        cost: 100
    },
    bulldoze: {
        label: 'Bulldoze',
        symbol: '×',
        cost: 10
    }
};

const VALID_TYPES = [
    'land',
    'water',
    'residential',
    'commercial',
    'industrial',
    'road',
    'power',
    'park'
];

export function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
}

export function isZone(type) {
    return ZONES.includes(type);
}

export function getCoordinates(index) {
    return {
        x: index % SIZE,
        y: Math.floor(index / SIZE)
    };
}

export function getNeighbors(index) {
    const { x, y } = getCoordinates(index);

    const result = [];

    if (x > 0) result.push(index - 1);
    if (x < SIZE - 1) result.push(index + 1);
    if (y > 0) result.push(index - SIZE);
    if (y < SIZE - 1) result.push(index + SIZE);

    return result;
}

function createTerrain(index) {
    const { x, y } = getCoordinates(index);

    const water =
        (x < 2 && y >= 8) ||
        (x === 2 && y >= 14);

    return {
        type: water ? 'water' : 'land',
        level: 0
    };
}

export function createCity() {
    return {
        version: 1,
        month: 0,
        treasury: STARTING_FUNDS,
        taxRate: 7,
        lastIncome: 0,
        lastExpense: 0,

        tiles: Array.from(
            { length: TILE_COUNT },
            (_, index) => createTerrain(index)
        )
    };
}

export function setTaxRate(city, value) {
    const rate = Number(value);

    if (!Number.isFinite(rate)) return city;

    return {
        ...city,
        taxRate: clamp(Math.round(rate), 0, 20)
    };
}

export function getSimulationDate(month) {
    return {
        year: Math.floor(month / 12) + 1,
        month: month % 12 + 1
    };
}

// --------------------------------------------------
// Construction system
// --------------------------------------------------

export function buildTile(city, index, tool) {
    function reject(message) {
        return {
            city,
            success: false,
            message
        };
    }

    if (
        !Number.isInteger(index) ||
        index < 0 ||
        index >= TILE_COUNT
    ) {
        return reject('Invalid map position.');
    }

    if (
        !Object.hasOwn(TOOLS, tool) ||
        tool === 'inspect'
    ) {
        return reject('Select a construction tool.');
    }

    const tile = city.tiles[index];

    if (tile.type === 'water') {
        return reject('Construction on water is prohibited.');
    }

    if (tool === 'bulldoze') {
        if (tile.type === 'land') {
            return reject('Nothing to demolish.');
        }
    } else if (tile.type !== 'land') {
        return reject('Demolish the existing structure first.');
    }

    const cost = TOOLS[tool].cost;

    if (city.treasury < cost) {
        return reject('Insufficient municipal funds.');
    }

    const tiles = city.tiles.map(
        (current, position) => {
            if (position !== index) return current;

            return {
                type: tool === 'bulldoze' ? 'land' : tool,
                level: 0
            };
        }
    );

    return {
        success: true,

        message: tool === 'bulldoze'
            ? 'Structure demolished.'
            : `${TOOLS[tool].label} constructed.`,

        city: {
            ...city,
            treasury: city.treasury - cost,
            tiles
        }
    };
}

// --------------------------------------------------
// Electrical and transportation infrastructure
// --------------------------------------------------

export function analyzeInfrastructure(tiles) {
    const network = Array(TILE_COUNT).fill(-1);
    const remainingCapacity = [];

    const roadAccess = Array(TILE_COUNT).fill(false);
    const powered = Array(TILE_COUNT).fill(false);

    function conductive(index) {
        return (
            tiles[index].type === 'road' ||
            tiles[index].type === 'power'
        );
    }

    let totalCapacity = 0;

    for (let index = 0; index < TILE_COUNT; index++) {
        if (!conductive(index)) continue;
        if (network[index] !== -1) continue;

        const networkId = remainingCapacity.length;

        const queue = [index];

        network[index] = networkId;

        let plants = 0;

        for (let head = 0; head < queue.length; head++) {
            const current = queue[head];

            if (tiles[current].type === 'power') {
                plants++;
            }

            for (const next of getNeighbors(current)) {
                if (!conductive(next)) continue;
                if (network[next] !== -1) continue;

                network[next] = networkId;
                queue.push(next);
            }
        }

        const capacity = plants * POWER_CAPACITY;

        remainingCapacity.push(capacity);
        totalCapacity += capacity;

        if (capacity > 0) {
            for (const position of queue) {
                powered[position] = true;
            }
        }
    }

    let zones = 0;
    let poweredZones = 0;
    let accessibleZones = 0;

    for (let index = 0; index < TILE_COUNT; index++) {
        if (!isZone(tiles[index].type)) continue;

        zones++;

        const roads = getNeighbors(index).filter(
            next => tiles[next].type === 'road'
        );

        roadAccess[index] = roads.length > 0;

        if (roadAccess[index]) {
            accessibleZones++;
        }

        const networks = [
            ...new Set(
                roads.map(road => network[road])
            )
        ];

        for (const networkId of networks) {
            if (remainingCapacity[networkId] <= 0) {
                continue;
            }

            powered[index] = true;

            remainingCapacity[networkId]--;

            poweredZones++;

            break;
        }
    }

    return {
        roadAccess,
        powered,
        totalCapacity,
        poweredZones,

        powerCoverage: zones
            ? Math.round(poweredZones * 100 / zones)
            : 100,

        roadCoverage: zones
            ? Math.round(accessibleZones * 100 / zones)
            : 100
    };
}

// --------------------------------------------------
// Environmental simulation
// --------------------------------------------------

export function getLocalEnvironment(tiles, index) {
    const { x, y } = getCoordinates(index);

    let pollution = 0;
    let parkBenefit = 0;

    for (
        let yy = Math.max(0, y - 2);
        yy <= Math.min(SIZE - 1, y + 2);
        yy++
    ) {
        for (
            let xx = Math.max(0, x - 2);
            xx <= Math.min(SIZE - 1, x + 2);
            xx++
        ) {
            const distance =
                Math.abs(xx - x) +
                Math.abs(yy - y);

            if (distance > 2) continue;

            const tile = tiles[yy * SIZE + xx];
            const weight = 3 - distance;

            if (tile.type === 'industrial') {
                pollution += tile.level * 3 * weight;
            }

            if (tile.type === 'power') {
                pollution += 6 * weight;
            }

            if (tile.type === 'park') {
                parkBenefit += 5 * weight;
            }
        }
    }

    return clamp(
        100 - pollution + parkBenefit,
        0,
        100
    );
}

// --------------------------------------------------
// Municipal statistics
// --------------------------------------------------

export function analyzeCity(city) {
    const infrastructure = analyzeInfrastructure(
        city.tiles
    );

    let population = 0;
    let commercialJobs = 0;
    let industrialJobs = 0;

    let roads = 0;
    let plants = 0;
    let parks = 0;

    let environmentalTotal = 0;
    let zoneCount = 0;

    const environment = Array(TILE_COUNT).fill(100);

    for (let index = 0; index < TILE_COUNT; index++) {
        const tile = city.tiles[index];

        switch (tile.type) {
            case 'residential':
                population += tile.level * 12;
                break;

            case 'commercial':
                commercialJobs += tile.level * 8;
                break;

            case 'industrial':
                industrialJobs += tile.level * 10;
                break;

            case 'road':
                roads++;
                break;

            case 'power':
                plants++;
                break;

            case 'park':
                parks++;
                break;
        }

        if (isZone(tile.type)) {
            environment[index] = getLocalEnvironment(
                city.tiles,
                index
            );

            environmentalTotal += environment[index];
            zoneCount++;
        }
    }

    const jobs = commercialJobs + industrialJobs;
    const workforce = Math.floor(population * 0.5);

    const employed = Math.min(workforce, jobs);

    const employment = workforce
        ? Math.round(employed * 100 / workforce)
        : 0;

    const congestion = Math.round(
        clamp(
            (population + jobs) * 100 /
            Math.max(1, roads * 30),
            0,
            100
        )
    );

    const environmentQuality = zoneCount
        ? Math.round(environmentalTotal / zoneCount)
        : 100;

    const taxPressure = (city.taxRate - 7) * 5;

    const demand = {
        residential: clamp(
            Math.round(
                65 +
                (jobs - workforce) * 0.6 -
                taxPressure -
                congestion * 0.2
            ),
            0,
            100
        ),

        commercial: clamp(
            Math.round(
                55 +
                population * 0.15 -
                commercialJobs * 0.6 -
                taxPressure -
                congestion * 0.2
            ),
            0,
            100
        ),

        industrial: clamp(
            Math.round(
                65 +
                population * 0.12 -
                industrialJobs * 0.45 -
                taxPressure -
                congestion * 0.15
            ),
            0,
            100
        )
    };

    const income = Math.round(
        (
            population * 8 +
            commercialJobs * 12 +
            industrialJobs * 10
        ) *
        city.taxRate / 100
    );

    const expense =
        roads +
        plants * 25 +
        parks * 2;

    return {
        population,
        workforce,
        jobs,
        employed,
        employment,
        commercialJobs,
        industrialJobs,
        roads,
        plants,
        parks,
        congestion,
        environment,
        environmentQuality,
        demand,
        income,
        expense,
        balance: income - expense,
        ...infrastructure
    };
}

// --------------------------------------------------
// Zone development
// --------------------------------------------------

export function advanceCity(city) {
    const before = analyzeCity(city);
    const nextMonth = city.month + 1;

    const tiles = city.tiles.map(
        (tile, index) => {
            if (!isZone(tile.type)) return tile;

            const demand = before.demand[tile.type];

            const hasInfrastructure =
                before.roadAccess[index] &&
                before.powered[index];

            const environment = before.environment[index];

            const environmentalThreshold =
                tile.type === 'residential' ? 35 :
                tile.type === 'commercial' ? 25 :
                10;

            let level = tile.level;

            if (
                !hasInfrastructure ||
                environment < environmentalThreshold ||
                demand < 12
            ) {
                level = Math.max(0, level - 1);
            } else if (
                demand >= 25 &&
                level < MAX_LEVEL
            ) {
                const developmentScore =
                    demand +
                    environment * 0.25 -
                    before.congestion * 0.2;

                const developmentInterval =
                    Math.max(
                        1,
                        Math.ceil(120 / Math.max(
                            1,
                            developmentScore
                        ))
                    );

                if (
                    (nextMonth + index) %
                    developmentInterval === 0
                ) {
                    level++;
                }
            }

            return level === tile.level
                ? tile
                : {
                    ...tile,
                    level
                };
        }
    );

    const updatedCity = {
        ...city,
        month: nextMonth,
        tiles
    };

    const after = analyzeCity(updatedCity);

    return {
        ...updatedCity,

        treasury:
            city.treasury +
            after.income -
            after.expense,

        lastIncome: after.income,
        lastExpense: after.expense
    };
}

// --------------------------------------------------
// Saved-state validation
// --------------------------------------------------

export function restoreCity(data) {
    if (!data || data.version !== 1) {
        throw new Error('Unsupported saved city version.');
    }

    if (
        !Number.isSafeInteger(data.month) ||
        data.month < 0 ||
        !Number.isSafeInteger(data.treasury) ||
        !Number.isInteger(data.taxRate) ||
        data.taxRate < 0 ||
        data.taxRate > 20 ||
        !Number.isSafeInteger(data.lastIncome) ||
        data.lastIncome < 0 ||
        !Number.isSafeInteger(data.lastExpense) ||
        data.lastExpense < 0 ||
        !Array.isArray(data.tiles) ||
        data.tiles.length !== TILE_COUNT
    ) {
        throw new Error('Invalid saved city state.');
    }

    const tiles = data.tiles.map(
        (tile, index) => {
            if (
                !tile ||
                !VALID_TYPES.includes(tile.type) ||
                !Number.isInteger(tile.level) ||
                tile.level < 0 ||
                tile.level > MAX_LEVEL ||
                (!isZone(tile.type) && tile.level !== 0)
            ) {
                throw new Error('Invalid saved map tile.');
            }

            const originalTerrain = createTerrain(index);

            if (
                (originalTerrain.type === 'water') !==
                (tile.type === 'water')
            ) {
                throw new Error('Invalid saved terrain.');
            }

            return {
                type: tile.type,
                level: tile.level
            };
        }
    );

    return {
        version: 1,
        month: data.month,
        treasury: data.treasury,
        taxRate: data.taxRate,
        lastIncome: data.lastIncome,
        lastExpense: data.lastExpense,
        tiles
    };
}