<script>
    import {
        SIZE,
        TILE_COUNT,
        TOOLS,
        ZONES,
        isZone,
        createCity,
        buildTile,
        advanceCity,
        analyzeCity,
        restoreCity,
        setTaxRate,
        getCoordinates,
        getSimulationDate
    } from './citySimulator/engine.js';

    const STORAGE_KEY = 'developerDesktop.citySimulator.v1';

    const toolNames = Object.keys(TOOLS);

    const zoneLabels = {
        residential: 'Residential',
        commercial: 'Commercial',
        industrial: 'Industrial'
    };

    const terrainLabels = {
        land: 'Undeveloped land',
        water: 'Water',
        residential: 'Residential',
        commercial: 'Commercial',
        industrial: 'Industrial',
        road: 'Road',
        power: 'Power plant',
        park: 'Park'
    };

    const moneyFormatter = new Intl.NumberFormat(
        'en-US',
        {
            style: 'currency',
            currency: 'USD',
            maximumFractionDigits: 0
        }
    );

    let city = $state(createCity());

    let selectedTool = $state('inspect');
    let selectedTile = $state(0);

    let running = $state(false);
    let speed = $state(1);
    let dirty = $state(false);

    let status = $state(
        'Select a construction tool to begin.'
    );

    let metrics = $derived(analyzeCity(city));

    let date = $derived(
        getSimulationDate(city.month)
    );

    let inspectedTile = $derived(
        city.tiles[selectedTile]
    );

    let inspectedCoordinates = $derived(
        getCoordinates(selectedTile)
    );

    function money(value) {
        return moneyFormatter.format(value);
    }

    function tileSymbol(tile) {
        if (isZone(tile.type)) {
            return (
                TOOLS[tile.type].symbol +
                (tile.level || '')
            );
        }

        switch (tile.type) {
            case 'road': return '═';
            case 'power': return '⚡';
            case 'park': return '♣';
            case 'water': return '≈';
            default: return '';
        }
    }

    function hasWarning(tile, index) {
        return (
            isZone(tile.type) &&
            (
                !metrics.roadAccess[index] ||
                !metrics.powered[index]
            )
        );
    }

    function tileDescription(tile, index) {
        const { x, y } = getCoordinates(index);

        let description =
            `${terrainLabels[tile.type]}, ` +
            `column ${x + 1}, row ${y + 1}`;

        if (isZone(tile.type)) {
            description += `, development ${tile.level}`;

            if (!metrics.roadAccess[index]) {
                description += ', no road access';
            }

            if (!metrics.powered[index]) {
                description += ', no power';
            }
        }

        return description;
    }

    function selectTool(tool) {
        selectedTool = tool;

        status = tool === 'inspect'
            ? 'Select a tile to inspect.'
            : `${TOOLS[tool].label}: ` +
              `${money(TOOLS[tool].cost)} per tile.`;
    }

    function activateTile(index) {
        selectedTile = index;

        if (selectedTool === 'inspect') {
            status = tileDescription(
                city.tiles[index],
                index
            );

            return;
        }

        const result = buildTile(
            city,
            index,
            selectedTool
        );

        status = result.message;

        if (result.success) {
            city = result.city;
            dirty = true;
        }
    }

    function handleTileKey(event, index) {
        let next = index;

        const { x, y } = getCoordinates(index);

        switch (event.key) {
            case 'ArrowLeft':
                if (x > 0) next--;
                break;

            case 'ArrowRight':
                if (x < SIZE - 1) next++;
                break;

            case 'ArrowUp':
                if (y > 0) next -= SIZE;
                break;

            case 'ArrowDown':
                if (y < SIZE - 1) next += SIZE;
                break;

            case 'Home':
                next = y * SIZE;
                break;

            case 'End':
                next = y * SIZE + SIZE - 1;
                break;

            default:
                return;
        }

        event.preventDefault();

        selectedTile = next;

        event.currentTarget
            .parentElement
            ?.children[next]
            ?.focus();
    }

    function tick() {
        city = advanceCity(city);
        dirty = true;

        status = city.treasury < 0
            ? 'Warning: municipal treasury is in debt.'
            : 'Simulation advanced one month.';
    }

    function toggleSimulation() {
        running = !running;

        status = running
            ? 'Simulation running.'
            : 'Simulation paused.';
    }

    function updateTax(event) {
        city = setTaxRate(
            city,
            event.currentTarget.value
        );

        dirty = true;

        status = `Tax rate set to ${city.taxRate}%.`;
    }

    function newCity() {
        if (
            dirty &&
            !window.confirm(
                'Discard unsaved city changes?'
            )
        ) {
            return;
        }

        running = false;

        city = createCity();

        selectedTile = 0;
        selectedTool = 'inspect';

        dirty = false;

        status = 'New city created.';
    }

    function saveCity() {
        try {
            localStorage.setItem(
                STORAGE_KEY,
                JSON.stringify(city)
            );

            dirty = false;

            status = 'City saved locally.';
        } catch {
            status = 'Unable to save the city.';
        }
    }

    function loadCity() {
        if (
            dirty &&
            !window.confirm(
                'Discard unsaved city changes?'
            )
        ) {
            return;
        }

        try {
            const saved = localStorage.getItem(
                STORAGE_KEY
            );

            if (!saved) {
                status = 'No saved city available.';
                return;
            }

            const restored = restoreCity(
                JSON.parse(saved)
            );

            running = false;
            city = restored;

            selectedTile = 0;
            selectedTool = 'inspect';

            dirty = false;

            status = 'Saved city loaded.';
        } catch {
            status = 'Unable to load the saved city.';
        }
    }

    // Svelte manages timer creation and cleanup.
    // Closing the application destroys the effect.

    $effect(() => {
        if (!running) return;

        const timer = setInterval(
            tick,
            1000 / speed
        );

        return () => clearInterval(timer);
    });
