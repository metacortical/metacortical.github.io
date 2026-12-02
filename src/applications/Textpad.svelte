<script>
    import { onMount, tick } from 'svelte';

    const STORAGE_KEY = 'softwareDeliveryFactory.textpad.v1';
    const DEFAULT_FILENAME = 'Untitled.txt';
    const MAX_BYTES = 1024 * 1024;

    const encoder = new TextEncoder();

    function byteLength(value) {
        return encoder.encode(value).length;
    }

    function normalizeText(value) {
        return value.replace(/\r\n?/g, '\n');
    }

    function characterCount(value) {
        let count = 0;

        for (const character of value) {
            count++;
        }

        return count;
    }

    function restoreDocument() {
        const fallback = {
            text: '',
            filename: DEFAULT_FILENAME,
            modified: false,
            wordWrap: true
        };

        try {
            const stored = localStorage.getItem(STORAGE_KEY);

            if (!stored) return fallback;

            const document = JSON.parse(stored);

            if (
                typeof document.text !== 'string' ||
                byteLength(document.text) > MAX_BYTES
            ) {
                return fallback;
            }

            return {
                text: normalizeText(document.text),
                filename:
                    typeof document.filename === 'string' &&
                    document.filename.trim()
                        ? document.filename
                        : DEFAULT_FILENAME,
                modified: document.modified === true,
                wordWrap: document.wordWrap !== false
            };
        } catch {
            return fallback;
        }
    }

    const initialDocument = restoreDocument();

    let text = $state(initialDocument.text);
    let filename = $state(initialDocument.filename);
    let modified = $state(initialDocument.modified);
    let wordWrap = $state(initialDocument.wordWrap);

    let searchText = $state('');
    let replacementText = $state('');
    let searchVisible = $state(false);
    let replaceVisible = $state(false);

    let status = $state('');
    let storageAvailable = $state(true);
    let busy = $state(false);

    let caret = $state(0);
    let documentVersion = $state(0);

