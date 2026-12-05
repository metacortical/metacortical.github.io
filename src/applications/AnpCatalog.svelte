<script>
    import { onMount } from 'svelte';

    import {
        Play,
        Pause,
        SkipBack,
        SkipForward,
        RotateCcw
    } from 'lucide-svelte';

    const baseUrl =
        `${import.meta.env.BASE_URL}documents/anp-catalog/`;

    const slides = [
        {
            title: 'An online web store without a DBMS or SQL',
            image: `${baseUrl}slide-01.png`,
            duration: 25
        },
        {
            title: 'Entity-relationship model',
            image: `${baseUrl}slide-02.png`,
            duration: 45
        }
    ];

    const totalDuration = slides.reduce(
        (total, slide) => total + slide.duration,
        0
    );

    let slideIndex = $state(0);
    let elapsed = $state(0);
    let playing = $state(true);
    let finished = $state(false);

    let currentSlide = $derived(slides[slideIndex]);

    let totalElapsed = $derived(
        slides
            .slice(0, slideIndex)
            .reduce(
                (total, slide) => total + slide.duration,
                0
            ) + elapsed
    );

    let totalProgress = $derived(
        Math.min(
            100,
            totalElapsed / totalDuration * 100
        )
    );

    function formatTime(seconds) {
        const value = Math.floor(seconds);

        const minutes = Math.floor(value / 60);
        const remainder = value % 60;

        return `${minutes}:${String(remainder).padStart(2, '0')}`;
    }

    function navigate(index) {
        slideIndex = Math.max(
            0,
            Math.min(slides.length - 1, index)
        );

        elapsed = 0;
        finished = false;
        playing = true;
    }

    function previous() {
        if (slideIndex > 0) {
            navigate(slideIndex - 1);
        }
    }

    function next() {
        if (slideIndex < slides.length - 1) {
            navigate(slideIndex + 1);
        }
    }

    function restart() {
        navigate(0);
    }

    function togglePlayback() {
        if (finished) {
            restart();
            return;
        }

        playing = !playing;
    }

    function advance(delta) {
        let remaining = elapsed + delta;

        while (remaining >= slides[slideIndex].duration) {

            remaining -= slides[slideIndex].duration;

            if (slideIndex === slides.length - 1) {

                elapsed = slides[slideIndex].duration;

                finished = true;
                playing = false;

                return;
            }

            slideIndex += 1;
        }

        elapsed = remaining;
    }

    onMount(() => {

        let frameId;
        let lastTime = null;

        function frame(now) {

            if (
                lastTime !== null &&
                playing &&
                !finished &&
                !document.hidden
            ) {
                const delta = Math.min(
                    (now - lastTime) / 1000,
                    0.25
                );

                advance(delta);
            }

            lastTime = now;

            frameId = requestAnimationFrame(frame);
        }

        function resetClock() {
            lastTime = null;
        }

        document.addEventListener(
            'visibilitychange',
            resetClock
        );

        frameId = requestAnimationFrame(frame);

        return () => {

            cancelAnimationFrame(frameId);

            document.removeEventListener(
                'visibilitychange',
                resetClock
            );
        };
    });
</script>

