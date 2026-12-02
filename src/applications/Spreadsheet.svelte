<script>
    import { onMount, tick } from 'svelte';

    import {
        ROWS,
        COLS,
        MAX_BYTES,
        MAX_CELL_LENGTH,
        address,
        coordinates,
        rangeAddresses,
        calculate,
        displayValue,
        isFormulaError,
        normalizeCell,
        normalizeCells,
        parseDelimited,
        csvToCells,
        cellsToCsv
    } from './spreadsheet/engine.js';

    const STORAGE_KEY =
        'softwareDeliveryFactory.spreadsheet.v1';

    const DEFAULT_FILENAME = 'Worksheet.json';
    const HISTORY_LIMIT = 30;

    const rowNumbers = Array.from(
        { length: ROWS },
        (_, index) => index
    );

    const columnNumbers = Array.from(
        { length: COLS },
        (_, index) => index
    );

    const encoder = new TextEncoder();

    let root = $state();
    let formulaInput = $state();
    let fileInput = $state();

    let cells = $state.raw({});

    let selected = $state('A1');
    let draft = $state('');
    let filename = $state(DEFAULT_FILENAME);

    let undoStack = $state.raw([]);
    let redoStack = $state.raw([]);

    let status = $state('Ready');
    let recoveryStatus = $state('Local recovery enabled');

    let busy = $state(false);
    let destroyed = false;

    let chartOpen = $state(false);
    let chartRange = $state('A1:A10');

    let values = $derived(calculate(cells));

    let selectedCell = $derived(
        cells[selected] ?? { raw: '' }
    );

    let chart = $derived.by(() => {
        if (!chartOpen) {
            return { items: [], maximum: 1, error: '' };
        }

        try {
            const references = rangeAddresses(chartRange);

            if (references.length > 20) {
                return {
                    items: [],
                    maximum: 1,
                    error: 'Select a range of up to 20 cells.'
                };
            }

            const items = references
                .map(reference => ({
                    reference,
                    value: values.get(reference)
                }))
                .filter(
                    item => typeof item.value === 'number'
                );

            const maximum = Math.max(
                1,
                ...items.map(item => Math.abs(item.value))
            );

            return {
                items,
                maximum,
                error: items.length
                    ? ''
                    : 'The range contains no numerical values.'
            };
        } catch {
            return {
                items: [],
                maximum: 1,
                error: 'Invalid chart range.'
            };
        }
    });

    function byteLength(value) {
        return encoder.encode(value).length;
    }

    function columnName(column) {
        return String.fromCharCode(65 + column);
    }

    function normalizeFilename(value) {
        const name = String(value)
            .trim()
            .replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_')
            .replace(/\.(json|csv)$/i, '')
            .replace(/[. ]+$/, '')
            .slice(0, 120);

        return `${name || 'Worksheet'}.json`;
    }

    function serialize(
        source = cells,
        name = filename
    ) {
        return JSON.stringify({
            format: 'Spreadsheet',
            version: 1,
            filename: normalizeFilename(name),
            rows: ROWS,
            columns: COLS,
            cells: source
        });
    }

    function verifyCapacity(source, name = filename) {
        if (byteLength(serialize(source, name)) > MAX_BYTES) {
            throw new Error(
                'Worksheet exceeds the 1 MiB storage limit.'
            );
        }
    }

    function persistWorksheet() {
        try {
            verifyCapacity(cells);

            localStorage.setItem(
                STORAGE_KEY,
                serialize()
            );

            recoveryStatus = 'Local recovery saved';
        } catch {
            recoveryStatus =
                'Local recovery unavailable — download the worksheet';
        }
    }

    function synchronizeDraft() {
        draft = cells[selected]?.raw ?? '';
    }

    function writeCell(target, reference, cell) {
        const normalized = normalizeCell(cell);

        if (
            normalized.raw === '' &&
            !normalized.bold &&
            !normalized.color &&
            !normalized.fill
        ) {
            delete target[reference];
        } else {
            target[reference] = normalized;
        }
    }

    function applyCells(next, message) {
        try {
            verifyCapacity(next);

            if (
                JSON.stringify(next) ===
                JSON.stringify(cells)
            ) {
                return true;
            }

            undoStack = [
                ...undoStack.slice(-(HISTORY_LIMIT - 1)),
                cells
            ];

            redoStack = [];

            cells = next;

            synchronizeDraft();
            persistWorksheet();

            status = message;

            return true;
        } catch (error) {
            status = error.message;

            synchronizeDraft();

            return false;
        }
    }

    function commitDraft() {
        const old = cells[selected] ?? { raw: '' };

        if (old.raw === draft) return true;

        try {
            const next = { ...cells };

            writeCell(next, selected, {
                ...old,
                raw: draft
            });

            return applyCells(
                next,
                `Updated ${selected}`
            );
        } catch (error) {
            status = error.message;

            synchronizeDraft();

            return false;
        }
    }

    function selectCell(reference) {
        if (selected === reference) return;

        if (!commitDraft()) return;

        selected = reference;

        synchronizeDraft();
    }

    async function focusCell() {
        await tick();

        root?.querySelector(
            `[data-cell="${selected}"]`
        )?.focus();
    }

    async function focusFormula(selectAll = true) {
        await tick();

        formulaInput?.focus();

        if (selectAll) {
            formulaInput?.select();
        } else if (formulaInput) {
            formulaInput.setSelectionRange(
                draft.length,
                draft.length
            );
        }
    }

    function moveSelection(rowOffset, colOffset) {
        const { row, col } = coordinates(selected);

        const nextRow = Math.max(
            0,
            Math.min(ROWS - 1, row + rowOffset)
        );

        const nextCol = Math.max(
            0,
            Math.min(COLS - 1, col + colOffset)
        );

        selectCell(address(nextRow, nextCol));

        focusCell();
    }

    function handleFormulaKey(event) {
        if (event.isComposing) return;

        if (event.key === 'Enter') {
            event.preventDefault();

            if (commitDraft()) {
                moveSelection(
                    event.shiftKey ? -1 : 1,
                    0
                );
            }
        }

        if (event.key === 'Escape') {
            event.preventDefault();

            synchronizeDraft();
            focusCell();
        }
    }

    function handleCellKey(event, reference) {
        if (event.isComposing) return;

        if (event.ctrlKey || event.metaKey) {
            const key = event.key.toLowerCase();

            if (key === 'z') {
                event.preventDefault();

                if (event.shiftKey) {
                    redo();
                } else {
                    undo();
                }
            } else if (key === 'y') {
                event.preventDefault();
                redo();
            } else if (key === 's') {
                event.preventDefault();
                saveWorksheet();
            }

            return;
        }

        if (event.altKey) return;

        selectCell(reference);

        const movements = {
            ArrowUp: [-1, 0],
            ArrowDown: [1, 0],
            ArrowLeft: [0, -1],
            ArrowRight: [0, 1],
            Enter: [event.shiftKey ? -1 : 1, 0]
        };

        if (Object.hasOwn(movements, event.key)) {
            event.preventDefault();

            moveSelection(...movements[event.key]);

            return;
        }

        if (
            event.key === 'Delete' ||
            event.key === 'Backspace'
        ) {
            event.preventDefault();

            clearCell();

            return;
        }

        if (event.key === 'F2') {
            event.preventDefault();

            focusFormula();

            return;
        }

        if (event.key.length === 1) {
            event.preventDefault();

            draft = event.key;

            focusFormula(false);
        }
    }

    function clearCell() {
        draft = '';

        commitDraft();
    }

    function formatCell(properties) {
        if (!commitDraft()) return;

        const next = { ...cells };

        writeCell(next, selected, {
            ...(cells[selected] ?? { raw: '' }),
            ...properties
        });

        applyCells(next, `Formatted ${selected}`);
    }

    function resetFormatting() {
        if (!commitDraft()) return;

        const next = { ...cells };

        writeCell(next, selected, {
            raw: cells[selected]?.raw ?? ''
        });

        applyCells(next, `Formatting cleared: ${selected}`);
    }

    // Undo and redo retain committed worksheet snapshots.

    function undo() {
        if (!commitDraft() || !undoStack.length) return;

        redoStack = [...redoStack, cells];

        cells = undoStack[undoStack.length - 1];

        undoStack = undoStack.slice(0, -1);

        synchronizeDraft();
        persistWorksheet();

        status = 'Undo';
    }

    function redo() {
        if (!commitDraft() || !redoStack.length) return;

        undoStack = [
            ...undoStack.slice(-(HISTORY_LIMIT - 1)),
            cells
        ];

        cells = redoStack[redoStack.length - 1];

        redoStack = redoStack.slice(0, -1);

        synchronizeDraft();
        persistWorksheet();

        status = 'Redo';
    }

    // Clipboard operations

    function pasteAt(reference, text) {
        try {
            if (byteLength(text) > MAX_BYTES) {
                throw new Error('Clipboard data is too large.');
            }

            const start = coordinates(reference);

            const rows = /[\t\r\n]/.test(text)
                ? parseDelimited(text, '\t')
                : [[text]];

            const next = { ...cells };

            for (let r = 0; r < rows.length; r++) {
                for (let c = 0; c < rows[r].length; c++) {
                    const row = start.row + r;
                    const col = start.col + c;

                    if (row >= ROWS || col >= COLS) {
                        throw new Error(
                            'Pasted data exceeds worksheet capacity.'
                        );
                    }

                    const key = address(row, col);

                    writeCell(next, key, {
                        ...(next[key] ?? { raw: '' }),
                        raw: rows[r][c]
                    });
                }
            }

            applyCells(
                next,
                `Pasted data at ${reference}`
            );
        } catch (error) {
            status = error.message;
        }
    }

    function handleCopy(event, reference) {
        if (!event.clipboardData) return;

        event.preventDefault();

        event.clipboardData.setData(
            'text/plain',
            cells[reference]?.raw ?? ''
        );

        status = `Copied ${reference}`;
    }

    function handlePaste(event, reference) {
        if (!event.clipboardData) return;

        event.preventDefault();

        if (!commitDraft()) return;

        pasteAt(
            reference,
            event.clipboardData.getData('text/plain')
        );
    }

    async function copySelected() {
        if (!commitDraft()) return;

        try {
            const reference = selected;

            await navigator.clipboard.writeText(
                cells[reference]?.raw ?? ''
            );

            if (!destroyed) {
                status = `Copied ${reference}`;
            }
        } catch {
            status = 'Select a cell and use Ctrl+C.';
        }
    }

    async function pasteSelected() {
        if (!commitDraft()) return;

        const reference = selected;
        const previous = cells;

        try {
            const text = await navigator.clipboard.readText();

            if (destroyed) return;

            if (
                selected !== reference ||
                cells !== previous ||
                draft !== (cells[selected]?.raw ?? '')
            ) {
                status =
                    'Worksheet changed. Paste again.';
                return;
            }

            pasteAt(reference, text);
        } catch {
            status = 'Select a cell and use Ctrl+V.';
        }
    }

    // Worksheet file management

    function replaceWorksheet(source, name) {
        const next = normalizeCells(source);
        const nextName = normalizeFilename(name);

        verifyCapacity(next, nextName);

        cells = next;
        filename = nextName;

        undoStack = [];
        redoStack = [];

        selected = 'A1';

        chartOpen = false;

        synchronizeDraft();
        persistWorksheet();
    }

    function confirmReplacement() {
        return (
            Object.keys(cells).length === 0 ||
            window.confirm(
                'Replace the current worksheet? ' +
                'Download it first if you want to retain a copy.'
            )
        );
    }

    function newWorksheet() {
        if (!commitDraft()) return;
        if (!confirmReplacement()) return;

        replaceWorksheet({}, DEFAULT_FILENAME);

        status = 'New worksheet created';
    }

    function openWorksheet() {
        if (!commitDraft() || busy) return;

        fileInput?.click();
    }

    async function readFile(event) {
        const file = event.currentTarget.files?.[0];

        event.currentTarget.value = '';

        if (!file || busy) return;

        if (file.size > MAX_BYTES) {
            status = 'File exceeds the 1 MiB limit.';
            return;
        }

        busy = true;

        try {
            const text = await file.text();

            if (destroyed) return;

            let next;
            let name = file.name;

            if (/\.json$/i.test(file.name)) {
                const data = JSON.parse(text);

                if (
                    data.format !== 'Spreadsheet' ||
                    data.version !== 1 ||
                    data.rows !== ROWS ||
                    data.columns !== COLS
                ) {
                    throw new Error(
                        'Unsupported spreadsheet document.'
                    );
                }

                next = normalizeCells(data.cells);

                if (typeof data.filename === 'string') {
                    name = data.filename;
                }
            } else if (/\.csv$/i.test(file.name)) {
                next = csvToCells(text);
            } else {
                throw new Error(
                    'Unsupported file format.'
                );
            }

            verifyCapacity(
                next,
                normalizeFilename(name)
            );

            if (!commitDraft()) return;
            if (!confirmReplacement()) return;

            replaceWorksheet(next, name);

            status = `Opened ${file.name}`;
        } catch (error) {
            status =
                error.message || 'Unable to open file.';
        } finally {
            busy = false;
        }
    }

    function downloadFile(name, contents, type) {
        const blob = new Blob(
            [contents],
            { type }
        );

        if (blob.size > MAX_BYTES) {
            status = 'Export exceeds the 1 MiB limit.';
            return false;
        }

        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');

        link.href = url;
        link.download = name;

        document.body.appendChild(link);
        link.click();
        link.remove();

        setTimeout(
            () => URL.revokeObjectURL(url),
            1000
        );

        return true;
    }

    function saveWorksheet() {
        if (!commitDraft()) return;

        const requestedName = window.prompt(
            'Save worksheet as:',
            filename
        );

        if (requestedName === null) return;

        const nextName = normalizeFilename(requestedName);

        try {
            verifyCapacity(cells, nextName);

            if (
                downloadFile(
                    nextName,
                    serialize(cells, nextName),
                    'application/json;charset=utf-8'
                )
            ) {
                filename = nextName;

                persistWorksheet();

                status = 'Worksheet download initiated';
            }
        } catch (error) {
            status = error.message;
        }
    }

    function exportCsv() {
        if (!commitDraft()) return;

        const name = filename.replace(
            /\.json$/i,
            '.csv'
        );

        if (
            downloadFile(
                name,
                cellsToCsv(cells, calculate(cells)),
                'text/csv;charset=utf-8'
            )
        ) {
            status = 'CSV export initiated';
        }
    }

    function showHelp() {
        window.alert(
            'Spreadsheet\n\n' +
            'Select a cell and type, or edit its formula bar.\n' +
            'Double-click or press F2 to edit a cell.\n' +
            'Enter commits a value. Escape cancels editing.\n' +
            'Arrow keys navigate the worksheet.\n' +
            'Delete clears a cell.\n\n' +
            'Begin a formula with =.\n' +
            'Operators: + - * / ^ ( )\n\n' +
            'Functions:\n' +
            'SUM, AVERAGE, MIN, MAX, COUNT,\n' +
            'ABS, SQRT, ROUND.\n\n' +
            'Ranges: A1:A10\n' +
            'Native format: JSON\n' +
            'CSV contains calculated values, not formulas.\n\n' +
            'Committed changes are recovered locally.\n' +
            'Download important worksheets separately.'
        );
    }

    onMount(() => {
        try {
            const stored = localStorage.getItem(STORAGE_KEY);

            if (stored) {
                const data = JSON.parse(stored);

                if (
                    data.format !== 'Spreadsheet' ||
                    data.version !== 1 ||
                    data.rows !== ROWS ||
                    data.columns !== COLS
                ) {
                    throw new Error(
                        'Unsupported recovery document.'
                    );
                }

                replaceWorksheet(
                    data.cells,
                    data.filename ?? DEFAULT_FILENAME
                );

                status = 'Worksheet recovered';
            }
        } catch {
            recoveryStatus =
                'Unable to restore local worksheet';
        }

        return () => {
            destroyed = true;
        };
    });
