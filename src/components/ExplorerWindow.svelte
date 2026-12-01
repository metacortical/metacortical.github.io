<script>
    import { Folder, ExternalLink, AppWindow } from 'lucide-svelte';
    import ApplicationWindow from './ApplicationWindow.svelte';

    let {
        title,
        items = [],
        onactivate,
        onclose
    } = $props();

    let selectedShortcut = $state(null);
    let pointerType = 'mouse';

    function handleClick(event, item) {
        selectedShortcut = item.name;

        if (
            event.detail === 0 ||
            pointerType === 'touch' ||
            pointerType === 'pen'
        ) {
            onactivate?.(item);
        }
    }

    function handleDoubleClick(item) {
        if (pointerType === 'mouse') {
            onactivate?.(item);
        }
    }
</script>

<ApplicationWindow
    {title}
    {onclose}
    width={480}
    zIndex={25}
    explorer={true}
>
    <!-- Folder path -->
    <div
        class="flex items-center gap-2 border-b border-[var(--desktop-border)] px-4 py-2 text-xs"
    >
        <Folder
            size={18}
            fill="#FDE68A"
            class="text-yellow-500"
        />

        <span>Desktop / {title}</span>
    </div>

    <!-- Application shortcuts -->
    <div class="min-h-[180px] p-4">
        {#if items.length === 0}
            <div
                class="py-10 text-center text-sm opacity-60"
            >
                This folder is empty.
            </div>
        {:else}
            <div
                class="grid grid-cols-2 gap-3 sm:grid-cols-3"
            >
                {#each items as item (item.name)}
                    {@const Icon = item.icon ?? AppWindow}

                    <button
                        type="button"
                        disabled={item.disabled}
                        aria-label={item.disabled
                            ? `${item.name} — unavailable`
                            : item.name}
                        title={item.disabled
                            ? 'Deployment URL not configured'
                            : item.name}
                        onpointerdown={(event) => {
                            pointerType = event.pointerType;
                        }}
                        onclick={(event) =>
                            handleClick(event, item)}
                        ondblclick={() =>
                            handleDoubleClick(item)}
                        class="explorer-shortcut flex min-w-0 cursor-pointer select-none flex-col items-center gap-2 rounded-lg border border-transparent p-3 text-center hover:bg-[var(--desktop-accent)]/10 focus-visible:outline-2 focus-visible:outline-[var(--desktop-accent)] disabled:cursor-not-allowed disabled:opacity-40"
                        class:selected={selectedShortcut === item.name}
                    >
                        <div
                            class="relative flex size-12 items-center justify-center"
                        >
<Icon
    size={44}
    strokeWidth={1.5}
    color={item.color ?? 'var(--desktop-accent)'}
    aria-hidden="true"
/>

                            {#if item.external}
                                <div
                                    class="absolute -bottom-1 -left-1 rounded border border-slate-400 bg-white p-0.5 text-blue-700"
                                >
                                    <ExternalLink
                                        size={12}
                                        aria-hidden="true"
                                    />
                                </div>
                            {/if}
                        </div>

                        <span
                            class="w-full break-words text-xs leading-tight"
                        >
                            {item.name}
                        </span>

                        {#if item.disabled}
                            <span class="text-[10px]">
                                Unavailable
                            </span>
                        {/if}
                    </button>
                {/each}
            </div>
        {/if}
    </div>

    <!-- Status bar -->
    <div
        class="flex items-center justify-between gap-2 border-t border-[var(--desktop-border)] px-4 py-2 text-[11px] opacity-80"
    >
        <span>
            {items.length}
            {items.length === 1 ? 'item' : 'items'}
        </span>

{#if items.some(item => item.external)}
    <span>External links open in browser</span>
{/if}
    </div>
</ApplicationWindow>