let root;
let editor = $state();
let fileInput;
let searchInput = $state();

    let persistenceTimer;
    let destroyed = false;

    let characters = $derived(
        characterCount(text)
    );

    let totalLines = $derived(
        text.split('\n').length
    );

    let line = $derived(
        text.slice(0, caret).split('\n').length
    );

    let column = $derived(
        characterCount(
            text.slice(
                text.lastIndexOf('\n', caret - 1) + 1,
                caret
            )
        ) + 1
    );

    function persistDocument() {
        clearTimeout(persistenceTimer);

        try {
            localStorage.setItem(
                STORAGE_KEY,
                JSON.stringify({
                    text,
                    filename,
                    modified,
                    wordWrap
                })
            );

            storageAvailable = true;
        } catch {
            storageAvailable = false;
        }
    }

    function schedulePersistence() {
        clearTimeout(persistenceTimer);

        persistenceTimer = setTimeout(
            persistDocument,
            250
        );
    }

    function updateCaret() {
        if (!editor) return;

        caret = editor.selectionStart ?? 0;
    }

    function handleInput(event) {
        const nextText = event.currentTarget.value;

        if (byteLength(nextText) > MAX_BYTES) {
            const position = Math.min(
                event.currentTarget.selectionStart,
                text.length
            );

            event.currentTarget.value = text;

            event.currentTarget.setSelectionRange(
                position,
                position
            );

            updateCaret();

            status = 'Maximum document size: 1 MiB.';

            return;
        }

        text = nextText;
        modified = true;
        status = '';

        updateCaret();
        schedulePersistence();
    }

    function confirmReplacement() {
        return !modified || window.confirm(
            'The current document has unsaved changes. ' +
            'Replace it without downloading a copy?'
        );
    }

    async function establishDocument(
        content,
        nextFilename
    ) {
        text = normalizeText(content);
        filename = nextFilename;
        modified = false;
        caret = 0;

        documentVersion++;

        persistDocument();

        await tick();

        if (destroyed || !editor) return;

        editor.focus();
        editor.setSelectionRange(0, 0);
        updateCaret();
    }

    async function newDocument() {
        if (busy || !confirmReplacement()) return;

        await establishDocument(
            '',
            DEFAULT_FILENAME
        );

        status = 'New document created.';
    }

    function chooseFile() {
        if (busy) return;

        fileInput?.click();
    }

    async function openFile(event) {
        const input = event.currentTarget;
        const file = input.files?.[0];

        input.value = '';

        if (!file || busy) return;

        if (file.size > MAX_BYTES) {
            status = 'File exceeds the 1 MiB limit.';
            return;
        }

        if (!confirmReplacement()) return;

        busy = true;

        try {
            const buffer = await file.arrayBuffer();

            if (destroyed) return;

            const decoded = new TextDecoder(
                'utf-8',
                { fatal: true }
            ).decode(buffer);

            if (decoded.includes('\0')) {
                throw new Error('Binary data');
            }

            const content = normalizeText(decoded);

            if (byteLength(content) > MAX_BYTES) {
                status = 'Document exceeds the size limit.';
                return;
            }

            await establishDocument(
                content,
                file.name
            );

            status = `Opened ${file.name}`;
        } catch {
            status =
                'Unable to open the file. ' +
                'Select a valid UTF-8 text file.';
        } finally {
            busy = false;

            await tick();

            if (!destroyed) {
                editor?.focus();
            }
        }
    }

    function downloadDocument(saveAs = false) {
        if (busy) return;

        let targetName = filename;

        if (saveAs) {
            const requestedName = window.prompt(
                'Save document as:',
                filename
            );

            if (
                requestedName === null ||
                !requestedName.trim()
            ) {
                return;
            }

            targetName = requestedName
                .trim()
                .replace(
                    /[<>:"\/\\|?*\x00-\x1f]/g,
                    '_'
                );

            if (!targetName.includes('.')) {
                targetName += '.txt';
            }
        }

        let url;
        let link;

        try {
            const blob = new Blob(
                [text],
                {
                    type: 'text/plain;charset=utf-8'
                }
            );

            url = URL.createObjectURL(blob);

            link = document.createElement('a');

            link.href = url;
            link.download = targetName;

            document.body.appendChild(link);
            link.click();

            filename = targetName;
            modified = false;

            status =
                `Download requested: ${targetName}`;

            persistDocument();
        } catch {
            status = 'Unable to download the document.';
        } finally {
            link?.remove();

            if (url) {
                setTimeout(
                    () => URL.revokeObjectURL(url),
                    60000
                );
            }
        }
    }

    function saveDocument() {
        downloadDocument(false);
    }

    function saveDocumentAs() {
        downloadDocument(true);
    }

    function toggleWordWrap() {
        wordWrap = !wordWrap;

        schedulePersistence();
    }

    async function showFind(replace = false) {
        searchVisible = true;
        replaceVisible = replace;

        await tick();

        searchInput?.focus();
        searchInput?.select();
    }

    async function closeFind() {
        searchVisible = false;
        replaceVisible = false;

        await tick();

        editor?.focus();
    }

    function selectAll() {
        editor?.focus();
        editor?.select();

        updateCaret();
    }

    function findNext() {
        if (!editor || !searchText) return;

        const start = editor.selectionStart;
        const end = editor.selectionEnd;

        const currentSelection = text.slice(
            start,
            end
        );

        const offset =
            currentSelection === searchText
                ? end
                : start;

        let index = text.indexOf(
            searchText,
            offset
        );

        if (index === -1 && offset > 0) {
            index = text.indexOf(searchText, 0);
        }

        if (index === -1) {
            status = 'Text not found.';
            return;
        }

        editor.focus();

        editor.setSelectionRange(
            index,
            index + searchText.length
        );

        updateCaret();

        status = 'Occurrence found.';
    }

    async function replaceSelection() {
        if (!editor || !searchText) return;

        const start = editor.selectionStart;
        const end = editor.selectionEnd;

        if (text.slice(start, end) !== searchText) {
            findNext();
            return;
        }

        const nextText =
            text.slice(0, start) +
            replacementText +
            text.slice(end);

        if (byteLength(nextText) > MAX_BYTES) {
            status = 'Replacement exceeds document limit.';
            return;
        }

        if (nextText !== text) {
            text = nextText;
            modified = true;

            schedulePersistence();
        }

        await tick();

        if (destroyed || !editor) return;

        editor.focus();

        const position =
            start + replacementText.length;

        editor.setSelectionRange(
            position,
            position
        );

        updateCaret();

        status = 'Occurrence replaced.';
    }

    async function replaceAll() {
        if (!searchText) return;

        const parts = text.split(searchText);
        const count = parts.length - 1;

        if (count === 0) {
            status = 'Text not found.';
            return;
        }

        const estimatedBytes =
            byteLength(text) +
            count * (
                byteLength(replacementText) -
                byteLength(searchText)
            );

        if (estimatedBytes > MAX_BYTES) {
            status = 'Replacement exceeds document limit.';
            return;
        }

        const nextText = parts.join(
            replacementText
        );

        if (byteLength(nextText) > MAX_BYTES) {
            status = 'Replacement exceeds document limit.';
            return;
        }

        if (nextText !== text) {
            text = nextText;
            modified = true;

            schedulePersistence();
        }

        await tick();

        if (destroyed || !editor) return;

        editor.focus();
        editor.setSelectionRange(0, 0);

        updateCaret();

        status =
            `${count} occurrence(s) replaced.`;
    }

    function handleKeyboard(event) {
        if (event.isComposing || busy) return;

        if (
            event.key === 'Escape' &&
            searchVisible
        ) {
            event.preventDefault();
            closeFind();
            return;
        }

        if (
            !(event.ctrlKey || event.metaKey) ||
            event.altKey
        ) {
            return;
        }

        const key = event.key.toLowerCase();

        switch (key) {
            case 'n':
                event.preventDefault();
                newDocument();
                break;

            case 'o':
                event.preventDefault();
                chooseFile();
                break;

            case 's':
                event.preventDefault();

                if (event.shiftKey) {
                    saveDocumentAs();
                } else {
                    saveDocument();
                }

                break;

            case 'f':
                event.preventDefault();
                showFind(false);
                break;

            case 'h':
                event.preventDefault();
                showFind(true);
                break;
        }
    }

    onMount(() => {
        root.addEventListener(
            'keydown',
            handleKeyboard
        );

        window.addEventListener(
            'pagehide',
            persistDocument
        );

        persistDocument();

        editor?.focus();

        return () => {
            destroyed = true;

            root.removeEventListener(
                'keydown',
                handleKeyboard
            );

            window.removeEventListener(
                'pagehide',
                persistDocument
            );

            clearTimeout(persistenceTimer);

            persistDocument();
        };
    });
</script>

<div class="textpad" bind:this={root}>

    <fieldset disabled={busy}>

        <div class="editor-toolbar">

            <button
                type="button"
                onclick={newDocument}
                title="New document (Ctrl+N)"
            >
                New
            </button>

            <button
                type="button"
                onclick={chooseFile}
                title="Open file (Ctrl+O)"
            >
                Open
            </button>

            <button
                type="button"
                onclick={saveDocument}
                title="Save file (Ctrl+S)"
            >
                Save
            </button>

            <button
                type="button"
                onclick={saveDocumentAs}
                title="Save as (Ctrl+Shift+S)"
            >
                Save As
            </button>

            <span class="separator"></span>

            <button
                type="button"
                onclick={() => showFind(false)}
                title="Find text (Ctrl+F)"
            >
                Find
            </button>

            <button
                type="button"
                onclick={() => showFind(true)}
                title="Replace text (Ctrl+H)"
            >
                Replace
            </button>

            <button
                type="button"
                onclick={selectAll}
            >
                Select All
            </button>

            <button
                type="button"
                onclick={toggleWordWrap}
                class:active={wordWrap}
                aria-pressed={wordWrap}
            >
                Wrap
            </button>

        </div>

        <input
            type="file"
            bind:this={fileInput}
            onchange={openFile}
            accept="text/*,.txt,.md,.csv,.json,.xml,.log,.ini,.cfg,.js,.css,.html"
            hidden
        />

        <div class="document-header">

            <span class="document-name">
                {modified ? '* ' : ''}{filename}
            </span>

            <span class="document-state">
                {modified
                    ? 'Modified'
                    : 'Not modified'}
            </span>

        </div>

        {#if searchVisible}

            <div class="search-panel">

                <div class="search-row">

                    <input
                        type="text"
                        bind:this={searchInput}
                        bind:value={searchText}
                        placeholder="Find text"
                        aria-label="Find text"
                        onkeydown={(event) => {
                            if (event.key === 'Enter') {
                                event.preventDefault();
                                findNext();
                            }
                        }}
                    />

                    <button
                        type="button"
                        onclick={findNext}
                        disabled={!searchText}
                    >
                        Find Next
                    </button>

                    <button
                        type="button"
                        onclick={closeFind}
                        aria-label="Close find panel"
                    >
                        ×
                    </button>

                </div>

                {#if replaceVisible}

                    <div class="search-row">

                        <input
                            type="text"
                            bind:value={replacementText}
                            placeholder="Replace with"
                            aria-label="Replacement text"
                        />

                        <button
                            type="button"
                            onclick={replaceSelection}
                            disabled={!searchText}
                        >
                            Replace
                        </button>

                        <button
                            type="button"
                            onclick={replaceAll}
                            disabled={!searchText}
                        >
                            Replace All
                        </button>

                    </div>

                {/if}

            </div>

        {/if}

        {#key documentVersion}

            <textarea
                bind:this={editor}
                value={text}
                oninput={handleInput}
                onselect={updateCaret}
                onclick={updateCaret}
                onkeyup={updateCaret}
                wrap={wordWrap ? 'soft' : 'off'}
                class:nowrap={!wordWrap}
                aria-label="Textpad document editor"
                placeholder="Start typing..."
                spellcheck="false"
                autocapitalize="off"
                autocomplete="off"
            ></textarea>

        {/key}

    </fieldset>

    <div class="status-bar">

        <span>Ln {line}, Col {column}</span>

        <span>{totalLines} lines</span>

        <span>
            {characters.toLocaleString()} characters
        </span>

        <span>UTF-8</span>

        <span>LF</span>

    </div>

    {#if busy}

        <div class="operation-status" role="status">
            Opening file...
        </div>

    {:else if status}

        <div class="operation-status" role="status">
            {status}
        </div>

    {/if}

    {#if !storageAvailable}

        <div class="storage-warning" role="status">
            Local document recovery is unavailable.
            Download your document before closing Textpad.
        </div>

    {/if}

    <div class="editor-footer">
        Textpad · Plain-text editor
    </div>

</div>

<style>
    .textpad {
        width: 100%;
        min-width: 0;
        color: var(--desktop-text);
        background: var(--desktop-surface);
    }

    fieldset {
        min-width: 0;
        margin: 0;
        padding: 0;
        border: 0;
    }

    .editor-toolbar {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 5px;
        padding: 8px;
        border-bottom: 1px solid
            var(--desktop-border);
    }

    button {
        min-height: 34px;
        padding: 5px 10px;
        border: 1px solid transparent;
        border-radius: 5px;
        color: var(--desktop-text);
        background: transparent;
        font-size: 12px;
        cursor: pointer;
        touch-action: manipulation;
    }

    button:hover {
        background: color-mix(
            in srgb,
            var(--desktop-accent) 15%,
            transparent
        );
    }

    button:focus-visible {
        outline: 2px solid
            var(--desktop-accent);
        outline-offset: 1px;
    }

    button.active {
        background: color-mix(
            in srgb,
            var(--desktop-accent) 20%,
            transparent
        );
        border-color: var(--desktop-accent);
    }

    button:disabled {
        cursor: default;
        opacity: 0.4;
    }

    .separator {
        width: 1px;
        height: 22px;
        background: var(--desktop-border);
        margin: 0 3px;
    }

    .document-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 7px 12px;
        font-size: 12px;
        border-bottom: 1px solid
            var(--desktop-border);
    }

    .document-name {
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .document-state {
        flex-shrink: 0;
        opacity: 0.65;
    }

    .search-panel {
        display: grid;
        gap: 6px;
        padding: 8px;
        border-bottom: 1px solid
            var(--desktop-border);
    }

    .search-row {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        align-items: center;
    }

    .search-row input {
        flex: 1 1 120px;
        width: 100%;
        min-width: 0;
        padding: 7px 9px;
        border: 1px solid
            var(--desktop-border);
        border-radius: 5px;
        background: var(--desktop-background);
        color: var(--desktop-text);
        font-size: 16px;
    }

    .search-row button {
        flex-shrink: 0;
        border-color: var(--desktop-border);
    }

    textarea {
        display: block;
        box-sizing: border-box;
        width: 100%;
        height: clamp(180px, 50dvh, 520px);
        min-width: 0;
        padding: 12px;
        margin: 0;
        border: 0;
        outline: none;
        resize: none;
        overflow: auto;
        background: var(--desktop-background);
        color: var(--desktop-text);
        font-family:
            Consolas,
            'Liberation Mono',
            monospace;
        font-size: 16px;
        line-height: 1.6;
        tab-size: 4;
        white-space: pre-wrap;
    }

    textarea.nowrap {
        white-space: pre;
        overflow-wrap: normal;
    }

    textarea:focus-visible {
        outline: 1px solid
            var(--desktop-accent);
        outline-offset: -1px;
    }

    textarea::placeholder {
        color: var(--desktop-text);
        opacity: 0.35;
    }

    .status-bar {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: flex-end;
        gap: 12px;
        padding: 8px 12px;
        font-size: 11px;
        border-top: 1px solid
            var(--desktop-border);
    }

    .status-bar span {
        white-space: nowrap;
    }

    .operation-status {
        padding: 6px 12px;
        color: var(--desktop-accent);
        font-size: 12px;
        overflow-wrap: anywhere;
    }

    .storage-warning {
        padding: 8px 12px;
        font-size: 12px;
        color: var(--desktop-text);
        background: color-mix(
            in srgb,
            #d97706 18%,
            transparent
        );
    }

    .editor-footer {
        padding: 6px;
        text-align: center;
        font-size: 10px;
        opacity: 0.5;
    }

    @media (max-width: 480px) {
        .editor-toolbar {
            gap: 3px;
            padding: 6px;
        }

        button {
            min-height: 36px;
            padding: 5px 7px;
            font-size: 11px;
        }

        .separator {
            display: none;
        }

        textarea {
            height: clamp(160px, 45dvh, 360px);
        }

        .status-bar {
            justify-content: flex-start;
            gap: 6px 10px;
        }
    }
</style>