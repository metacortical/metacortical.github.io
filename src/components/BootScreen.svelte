<script>
    let { progress = 0 } = $props();
</script>

<div class="fixed inset-0 z-50 flex items-center justify-center pointer-events-none">
    <div class="rounded-lg border border-slate-600 bg-slate-950 p-6 text-white shadow-xl">

        <p class="mb-4 text-center font-mono text-sm">
            Loading OS...
        </p>

        <div class="flex gap-1">
            {#each Array(20) as _, i}
                <div
                    class="h-5 w-3 rounded-sm"
                    class:bg-blue-500={progress >= (i + 1) * 5}
                    class:bg-slate-700={progress < (i + 1) * 5}
                ></div>
            {/each}
        </div>

    </div>
</div>