</script>

<div class="spreadsheet" bind:this={root}>

    <input
        type="file"
        accept=".json,.csv"
        bind:this={fileInput}
        onchange={readFile}
        hidden
    />

    <!-- File and editing controls -->

    <div class="toolbar" aria-label="Spreadsheet commands">

        <div class="tool-group">

            <button type="button" onclick={newWorksheet}>
                New
            </button>

            <button
                type="button"
                disabled={busy}
                onclick={openWorksheet}
            >
                Open / Import
            </button>

            <button type="button" onclick={saveWorksheet}>
                Save
            </button>

            <button type="button" onclick={exportCsv}>
                Export CSV
            </button>

        </div>

        <div class="tool-group">

            <button
                type="button"
                disabled={!undoStack.length}
                onclick={undo}
            >
                Undo
            </button>

            <button
                type="button"
                disabled={!redoStack.length}
                onclick={redo}
            >
                Redo
            </button>

            <button type="button" onclick={copySelected}>
                Copy
            </button>

            <button type="button" onclick={pasteSelected}>
                Paste
            </button>

            <button type="button" onclick={clearCell}>
                Clear
            </button>

        </div>

        <div class="tool-group">

            <button
                type="button"
                class="bold-button"
                class:active={selectedCell.bold}
                aria-label="Bold cell"
                aria-pressed={selectedCell.bold === true}
                onclick={() =>
                    formatCell({
                        bold: !selectedCell.bold
                    })}
            >
                B
            </button>

            <label class="color-control">
                Text
                <input
                    type="color"
                    aria-label="Cell text color"
                    value={selectedCell.color ?? '#111827'}
                    onchange={(event) =>
                        formatCell({
                            color: event.currentTarget.value
                        })}
                />
            </label>

            <label class="color-control">
                Fill
                <input
                    type="color"
                    aria-label="Cell fill color"
                    value={selectedCell.fill ?? '#ffffff'}
                    onchange={(event) =>
                        formatCell({
                            fill: event.currentTarget.value
                        })}
                />
            </label>

            <button
                type="button"
                onclick={resetFormatting}
            >
                Reset format
            </button>

        </div>

        <div class="tool-group">

            <button
                type="button"
                aria-expanded={chartOpen}
                onclick={() => chartOpen = !chartOpen}
            >
                Chart
            </button>

            <button type="button" onclick={showHelp}>
                Help
            </button>

        </div>

    </div>

    <!-- Formula bar -->

    <div class="formula-bar">

        <span class="cell-address">
            {selected}
        </span>

        <span class="formula-symbol">ƒx</span>

        <input
            type="text"
            class="formula-input"
            aria-label={`Contents of ${selected}`}
            placeholder="Enter text, a number or a formula"
            maxlength={MAX_CELL_LENGTH}
            bind:this={formulaInput}
            bind:value={draft}
            onkeydown={handleFormulaKey}
            onblur={commitDraft}
        />

        <button
            type="button"
            onclick={() => {
                commitDraft();
                focusCell();
            }}
        >
            Apply
        </button>

    </div>

    <!-- Worksheet and optional chart -->

    <div class="workspace">

        <div class="worksheet-scroll">

            <table aria-label="Spreadsheet worksheet">

                <thead>

                    <tr>

                        <th
                            class="corner"
                            aria-label="Row numbers"
                        ></th>

                        {#each columnNumbers as col}

                            <th
                                scope="col"
                                class:active-header={
                                    coordinates(selected).col === col
                                }
                            >
                                {columnName(col)}
                            </th>

                        {/each}

                    </tr>

                </thead>

                <tbody>

                    {#each rowNumbers as row}

                        <tr>

                            <th
                                scope="row"
                                class="row-header"
                                class:active-header={
                                    coordinates(selected).row === row
                                }
                            >
                                {row + 1}
                            </th>

                            {#each columnNumbers as col}

                                {@const reference = address(row, col)}
                                {@const cell = cells[reference]}
                                {@const value = values.get(reference)}

                                <td>

                                    <button
                                        type="button"
                                        class="worksheet-cell"
                                        class:selected-cell={
                                            reference === selected
                                        }
                                        class:numeric-cell={
                                            typeof value === 'number'
                                        }
                                        class:error-cell={
                                            isFormulaError(value)
                                        }
                                        class:bold-cell={
                                            cell?.bold === true
                                        }
                                        style:color={
                                            cell?.color || undefined
                                        }
                                        style:background-color={
                                            cell?.fill || undefined
                                        }
                                        data-cell={reference}
                                        tabindex={
                                            reference === selected
                                                ? 0
                                                : -1
                                        }
                                        aria-label={`${reference}: ${
                                            displayValue(value) || 'empty'
                                        }`}
                                        title={
                                            cell?.raw ?? ''
                                        }
                                        onclick={() =>
                                            selectCell(reference)}
                                        ondblclick={() => {
                                            selectCell(reference);
                                            focusFormula();
                                        }}
                                        onkeydown={(event) =>
                                            handleCellKey(
                                                event,
                                                reference
                                            )}
                                        oncopy={(event) =>
                                            handleCopy(
                                                event,
                                                reference
                                            )}
                                        onpaste={(event) =>
                                            handlePaste(
                                                event,
                                                reference
                                            )}
                                    >
                                        {displayValue(value)}
                                    </button>

                                </td>

                            {/each}

                        </tr>

                    {/each}

                </tbody>

            </table>

        </div>

        {#if chartOpen}

            <aside
                class="chart-panel"
                aria-label="Worksheet bar chart"
            >

                <div class="chart-header">

                    <strong>Bar chart</strong>

                    <button
                        type="button"
                        aria-label="Close chart"
                        onclick={() => chartOpen = false}
                    >
                        ×
                    </button>

                </div>

                <label class="range-control">
                    Data range

                    <input
                        type="text"
                        bind:value={chartRange}
                        placeholder="A1:A10"
                        maxlength="20"
                    />
                </label>

                {#if chart.error}

                    <p class="chart-message">
                        {chart.error}
                    </p>

                {:else}

                    <svg
                        viewBox={`0 0 400 ${chart.items.length * 30 + 20}`}
                        role="img"
                        aria-label={`Bar chart of ${chartRange}`}
                    >

                        <line
                            x1="180"
                            x2="180"
                            y1="5"
                            y2={chart.items.length * 30 + 10}
                            stroke="#94A3B8"
                        />

                        {#each chart.items as item, index}

                            {@const barWidth =
                                Math.abs(item.value) /
                                chart.maximum * 110}

                            <text
                                x="8"
                                y={index * 30 + 23}
                                fill="currentColor"
                                font-size="12"
                            >
                                {item.reference}
                            </text>

                            <rect
                                x={
                                    item.value < 0
                                        ? 180 - barWidth
                                        : 180
                                }
                                y={index * 30 + 7}
                                width={barWidth}
                                height="21"
                                rx="2"
                                fill={
                                    item.value < 0
                                        ? '#DC2626'
                                        : '#2563EB'
                                }
                            />

                            <text
                                x="298"
                                y={index * 30 + 23}
                                fill="currentColor"
                                font-size="11"
                            >
                                {Number(
                                    item.value.toPrecision(5)
                                )}
                            </text>

                        {/each}

                    </svg>

                {/if}

            </aside>

        {/if}

    </div>

    <!-- Worksheet status bar -->

    <div class="status-bar">

        <span class="sheet-tab">Sheet 1</span>

        <span>{filename}</span>

        <span>Cell: {selected}</span>

        <span>100 rows × 26 columns</span>

        <span class="operation-status" role="status">
            {busy ? 'Opening worksheet...' : status}
        </span>

        <span class="recovery-status">
            {recoveryStatus}
        </span>

    </div>

</div>

<style>
    .spreadsheet {
        display: flex;
        flex-direction: column;
        height: 100%;
        min-height: 0;
        min-width: 0;
        width: 100%;
        overflow: hidden;
        background: var(--desktop-surface);
        color: var(--desktop-text);
        font-size: 13px;
    }

    button {
        cursor: pointer;
        white-space: nowrap;
    }

    button:focus-visible,
    input:focus-visible {
        outline: 2px solid #2563EB;
        outline-offset: -2px;
    }

    button:disabled {
        opacity: 0.45;
        cursor: default;
    }

    .toolbar,
    .formula-bar {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 6px;
        padding: 7px;
        border-bottom: 1px solid var(--desktop-border);
    }

    .tool-group {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 4px;
        padding-right: 7px;
        border-right: 1px solid var(--desktop-border);
        max-width: 100%;
    }

    .toolbar button,
    .formula-bar button,
    .chart-header button {
        border: 1px solid var(--desktop-border);
        border-radius: 4px;
        padding: 5px 8px;
    }

    .toolbar button:not(:disabled):hover,
    .formula-bar button:hover {
        background: color-mix(
            in srgb,
            var(--desktop-accent) 18%,
            transparent
        );
    }

    .bold-button {
        font-weight: bold;
        min-width: 32px;
    }

    .active {
        background: color-mix(
            in srgb,
            var(--desktop-accent) 25%,
            transparent
        );
    }

    .color-control {
        display: flex;
        align-items: center;
        gap: 4px;
    }

    .color-control input {
        width: 28px;
        height: 27px;
        cursor: pointer;
    }

    .formula-bar {
        flex-wrap: nowrap;
    }

    .cell-address {
        width: 54px;
        padding: 5px;
        text-align: center;
        font-weight: bold;
        border: 1px solid var(--desktop-border);
        border-radius: 3px;
    }

    .formula-symbol {
        font-size: 16px;
        font-style: italic;
        padding: 0 5px;
    }

    .formula-input,
    .range-control input {
        min-width: 0;
        padding: 6px 8px;
        color: var(--desktop-text);
        background: var(--desktop-background);
        border: 1px solid var(--desktop-border);
        border-radius: 4px;
    }

    .formula-input {
        flex: 1;
        font-family: monospace;
        font-size: 14px;
    }

    .workspace {
        display: flex;
        flex: 1;
        min-height: 0;
        min-width: 0;
        overflow: hidden;
    }

    .worksheet-scroll {
        flex: 1;
        min-height: 0;
        min-width: 0;
        overflow: auto;
        background: #FFFFFF;
        color: #111827;
    }

    table {
        border-collapse: separate;
        border-spacing: 0;
        table-layout: fixed;
        width: max-content;
        font-size: 13px;
    }

    th {
        background: #E2E8F0;
        color: #334155;
        height: 28px;
        min-width: 110px;
        border-right: 1px solid #CBD5E1;
        border-bottom: 1px solid #CBD5E1;
        font-weight: 500;
        text-align: center;
    }

    thead th {
        position: sticky;
        top: 0;
        z-index: 3;
    }

    .row-header,
    .corner {
        position: sticky;
        left: 0;
        width: 42px;
        min-width: 42px;
        max-width: 42px;
        z-index: 2;
    }

    .corner {
        z-index: 4;
    }

    .active-header {
        background: #BFDBFE;
        color: #1E40AF;
        font-weight: bold;
    }

    td {
        padding: 0;
        width: 110px;
        min-width: 110px;
        height: 28px;
        border-right: 1px solid #DCE2EA;
        border-bottom: 1px solid #DCE2EA;
    }

    .worksheet-cell {
        box-sizing: border-box;
        display: block;
        width: 110px;
        height: 28px;
        padding: 3px 6px;
        background: #FFFFFF;
        color: #111827;
        text-align: left;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        border: 0;
        border-radius: 0;
    }

    .worksheet-cell:hover {
        box-shadow: inset 0 0 0 1px #93C5FD;
    }

    .selected-cell {
        outline: 2px solid #2563EB;
        outline-offset: -2px;
    }

    .numeric-cell {
        text-align: right;
    }

    .error-cell {
        color: #DC2626;
    }

    .bold-cell {
        font-weight: bold;
    }

    .chart-panel {
        flex: 0 0 320px;
        width: 320px;
        min-width: 0;
        padding: 12px;
        overflow: auto;
        border-left: 1px solid var(--desktop-border);
    }

    .chart-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 10px;
    }

    .range-control {
        display: flex;
        flex-direction: column;
        gap: 5px;
        margin-bottom: 12px;
    }

    .chart-panel svg {
        display: block;
        width: 100%;
        height: auto;
    }

    .chart-message {
        font-size: 12px;
        opacity: 0.75;
    }

    .status-bar {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 6px 12px;
        padding: 5px 8px;
        border-top: 1px solid var(--desktop-border);
        font-size: 11px;
    }

    .sheet-tab {
        font-weight: bold;
        padding: 4px 10px;
        border-bottom: 2px solid var(--desktop-accent);
    }

    .operation-status {
        flex: 1;
    }

    .recovery-status {
        color: var(--desktop-accent);
    }

    @media (max-width: 640px) {
        .toolbar {
            flex-shrink: 0;
            flex-wrap: nowrap;
            overflow-x: auto;
        }

        .tool-group {
            flex-shrink: 0;
            flex-wrap: nowrap;
        }

        .workspace {
            flex-direction: column;
        }

        .worksheet-scroll {
            min-height: 80px;
        }

        .chart-panel {
            flex: 0 1 auto;
            width: 100%;
            max-height: 35vh;
            border-left: 0;
            border-top: 1px solid var(--desktop-border);
        }

        .formula-input {
            font-size: 16px;
        }

        .status-bar {
            font-size: 10px;
        }
    }
</style>