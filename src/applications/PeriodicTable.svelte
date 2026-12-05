<script>
    import {
        elements,
        BLOCKS,
        DATA_VERSION,
        getElement
    } from '../data/chemicalElements.js';

    const groups = Array.from(
        { length: 18 },
        (_, index) => index + 1
    );

    const periods = Array.from(
        { length: 7 },
        (_, index) => index + 1
    );

    let selectedAtomicNumber = $state(1);

    let selectedElement = $derived(
        getElement(selectedAtomicNumber)
    );

    let properties = $derived([
        {
            label: 'Name',
            value: selectedElement.name
        },
        {
            label: 'Chemical symbol',
            value: selectedElement.symbol
        },
        {
            label: 'Atomic number',
            value: selectedElement.atomicNumber
        },
        {
            label: 'Protons',
            value: selectedElement.protons
        },
        {
            label: 'Electrons (neutral atom)',
            value: selectedElement.electrons
        },
        {
            label: 'Standard atomic weight',
            value:
                selectedElement.standardAtomicWeight ??
                'Not assigned'
        },
        {
            label: 'Period',
            value: selectedElement.period
        },
        {
            label: 'Group',
            value:
                selectedElement.group ??
                'Not individually numbered'
        },
        {
            label: 'Block',
            value: selectedElement.block + '-block'
        },
        {
            label: 'Family / series',
            value: selectedElement.family
        },
        {
            label: 'Natural occurrence',
            value: selectedElement.occurrence
        }
    ]);

    // Element activation extension point.
    //
    // Current implementation:
    // Display the selected element's properties.
    //
    // Future implementation:
    // Activate an element-specific application.

    function activateElement(atomicNumber) {
        const element = getElement(
            atomicNumber
        );

        if (!element) return;

        selectedAtomicNumber =
            element.atomicNumber;
    }
</script>

