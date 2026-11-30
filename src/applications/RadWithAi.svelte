<script>
    import { onMount } from 'svelte';

    import {
        Lightbulb,
        Network,
        Repeat,
        Clock,
        FileText,
        BrainCircuit,
        Monitor,
        Building2,
        Target,
        ClipboardList,
        UserRound,
        Blocks,
        Workflow,
        Code2,
        CheckCircle2,
        ShieldCheck,
        Activity,
        Wrench,
        ClipboardCheck,
        Bug,
        Rocket,
        Factory,
        Play,
        Pause,
        SkipBack,
        SkipForward,
        RotateCcw,
        Captions,
        ArrowRight
    } from 'lucide-svelte';

    import {
        radWithAiSlides
    } from '../data/radWithAiSlides.js';

    const slides = radWithAiSlides;

    const iconMap = {
        idea: Lightbulb,
        network: Network,
        repeat: Repeat,
        clock: Clock,
        document: FileText,
        ai: BrainCircuit,
        software: Monitor,
        business: Building2,
        target: Target,
        blueprint: ClipboardList,
        human: UserRound,
        blocks: Blocks,
        workflow: Workflow,
        code: Code2,
        check: CheckCircle2,
        shield: ShieldCheck,
        reliability: Activity,
        tools: Wrench,
        test: ClipboardCheck,
        bug: Bug,
        rocket: Rocket,
        factory: Factory
    };

    const totalDuration = slides.reduce(
        (total, slide) => total + slide.duration,
        0
    );

    let slideIndex = $state(0);
    let elapsed = $state(0);
    let playing = $state(true);
    let finished = $state(false);
    let showNarration = $state(false);
    let reducedMotion = $state(false);

    let currentSlide = $derived(slides[slideIndex]);

    let slideProgress = $derived(
        Math.min(1, elapsed / currentSlide.duration)
    );

    let totalElapsed = $derived(
        slides
            .slice(0, slideIndex)
            .reduce(
                (total, slide) => total + slide.duration,
                0
            ) + elapsed
    );

    let totalProgress = $derived(
        Math.min(100, totalElapsed / totalDuration * 100)
    );

    let sceneOpacity = $derived(
        finished || reducedMotion
            ? 1
            : Math.min(
                1,
                elapsed / 0.35,
                Math.max(
                    0,
                    (currentSlide.duration - elapsed) / 0.35
                )
            )
    );

    function clamp(value) {
        return Math.max(0, Math.min(1, value));
    }

    function reveal(start, duration = 0.45) {
        if (reducedMotion) return 1;

        return clamp((elapsed - start) / duration);
    }

    function revealStyle(start, duration = 0.45) {
        const progress = reveal(start, duration);

        return `
            opacity: ${progress};
            transform:
                translateY(${(1 - progress) * 12}px)
                scale(${0.94 + progress * 0.06});
        `;
    }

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
        navigate(slideIndex - 1);
    }

    function next() {
        navigate(slideIndex + 1);
    }

    function restart() {
        navigate(0);
        playing = true;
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

    function nodeDelay(index) {
        return 0.4 + index *
            Math.min(
                0.85,
                currentSlide.duration * 0.3 /
                    currentSlide.icons.length
            );
    }

    function nodeStyle(index) {
        let opacity = reveal(nodeDelay(index));
        let scale = 0.8 + opacity * 0.2;
        let translate = (1 - opacity) * 12;

        if (!reducedMotion) {
            if (
                currentSlide.layout === 'obstacles' &&
                index > 0
            ) {
                opacity *= 1 - reveal(
                    currentSlide.duration * 0.8
                );
            }

            if (
                currentSlide.layout === 'simplify' &&
                index === 0
            ) {
                const removal = reveal(
                    currentSlide.duration * 0.45,
                    1.2
                );

                opacity *= 1 - removal * 0.8;
                scale *= 1 - removal * 0.35;
            }

            if (
                currentSlide.layout === 'consolidate' &&
                index < currentSlide.icons.length - 1
            ) {
                const consolidation = reveal(
                    currentSlide.duration * 0.5,
                    1.2
                );

                opacity *= 1 - consolidation * 0.55;
                scale *= 1 - consolidation * 0.2;
            }
        }

        return `
            opacity: ${opacity};
            transform:
                translateY(${translate}px)
                scale(${scale});
        `;
    }

    onMount(() => {
        const motionPreference = window.matchMedia(
            '(prefers-reduced-motion: reduce)'
        );

        function updateMotionPreference() {
            reducedMotion = motionPreference.matches;
        }

        updateMotionPreference();

        motionPreference.addEventListener(
            'change',
            updateMotionPreference
        );

        let frameId;
        let lastTime = null;

        function frame(now) {
            if (lastTime !== null && playing) {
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

            motionPreference.removeEventListener(
                'change',
                updateMotionPreference
            );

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
            RAD WITH AI
        </span>
    </div>

    <div class="stage">

        <div class="background-grid"></div>
        <div class="background-glow"></div>

        {#key slideIndex}
            <div
                class="scene"
                class:closing={currentSlide.layout === 'closing'}
                class:dual={currentSlide.layout === 'dual'}
                style:opacity={sceneOpacity}
            >
                <div
                    class="slide-heading"
                    style={revealStyle(0.1)}
                >
                    {currentSlide.title}
                </div>

                <!-- Opening idea animation -->

                {#if currentSlide.id === 1}
                    <div
                        class="idea-seed"
                        style:opacity={
                            reveal(0, 0.4) *
                            (1 - reveal(0.65, 0.4))
                        }
                    ></div>
                {/if}

                <!-- Animated visual composition -->

                <div
                    class="visual"
                    class:hero={currentSlide.layout === 'hero'}
                    class:obstacles={currentSlide.layout === 'obstacles'}
                    class:flow={currentSlide.layout === 'flow'}
                    class:converge={currentSlide.layout === 'converge'}
                    class:simplify={currentSlide.layout === 'simplify'}
                    class:consolidate={currentSlide.layout === 'consolidate'}
                    class:quality={currentSlide.layout === 'quality'}
                    class:evaluation={currentSlide.layout === 'evaluation'}
                    class:milestones={currentSlide.layout === 'milestones'}
                    class:value={currentSlide.layout === 'value'}
                    class:dual-visual={currentSlide.layout === 'dual'}
                    class:closing-visual={currentSlide.layout === 'closing'}
                >
                    {#if currentSlide.layout === 'quality' ||
                         currentSlide.layout === 'value'}

                        <div
                            class="central-application"
                            style={revealStyle(0.1)}
                            aria-hidden="true"
                        >
                            <Monitor size={42} strokeWidth={1.5} />

                            <span>Working software</span>
                        </div>
                    {/if}

                    {#each currentSlide.icons as icon, i}
                        {@const Icon = iconMap[icon] ?? Monitor}

                        {#if i > 0 &&
                            currentSlide.layout !== 'quality' &&
                            currentSlide.layout !== 'value'}

                            <div
                                class="connector"
                                style:opacity={reveal(nodeDelay(i))}
                                aria-hidden="true"
                            >
                                <ArrowRight
                                    size={20}
                                    strokeWidth={1.5}
                                />
                            </div>
                        {/if}

                        <div
                            class="visual-node"
                            class:destination={
                                i === currentSlide.icons.length - 1
                            }
                            style={nodeStyle(i)}
                        >
                            <div class="node-symbol">
                                <Icon
                                    size={36}
                                    strokeWidth={1.5}
                                    aria-hidden="true"
                                />
                            </div>

                            <span class="node-label">
                                {currentSlide.labels[i]}
                            </span>
                        </div>
                    {/each}
                </div>

                <!-- Animated delivery path -->

                {#if [
                    'flow',
                    'milestones',
                    'consolidate',
                    'evaluation',
                    'converge'
                ].includes(currentSlide.layout)}
                    <div
                        class="delivery-track"
                        aria-hidden="true"
                    >
                        <div
                            class="delivery-track-fill"
                            style:width={`${Math.min(
                                100,
                                slideProgress * 150
                            )}%`}
                        ></div>
                    </div>
                {/if}

                <!-- Human engineering and AI comparison -->

                {#if currentSlide.groups}
                    <div class="comparison">
                        {#each currentSlide.groups as group, i}
                            <div
                                class="comparison-group"
                                style={revealStyle(1 + i * 0.65)}
                            >
                                <h3>{group.title}</h3>

                                {#each group.lines as line, j}
                                    <div
                                        class="comparison-line"
                                        style={revealStyle(
                                            1.4 + i * 0.65 + j * 0.45
                                        )}
                                    >
                                        <CheckCircle2
                                            size={13}
                                            aria-hidden="true"
                                        />

                                        <span>{line}</span>
                                    </div>
                                {/each}
                            </div>
                        {/each}
                    </div>
                {/if}

                <!-- Main slide content -->

                {#if currentSlide.lines.length}
                    <div class="slide-text">
                        {#each currentSlide.lines as line, i}
                            <p
                                style={revealStyle(
                                    0.65 + i * Math.min(
                                        0.7,
                                        currentSlide.duration * 0.25 /
                                            currentSlide.lines.length
                                    )
                                )}
                            >
                                {line}
                            </p>
                        {/each}
                    </div>
                {/if}

                <!-- Key commercial message -->

                {#if currentSlide.emphasis}
                    <div
                        class="emphasis"
                        style={revealStyle(
                            currentSlide.duration * 0.42,
                            0.7
                        )}
                    >
                        {currentSlide.emphasis}
                    </div>
                {/if}

            </div>
        {/key}

    </div>

    <!-- Presentation playback progress -->

    <div
        class="progress-track"
        role="progressbar"
        aria-label="Presentation progress"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.floor(totalProgress)}
    >
        <div
            class="progress-fill"
            style:width={`${totalProgress}%`}
        ></div>
    </div>

    <!-- Presentation playback controls -->

    <div class="controls">

        <div class="control-group">
            <button
                type="button"
                onclick={previous}
                disabled={slideIndex === 0}
                aria-label="Previous slide"
                title="Previous slide"
            >
                <SkipBack size={18} />
            </button>

            <button
                type="button"
                class="primary-control"
                onclick={togglePlayback}
                aria-label={
                    finished
                        ? 'Replay presentation'
                        : playing
                            ? 'Pause presentation'
                            : 'Play presentation'
                }
                title={
                    finished
                        ? 'Replay'
                        : playing
                            ? 'Pause'
                            : 'Play'
                }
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
                aria-label="Next slide"
                title="Next slide"
            >
                <SkipForward size={18} />
            </button>

            <button
                type="button"
                onclick={restart}
                aria-label="Restart presentation"
                title="Restart"
            >
                <RotateCcw size={17} />
            </button>
        </div>

        <div class="playback-status">
            <span>
                {String(slideIndex + 1).padStart(2, '0')}
                /
                {slides.length}
            </span>

            <span>
                {formatTime(totalElapsed)}
                /
                {formatTime(totalDuration)}
            </span>
        </div>

        <button
            type="button"
            class:active={showNarration}
            onclick={() => showNarration = !showNarration}
            aria-label="Toggle written narration"
            aria-pressed={showNarration}
            title="Written narration"
        >
            <Captions size={20} />
        </button>

    </div>

    {#if showNarration}
        <div class="narration">
            <span>NARRATION</span>
            <p>{currentSlide.narration}</p>
        </div>
    {/if}

</div>

<style>
    .presentation {
        --presentation-blue: #60a5fa;
        --presentation-cyan: #22d3ee;

        display: flex;
        flex-direction: column;
        overflow: hidden;
        min-width: 0;
        color: #f8fafc;
        background: #050b17;
        border: 1px solid #334155;
        border-radius: 8px;
        font-family: inherit;
        user-select: none;
    }

    .presentation-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 12px;
        padding: 10px 16px;
        border-bottom: 1px solid #1e293b;
        background: #0b1424;
        font-size: 10px;
        letter-spacing: 0.13em;
    }

    .brand {
        color: #93c5fd;
        font-weight: 700;
    }

    .presentation-label {
        color: #94a3b8;
        white-space: nowrap;
    }

    .stage {
        position: relative;
        display: grid;
        aspect-ratio: 16 / 9;
        overflow: hidden;
        isolation: isolate;
        background: #071122;
    }

    .background-grid {
        position: absolute;
        inset: 0;
        z-index: -2;
        background-image:
            linear-gradient(
                #60a5fa0b 1px,
                transparent 1px
            ),
            linear-gradient(
                90deg,
                #60a5fa0b 1px,
                transparent 1px
            );
        background-size: 32px 32px;
        pointer-events: none;
    }

    .background-glow {
        position: absolute;
        inset: 0;
        z-index: -1;
        background: radial-gradient(
            ellipse at 50% 40%,
            #153b655c,
            transparent 72%
        );
        pointer-events: none;
    }

    .scene {
        position: relative;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: clamp(8px, 1.7vw, 19px);
        min-width: 0;
        padding: clamp(12px, 3vw, 34px);
        text-align: center;
    }

    .slide-heading {
        max-width: 95%;
        color: #93c5fd;
        font-size: clamp(12px, 1.8vw, 18px);
        font-weight: 600;
        letter-spacing: 0.02em;
    }

    .visual {
        display: flex;
        justify-content: center;
        align-items: center;
        gap: clamp(4px, 1vw, 12px);
        width: 100%;
        min-width: 0;
    }

    .visual-node {
        display: flex;
        flex: 0 1 116px;
        flex-direction: column;
        justify-content: center;
        align-items: center;
        gap: 8px;
        min-width: 0;
    }

    .node-symbol {
        display: grid;
        place-items: center;
        width: clamp(40px, 6vw, 72px);
        aspect-ratio: 1;
        color: #93c5fd;
        border: 1px solid #3b82f66b;
        border-radius: 15px;
        background: linear-gradient(
            145deg,
            #1e3a5f,
            #0b182d
        );
        box-shadow:
            0 0 22px #2563eb18,
            inset 0 1px 0 #ffffff12;
    }

    .node-label {
        color: #cbd5e1;
        font-size: clamp(9px, 1.2vw, 12px);
        line-height: 1.35;
        overflow-wrap: anywhere;
    }

    .destination .node-symbol {
        color: #67e8f9;
        border-color: #22d3ee85;
        box-shadow: 0 0 24px #22d3ee25;
    }

    .connector {
        display: flex;
        flex: 0 0 auto;
        align-items: center;
        justify-content: center;
        align-self: flex-start;
        margin-top: clamp(10px, 2vw, 24px);
        color: #38bdf8;
    }

    .hero .visual-node,
    .closing-visual .visual-node {
        flex-basis: auto;
    }

    .hero .node-symbol,
    .closing-visual .node-symbol {
        width: clamp(62px, 10vw, 96px);
        color: #67e8f9;
        box-shadow:
            0 0 48px #22d3ee35,
            0 0 16px #60a5fa25;
    }

    .hero .node-label {
        display: none;
    }

    .idea-seed {
        position: absolute;
        top: 33%;
        left: calc(50% - 5px);
        width: 10px;
        height: 10px;
        border-radius: 50%;
        background: #ecfeff;
        box-shadow:
            0 0 16px #22d3ee,
            0 0 42px #60a5fa;
    }

    .obstacles .visual-node:not(:first-child)
        .node-symbol {
        color: #fca5a5;
        border-color: #ef444460;
        background: #341c2d;
    }

    .obstacles .connector {
        color: #f87171;
    }

    .simplify .visual-node:first-child
        .node-symbol {
        color: #fbbf24;
        border-color: #fbbf2460;
    }

    .converge .destination,
    .consolidate .destination {
        flex-basis: 140px;
    }

    .central-application {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 8px;
        grid-column: 1 / -1;
        color: #67e8f9;
        font-size: 11px;
    }

    .quality,
    .value {
        display: grid;
        grid-template-columns: repeat(5, minmax(0, 1fr));
        max-width: 620px;
        padding: 12px;
        border: 1px solid #22d3ee35;
        border-radius: 14px;
        background: #0c1d3350;
    }

    .quality {
        grid-template-columns: repeat(4, minmax(0, 1fr));
    }

    .quality .node-symbol,
    .value .node-symbol {
        width: clamp(32px, 4.5vw, 48px);
        border-radius: 10px;
    }

    .quality .node-symbol :global(svg),
    .value .node-symbol :global(svg) {
        width: 65%;
        height: 65%;
    }

    .evaluation .visual-node:nth-of-type(5)
        .node-symbol {
        color: #fbbf24;
        border-color: #f59e0b80;
    }

    .milestones .node-symbol {
        color: #86efac;
        border-color: #22c55e60;
    }

    .delivery-track {
        width: 75%;
        height: 3px;
        overflow: hidden;
        border-radius: 3px;
        background: #1e3a5f;
    }

    .delivery-track-fill {
        height: 100%;
        background: linear-gradient(
            90deg,
            #2563eb,
            #22d3ee
        );
        box-shadow: 0 0 10px #22d3ee;
    }

    .dual-visual {
        gap: 24px;
    }

    .dual-visual .visual-node {
        flex-basis: 180px;
    }

    .comparison {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 12px;
        width: min(100%, 560px);
        text-align: left;
    }

    .comparison-group {
        padding: 10px 14px;
        border: 1px solid #3b82f640;
        border-radius: 10px;
        background: #10233a;
    }

    .comparison-group h3 {
        margin: 0 0 6px;
        color: #93c5fd;
        font-size: clamp(11px, 1.5vw, 15px);
        font-weight: 600;
    }

    .comparison-line {
        display: flex;
        align-items: center;
        gap: 7px;
        color: #e2e8f0;
        font-size: clamp(10px, 1.4vw, 13px);
        line-height: 1.55;
    }

    .comparison-line :global(svg) {
        flex-shrink: 0;
        color: #22d3ee;
    }

    .slide-text {
        display: flex;
        flex-direction: column;
        gap: 3px;
        max-width: 90%;
        color: #e2e8f0;
        font-size: clamp(13px, 2vw, 21px);
        line-height: 1.35;
    }

    .slide-text p {
        margin: 0;
    }

    .emphasis {
        max-width: 95%;
        color: #f8fafc;
        font-size: clamp(19px, 3.4vw, 36px);
        font-weight: 700;
        line-height: 1.15;
        letter-spacing: -0.025em;
        text-wrap: balance;
        text-shadow: 0 0 24px #60a5fa30;
    }

    .dual .emphasis {
        font-size: clamp(16px, 2.6vw, 27px);
    }

    .closing .slide-heading {
        display: none;
    }

    .closing .node-label {
        color: #93c5fd;
        font-size: clamp(12px, 2vw, 22px);
        font-weight: 700;
        letter-spacing: 0.12em;
    }

    .closing .emphasis {
        color: #67e8f9;
    }

    .progress-track {
        height: 3px;
        background: #1e293b;
    }

    .progress-fill {
        height: 100%;
        background: linear-gradient(
            90deg,
            #3b82f6,
            #22d3ee
        );
    }

    .controls {
        display: flex;
        flex-wrap: wrap;
        justify-content: space-between;
        align-items: center;
        gap: 6px;
        min-height: 48px;
        padding: 6px 12px;
        background: #0b1424;
    }

    .control-group {
        display: flex;
        align-items: center;
        gap: 4px;
    }

    .controls button {
        display: grid;
        place-items: center;
        width: 34px;
        height: 34px;
        color: #cbd5e1;
        border: 1px solid transparent;
        border-radius: 6px;
        cursor: pointer;
        touch-action: manipulation;
        -webkit-tap-highlight-color: transparent;
    }

    .controls button:hover:not(:disabled) {
        color: white;
        background: #1e3a5f;
    }

    .controls button:focus-visible {
        outline: 2px solid #60a5fa;
        outline-offset: 2px;
    }

    .controls button:disabled {
        opacity: 0.3;
        cursor: default;
    }

    .controls .primary-control {
        color: white;
        background: #2563eb;
    }

    .controls .active {
        color: #67e8f9;
        border-color: #22d3ee70;
        background: #123047;
    }

    .playback-status {
        display: flex;
        flex-wrap: wrap;
        gap: 8px 14px;
        color: #94a3b8;
        font-size: 11px;
        font-variant-numeric: tabular-nums;
    }

    .narration {
        max-height: 90px;
        overflow-y: auto;
        padding: 10px 14px;
        color: #cbd5e1;
        background: #0c182a;
        border-top: 1px solid #334155;
        user-select: text;
    }

    .narration span {
        color: #93c5fd;
        font-size: 9px;
        letter-spacing: 0.12em;
    }

    .narration p {
        margin: 4px 0 0;
        font-size: 12px;
        line-height: 1.5;
    }

    @media (max-width: 640px) {
        .presentation-header {
            padding: 8px;
            font-size: 8px;
            letter-spacing: 0.06em;
        }

        .stage {
            aspect-ratio: auto;
            min-height: 340px;
        }

        .scene {
            gap: 12px;
            padding: 12px 8px;
        }

        .visual {
            flex-wrap: wrap;
            gap: 7px;
        }

        .visual-node {
            flex-basis: 68px;
            gap: 5px;
        }

        .node-symbol {
            width: 40px;
            border-radius: 9px;
        }

        .node-symbol :global(svg) {
            width: 65%;
            height: 65%;
        }

        .connector {
            margin-top: 13px;
        }

        .connector :global(svg) {
            width: 11px;
            height: 11px;
        }

        .node-label {
            font-size: 9px;
        }

        .dual-visual .visual-node {
            flex-basis: 100px;
        }

        .quality,
        .value {
            display: grid;
            padding: 8px;
            gap: 6px;
        }

        .value {
            grid-template-columns:
                repeat(3, minmax(0, 1fr));
        }

        .comparison {
            gap: 6px;
        }

        .comparison-group {
            padding: 8px;
        }

        .comparison-line {
            font-size: 10px;
        }

        .controls {
            justify-content: center;
            padding: 6px;
        }

        .controls button {
            width: 30px;
            height: 32px;
        }

        .playback-status {
            gap: 5px;
            font-size: 10px;
        }
    }
</style>