<script>
    import { onMount } from 'svelte';

    let now = $state(new Date());

    let seconds = $derived(
        now.getSeconds() + now.getMilliseconds() / 1000
    );

    let minutes = $derived(
        now.getMinutes() + seconds / 60
    );

    let hours = $derived(
        now.getHours() % 12 + minutes / 60
    );

    let secondAngle = $derived(seconds * 6);
    let minuteAngle = $derived(minutes * 6);
    let hourAngle = $derived(hours * 30);

    onMount(() => {
        let frameId;

        function update() {
            now = new Date();
            frameId = requestAnimationFrame(update);
        }

        update();

        return () => cancelAnimationFrame(frameId);
    });
</script>

<svg
    viewBox="0 0 240 240"
    class="block h-auto w-full"
    role="img"
    aria-label="Analog clock"
>
    <defs>
        <linearGradient
            id="clock-teal"
            x1="0%"
            y1="0%"
            x2="100%"
            y2="100%"
        >
            <stop offset="0%" stop-color="#B2DFDB" />
            <stop offset="45%" stop-color="#009688" />
            <stop offset="100%" stop-color="#004D40" />
        </linearGradient>
    </defs>

    <!-- Clock face -->
    <rect
        width="240"
        height="240"
        fill="#D4D0C8"
    />

    <!-- Circular clock border -->
    <circle
        cx="120"
        cy="120"
        r="115"
        fill="none"
        stroke="#333333"
        stroke-width="2.5"
    />

    <!-- Hour and minute markers -->
    {#each Array(60) as _, i}
        <g transform={`rotate(${i * 6} 120 120)`}>
            {#if i % 5 === 0}
                <rect
                    x="115"
                    y="15"
                    width="10"
                    height="10"
                    fill="url(#clock-teal)"
                    stroke="#00695C"
                    stroke-width="0.8"
                />
            {:else}
                <circle
                    cx="120"
                    cy="20"
                    r="1.6"
                    fill="#808080"
                />
            {/if}
        </g>
    {/each}

    <!-- Hour hand -->
    <g transform={`rotate(${hourAngle} 120 120)`}>
        <path
            d="M114 124 L114 68 L120 59 L126 68 L126 124 Z"
            fill="url(#clock-teal)"
            stroke="#00695C"
            stroke-width="1"
        />
    </g>

    <!-- Minute hand -->
    <g transform={`rotate(${minuteAngle} 120 120)`}>
        <path
            d="M116 124 L116 37 L120 29 L124 37 L124 124 Z"
            fill="url(#clock-teal)"
            stroke="#00695C"
            stroke-width="1"
        />
    </g>

    <!-- Second hand -->
    <g transform={`rotate(${secondAngle} 120 120)`}>
        <line
            x1="120"
            y1="137"
            x2="120"
            y2="26"
            stroke="#263238"
            stroke-width="1.4"
            stroke-linecap="round"
        />
    </g>

    <!-- Central pivot -->
    <circle
        cx="120"
        cy="120"
        r="5"
        fill="url(#clock-teal)"
        stroke="#00695C"
        stroke-width="1"
    />
</svg>