</script>

<div class="city-app">

    <!-- Application toolbar -->

    <div class="toolbar">

        <div class="tool-group">
            <button onclick={newCity}>
                New City
            </button>

            <button onclick={saveCity}>
                Save
            </button>

            <button onclick={loadCity}>
                Load
            </button>
        </div>

        <div class="tool-group">

            <button
                class:active={running}
                onclick={toggleSimulation}
            >
                {running ? 'Ⅱ Pause' : '▶ Run'}
            </button>

            <button
                disabled={running}
                onclick={tick}
            >
                Step
            </button>

            <label class="speed-control">
                Speed

                <select bind:value={speed}>
                    <option value={1}>1×</option>
                    <option value={2}>2×</option>
                    <option value={4}>4×</option>
                </select>
            </label>

        </div>

        <div class="toolbar-funds">
            Treasury:

            <strong class:negative={city.treasury < 0}>
                {money(city.treasury)}
            </strong>
        </div>

    </div>

    <div class="workspace">

        <!-- Construction panel -->

        <aside class="construction-panel">

            <h3>Construction</h3>

            <div class="construction-tools">

                {#each toolNames as tool}

                    <button
                        class="construction-tool"
                        class:active={selectedTool === tool}
                        aria-pressed={selectedTool === tool}
                        onclick={() => selectTool(tool)}
                    >
                        <span
                            class={`tool-symbol ${tool}`}
                            aria-hidden="true"
                        >
                            {TOOLS[tool].symbol}
                        </span>

                        <span class="tool-label">
                            {TOOLS[tool].label}

                            {#if TOOLS[tool].cost > 0}
                                <small>
                                    {money(TOOLS[tool].cost)}
                                </small>
                            {/if}
                        </span>
                    </button>

                {/each}

            </div>

            <div class="instructions">
                <strong>Getting started</strong>

                <p>1. Construct a power plant.</p>
                <p>2. Connect roads to the plant.</p>
                <p>3. Establish zones beside roads.</p>
                <p>4. Run the simulation.</p>
            </div>

        </aside>

        <!-- City map -->

        <main class="map-panel">

            <div class="map-header">
                <strong>City Map</strong>

                <span>
                    {SIZE} × {SIZE} tiles
                </span>

                <span>
                    {TOOLS[selectedTool].label}
                </span>
            </div>

            <div class="map-scroll">

                <div
                    class="city-map"
                    role="group"
                    aria-label="Interactive city map"
                    style={`--map-size: ${SIZE}`}
                >

                    {#each city.tiles as tile, index (index)}

                        <button
                            type="button"
                            class={`tile ${tile.type} level-${tile.level}`}
                            class:selected={selectedTile === index}
                            class:warning={hasWarning(tile, index)}
                            tabindex={selectedTile === index ? 0 : -1}
                            aria-label={tileDescription(tile, index)}
                            aria-pressed={selectedTile === index}
                            title={tileDescription(tile, index)}
                            onclick={() => activateTile(index)}
                            onkeydown={(event) =>
                                handleTileKey(event, index)}
                        >
                            {#if tile.type === 'land'}
                                <span class="land-detail"></span>
                            {:else}
                                <span class="tile-symbol">
                                    {tileSymbol(tile)}
                                </span>
                            {/if}

                            {#if hasWarning(tile, index)}
                                <span
                                    class="tile-warning"
                                    aria-hidden="true"
                                >
                                    !
                                </span>
                            {/if}
                        </button>

                    {/each}

                </div>

            </div>

            <div class="map-legend">

                {#each ZONES as zone}
                    <span>
                        <i class={zone}></i>
                        {zoneLabels[zone]}
                    </span>
                {/each}

                <span>
                    <i class="road"></i>
                    Road
                </span>

                <span>
                    <i class="power"></i>
                    Power
                </span>

                <span>
                    <i class="park"></i>
                    Park
                </span>

                <span class="warning-text">
                    ! Infrastructure problem
                </span>

            </div>

        </main>

        <!-- City indicators -->

        <aside class="overview-panel">

            <h3>City Overview</h3>

            <dl class="statistics">

                <div>
                    <dt>Population</dt>
                    <dd>
                        {metrics.population.toLocaleString()}
                    </dd>
                </div>

                <div>
                    <dt>Available jobs</dt>
                    <dd>{metrics.jobs}</dd>
                </div>

                <div>
                    <dt>Employment</dt>
                    <dd>{metrics.employment}%</dd>
                </div>

                <div>
                    <dt>Power coverage</dt>
                    <dd>{metrics.powerCoverage}%</dd>
                </div>

                <div>
                    <dt>Power capacity</dt>
                    <dd>
                        {metrics.poweredZones}/
                        {metrics.totalCapacity}
                    </dd>
                </div>

                <div>
                    <dt>Road coverage</dt>
                    <dd>{metrics.roadCoverage}%</dd>
                </div>

                <div>
                    <dt>Congestion</dt>
                    <dd>{metrics.congestion}%</dd>
                </div>

                <div>
                    <dt>Environment</dt>
                    <dd>
                        {metrics.environmentQuality}%
                    </dd>
                </div>

            </dl>

            <h3>Municipal Budget</h3>

            <dl class="statistics">

                <div>
                    <dt>Projected income</dt>
                    <dd>{money(metrics.income)}</dd>
                </div>

                <div>
                    <dt>Projected expense</dt>
                    <dd>{money(metrics.expense)}</dd>
                </div>

                <div>
                    <dt>Projected balance</dt>

                    <dd class:negative={metrics.balance < 0}>
                        {money(metrics.balance)}
                    </dd>
                </div>

                <div>
                    <dt>Last month's balance</dt>

                    <dd class:negative={
                        city.lastIncome - city.lastExpense < 0
                    }>
                        {money(
                            city.lastIncome -
                            city.lastExpense
                        )}
                    </dd>
                </div>

            </dl>

            <label class="tax-control">

                <span>
                    Tax rate: {city.taxRate}%
                </span>

                <input
                    type="range"
                    min="0"
                    max="20"
                    step="1"
                    value={city.taxRate}
                    oninput={updateTax}
                />

            </label>

            <h3>Development Demand</h3>

            <div class="demand-panel">

                {#each ZONES as zone}

                    <div class="demand-row">

                        <span>{zoneLabels[zone]}</span>

                        <div
                            class="demand-track"
                            role="meter"
                            aria-label={`${zoneLabels[zone]} demand`}
                            aria-valuemin={0}
                            aria-valuemax={100}
                            aria-valuenow={metrics.demand[zone]}
                        >
                            <div
                                class={`demand-fill ${zone}`}
                                style:width={`${metrics.demand[zone]}%`}
                            ></div>
                        </div>

                        <span>{metrics.demand[zone]}</span>

                    </div>

                {/each}

            </div>

            <h3>Tile Inspector</h3>

            <dl class="statistics inspector">

                <div>
                    <dt>Position</dt>
                    <dd>
                        {inspectedCoordinates.x + 1},
                        {inspectedCoordinates.y + 1}
                    </dd>
                </div>

                <div>
                    <dt>Type</dt>
                    <dd>
                        {terrainLabels[inspectedTile.type]}
                    </dd>
                </div>

                {#if isZone(inspectedTile.type)}

                    <div>
                        <dt>Development</dt>
                        <dd>
                            Level {inspectedTile.level}
                        </dd>
                    </div>

                    <div>
                        <dt>Road access</dt>
                        <dd>
                            {metrics.roadAccess[selectedTile]
                                ? 'Available'
                                : 'Unavailable'}
                        </dd>
                    </div>

                    <div>
                        <dt>Power supply</dt>
                        <dd>
                            {metrics.powered[selectedTile]
                                ? 'Available'
                                : 'Unavailable'}
                        </dd>
                    </div>

                    <div>
                        <dt>Environment</dt>
                        <dd>
                            {metrics.environment[selectedTile]}%
                        </dd>
                    </div>

                {/if}

            </dl>

        </aside>

    </div>

    <!-- Application status bar -->

    <div class="status-bar">

        <strong>
            Year {date.year} · Month {date.month}
        </strong>

        <span class:running>
            {running ? 'Running' : 'Paused'}
        </span>

        <span class="operation-status" role="status">
            {status}
        </span>

        {#if dirty}
            <span class="unsaved">
                Unsaved changes
            </span>
        {/if}

    </div>

</div>

<style>
    .city-app {
        display: flex;
        flex-direction: column;
        height: 100%;
        min-width: 0;
        min-height: 0;

        background: var(--desktop-surface);
        color: var(--desktop-text);

        font-size: 13px;
    }

    button,
    select {
        font: inherit;
    }

    button {
        cursor: pointer;
    }

    button:focus-visible,
    select:focus-visible,
    input:focus-visible {
        outline: 2px solid var(--desktop-accent);
        outline-offset: 2px;
    }

    button:disabled {
        opacity: 0.45;
        cursor: not-allowed;
    }

    .toolbar {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px;

        padding: 8px;

        border-bottom:
            1px solid var(--desktop-border);
    }

    .tool-group {
        display: flex;
        align-items: center;
        gap: 4px;
    }

    .toolbar button,
    .toolbar select {
        min-height: 30px;
        padding: 4px 10px;

        color: var(--desktop-text);
        background: var(--desktop-background);

        border: 1px solid var(--desktop-border);
        border-radius: 4px;
    }

    .toolbar button:hover:not(:disabled),
    .construction-tool:hover {
        background: color-mix(
            in srgb,
            var(--desktop-accent) 15%,
            var(--desktop-surface)
        );
    }

    .toolbar button.active,
    .construction-tool.active {
        border-color: var(--desktop-accent);

        background: color-mix(
            in srgb,
            var(--desktop-accent) 20%,
            var(--desktop-surface)
        );
    }

    .speed-control {
        display: flex;
        align-items: center;
        gap: 5px;
    }

    .toolbar-funds {
        margin-left: auto;
        font-variant-numeric: tabular-nums;
    }

    .workspace {
        flex: 1;

        display: grid;

        grid-template-columns:
            165px minmax(0, 1fr) 245px;

        min-height: 0;
        overflow: hidden;
    }

    .construction-panel,
    .overview-panel {
        min-height: 0;
        overflow: auto;
        padding: 10px;
    }

    .construction-panel {
        border-right:
            1px solid var(--desktop-border);
    }

    .overview-panel {
        border-left:
            1px solid var(--desktop-border);
    }

    h3 {
        margin: 0 0 8px;

        font-size: 11px;
        font-weight: 700;

        text-transform: uppercase;
        letter-spacing: 0.06em;
    }

    .construction-tools {
        display: flex;
        flex-direction: column;
        gap: 4px;
    }

    .construction-tool {
        display: flex;
        align-items: center;
        gap: 8px;

        min-height: 39px;
        padding: 5px;

        border: 1px solid transparent;
        border-radius: 5px;

        text-align: left;
    }

    .tool-symbol {
        display: flex;
        align-items: center;
        justify-content: center;

        width: 29px;
        height: 29px;
        flex-shrink: 0;

        border-radius: 4px;

        color: #ffffff;
        background: #64748b;

        font-weight: 700;
        font-size: 16px;
    }

    .tool-label {
        display: flex;
        flex-direction: column;
        gap: 1px;

        font-size: 12px;
    }

    .tool-label small {
        font-size: 10px;
        opacity: 0.8;
    }

    .instructions {
        margin-top: 18px;
        font-size: 11px;
        line-height: 1.6;
        opacity: 0.85;
    }

    .instructions p {
        margin-top: 5px;
    }

    .map-panel {
        display: flex;
        flex-direction: column;

        min-height: 0;
        min-width: 0;
    }

    .map-header {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;

        gap: 8px;
        padding: 9px;

        border-bottom:
            1px solid var(--desktop-border);
    }

    .map-scroll {
        flex: 1;

        min-height: 0;
        min-width: 0;

        overflow: auto;
        padding: 12px;

        background: var(--desktop-background);
    }

    .city-map {
        display: grid;

        grid-template-columns:
            repeat(var(--map-size), minmax(0, 1fr));

        width: min(100%, 740px);
        min-width: 560px;

        margin: 0 auto;

        border: 2px solid #526b46;
        background: #577a49;
    }

    .tile {
        position: relative;

        display: flex;
        align-items: center;
        justify-content: center;

        min-width: 0;
        aspect-ratio: 1;

        padding: 0;

        border: 1px solid #00000022;

        color: white;
        font-size: 11px;

        user-select: none;
        touch-action: manipulation;
    }

    .tile:hover {
        filter: brightness(1.2);
    }

    .tile.selected {
        outline: 2px solid #ffffff;
        outline-offset: -2px;
        z-index: 1;
    }

    .tile:focus-visible {
        outline: 2px solid #facc15;
        outline-offset: -2px;
        z-index: 2;
    }

    .land {
        background: #658b50;
    }

    .land-detail {
        width: 3px;
        height: 3px;
        background: #527340;
    }

    .water {
        background: #3979ad;
    }

    .residential {
        background: #43864a;
    }

    .commercial {
        background: #3278b5;
    }

    .industrial {
        background: #c6a23b;
        color: #18212d;
    }

    .road {
        background: #626a73;
    }

    .power {
        background: #b96c35;
    }

    .park {
        background: #216b40;
    }

    .bulldoze {
        background: #a93838;
    }

    .tile.residential,
    .tile.commercial,
    .tile.industrial {
        border-color: #ffffff22;
    }

    .tile.level-1 .tile-symbol,
    .tile.level-2 .tile-symbol,
    .tile.level-3 .tile-symbol {
        display: flex;
        align-items: center;
        justify-content: center;

        border: 1px solid #172033;

        background: #e2e8f0;
        color: #172033;

        font-weight: bold;
        line-height: 1;
    }

    .tile.level-1 .tile-symbol {
        width: 55%;
        height: 50%;
        font-size: 8px;
    }

    .tile.level-2 .tile-symbol {
        width: 68%;
        height: 65%;
        font-size: 9px;

        box-shadow: 1px 2px #00000044;
    }

    .tile.level-3 .tile-symbol {
        width: 82%;
        height: 82%;
        font-size: 10px;

        box-shadow: 2px 2px #00000055;
    }

    .tile-warning {
        position: absolute;
        right: 1px;
        top: 1px;

        width: 11px;
        height: 11px;

        border-radius: 2px;

        background: #b91c1c;
        color: white;

        font-weight: bold;
        font-size: 9px;
        line-height: 11px;
    }

    .map-legend {
        display: flex;
        flex-wrap: wrap;
        gap: 5px 12px;

        padding: 7px 9px;

        border-top:
            1px solid var(--desktop-border);

        font-size: 10px;
    }

    .map-legend span {
        display: flex;
        align-items: center;
        gap: 4px;
    }

    .map-legend i {
        width: 11px;
        height: 11px;

        border-radius: 2px;
    }

    .statistics {
        margin-bottom: 16px;
        font-size: 11px;
    }

    .statistics div {
        display: flex;
        justify-content: space-between;
        gap: 8px;

        padding: 5px 0;

        border-bottom:
            1px solid var(--desktop-border);
    }

    .statistics dt {
        opacity: 0.85;
    }

    .statistics dd {
        text-align: right;
        font-weight: 600;
        font-variant-numeric: tabular-nums;
    }

    .tax-control {
        display: flex;
        flex-direction: column;
        gap: 5px;

        margin-bottom: 18px;

        font-size: 12px;
    }

    .tax-control input {
        width: 100%;
        accent-color: var(--desktop-accent);
    }

    .demand-panel {
        display: flex;
        flex-direction: column;
        gap: 8px;

        margin-bottom: 18px;
    }

    .demand-row {
        display: grid;

        grid-template-columns:
            70px minmax(0, 1fr) 25px;

        gap: 5px;
        align-items: center;

        font-size: 10px;
    }

    .demand-track {
        height: 10px;

        overflow: hidden;

        border-radius: 2px;
        background: var(--desktop-background);
    }

    .demand-fill {
        height: 100%;
    }

    .status-bar {
        display: flex;
        flex-wrap: wrap;
        align-items: center;

        gap: 5px 12px;

        padding: 6px 9px;

        border-top:
            1px solid var(--desktop-border);

        font-size: 11px;
    }

    .operation-status {
        flex: 1;
    }

    .negative,
    .warning-text {
        color: #ef4444;
    }

    .running {
        color: #22a650;
        font-weight: bold;
    }

    .unsaved {
        color: var(--desktop-accent);
    }

    @media (max-width: 900px) {
        .workspace {
            grid-template-columns:
                135px minmax(0, 1fr) 200px;
        }
    }

    @media (max-width: 700px) {
        .city-app {
            height: auto;
            min-height: 100%;
        }

        .workspace {
            display: flex;
            flex-direction: column;

            overflow: visible;
        }

        .construction-panel,
        .overview-panel {
            overflow: visible;
            border: none;
        }

        .construction-panel {
            border-bottom:
                1px solid var(--desktop-border);
        }

        .construction-tools {
            display: grid;

            grid-template-columns:
                repeat(2, minmax(0, 1fr));
        }

        .instructions {
            display: none;
        }

        .map-scroll {
            flex: none;
            max-height: 65dvh;
            padding: 6px;
        }

        .map-legend {
            border-bottom:
                1px solid var(--desktop-border);
        }

        .toolbar-funds {
            margin-left: 0;
        }

        .overview-panel {
            padding: 12px;
        }
    }
</style>