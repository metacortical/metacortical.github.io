<script>
    let {
        title,
        onclose,
        children,
        width = 320,
        zIndex = 30,
        explorer = false
    } = $props();
</script>

<section
    aria-label={title}
    style:width={`${width}px`}
    style:z-index={zIndex}
    class="fixed left-1/2 top-1/2 max-w-[calc(100vw-2rem)] -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-xl border border-[#64748B] bg-[var(--desktop-surface)] text-[var(--desktop-text)] shadow-2xl"
>
    <div class="flex h-9 items-center justify-between bg-[#1E2E44] px-4 text-sm text-white">
        <span>{title}</span>

        <button
            type="button"
            onclick={onclose}
            aria-label={`Close ${title}`}
            class="cursor-pointer rounded px-2 text-xl hover:bg-red-600"
        >
            &times;
        </button>
    </div>

    <div
        class={explorer
            ? 'max-h-[calc(100dvh-5rem)] overflow-y-auto'
            : 'p-4'}
    >
        {@render children()}
    </div>
</section>