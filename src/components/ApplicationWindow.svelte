<script>
    let {
        title,
        onclose,
        children,
        width = 320,
        zIndex = 30,
        explorer = false,
        maximized = false
    } = $props();
</script>

<section
    aria-label={title}
    style:width={maximized ? undefined : `${width}px`}
    style:z-index={zIndex}
    class={maximized
        ? 'fixed inset-x-1 top-1 bottom-16 flex flex-col overflow-hidden rounded-xl border border-[#64748B] bg-[var(--desktop-surface)] text-[var(--desktop-text)] shadow-2xl'
        : 'fixed left-1/2 top-1/2 max-w-[calc(100vw-2rem)] -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-xl border border-[#64748B] bg-[var(--desktop-surface)] text-[var(--desktop-text)] shadow-2xl'}
>
    <div
        class="flex h-9 shrink-0 items-center justify-between gap-2 bg-[#1E2E44] px-4 text-sm text-white"
    >
        <span class="min-w-0 truncate">{title}</span>

        <button
            type="button"
            onclick={onclose}
            aria-label={`Close ${title}`}
            class="shrink-0 cursor-pointer rounded px-2 text-xl hover:bg-red-600"
        >
            &times;
        </button>
    </div>

    <div
        class={maximized
            ? 'min-h-0 flex-1 overflow-y-auto'
            : explorer
                ? 'max-h-[calc(100dvh-5rem)] overflow-y-auto'
                : 'p-4'}
    >
        {@render children()}
    </div>
</section>