<div class="presentation">

    <div class="presentation-header">

        <span class="brand">
            SOFTWARE DELIVERY FACTORY
        </span>

        <span class="presentation-label">
            ANP CATALOG
        </span>

    </div>

    <div class="stage">

        {#key slideIndex}

            <img
                src={currentSlide.image}
                alt={currentSlide.title}
                class="slide-image"
                draggable="false"
            />

        {/key}

    </div>

    <div class="presentation-controls">

        <div
            class="progress-track"
            role="progressbar"
            aria-label="Presentation progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(totalProgress)}
        >
            <div
                class="progress-fill"
                style:width={`${totalProgress}%`}
            ></div>
        </div>

        <div class="control-row">

            <div class="transport-controls">

                <button
                    type="button"
                    onclick={restart}
                    title="Restart"
                    aria-label="Restart presentation"
                >
                    <RotateCcw size={18} />
                </button>

                <button
                    type="button"
                    onclick={previous}
                    disabled={slideIndex === 0}
                    title="Previous slide"
                    aria-label="Previous slide"
                >
                    <SkipBack size={18} />
                </button>

                <button
                    type="button"
                    class="play-button"
                    onclick={togglePlayback}
                    title={playing ? 'Pause' : 'Play'}
                    aria-label={playing ? 'Pause' : 'Play'}
                >
                    {#if playing}
                        <Pause size={20} />
                    {:else}
                        <Play size={20} />
                    {/if}
                </button>

                <button
                    type="button"
                    onclick={next}
                    disabled={slideIndex === slides.length - 1}
                    title="Next slide"
                    aria-label="Next slide"
                >
                    <SkipForward size={18} />
                </button>

            </div>

            <div class="slide-counter">
                Slide {slideIndex + 1} / {slides.length}
            </div>

            <div class="time-counter">
                {formatTime(totalElapsed)}
                /
                {formatTime(totalDuration)}
            </div>

        </div>

    </div>

</div>

<style>
    .presentation {
        display: flex;
        flex-direction: column;
        width: 100%;
        height: 100%;
        min-height: 0;
        overflow: hidden;
        background: #020617;
        color: #e2e8f0;
    }

    .presentation-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        flex-shrink: 0;
        gap: 8px;
        padding: 10px 20px;
        background: #0f172a;
        border-bottom: 1px solid #334155;
    }

    .brand {
        color: #94a3b8;
        font-size: 10px;
        letter-spacing: 0.16em;
    }

    .presentation-label {
        color: #67e8f9;
        font-size: 11px;
        font-weight: 600;
        letter-spacing: 0.1em;
    }

    .stage {
        display: flex;
        flex: 1 1 0;
        align-items: center;
        justify-content: center;
        min-height: 0;
        min-width: 0;
        overflow: hidden;
        padding: 12px;
        background: #020617;
    }

    .slide-image {
        display: block;
        width: 100%;
        height: 100%;
        min-height: 0;
        object-fit: contain;
        user-select: none;
    }

    .presentation-controls {
        flex-shrink: 0;
        background: #0f172a;
        border-top: 1px solid #334155;
    }

    .progress-track {
        width: 100%;
        height: 4px;
        background: #334155;
    }

    .progress-fill {
        height: 100%;
        background: #22d3ee;
    }

    .control-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        flex-wrap: wrap;
        gap: 10px;
        padding: 8px 20px;
    }

    .transport-controls {
        display: flex;
        align-items: center;
        gap: 6px;
    }

    .transport-controls button {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 34px;
        height: 34px;
        border: 1px solid transparent;
        border-radius: 6px;
        background: transparent;
        color: #e2e8f0;
        cursor: pointer;
    }

    .transport-controls button:hover:not(:disabled) {
        background: #334155;
    }

    .transport-controls button:focus-visible {
        outline: 2px solid #22d3ee;
        outline-offset: 2px;
    }

    .transport-controls button:disabled {
        opacity: 0.3;
        cursor: default;
    }

    .transport-controls .play-button {
        background: #0891b2;
        color: white;
    }

    .transport-controls .play-button:hover {
        background: #0e7490;
    }

    .slide-counter,
    .time-counter {
        color: #94a3b8;
        font-size: 12px;
        font-variant-numeric: tabular-nums;
        white-space: nowrap;
    }

    @media (max-width: 600px) {

        .presentation-header {
            padding: 8px 10px;
        }

        .brand {
            font-size: 8px;
            letter-spacing: 0.08em;
        }

        .presentation-label {
            font-size: 9px;
        }

        .stage {
            padding: 4px;
        }

        .control-row {
            justify-content: center;
            gap: 8px 12px;
            padding: 6px 10px;
        }

        .transport-controls button {
            width: 30px;
            height: 30px;
        }
    }
</style>