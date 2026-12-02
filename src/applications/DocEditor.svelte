<script>
    import { onMount } from 'svelte';

    const STORAGE_KEY = 'softwareDeliveryFactory.docEditor.v1';
    const DEFAULT_FILENAME = 'Untitled.json';
    const MAX_BYTES = 1024 * 1024;

    const encoder = new TextEncoder();

    const fonts = [
        'Arial',
        'Calibri',
        'Georgia',
        'Tahoma',
        'Times New Roman',
        'Verdana',
        'Courier New'
    ];

    const allowedTags = new Set([
        'P', 'DIV', 'SPAN', 'BR',
        'B', 'STRONG', 'I', 'EM',
        'U', 'S', 'STRIKE', 'FONT',
        'H1', 'H2', 'H3', 'H4',
        'UL', 'OL', 'LI',
        'BLOCKQUOTE', 'PRE', 'HR'
    ]);

    const blockedTags = new Set([
        'SCRIPT', 'STYLE', 'IFRAME', 'OBJECT',
        'EMBED', 'LINK', 'META', 'BASE',
        'IMG', 'VIDEO', 'AUDIO', 'SOURCE',
        'SVG', 'MATH', 'TEMPLATE', 'FORM',
        'INPUT', 'BUTTON', 'TITLE', 'NOSCRIPT'
    ]);

    let root = $state();
    let editor = $state();
    let fileInput = $state();
    let searchInput = $state();

    let filename = $state(DEFAULT_FILENAME);
    let modified = $state(false);

    let words = $state(0);
    let characters = $state(0);

    let searchText = $state('');
    let activeMenu = $state('');

    let status = $state('Ready');
    let recoveryStatus = $state('Local recovery enabled');
    let busy = $state(false);

    let currentHtml = '';
    let savedRange = null;
    let persistenceTimer;
    let destroyed = false;

    let lastSearch = '';
    let searchOffset = 0;
    let revision = 0;

    function byteLength(value) {
        return encoder.encode(value).length;
    }

    function normalizeFilename(value) {
        const name = String(value)
            .trim()
            .replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_')
            .replace(/\.(json|html?|txt)$/i, '')
            .replace(/[. ]+$/, '')
            .slice(0, 120);

        return `${name || 'Untitled'}.json`;
    }

    function baseFilename() {
        return normalizeFilename(filename)
            .replace(/\.json$/i, '');
    }

    function validColor(value) {
        return /^(#[0-9a-f]{3,8}|rgba?\([\d.,%\s]+\)|[a-z]+)$/i
            .test(value);
    }

    function validFont(value) {
        const normalized = value
            .replace(/['"]/g, '')
            .trim()
            .toLowerCase();

        return fonts.some(
            font => font.toLowerCase() === normalized
        );
    }

    // Rebuild imported markup using an explicit allowlist.
    // Never copy arbitrary attributes or resource URLs.

    function sanitizeHtml(html) {
        if (byteLength(html) > MAX_BYTES) {
            throw new Error('Document exceeds 1 MiB.');
        }

        const template = document.createElement('template');
        template.innerHTML = html;

        const output = document.createElement('div');

        function copyNode(source, destination, depth = 0) {
            if (depth > 100) {
                throw new Error('Document nesting is excessive.');
            }

            if (source.nodeType === Node.TEXT_NODE) {
                destination.appendChild(
                    document.createTextNode(source.textContent)
                );
                return;
            }

            if (source.nodeType !== Node.ELEMENT_NODE) {
                return;
            }

            const tag = source.tagName.toUpperCase();

            if (
                source.namespaceURI !==
                    'http://www.w3.org/1999/xhtml' ||
                blockedTags.has(tag)
            ) {
                return;
            }

            if (!allowedTags.has(tag)) {
                for (const child of source.childNodes) {
                    copyNode(child, destination, depth + 1);
                }
                return;
            }

            const element = document.createElement(
                tag.toLowerCase()
            );

            const style = source.style;

            if (style) {
                if (validColor(style.color)) {
                    element.style.color = style.color;
                }

                if (validColor(style.backgroundColor)) {
                    element.style.backgroundColor =
                        style.backgroundColor;
                }

                if (validFont(style.fontFamily)) {
                    element.style.fontFamily = style.fontFamily;
                }

                if (
                    /^\d{1,2}(\.\d+)?(px|pt|em|rem|%)$/
                        .test(style.fontSize) ||
                    /^(xx-small|x-small|small|medium|large|x-large|xx-large)$/
                        .test(style.fontSize)
                ) {
                    element.style.fontSize = style.fontSize;
                }

                if (
                    /^(normal|bold|[1-9]00)$/
                        .test(style.fontWeight)
                ) {
                    element.style.fontWeight = style.fontWeight;
                }

                if (
                    /^(normal|italic|oblique)$/
                        .test(style.fontStyle)
                ) {
                    element.style.fontStyle = style.fontStyle;
                }

                if (
                    /^(underline|line-through|none)( (underline|line-through))*$/
                        .test(style.textDecorationLine)
                ) {
                    element.style.textDecorationLine =
                        style.textDecorationLine;
                }

                if (
                    /^(left|center|right|justify|start|end)$/
                        .test(style.textAlign)
                ) {
                    element.style.textAlign = style.textAlign;
                }

                if (
                    /^\d{1,3}(\.\d+)?(px|pt|em|rem)$/
                        .test(style.marginLeft)
                ) {
                    element.style.marginLeft = style.marginLeft;
                }

                if (
                    /^(normal|pre|pre-wrap|pre-line|break-spaces)$/
                        .test(style.whiteSpace)
                ) {
                    element.style.whiteSpace = style.whiteSpace;
                }
            }

            const alignment = source.getAttribute('align');

            if (/^(left|center|right|justify)$/i.test(alignment)) {
                element.style.textAlign = alignment;
            }

            if (tag === 'FONT') {
                const face = source.getAttribute('face');
                const size = source.getAttribute('size');
                const color = source.getAttribute('color');

                if (face && validFont(face)) {
                    element.setAttribute('face', face);
                }

                if (/^[1-7]$/.test(size)) {
                    element.setAttribute('size', size);
                }

                if (color && validColor(color)) {
                    element.setAttribute('color', color);
                }
            }

            for (const child of source.childNodes) {
                copyNode(child, element, depth + 1);
            }

            destination.appendChild(element);
        }

        for (const child of template.content.childNodes) {
            copyNode(child, output);
        }

        const result = output.innerHTML;

        if (byteLength(result) > MAX_BYTES) {
            throw new Error('Document exceeds 1 MiB.');
        }

        return result;
    }

    function textToHtml(text) {
        const container = document.createElement('div');

        for (const line of text.replace(/\r\n?/g, '\n').split('\n')) {
            const paragraph = document.createElement('div');

            if (line) {
                paragraph.textContent = line;
            } else {
                paragraph.appendChild(
                    document.createElement('br')
                );
            }

            container.appendChild(paragraph);
        }

        return container.innerHTML;
    }

    function nativeDocument(html) {
        return {
            format: 'DocEditor',
            version: 1,
            filename: normalizeFilename(filename),
            html
        };
    }

    function persistDocument() {
        clearTimeout(persistenceTimer);

        try {
            const html = sanitizeHtml(currentHtml);

            localStorage.setItem(
                STORAGE_KEY,
                JSON.stringify({
                    ...nativeDocument(html),
                    modified
                })
            );

            recoveryStatus = 'Local recovery saved';
        } catch {
            recoveryStatus =
                'Local recovery unavailable — download your document';
        }
    }

    function schedulePersistence() {
        clearTimeout(persistenceTimer);

        recoveryStatus = 'Saving local recovery...';

        persistenceTimer = setTimeout(
            persistDocument,
            350
        );
    }

    function updateStatistics() {
        if (!editor) return;

        const text = editor.innerText;

        characters = [...text].length;

        words = text.trim()
            ? text.trim().split(/\s+/).length
            : 0;
    }

    function rememberSelection() {
        if (!editor) return;

        const selection = window.getSelection();

        if (!selection || !selection.rangeCount) return;

        const range = selection.getRangeAt(0);

        if (editor.contains(range.commonAncestorContainer)) {
            savedRange = range.cloneRange();
        }
    }

    function restoreSelection() {
        if (!editor) return;

        const previousRange = savedRange;

        editor.focus({ preventScroll: true });

        const selection = window.getSelection();

        if (!selection) return;

        selection.removeAllRanges();

        if (
            previousRange &&
            editor.contains(previousRange.commonAncestorContainer)
        ) {
            selection.addRange(previousRange);
        } else {
            const range = document.createRange();

            range.selectNodeContents(editor);
            range.collapse(false);

            selection.addRange(range);
        }
    }

    function synchronizeDocument() {
        if (!editor) return;

        const nextHtml = editor.innerHTML;

        if (byteLength(nextHtml) > MAX_BYTES) {
            editor.innerHTML = currentHtml;
            savedRange = null;

            status = 'Document size limit reached (1 MiB).';

            updateStatistics();
            return;
        }

        if (nextHtml !== currentHtml) {
            currentHtml = nextHtml;
            modified = true;
            revision++;
            searchOffset = 0;

            schedulePersistence();
        }

        updateStatistics();
        rememberSelection();
    }

    function replaceDocument(html, name, dirty = false) {
        const safeHtml = sanitizeHtml(html);

        editor.innerHTML = safeHtml;

        currentHtml = editor.innerHTML;
        filename = normalizeFilename(name);
        modified = dirty;

        savedRange = null;
        searchOffset = 0;
        lastSearch = '';
        revision++;

        updateStatistics();
        persistDocument();
    }

    function confirmReplacement() {
        return !modified || window.confirm(
            'Replace the current document without downloading its latest changes?'
        );
    }

    function newDocument() {
        if (!confirmReplacement()) return;

        replaceDocument('', DEFAULT_FILENAME);

        status = 'New document created';

        editor.focus();
    }

    function openDocument() {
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
            const contents = await file.text();

            if (destroyed) return;

            let html;
            let name = file.name;

            if (/\.json$/i.test(file.name)) {
                const data = JSON.parse(contents);

                if (
                    data.format !== 'DocEditor' ||
                    data.version !== 1 ||
                    typeof data.html !== 'string'
                ) {
                    throw new Error(
                        'Unsupported Doc Editor document.'
                    );
                }

                html = data.html;

                if (typeof data.filename === 'string') {
                    name = data.filename;
                }
            } else if (/\.html?$/i.test(file.name)) {
                html = contents;
            } else if (/\.txt$/i.test(file.name)) {
                html = textToHtml(contents);
            } else {
                throw new Error('Unsupported file format.');
            }

            // Validate before replacing the current document.
            const safeHtml = sanitizeHtml(html);

            if (!confirmReplacement()) return;

            replaceDocument(safeHtml, name);

            status = `Opened ${file.name}`;

            editor.focus();
        } catch (error) {
            status = error.message || 'Unable to open document.';
        } finally {
            busy = false;
        }
    }

    function downloadFile(name, content, type) {
        const blob = new Blob([content], { type });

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

        setTimeout(() => URL.revokeObjectURL(url), 1000);

        return true;
    }

    function saveDocument() {
        try {
            filename = normalizeFilename(filename);

            const contents = JSON.stringify(
                nativeDocument(sanitizeHtml(editor.innerHTML)),
                null,
                2
            );

            if (
                downloadFile(
                    filename,
                    contents,
                    'application/json;charset=utf-8'
                )
            ) {
                modified = false;

                persistDocument();

                status = 'Document download initiated';
            }
        } catch (error) {
            status = error.message || 'Unable to save document.';
        }
    }

    function completeHtml(html) {
        return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Doc Editor Document</title>
<style>
body {
    max-width: 800px;
    margin: 40px auto;
    padding: 20px;
    font: 12pt Arial, sans-serif;
    line-height: 1.5;
    color: #111827;
    overflow-wrap: anywhere;
}
blockquote {
    margin-left: 40px;
}
@media print {
    body {
        max-width: none;
        margin: 0;
        padding: 0;
    }
}
</style>
</head>
<body>${html}</body>
</html>`;
    }

    function exportHtml() {
        try {
            const html = sanitizeHtml(editor.innerHTML);

            if (
                downloadFile(
                    `${baseFilename()}.html`,
                    completeHtml(html),
                    'text/html;charset=utf-8'
                )
            ) {
                status = 'HTML export initiated';
            }
        } catch (error) {
            status = error.message;
        }
    }

    function exportText() {
        if (
            downloadFile(
                `${baseFilename()}.txt`,
                editor.innerText,
                'text/plain;charset=utf-8'
            )
        ) {
            status = 'Plain-text export initiated';
        }
    }

    function printDocument() {
        try {
            const html = completeHtml(
                sanitizeHtml(editor.innerHTML)
            );

            const printWindow = window.open('', '_blank');

            if (!printWindow) {
                status = 'Allow popups to print the document.';
                return;
            }

            printWindow.opener = null;

            printWindow.document.open();
            printWindow.document.write(html);
            printWindow.document.close();

            printWindow.focus();
            printWindow.print();

            status = 'Print dialog opened';
        } catch (error) {
            status = error.message || 'Printing unavailable.';
        }
    }

    function command(name, value = null) {
        if (!editor) return;

        activeMenu = '';

        restoreSelection();

        try {
            const result = document.execCommand(
                name,
                false,
                value
            );

            synchronizeDocument();

            if (!result) {
                status = `Command unavailable: ${name}`;
            }
        } catch {
            status = `Command unavailable: ${name}`;
        }
    }

    function selectAll() {
        editor.focus();

        const range = document.createRange();

        range.selectNodeContents(editor);

        const selection = window.getSelection();

        selection.removeAllRanges();
        selection.addRange(range);

        rememberSelection();
    }

    async function copySelection(cut = false) {
        restoreSelection();

        const selection = window.getSelection();
        const text = selection?.toString();

        if (!text) {
            status = 'No text selected';
            return;
        }

        const range = selection.getRangeAt(0).cloneRange();
        const originalRevision = revision;

        try {
            await navigator.clipboard.writeText(text);

            if (destroyed) return;

            if (cut) {
                if (
                    originalRevision !== revision ||
                    !editor.contains(range.commonAncestorContainer)
                ) {
                    status = 'Copied; document changed before cut.';
                    return;
                }

                savedRange = range;

                command('delete');
            }

            status = cut ? 'Cut to clipboard' : 'Copied';
        } catch {
            status = 'Use Ctrl+C or Ctrl+X for clipboard access.';
        }
    }

    async function pasteClipboard() {
        const originalRevision = revision;
        const range = savedRange?.cloneRange();

        try {
            const text = await navigator.clipboard.readText();

            if (destroyed) return;

            if (originalRevision !== revision) {
                status = 'Document changed. Paste again.';
                return;
            }

            savedRange = range || null;

            insertText(text);
        } catch {
            status = 'Use Ctrl+V to paste.';
        }
    }

    function insertText(text) {
        if (
            byteLength(text) +
            byteLength(currentHtml) > MAX_BYTES
        ) {
            status = 'Document size limit reached.';
            return;
        }

        command('insertText', text);
    }

    function handlePaste(event) {
        event.preventDefault();

        rememberSelection();

        const text =
            event.clipboardData?.getData('text/plain') ?? '';

        insertText(text);
    }

    function findNext() {
        const query = searchText;

        if (!query) {
            status = 'Enter text to find.';
            searchInput?.focus();
            return;
        }

        const walker = document.createTreeWalker(
            editor,
            NodeFilter.SHOW_TEXT
        );

        const nodes = [];
        let content = '';
        let node;

        while ((node = walker.nextNode())) {
            nodes.push({
                node,
                start: content.length,
                end: content.length + node.length
            });

            content += node.textContent;
        }

        if (query !== lastSearch) {
            searchOffset = 0;
            lastSearch = query;
        }

        const escaped = query.replace(
            /[.*+?^${}()|[\]\\]/g,
            '\\$&'
        );

        const pattern = new RegExp(escaped, 'gi');

        pattern.lastIndex = searchOffset;

        let match = pattern.exec(content);

        if (!match) {
            pattern.lastIndex = 0;
            match = pattern.exec(content);
        }

        if (!match) {
            status = 'Text not found';
            return;
        }

        const start = match.index;
        const end = start + match[0].length;

        const first = nodes.find(
            item => start >= item.start && start < item.end
        );

        const last = nodes.find(
            item => end > item.start && end <= item.end
        );

        if (!first || !last) return;

        editor.focus({ preventScroll: true });

        const range = document.createRange();

        range.setStart(first.node, start - first.start);
        range.setEnd(last.node, end - last.start);

        const selection = window.getSelection();

        selection.removeAllRanges();
        selection.addRange(range);

        savedRange = range.cloneRange();
        searchOffset = end;

        first.node.parentElement?.scrollIntoView({
            block: 'nearest'
        });

        status = 'Match found';
    }

    function renameDocument(event) {
        filename = event.currentTarget.value;
        modified = true;

        schedulePersistence();
    }

    function changeFormat(event, name) {
        const value = event.currentTarget.value;

        if (value) {
            command(name, value);
        }

        event.currentTarget.selectedIndex = 0;
    }

    function showHelp() {
        window.alert(
            'Doc Editor\n\n' +
            'Create and format rich-text documents.\n\n' +
            'Ctrl+N — New document\n' +
            'Ctrl+O — Open document\n' +
            'Ctrl+S — Save document\n' +
            'Ctrl+F — Find text\n' +
            'Ctrl+P — Print document\n' +
            'Ctrl+Z — Undo\n' +
            'Ctrl+Y — Redo\n\n' +
            'Native documents are saved as JSON files.\n' +
            'HTML and plain-text export are supported.\n' +
            'Local recovery is not a replacement for downloading files.'
        );
    }

    function handleKeyboard(event) {
        if (!root?.contains(event.target)) return;

        if (event.key === 'Escape') {
            activeMenu = '';
            return;
        }

        if (!(event.ctrlKey || event.metaKey) || event.altKey) {
            return;
        }

        const key = event.key.toLowerCase();

        const shortcuts = {
            n: newDocument,
            o: openDocument,
            s: saveDocument,
            f: () => searchInput?.focus(),
            p: printDocument
        };

        if (shortcuts[key]) {
            event.preventDefault();
            shortcuts[key]();
        }
    }

    const menus = {
        File: [
            { label: 'New', action: newDocument },
            { label: 'Open...', action: openDocument },
            { label: 'Save', action: saveDocument },
            { label: 'Export HTML', action: exportHtml },
            { label: 'Export Text', action: exportText },
            { label: 'Print...', action: printDocument }
        ],
        Edit: [
            { label: 'Undo', action: () => command('undo') },
            { label: 'Redo', action: () => command('redo') },
            { label: 'Cut', action: () => copySelection(true) },
            { label: 'Copy', action: () => copySelection() },
            { label: 'Paste', action: pasteClipboard },
            { label: 'Select All', action: selectAll },
            {
                label: 'Find...',
                action: () => searchInput?.focus()
            }
        ],
        Format: [
            { label: 'Bold', action: () => command('bold') },
            { label: 'Italic', action: () => command('italic') },
            { label: 'Underline', action: () => command('underline') },
            { label: 'Strikethrough', action: () => command('strikeThrough') },
            { label: 'Remove formatting', action: () => command('removeFormat') }
        ],
        Help: [
            { label: 'About Doc Editor', action: showHelp }
        ]
    };

    const formattingButtons = [
        { label: 'B', title: 'Bold', cmd: 'bold' },
        { label: 'I', title: 'Italic', cmd: 'italic' },
        { label: 'U', title: 'Underline', cmd: 'underline' },
        { label: 'S', title: 'Strikethrough', cmd: 'strikeThrough' }
    ];

    const paragraphButtons = [
        { label: 'Left', cmd: 'justifyLeft' },
        { label: 'Center', cmd: 'justifyCenter' },
        { label: 'Right', cmd: 'justifyRight' },
        { label: 'Justify', cmd: 'justifyFull' },
        { label: 'Bullets', cmd: 'insertUnorderedList' },
        { label: 'Numbers', cmd: 'insertOrderedList' },
        { label: 'Indent', cmd: 'indent' },
        { label: 'Outdent', cmd: 'outdent' }
    ];

    onMount(() => {
        try {
            const stored = localStorage.getItem(STORAGE_KEY);

            if (stored) {
                const data = JSON.parse(stored);

                if (
                    data.format === 'DocEditor' &&
                    data.version === 1 &&
                    typeof data.html === 'string'
                ) {
                    replaceDocument(
                        data.html,
                        data.filename || DEFAULT_FILENAME,
                        data.modified === true
                    );

                    status = 'Document recovered';
                }
            }
        } catch {
            recoveryStatus = 'Unable to restore local document';
        }

        updateStatistics();

        editor.focus();

        document.addEventListener(
            'selectionchange',
            rememberSelection
        );

        window.addEventListener(
            'pagehide',
            persistDocument
        );

        return () => {
            destroyed = true;

            clearTimeout(persistenceTimer);

            document.removeEventListener(
                'selectionchange',
                rememberSelection
            );

            window.removeEventListener(
                'pagehide',
                persistDocument
            );

            persistDocument();
        };
    });
</script>

<svelte:window
    onkeydown={handleKeyboard}
    onclick={(event) => {
        if (
            event.target instanceof Element &&
            !event.target.closest('.doc-menu')
        ) {
            activeMenu = '';
        }
    }}
/>

<div class="doc-editor" bind:this={root}>

    <!-- Hidden file selector -->

    <input
        type="file"
        accept=".json,.html,.htm,.txt"
        bind:this={fileInput}
        onchange={readFile}
        hidden
    />

    <!-- Menu bar -->

    <nav class="menu-bar" aria-label="Document commands">

        {#each Object.entries(menus) as [name, items]}

            <div class="doc-menu">

                <button
                    type="button"
                    aria-expanded={activeMenu === name}
                    class:menu-active={activeMenu === name}
                    onclick={() => {
                        activeMenu =
                            activeMenu === name ? '' : name;
                    }}
                >
                    {name}
                </button>

                {#if activeMenu === name}

                    <div class="menu-panel">

                        {#each items as item}

                            <button
                                type="button"
                                onclick={() => {
                                    activeMenu = '';
                                    item.action();
                                }}
                            >
                                {item.label}
                            </button>

                        {/each}

                    </div>

                {/if}

            </div>

        {/each}

    </nav>

    <!-- Formatting toolbar -->

    <div class="format-toolbar" aria-label="Formatting controls">

        <div class="tool-group">

            <button type="button" onclick={newDocument}>
                New
            </button>

            <button
                type="button"
                disabled={busy}
                onclick={openDocument}
            >
                Open
            </button>

            <button type="button" onclick={saveDocument}>
                Save
            </button>

            <button type="button" onclick={printDocument}>
                Print
            </button>

        </div>

        <div class="tool-group">

            <button
                type="button"
                onclick={() => command('undo')}
            >
                Undo
            </button>

            <button
                type="button"
                onclick={() => command('redo')}
            >
                Redo
            </button>

        </div>

        <div class="tool-group">

            {#each formattingButtons as item}

                <button
                    type="button"
                    class="character-button"
                    class:format-bold={item.cmd === 'bold'}
                    class:format-italic={item.cmd === 'italic'}
                    class:format-underline={item.cmd === 'underline'}
                    class:format-strike={item.cmd === 'strikeThrough'}
                    title={item.title}
                    aria-label={item.title}
                    onclick={() => command(item.cmd)}
                >
                    {item.label}
                </button>

            {/each}

        </div>

        <div class="tool-group">

            <select
                aria-label="Font family"
                onchange={(event) =>
                    changeFormat(event, 'fontName')}
            >
                <option value="">Font</option>

                {#each fonts as font}
                    <option value={font}>{font}</option>
                {/each}
            </select>

            <select
                aria-label="Font size"
                onchange={(event) =>
                    changeFormat(event, 'fontSize')}
            >
                <option value="">Size</option>
                <option value="1">Very small</option>
                <option value="2">Small</option>
                <option value="3">Normal</option>
                <option value="4">Medium</option>
                <option value="5">Large</option>
                <option value="6">Very large</option>
                <option value="7">Largest</option>
            </select>

            <select
                aria-label="Paragraph style"
                onchange={(event) =>
                    changeFormat(event, 'formatBlock')}
            >
                <option value="">Style</option>
                <option value="p">Normal</option>
                <option value="h1">Heading 1</option>
                <option value="h2">Heading 2</option>
                <option value="h3">Heading 3</option>
                <option value="h4">Heading 4</option>
                <option value="pre">Preformatted</option>
            </select>

        </div>

        <div class="tool-group">

            <label class="color-control">
                Text
                <input
                    type="color"
                    value="#111827"
                    aria-label="Text color"
                    onchange={(event) =>
                        command(
                            'foreColor',
                            event.currentTarget.value
                        )}
                />
            </label>

            <label class="color-control">
                Highlight
                <input
                    type="color"
                    value="#ffff00"
                    aria-label="Highlight color"
                    onchange={(event) =>
                        command(
                            'hiliteColor',
                            event.currentTarget.value
                        )}
                />
            </label>

        </div>

        <div class="tool-group">

            {#each paragraphButtons as item}

                <button
                    type="button"
                    onclick={() => command(item.cmd)}
                >
                    {item.label}
                </button>

            {/each}

        </div>

    </div>

    <!-- Document and search controls -->

    <div class="document-controls">

        <div class="filename-control">

            <input
                type="text"
                aria-label="Document filename"
                value={filename}
                oninput={renameDocument}
                maxlength="125"
            />

            {#if modified}
                <span
                    class="modified"
                    title="Changes not downloaded"
                >*</span>
            {/if}

        </div>

        <div class="search-control">

            <input
                type="search"
                placeholder="Find text..."
                aria-label="Find text"
                bind:value={searchText}
                bind:this={searchInput}
                onkeydown={(event) => {
                    if (event.key === 'Enter') {
                        event.preventDefault();
                        findNext();
                    }
                }}
            />

            <button type="button" onclick={findNext}>
                Next
            </button>

        </div>

    </div>

    <!-- WYSIWYG editing surface -->

    <div class="document-workspace">

        <div
            class="document-page"
            contenteditable="true"
            role="textbox"
            aria-label="Document content"
            aria-multiline="true"
            spellcheck="true"
            bind:this={editor}
            oninput={synchronizeDocument}
            onpaste={handlePaste}
            ondrop={(event) => event.preventDefault()}
        ></div>

    </div>

    <!-- Document status bar -->

    <div class="status-bar">

        <span>Words: {words}</span>

        <span>Characters: {characters}</span>

        <span class="operation-status" role="status">
            {busy ? 'Opening document...' : status}
        </span>

        <span class="recovery-status">
            {recoveryStatus}
        </span>

    </div>

</div>

<style>
    .doc-editor {
        display: flex;
        flex-direction: column;
        width: 100%;
        height: 100%;
        min-height: 0;
        min-width: 0;
        background: var(--desktop-surface);
        color: var(--desktop-text);
        font-size: 13px;
    }

    button {
        cursor: pointer;
        border: 1px solid transparent;
        border-radius: 3px;
        padding: 5px 8px;
        white-space: nowrap;
    }

    button:hover {
        background: color-mix(
            in srgb,
            var(--desktop-accent) 18%,
            transparent
        );
    }

    button:focus-visible,
    input:focus-visible,
    select:focus-visible {
        outline: 2px solid var(--desktop-accent);
        outline-offset: 1px;
    }

    button:disabled {
        opacity: 0.5;
        cursor: default;
    }

    input,
    select {
        color: var(--desktop-text);
        background: var(--desktop-background);
        border: 1px solid var(--desktop-border);
        border-radius: 4px;
        min-width: 0;
        padding: 5px 7px;
    }

    .menu-bar {
        display: flex;
        flex-wrap: wrap;
        gap: 2px;
        padding: 3px 7px;
        border-bottom: 1px solid var(--desktop-border);
        position: relative;
        z-index: 3;
    }

    .doc-menu {
        position: relative;
    }

    .menu-active {
        background: color-mix(
            in srgb,
            var(--desktop-accent) 22%,
            transparent
        );
    }

    .menu-panel {
        position: absolute;
        top: 100%;
        left: 0;
        min-width: 180px;
        padding: 4px;
        background: var(--desktop-surface);
        border: 1px solid var(--desktop-border);
        border-radius: 4px;
        box-shadow: 0 5px 18px #0004;
        z-index: 5;
    }

    .menu-panel button {
        display: block;
        width: 100%;
        text-align: left;
    }

    .format-toolbar {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 5px;
        padding: 7px;
        border-bottom: 1px solid var(--desktop-border);
    }

    .tool-group {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 3px;
        max-width: 100%;
        padding-right: 6px;
        border-right: 1px solid var(--desktop-border);
    }

    .tool-group button {
        border-color: var(--desktop-border);
    }

    .tool-group select {
        max-width: 140px;
    }

    .character-button {
        min-width: 30px;
        font-size: 15px;
    }

    .format-bold {
        font-weight: bold;
    }

    .format-italic {
        font-style: italic;
    }

    .format-underline {
        text-decoration: underline;
    }

    .format-strike {
        text-decoration: line-through;
    }

    .color-control {
        display: flex;
        align-items: center;
        gap: 4px;
        white-space: nowrap;
    }

    .color-control input {
        width: 32px;
        height: 27px;
        padding: 2px;
        cursor: pointer;
    }

    .document-controls {
        display: flex;
        flex-wrap: wrap;
        justify-content: space-between;
        align-items: center;
        gap: 6px;
        padding: 7px 10px;
        border-bottom: 1px solid var(--desktop-border);
    }

    .filename-control,
    .search-control {
        display: flex;
        align-items: center;
        gap: 5px;
        max-width: 100%;
    }

    .filename-control input {
        width: 240px;
        max-width: 100%;
    }

    .search-control input {
        width: 180px;
        max-width: 100%;
    }

    .modified {
        color: #F59E0B;
        font-size: 18px;
        font-weight: bold;
    }

    .document-workspace {
        flex: 1;
        min-height: 120px;
        overflow: auto;
        background: #64748B;
        padding: 24px;
    }

    .document-page {
        box-sizing: border-box;
        width: 100%;
        max-width: 816px;
        min-height: 950px;
        margin: 0 auto;
        padding: 64px;
        background: white;
        color: #111827;
        font-family: Arial, sans-serif;
        font-size: 16px;
        line-height: 1.5;
        white-space: pre-wrap;
        overflow-wrap: anywhere;
        outline: none;
        box-shadow: 0 2px 12px #0004;
    }

    .document-page:global(:empty)::before {
        content: 'Start writing...';
        color: #94A3B8;
        pointer-events: none;
    }

    .document-page :global(h1) {
        font-size: 2em;
        font-weight: bold;
        margin: 0.6em 0;
    }

    .document-page :global(h2) {
        font-size: 1.5em;
        font-weight: bold;
        margin: 0.6em 0;
    }

    .document-page :global(h3) {
        font-size: 1.25em;
        font-weight: bold;
        margin: 0.6em 0;
    }

    .document-page :global(h4) {
        font-size: 1.1em;
        font-weight: bold;
        margin: 0.6em 0;
    }

    .document-page :global(p) {
        margin: 0.5em 0;
    }

    .document-page :global(ul) {
        list-style-type: disc;
        padding-left: 2em;
    }

    .document-page :global(ol) {
        list-style-type: decimal;
        padding-left: 2em;
    }

    .document-page :global(blockquote) {
        margin-left: 2em;
    }

    .document-page :global(pre) {
        font-family: monospace;
        white-space: pre-wrap;
    }

    .status-bar {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 6px 15px;
        padding: 6px 10px;
        font-size: 11px;
        border-top: 1px solid var(--desktop-border);
    }

    .operation-status {
        flex: 1;
    }

    .recovery-status {
        color: var(--desktop-accent);
    }

    @media (max-width: 640px) {
        .format-toolbar {
            gap: 3px;
            padding: 5px;
        }

        .tool-group {
            padding-right: 3px;
        }

        .document-workspace {
            padding: 8px;
        }

        .document-page {
            min-height: 600px;
            padding: 24px;
        }

        .filename-control,
        .search-control {
            width: 100%;
        }

        .filename-control input,
        .search-control input {
            flex: 1;
            width: auto;
        }

        .status-bar {
            font-size: 10px;
        }
    }
</style>