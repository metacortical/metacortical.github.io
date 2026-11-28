<script>
    const now = new Date();

    const year = now.getFullYear();
    const month = now.getMonth();
    const today = now.getDate();

    const monthTitle = now.toLocaleDateString('en-US', {
        month: 'long',
        year: 'numeric'
    });

    const firstDay = new Date(year, month, 1).getDay();

    const daysInMonth = new Date(
        year, month + 1, 0
    ).getDate();

    const weekdays = [
        'Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'
    ];

    const cells = Array.from(
        {
            length: Math.ceil(
                (firstDay + daysInMonth) / 7
            ) * 7
        },
        (_, index) => {
            const day = index - firstDay + 1;

            return day >= 1 && day <= daysInMonth
                ? day
                : null;
        }
    );
</script>

<div class="space-y-3">

    <div
        class="rounded-lg border border-slate-600 bg-slate-950 p-4 text-center font-medium text-slate-100"
    >
        {monthTitle}
    </div>

    <div class="grid grid-cols-7 gap-1">

        {#each weekdays as weekday}
            <div
                class="py-2 text-center text-xs font-medium opacity-60"
            >
                {weekday}
            </div>
        {/each}

        {#each cells as day}
            {#if day !== null}
                <div
                    class="flex h-9 items-center justify-center rounded-md text-sm font-medium text-white"
                    class:bg-blue-600={day === today}
                    class:bg-slate-700={day !== today}
                    aria-current={day === today ? 'date' : undefined}
                >
                    {day}
                </div>
            {:else}
                <div class="h-9"></div>
            {/if}
        {/each}

    </div>

    <p class="text-center text-xs opacity-60">
        Current Month
    </p>

</div>