<script>
    // Adapted from Svelte Animations - Animated Theme Toggler.
    // https://sv-animations.vercel.app/magic/docs/components/animated-theme-toggler

    import { onMount, tick } from 'svelte';
    import { Moon, Sun } from 'lucide-svelte';

    let { duration = 400 } = $props();

    let isDark = $state(true);
    let buttonRef = $state(null);

    onMount(() => {
        const savedTheme = localStorage.getItem('theme');

        isDark = savedTheme !== 'day';

        document.documentElement.dataset.theme =
            isDark ? 'night' : 'day';
    });

    function updateTheme() {
        isDark = !isDark;

        const theme = isDark ? 'night' : 'day';

        document.documentElement.dataset.theme = theme;

        localStorage.setItem('theme', theme);
    }

    async function toggleTheme() {
        if (!buttonRef) return;

        if (
            !document.startViewTransition ||
            window.matchMedia('(prefers-reduced-motion: reduce)').matches
        ) {
            updateTheme();
            return;
        }

        const transition = document.startViewTransition(async () => {
            updateTheme();
            await tick();
        });

        try {
            await transition.ready;
        } catch {
            return;
        }

        const { top, left, width, height } =
            buttonRef.getBoundingClientRect();

        const x = left + width / 2;
        const y = top + height / 2;

        const maxRadius = Math.hypot(
            Math.max(x, window.innerWidth - x),
            Math.max(y, window.innerHeight - y)
        );

        document.documentElement.animate(
            {
                clipPath: [
                    `circle(0px at ${x}px ${y}px)`,
                    `circle(${maxRadius}px at ${x}px ${y}px)`
                ]
            },
            {
                duration,
                easing: 'ease-in-out',
                pseudoElement: '::view-transition-new(root)'
            }
        );
    }
</script>

<button
    type="button"
    bind:this={buttonRef}
    onclick={toggleTheme}
    class="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[var(--desktop-accent)] focus-visible:outline-2 focus-visible:outline-[var(--desktop-accent)]"
    aria-label={isDark ? 'Switch to day theme' : 'Switch to night theme'}
>
    {#if isDark}
        <Sun size={20} aria-hidden="true" />
    {:else}
        <Moon size={20} aria-hidden="true" />
    {/if}
</button>