<div class="periodic-app">

    <!-- Application heading -->

    <header class="application-header">

        <div>
            <h2>Periodic Table of the Elements</h2>

            <p>
                Select an element to explore its properties.
            </p>
        </div>

        <div class="element-count">
            {elements.length} elements
        </div>

    </header>

    <!-- Block legend -->

    <div
        class="legend"
        aria-label="Electronic block legend"
    >

        {#each Object.entries(BLOCKS) as [key, block]}

            <div class="legend-item">

                <span
                    class="legend-color"
                    style:background={block.color}
                    aria-hidden="true"
                ></span>

                <span>{block.label}</span>

            </div>

        {/each}

    </div>

    <!-- Element properties -->

    <section
        class="properties-panel"
        aria-label="Selected element properties"
    >

        <div class="selected-element-summary">

            <div
                class="large-element"
                style:background={
                    BLOCKS[selectedElement.block].color
                }
            >

                <span class="large-number">
                    {selectedElement.atomicNumber}
                </span>

                <strong class="large-symbol">
                    {selectedElement.symbol}
                </strong>

                <span class="large-name">
                    {selectedElement.name}
                </span>

                <span class="large-weight">
                    {
                        selectedElement.standardAtomicWeight ??
                        '—'
                    }
                </span>

            </div>

            <div
                class="selected-element-description"
                aria-live="polite"
            >

                <h3>{selectedElement.name}</h3>

                <p>
                    Element
                    {selectedElement.atomicNumber}
                    ·
                    {selectedElement.block}-block
                </p>

                <p class="family-description">
                    {selectedElement.family}
                </p>

            </div>

        </div>

        <dl class="property-grid">

            {#each properties as property}

                <div class="property">

                    <dt>{property.label}</dt>

                    <dd>{property.value}</dd>

                </div>

            {/each}

        </dl>

    </section>

    <!-- Periodic table -->

    <section
        class="table-section"
        aria-label="Periodic table"
    >

        <div class="table-scroll">

            <div
                class="periodic-grid"
                role="group"
                aria-label="Chemical elements"
            >

                <!-- Group headings -->

                {#each groups as group}

                    <span
                        class="group-heading"
                        style:grid-column={group + 1}
                        style:grid-row={1}
                    >
                        {group}
                    </span>

                {/each}

                <!-- Period headings -->

                {#each periods as period}

                    <span
                        class="period-heading"
                        style:grid-column={1}
                        style:grid-row={period + 1}
                    >
                        {period}
                    </span>

                {/each}

                <!-- Chemical elements -->

                {#each elements as element (element.id)}

                    <button
                        type="button"
                        class="element-cell"
                        class:selected={
                            selectedAtomicNumber ===
                            element.atomicNumber
                        }
                        style:grid-column={
                            element.column + 1
                        }
                        style:grid-row={element.row}
                        style:background={
                            BLOCKS[element.block].color
                        }
                        aria-label={
                            `${element.name}, ` +
                            `atomic number ${element.atomicNumber}, ` +
                            `${element.block}-block`
                        }
                        aria-pressed={
                            selectedAtomicNumber ===
                            element.atomicNumber
                        }
                        title={
                            `${element.atomicNumber} — ` +
                            element.name
                        }
                        onclick={() =>
                            activateElement(
                                element.atomicNumber
                            )
                        }
                    >

                        <span class="atomic-number">
                            {element.atomicNumber}
                        </span>

                        <strong class="chemical-symbol">
                            {element.symbol}
                        </strong>

                        <span class="element-name">
                            {element.name}
                        </span>

                        <span class="atomic-weight">
                            {
                                element.standardAtomicWeight ??
                                '—'
                            }
                        </span>

                    </button>

                {/each}

                <!-- Inner-transition row references -->

                <span
                    class="series-marker"
                    style:grid-column={4}
                    style:grid-row={7}
                >
                    <strong>↙</strong>
                    <small>57–70</small>
                </span>

                <span
                    class="series-marker"
                    style:grid-column={4}
                    style:grid-row={8}
                >
                    <strong>↙</strong>
                    <small>89–102</small>
                </span>

                <!-- Detached row labels -->

                <span
                    class="series-label"
                    style:grid-column="2 / 5"
                    style:grid-row={10}
                >
                    Lanthanoid f-block
                </span>

                <span
                    class="series-label"
                    style:grid-column="2 / 5"
                    style:grid-row={11}
                >
                    Actinoid f-block
                </span>

            </div>

        </div>

    </section>

    <!-- Scientific data information -->

    <footer class="application-footer">

        <span>
            Atomic weights:
            <a
                href="https://www.ciaaw.org/abridged-atomic-weights.htm"
                target="_blank"
                rel="noopener noreferrer"
            >
                CIAAW {DATA_VERSION}
            </a>
        </span>

        <span>
            — Standard atomic weight not assigned
        </span>

        <span>
            Group 3: Sc, Y, Lu, Lr
        </span>

    </footer>

</div>

<style>
    .periodic-app {
        display: flex;
        flex-direction: column;

        min-height: 100%;
        min-width: 0;

        padding: 12px;
        gap: 12px;

        color: var(--desktop-text);
        background: var(--desktop-surface);

        font-size: 13px;
    }

    .application-header {
        display: flex;
        flex-wrap: wrap;

        align-items: center;
        justify-content: space-between;

        gap: 8px;
    }

    .application-header h2 {
        font-size: 21px;
        font-weight: 700;
    }

    .application-header p {
        margin-top: 3px;

        font-size: 12px;
        opacity: 0.8;
    }

    .element-count {
        padding: 6px 10px;

        border: 1px solid
            var(--desktop-border);

        border-radius: 5px;

        font-size: 12px;
        font-variant-numeric: tabular-nums;
    }

    /* Electronic block legend */

    .legend {
        display: flex;
        flex-wrap: wrap;

        align-items: center;
        gap: 8px 20px;

        padding: 8px 10px;

        border: 1px solid
            var(--desktop-border);

        border-radius: 5px;
    }

    .legend-item {
        display: flex;
        align-items: center;

        gap: 6px;

        font-size: 11px;
    }

    .legend-color {
        width: 15px;
        height: 15px;

        border: 1px solid #64748b;
        border-radius: 3px;
    }

    /* Selected element properties */

    .properties-panel {
        display: grid;

        grid-template-columns:
            minmax(240px, 1fr) 3fr;

        gap: 14px;

        padding: 12px;

        border: 1px solid
            var(--desktop-border);

        border-radius: 6px;

        background:
            var(--desktop-background);
    }

    .selected-element-summary {
        display: flex;
        align-items: center;

        gap: 14px;
    }

    .large-element {
        display: flex;
        flex-direction: column;

        align-items: center;
        justify-content: center;

        position: relative;

        width: 105px;
        height: 118px;

        flex-shrink: 0;

        border: 1px solid #64748b;
        border-radius: 5px;

        color: #172033;
    }

    .large-number {
        position: absolute;

        top: 6px;
        left: 8px;

        font-size: 13px;
        font-weight: 600;
    }

    .large-symbol {
        font-size: 38px;
        font-weight: 800;

        line-height: 1.2;
    }

    .large-name {
        max-width: 100%;

        padding: 0 3px;

        font-size: 11px;
        font-weight: 600;

        text-align: center;
        overflow-wrap: anywhere;
    }

    .large-weight {
        margin-top: 3px;

        font-size: 11px;
        font-variant-numeric: tabular-nums;
    }

    .selected-element-description {
        min-width: 0;
    }

    .selected-element-description h3 {
        font-size: 20px;
        font-weight: 700;

        overflow-wrap: anywhere;
    }

    .selected-element-description p {
        margin-top: 4px;

        font-size: 12px;
    }

    .family-description {
        opacity: 0.75;
    }

    .property-grid {
        display: grid;

        grid-template-columns:
            repeat(4, minmax(0, 1fr));

        align-content: center;

        gap: 8px;
    }

    .property {
        padding: 5px 8px;

        border-left: 2px solid
            var(--desktop-border);
    }

    .property dt {
        font-size: 10px;
        opacity: 0.8;
    }

    .property dd {
        margin-top: 3px;

        font-size: 12px;
        font-weight: 600;

        overflow-wrap: anywhere;
    }

    /* Periodic table layout */

    .table-section {
        min-width: 0;
    }

    .table-scroll {
        min-width: 0;

        overflow-x: auto;

        padding: 3px;
    }

    .periodic-grid {
        display: grid;

        grid-template-columns:
            20px repeat(18, minmax(58px, 1fr));

        grid-template-rows:
            20px
            repeat(7, minmax(68px, auto))
            12px
            repeat(2, minmax(68px, auto));

        gap: 3px;

        min-width: 1120px;
    }

    .group-heading,
    .period-heading {
        display: flex;

        align-items: center;
        justify-content: center;

        font-size: 11px;
        font-weight: 600;

        opacity: 0.85;
    }

    /* Chemical element cells */

    .element-cell {
        display: flex;
        flex-direction: column;

        align-items: center;
        justify-content: center;

        min-width: 0;
        min-height: 68px;

        padding: 3px 2px;

        border: 1px solid #64748b;
        border-radius: 3px;

        color: #172033;

        cursor: pointer;
        user-select: none;

        touch-action: manipulation;

        transition:
            filter 100ms,
            box-shadow 100ms;
    }

    .element-cell:hover {
        filter: brightness(1.09);
    }

    .element-cell.selected {
        box-shadow:
            inset 0 0 0 2px #172033,
            inset 0 0 0 4px #ffffff;

        border-color: #172033;
    }

    .element-cell:focus-visible {
        outline: 2px solid
            var(--desktop-accent);

        outline-offset: 2px;
        z-index: 1;
    }

    .atomic-number {
        align-self: flex-start;

        padding-left: 3px;

        font-size: 10px;
        font-weight: 600;

        line-height: 1;
    }

    .chemical-symbol {
        font-size: 22px;
        font-weight: 800;

        line-height: 1.2;
    }

    .element-name {
        max-width: 100%;

        font-size: 9px;
        line-height: 1.1;

        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
    }

    .atomic-weight {
        margin-top: 3px;

        font-size: 9px;
        font-variant-numeric: tabular-nums;

        line-height: 1;
    }

    /* Detached f-block references */

    .series-marker {
        display: none;
    }

    .series-label {
        display: flex;

        align-items: center;
        justify-content: flex-end;

        padding-right: 8px;

        font-size: 11px;
        font-weight: 600;
    }

    /* Scientific data footer */

    .application-footer {
        display: flex;
        flex-wrap: wrap;

        justify-content: space-between;

        gap: 6px 15px;

        padding-top: 8px;

        border-top: 1px solid
            var(--desktop-border);

        font-size: 10px;
        opacity: 0.85;
    }

    .application-footer a {
        color: var(--desktop-accent);
        text-decoration: underline;
    }

    @media (max-width: 1100px) {
        .properties-panel {
            grid-template-columns: 1fr;
        }

        .property-grid {
            grid-template-columns:
                repeat(3, minmax(0, 1fr));
        }
    }

    @media (max-width: 600px) {
        .periodic-app {
            padding: 8px;
            gap: 8px;
        }

        .application-header h2 {
            font-size: 17px;
        }

        .properties-panel {
            padding: 8px;
            gap: 10px;
        }

        .property-grid {
            grid-template-columns:
                repeat(2, minmax(0, 1fr));
        }

        .large-element {
            width: 80px;
            height: 90px;
        }

        .large-symbol {
            font-size: 30px;
        }

        .selected-element-description h3 {
            font-size: 18px;
        }
    }
</style>