<script>
    import { AppWindow } from 'lucide-svelte';

    let {
        project,
        onselect,
        onactivate,
        selected = false
    } = $props();

    let Icon = $derived(project.icon ?? AppWindow);

    let isNetwork = $derived(
        project.name === 'Stock Ticker Monitor'
    );

    let pointerType = 'mouse';

    function handleClick(event) {
        onselect?.(project);

        if (!isNetwork) return;

        if (
            event.detail === 0 ||
            pointerType === 'touch' ||
            pointerType === 'pen'
        ) {
            onactivate?.(project);
        }
    }

    function handleDoubleClick() {
        if (isNetwork && pointerType === 'mouse') {
            onactivate?.(project);
        }
    }
</script>

{#snippet shortcut()}
    {#if project.name === 'Coin Pusher Simulator'}
        <svg
            class="size-12"
            viewBox="0 0 64 64"
            aria-hidden="true"
        >
            <defs>
                <linearGradient id="computer-silver" x2="1" y2="1">
                    <stop stop-color="#F8FAFC" />
                    <stop offset="50%" stop-color="#CBD5E1" />
                    <stop offset="100%" stop-color="#64748B" />
                </linearGradient>

                <linearGradient id="computer-screen" x2="1" y2="1">
                    <stop stop-color="#0015B8" />
                    <stop offset="50%" stop-color="#1238ED" />
                    <stop offset="100%" stop-color="#030B65" />
                </linearGradient>

                <linearGradient id="computer-gloss" x2="0" y2="1">
                    <stop stop-color="#FFFFFF" stop-opacity="0.8" />
                    <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0" />
                </linearGradient>
            </defs>

            <!-- Computer tower -->
            <path
                d="M3 22L19 17L25 20V51L8 57L3 53Z"
                fill="url(#computer-silver)"
                stroke="#94A3B8"
            />

            <path
                d="M3 22L8 25V57L3 53Z"
                fill="#64748B"
            />

            <rect
                x="4" y="27"
                width="3" height="9"
                rx="1"
                fill="#334155"
            />

            <circle cx="5.5" cy="32" r="1.2" fill="#4ADE80" />

            <!-- Monitor stand -->
            <ellipse
                cx="40" cy="56"
                rx="17" ry="6"
                fill="url(#computer-silver)"
                stroke="#94A3B8"
            />

            <path
                d="M34 42H46L49 55H31Z"
                fill="url(#computer-silver)"
            />

            <!-- Monitor frame -->
            <path
                d="M19 5L62 10L57 47L14 41Z"
                fill="url(#computer-silver)"
                stroke="#CBD5E1"
                stroke-width="1.5"
            />

            <!-- Blue screen -->
            <path
                d="M22 9L58 13L54 42L18 37Z"
                fill="url(#computer-screen)"
            />

            <!-- Screen reflection -->
            <path
                d="M36 11L58 13L55 35L44 29Z"
                fill="url(#computer-gloss)"
            />

            <circle cx="19" cy="40" r="1.2" fill="#4ADE80" />
        </svg>
    {:else if project.name === 'Stock Ticker Monitor'}
        <svg
            class="size-12"
            viewBox="0 0 64 64"
            aria-hidden="true"
        >
            <defs>
                <linearGradient id="router-top" x2="1" y2="1">
                    <stop stop-color="#F8FAFC" />
                    <stop offset="50%" stop-color="#E2E8F0" />
                    <stop offset="100%" stop-color="#A3B1C2" />
                </linearGradient>

                <linearGradient id="router-front" x2="0" y2="1">
                    <stop stop-color="#CBD5E1" />
                    <stop offset="100%" stop-color="#94A3B8" />
                </linearGradient>

                <linearGradient id="router-side" x2="1" y2="1">
                    <stop stop-color="#94A3B8" />
                    <stop offset="100%" stop-color="#475569" />
                </linearGradient>

                <linearGradient id="router-antenna" x2="1" y2="0">
                    <stop stop-color="#94A3B8" />
                    <stop offset="45%" stop-color="#475569" />
                    <stop offset="100%" stop-color="#1E293B" />
                </linearGradient>

                <radialGradient id="router-led" cx="30%" cy="30%" r="80%">
                    <stop stop-color="#D9F99D" />
                    <stop offset="50%" stop-color="#84CC16" />
                    <stop offset="100%" stop-color="#3F6212" />
                </radialGradient>
            </defs>

            <!-- Antennas -->
            <rect x="20" y="3" width="5" height="29" rx="2.5"
                fill="url(#router-antenna)" />

            <rect x="49" y="11" width="5" height="30" rx="2.5"
                fill="url(#router-antenna)" />

            <!-- Base -->
            <path
                d="M4 33L21 21L60 34V47L43 60L4 47Z"
                fill="#334155"
            />

            <!-- Front surface -->
            <path
                d="M4 31L43 44V58L8 46Q4 45 4 42Z"
                fill="url(#router-front)"
                stroke="#94A3B8"
                stroke-width="0.5"
            />

            <!-- Right surface -->
            <path
                d="M43 44L60 31V44Q60 47 57 49L43 58Z"
                fill="url(#router-side)"
            />

            <!-- Top surface -->
            <path
                d="M6 28L19 19Q22 17 26 19L57 29Q63 31 58 35L44 45Q42 46 38 45L7 34Q1 32 6 28Z"
                fill="url(#router-top)"
                stroke="#F1F5F9"
                stroke-width="0.8"
            />

            <!-- Wi-Fi symbol -->
            <g
                transform="matrix(.9 .3 -.65 .65 32 25)"
                stroke="#64748B"
                stroke-width="3"
                fill="none"
                stroke-linecap="round"
            >
                <path d="M-12 0Q0 -12 12 0" />
                <path d="M-8 5Q0 -3 8 5" />
                <path d="M-4 10Q0 6 4 10" />

                <circle cy="15" r="1.6"
                    fill="#64748B"
                    stroke="none"
                />
            </g>

            <!-- Green status lights -->
            <g
                fill="url(#router-led)"
                stroke="#65A30D"
                stroke-width="0.5"
            >
                <ellipse cx="10" cy="39.5" rx="2" ry="2.3" />
                <ellipse cx="17" cy="42" rx="2" ry="2.3" />
                <ellipse cx="24" cy="44.5" rx="2" ry="2.3" />
            </g>

            <!-- Amber status light -->
            <ellipse
                cx="31" cy="47"
                rx="2" ry="2.3"
                fill="#FBBF24"
                stroke="#D97706"
                stroke-width="0.5"
            />

            <!-- Front slot -->
            <path
                d="M35 49L39 50.5"
                stroke="#334155"
                stroke-width="2"
                stroke-linecap="round"
            />
        </svg>
 
    {:else}
        <div class="flex size-12 items-center justify-center rounded-lg border border-[var(--desktop-border)] bg-[var(--desktop-surface)] text-[var(--desktop-accent)]">
            <Icon size={28} aria-hidden="true" />
        </div>
    {/if}

    <span class="text-sm">
        {project.name === 'Coin Pusher Simulator'
            ? 'My Computer'
            : project.name === 'Stock Ticker Monitor'
                ? 'Contact Us'
                : project.name}
    </span>
{/snippet}

<button
    type="button"
    aria-label={isNetwork
        ? 'Contact Us — Open Message Center'
        : project.name === 'Coin Pusher Simulator'
            ? 'My Computer'
            : project.name}
    title={isNetwork ? 'Open Message Center' : undefined}
    onpointerdown={(event) => {
        pointerType = event.pointerType;
    }}
    onclick={handleClick}
    ondblclick={handleDoubleClick}
    class="explorer-shortcut flex cursor-pointer select-none flex-col items-center gap-2 rounded-lg border border-transparent p-3 text-center focus-visible:outline-2 focus-visible:outline-[var(--desktop-accent)]"
    class:selected={isNetwork && selected}
>
    {@render shortcut()}
</button>