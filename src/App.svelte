<script>
    import {
        LayoutGrid,
        Folder,
        Coins,
        TrendingUp,
        Terminal,
        Sun,
        Monitor,
        Calculator as CalculatorIcon,
        Clock as ClockIcon,
CalendarDays as CalendarIcon,
Donut as DonutIcon,
Bomb as MinesIcon
    } from 'lucide-svelte';
import {
    BriefcaseBusiness,
    ChevronRight,
    FileText,
    Sheet
} from 'lucide-svelte';

import { projects } from './data/projects.js';
    import cseDictionary from './data/cseDictionary.json';
    import ApplicationShortcut from './components/ApplicationShortcut.svelte';
import AnimatedThemeToggler from './components/AnimatedThemeToggler.svelte';
import ApplicationWindow from './components/ApplicationWindow.svelte';
import ExplorerWindow from './components/ExplorerWindow.svelte';
import Calculator from './applications/Calculator.svelte';
import Textpad from './applications/Textpad.svelte';
import DocEditor from './applications/DocEditor.svelte';
import Spreadsheet from './applications/Spreadsheet.svelte';
import CitySimulator from './applications/CitySimulator.svelte';
import { Building2 as CitySimulatorIcon } from 'lucide-svelte';

import PeriodicTable from './applications/PeriodicTable.svelte';
import { Atom as PeriodicTableIcon } from 'lucide-svelte';
import { FileText as TextpadIcon } from 'lucide-svelte';
import Clock from './applications/Clock.svelte';
import Calendar from './applications/Calendar.svelte';
import AsciiDonut from './applications/AsciiDonut.svelte';
import Mines from './applications/Mines.svelte';
import FallingBlocks from './applications/FallingBlocks.svelte';
import { Blocks as FallingBlocksIcon } from 'lucide-svelte';
import Breakout from './applications/Breakout.svelte';
import { Gamepad2 as BreakoutIcon } from 'lucide-svelte';
import AppInvaders from './applications/AppInvaders.svelte';
import { Rocket as AppInvadersIcon } from 'lucide-svelte';
import GuideAFrog from './applications/GuideAFrog.svelte';
import GuideAFrogIcon from './components/GuideAFrogIcon.svelte';
import GravitySim from './applications/GravitySim.svelte';
import { Orbit as GravitySimIcon } from 'lucide-svelte';
import ContactUs from './applications/ContactUs.svelte';
import MessageCenter from './applications/MessageCenter.svelte';
import RadWithAi from './applications/RadWithAi.svelte';
import Mmcs from './applications/Mmcs.svelte';
import AnpCatalog from './applications/AnpCatalog.svelte';
import { Presentation as PresentationIcon } from 'lucide-svelte';

import ProjectManager from './applications/ProjectManager.svelte';
import { GanttChart as ProjectManagerIcon } from 'lucide-svelte';
import BootScreen from './components/BootScreen.svelte';
import { onMount, untrack } from 'svelte';

let toolbarDateTime = $state(new Date());

onMount(() => {
    let timer;

    function updateToolbarDateTime() {
        toolbarDateTime = new Date();

        timer = setTimeout(
            updateToolbarDateTime,
            60000 - (Date.now() % 60000)
        );
    }

    updateToolbarDateTime();

    return () => clearTimeout(timer);
});

const BOOT_DURATION = 2500;

    const BOOT_STAGES = [
        0,
        300,
        700,
        760,
        820,
        880,
        940,
        1000,
        1060,
        1120,
        1180,
        1250,
        1350,
        1450,
        1500,
        1525,
        1550,
        1650,
        1850,
        2050,
        2250,
        BOOT_DURATION
    ];

const BOOT_STORAGE_KEY = 'developerDesktopBootCompleted';

function getInitialBootStage() {
    try {
        if (localStorage.getItem(BOOT_STORAGE_KEY) === 'true') {
            return BOOT_STAGES.length - 1;
        }
    } catch {
        // Continue normally if storage is unavailable.
    }

    return 0;
}

let bootStage = $state(getInitialBootStage());

    let bootProgress = $derived(
        Math.min(100, Math.floor(
            bootStage / (BOOT_STAGES.length - 2) * 100
        ))
    );

    let bootCompleted = $derived(
        bootStage === BOOT_STAGES.length - 1
    );

function startBootSequence() {
    bootStage = 0;

    const timers = BOOT_STAGES.slice(1).map(
        (time, index) => setTimeout(() => {
            bootStage = index + 1;

            if (bootStage === BOOT_STAGES.length - 1) {
                try {
                    localStorage.setItem(BOOT_STORAGE_KEY, 'true');
                } catch {
                    // Boot completes even if storage is unavailable.
                }
            }
        }, time)
    );

    return () => timers.forEach(clearTimeout);
}

onMount(() => {
    if (!bootCompleted) {
        return startBootSequence();
    }
});

    function selectRandomDictionaryEntry() {
        return cseDictionary[
            Math.floor(Math.random() * cseDictionary.length)
        ];
    }

    const TERMINAL_COMMAND = '$ cse --random --json';
    const COMMAND_INTERVAL = 55;
    const EXECUTION_DELAY = 350;
    const OUTPUT_INTERVAL = 9;
    const CURSOR_INTERVAL = 500;
    const REFRESH_INTERVAL = 10000;
    const MAX_OUTPUT_DURATION = 4000;

    let dictionaryEntry = $state(selectRandomDictionaryEntry());
    let selectedProject = $state(null);

    let terminalCommand = $state('');
    let terminalTokens = $state([]);
    let visibleCharacters = $state(0);
    let outputCompleted = $state(false);
    let cursorVisible = $state(true);

    let animationTimer;

    let terminalVisible = $state(false);
    let terminalPointerType = 'mouse';

    function openTerminal() {
        if (!bootCompleted || terminalVisible) return;

        dictionaryEntry = selectRandomDictionaryEntry();
        terminalCommand = '';
        terminalTokens = [];
        visibleCharacters = 0;
        outputCompleted = false;
        cursorVisible = true;
        terminalVisible = true;
    }

    function closeTerminal() {
        terminalVisible = false;
    }

    function stopTerminalAnimation() {
        clearTimeout(animationTimer);
    }

    function startTerminalAnimation() {
        stopTerminalAnimation();

        if (selectedProject) return;

        terminalCommand = '';
        visibleCharacters = 0;
        outputCompleted = false;
        cursorVisible = true;

        terminalTokens = [
            { text: '{\n    ', color: '#E2E8F0' },
            { text: '"term"', color: '#93C5FD' },
            { text: ': ', color: '#E2E8F0' },
            {
                text: JSON.stringify(dictionaryEntry.term),
                color: '#86EFAC'
            },
            { text: ',\n    ', color: '#E2E8F0' },
            { text: '"definition"', color: '#93C5FD' },
            { text: ': ', color: '#E2E8F0' },
            {
                text: JSON.stringify(dictionaryEntry.definition),
                color: '#86EFAC'
            },
            { text: '\n}', color: '#E2E8F0' }
        ];

        const totalCharacters = terminalTokens.reduce(
            (total, token) => total + token.text.length,
            0
        );

        const charactersPerTick = Math.max(
            1,
            Math.ceil(
                totalCharacters * OUTPUT_INTERVAL /
                MAX_OUTPUT_DURATION
            )
        );

        function blinkCursor() {
            cursorVisible = !cursorVisible;

            animationTimer = setTimeout(
                blinkCursor,
                CURSOR_INTERVAL
            );
        }

        function typeOutput() {
            visibleCharacters = Math.min(
                totalCharacters,
                visibleCharacters + charactersPerTick
            );

            if (visibleCharacters < totalCharacters) {
                animationTimer = setTimeout(
                    typeOutput,
                    OUTPUT_INTERVAL
                );
            } else {
                outputCompleted = true;
                cursorVisible = true;

                animationTimer = setTimeout(
                    blinkCursor,
                    CURSOR_INTERVAL
                );
            }
        }

        function typeCommand() {
            terminalCommand = TERMINAL_COMMAND.slice(
                0,
                terminalCommand.length + 1
            );

            if (terminalCommand.length < TERMINAL_COMMAND.length) {
                animationTimer = setTimeout(
                    typeCommand,
                    COMMAND_INTERVAL
                );
            } else {
                animationTimer = setTimeout(
                    typeOutput,
                    EXECUTION_DELAY
                );
            }
        }

        typeCommand();
    }

    function getVisibleToken(index) {
        const offset = terminalTokens
            .slice(0, index)
            .reduce(
                (total, token) => total + token.text.length,
                0
            );

        return terminalTokens[index].text.slice(
            0,
            Math.max(0, visibleCharacters - offset)
        );
    }

function selectProject(project) {
    if (!bootCompleted) return;

    if (project.name === 'Stock Ticker Monitor') {
        selectedDesktopIcon = 'My Network';
    }
}

function activateDesktopProject(project) {
    if (!bootCompleted) return;

    if (project.name === 'Stock Ticker Monitor') {
        selectedDesktopIcon = 'My Network';

        navigateToApplication(
            'Contact Us'
        );
    }
}

    $effect(() => {
        if (!terminalVisible) return;

        const initialTimer = setTimeout(
            startTerminalAnimation,
            0
        );

        const refreshTimer = setInterval(() => {
            dictionaryEntry = selectRandomDictionaryEntry();
            startTerminalAnimation();
        }, REFRESH_INTERVAL);

        return () => {
            clearTimeout(initialTimer);
            clearInterval(refreshTimer);
            stopTerminalAnimation();
        };
    });

let launcherOpen = $state(false);
let productivityOpen = $state(false);
let activeApplication = $state(null);

let maximizedPresentation = $derived(
    activeApplication === 'RAD with AI' ||
    activeApplication === 'Man–Machine Coordination' ||
    activeApplication === 'ANP Web Store' ||
    activeApplication === 'Doc Editor' ||
    activeApplication === 'Spreadsheet' ||
    activeApplication === 'City Simulator' ||
    activeApplication === 'GravitySim' ||
    activeApplication === 'Periodic Table'
);

let activeFolder = $state(null);
let selectedDesktopIcon = $state(null);

let folderPointerType = 'mouse';

const desktopFolders = [
    'Apps',
    'Documents'
];

const desktopProjects = [
    projects.find(
        project => project.name === 'Coin Pusher Simulator'
    ),
    projects.find(
        project => project.name === 'Stock Ticker Monitor'
    )
].filter(Boolean);

const localApps = [
    {
        name: 'Calculator',
        icon: CalculatorIcon,
        color: '#64748B'
    },
    {
        name: 'Clock',
        icon: ClockIcon,
        color: '#64748B'
    },
    {
        name: 'Calendar',
        icon: CalendarIcon,
        color: '#DC2626'
    },
{
    name: 'Textpad',
    icon: TextpadIcon,
    color: '#0284C7'
},
{
    name: 'Doc Editor',
    icon: FileText,
    color: '#2563EB'
},
{
    name: 'Spreadsheet',
    icon: Sheet,
    color: '#16A34A'
},
    {
        name: 'ASCII Donut',
        icon: DonutIcon,
        color: '#16A34A'
    },
    {
        name: 'Mines',
        icon: MinesIcon,
        color: '#64748B'
    },
    {
        name: 'Falling Blocks',
        icon: FallingBlocksIcon,
        color: '#7C3AED'
    },
    {
        name: 'Breakout',
        icon: BreakoutIcon,
        color: '#EA580C'
    },
    {
        name: 'App Invaders',
        icon: AppInvadersIcon,
        color: '#16A34A'
    },
    {
        name: 'Guide A Frog',
        icon: GuideAFrogIcon,
        color: '#16A34A'
    },
    {
        name: 'GravitySim',
        icon: GravitySimIcon,
        color: '#7C3AED'
    },
    {
        name: 'Project Manager',
        icon: ProjectManagerIcon,
        color: '#2563EB'
    },
    {
        name: 'City Simulator',
        icon: CitySimulatorIcon,
        color: '#16A34A'
    },
    {
        name: 'Periodic Table',
        icon: PeriodicTableIcon,
        color: '#0891B2'
    }
];

function isValidDemoUrl(url) {
    try {
        const parsed = new URL(url);

        return (
            parsed.protocol === 'https:' ||
            parsed.protocol === 'http:'
        );
    } catch {
        return false;
    }
}

const demos = projects.map(project => ({
    name: project.name,
    icon: project.icon,
    demoUrl: project.demoUrl,
    external: true,
    disabled: !isValidDemoUrl(project.demoUrl)
}));

const documents = [
    {
        name: 'RAD with AI',
        icon: PresentationIcon,
        color: '#2563EB'
    },
    {
        name: 'Man–Machine Coordination',
        icon: PresentationIcon,
        color: '#0D9488'
    },
    {
        name: 'ANP Web Store',
        icon: PresentationIcon,
        color: '#0891B2'
    }
];

const folderContents = {
    'Apps': [...localApps, ...demos],
    'Documents': documents
};

// URL navigation destination registry.
const navigationRoutes = {
    'apps': {
        type: 'folder',
        folder: 'Apps'
    },

    'documents': {
        type: 'folder',
        folder: 'Documents'
    },

    'apps/calculator': {
        type: 'application',
        application: 'Calculator',
        folder: 'Apps'
    },

    'apps/clock': {
        type: 'application',
        application: 'Clock',
        folder: 'Apps'
    },

    'apps/calendar': {
        type: 'application',
        application: 'Calendar',
        folder: 'Apps'
    },

    'apps/textpad': {
        type: 'application',
        application: 'Textpad',
        folder: 'Apps'
    },

    'apps/doc-editor': {
        type: 'application',
        application: 'Doc Editor',
        folder: 'Apps'
    },

    'apps/spreadsheet': {
        type: 'application',
        application: 'Spreadsheet',
        folder: 'Apps'
    },

    'apps/ascii-donut': {
        type: 'application',
        application: 'ASCII Donut',
        folder: 'Apps'
    },

    'apps/mines': {
        type: 'application',
        application: 'Mines',
        folder: 'Apps'
    },

    'apps/falling-blocks': {
        type: 'application',
        application: 'Falling Blocks',
        folder: 'Apps'
    },

    'apps/breakout': {
        type: 'application',
        application: 'Breakout',
        folder: 'Apps'
    },

    'apps/app-invaders': {
        type: 'application',
        application: 'App Invaders',
        folder: 'Apps'
    },

    'apps/guide-a-frog': {
        type: 'application',
        application: 'Guide A Frog',
        folder: 'Apps'
    },

    'apps/gravitysim': {
        type: 'application',
        application: 'GravitySim',
        folder: 'Apps'
    },

    'apps/project-manager': {
        type: 'application',
        application: 'Project Manager',
        folder: 'Apps'
    },

    'apps/city-simulator': {
        type: 'application',
        application: 'City Simulator',
        folder: 'Apps'
    },

    'apps/periodic-table': {
        type: 'application',
        application: 'Periodic Table',
        folder: 'Apps'
    },

    'documents/rad-with-ai': {
        type: 'application',
        application: 'RAD with AI',
        folder: 'Documents'
    },

    'documents/mmcs': {
        type: 'application',
        application: 'Man–Machine Coordination',
        folder: 'Documents'
    },

    'documents/anp-catalog': {
        type: 'application',
        application: 'ANP Web Store',
        folder: 'Documents'
    },

    'terminal': {
        type: 'terminal'
    },

    'contact-us': {
        type: 'application',
        application: 'Contact Us'
    },

    'message-center': {
        type: 'application',
        application: 'Message Center'
    }
};

let currentNavigationRoute = null;
let navigationInitialized = $state(false);

function normalizeNavigationRoute(route) {
    return String(route ?? '')
        .trim()
        .replace(/^#/, '')
        .toLowerCase()
        .replace(/^\/+|\/+$/g, '');
}

function getCurrentRoute() {
    return normalizeNavigationRoute(
        window.location.hash
    );
}

function resolveNavigationRoute(route) {
    const normalizedRoute =
        normalizeNavigationRoute(route);

    if (!normalizedRoute) {
        return {
            route: '',
            destination: {
                type: 'desktop'
            }
        };
    }

    if (
        Object.hasOwn(
            navigationRoutes,
            normalizedRoute
        )
    ) {
        return {
            route: normalizedRoute,
            destination:
                navigationRoutes[normalizedRoute]
        };
    }

    return {
        route: '',
        destination: {
            type: 'desktop'
        }
    };
}

function getRouteForApplication(application) {
    return Object.keys(navigationRoutes).find(
        route => {
            const destination =
                navigationRoutes[route];

            return (
                destination.type === 'application' &&
                destination.application === application
            );
        }
    ) ?? null;
}

function getRouteForFolder(folder) {
    return Object.keys(navigationRoutes).find(
        route => {
            const destination =
                navigationRoutes[route];

            return (
                destination.type === 'folder' &&
                destination.folder === folder
            );
        }
    ) ?? null;
}

function getCanonicalNavigationUrl(route) {
    const baseUrl =
        window.location.pathname +
        window.location.search;

    return route
        ? `${baseUrl}#${route}`
        : baseUrl;
}

function updateBrowserUrl(route, mode = 'push') {
    if (mode === 'none') return;

    const targetUrl =
        getCanonicalNavigationUrl(route);

    const currentUrl =
        window.location.pathname +
        window.location.search +
        window.location.hash;

    // Comparing href also handles an empty trailing "#".
    const absoluteTargetUrl = new URL(
        targetUrl,
        window.location.href
    ).href;

    if (
        targetUrl === currentUrl &&
        absoluteTargetUrl === window.location.href
    ) {
        return;
    }

    if (mode === 'replace') {
        window.history.replaceState(
            window.history.state,
            '',
            targetUrl
        );
    } else if (mode === 'push') {
        window.history.pushState(
            window.history.state,
            '',
            targetUrl
        );
    }
}

function applyNavigationRoute(route) {
    const { destination } =
        resolveNavigationRoute(route);

    closeLauncher();

    switch (destination.type) {
        case 'desktop':
            activeApplication = null;
            activeFolder = null;
            selectedDesktopIcon = null;

            closeTerminal();
            break;

        case 'folder':
            activeApplication = null;
            activeFolder = destination.folder;
            selectedDesktopIcon = destination.folder;

            closeTerminal();
            break;

        case 'application':
            closeTerminal();

            activeFolder =
                destination.folder ?? null;

            selectedDesktopIcon =
                destination.folder ??
                (
                    [
                        'Contact Us',
                        'Message Center'
                    ].includes(destination.application)
                        ? 'My Network'
                        : null
                );

            launchApplication(
                destination.application
            );
            break;

        case 'terminal':
            activeApplication = null;
            activeFolder = null;
            selectedDesktopIcon = 'Terminal';

            openTerminal();
            break;
    }
}

function navigateToRoute(
    requestedRoute,
    { historyMode = 'push' } = {}
) {
    if (!bootCompleted) return;

    const { route } =
        resolveNavigationRoute(requestedRoute);

    // Do not reactivate an already active destination.
    // This also prevents duplicate browser event handling.
    if (currentNavigationRoute === route) {
        closeLauncher();

        updateBrowserUrl(
            route,
            historyMode
        );

        return;
    }

    applyNavigationRoute(route);

    currentNavigationRoute = route;

    updateBrowserUrl(
        route,
        historyMode
    );
}

function navigateToFolder(folder) {
    if (!bootCompleted) return;

    const route = getRouteForFolder(folder);

    if (route === null) return;

    if (activeApplication) {
        const applicationRoute =
            getRouteForApplication(
                activeApplication
            );

        const destination =
            applicationRoute !== null
                ? navigationRoutes[applicationRoute]
                : null;

        // Reopen the application's parent explorer
        // without closing or restarting the application.
        if (destination?.folder === folder) {
            activeFolder = folder;
            selectedDesktopIcon = folder;
            return;
        }
    }

    navigateToRoute(route);
}

function navigateToApplication(
    application,
    { openParentFolder = true } = {}
) {
    if (!bootCompleted) return;

    // Reboot is an operational command,
    // not a URL-accessible destination.
    if (application === 'Reboot...') {
        launchApplication(application);
        return;
    }

    const route =
        getRouteForApplication(application);

    if (route !== null) {
        navigateToRoute(route);

        if (!openParentFolder) {
            activeFolder = null;
            selectedDesktopIcon = null;
        }
    }
}

function navigateToTerminal() {
    navigateToRoute('terminal');
}

function closeApplication() {
    if (!activeApplication) return;

    const parentRoute =
        activeFolder
            ? getRouteForFolder(activeFolder)
            : '';

    navigateToRoute(
        parentRoute ?? ''
    );
}

function closeFolder() {
    if (!activeFolder) return;

    // Closing the parent explorer must not
    // close an application that remains active.
    if (activeApplication) {
        activeFolder = null;
        return;
    }

    navigateToRoute('');
}

function closeTerminalAndNavigate() {
    if (currentNavigationRoute === 'terminal') {
        navigateToRoute('');
    } else {
        closeTerminal();
    }
}

function handleBrowserNavigation() {
    if (!bootCompleted) return;

    const requestedRoute =
        getCurrentRoute();

    const { route } =
        resolveNavigationRoute(requestedRoute);

    const canonicalUrl =
        getCanonicalNavigationUrl(route);

    const canonicalHref = new URL(
        canonicalUrl,
        window.location.href
    ).href;

    const historyMode =
        window.location.href === canonicalHref
            ? 'none'
            : 'replace';

    navigateToRoute(
        route,
        { historyMode }
    );
}

onMount(() => {
    window.addEventListener(
        'hashchange',
        handleBrowserNavigation
    );

    window.addEventListener(
        'popstate',
        handleBrowserNavigation
    );

    return () => {
        window.removeEventListener(
            'hashchange',
            handleBrowserNavigation
        );

        window.removeEventListener(
            'popstate',
            handleBrowserNavigation
        );
    };
});

$effect(() => {
    if (
        !bootCompleted ||
        navigationInitialized
    ) {
        return;
    }

    navigationInitialized = true;

    untrack(handleBrowserNavigation);
});

function handleFolderClick(event, folder) {
    if (!bootCompleted) return;

    selectedDesktopIcon = folder;

    if (
        event.detail === 0 ||
        folderPointerType === 'touch' ||
        folderPointerType === 'pen'
    ) {
        navigateToFolder(folder);
    }
}

function handleFolderDoubleClick(folder) {
    if (!bootCompleted) return;

    if (folderPointerType === 'mouse') {
        navigateToFolder(folder);
    }
}

function activateExplorerShortcut(item) {
    if (!bootCompleted || item.disabled) {
        return;
    }

    if (item.external) {
        if (isValidDemoUrl(item.demoUrl)) {
            window.open(
                item.demoUrl,
                '_blank',
                'noopener,noreferrer'
            );
        }

        return;
    }

    navigateToApplication(item.name);
}

const applications = [
    'Calculator',
    'Clock',
    'Calendar',
    'Textpad',
    'Mines',
    'Reboot...'
];

const productivityApplications = [
    {
        name: 'Doc Editor',
        icon: FileText
    },
    {
        name: 'Spreadsheet',
        icon: Sheet
    },
    {
        name: 'Project Manager',
        icon: ProjectManagerIcon
    }
];

function toggleLauncher() {
    launcherOpen = !launcherOpen;
    productivityOpen = false;
}

function closeLauncher() {
    launcherOpen = false;
    productivityOpen = false;
}

function launchApplication(application) {
    closeLauncher();

    if (
        application === 'Calculator' ||
        application === 'Textpad' ||
        application === 'Doc Editor' ||
        application === 'Spreadsheet' ||
        application === 'Clock' ||
        application === 'Calendar' ||
        application === 'ASCII Donut' ||
        application === 'Mines' ||
        application === 'Falling Blocks' ||
        application === 'Breakout' ||
        application === 'App Invaders' ||
        application === 'Guide A Frog' ||
        application === 'GravitySim' ||
        application === 'RAD with AI' ||
        application === 'Man–Machine Coordination' ||
        application === 'ANP Web Store' ||
        application === 'Project Manager' ||
        application === 'City Simulator' ||
        application === 'Periodic Table' ||
        application === 'Contact Us' ||
        application === 'Message Center'
    ) {
        activeApplication = application;

    } else if (application === 'Reboot...') {
        // Reboot always returns to the normal desktop.
        updateBrowserUrl('', 'replace');

        try {
            localStorage.removeItem(
                BOOT_STORAGE_KEY
            );
        } catch {
            // Continue if storage is unavailable.
        }

        location.reload();
    }
}

function handleOutsideClick(event) {
    if (!bootCompleted) return;

    if (!event.target.closest('[data-launcher]')) {
        closeLauncher();
    }
}

function handleKeyDown(event) {
    if (!bootCompleted) return;

    if (event.key === 'Escape') {
        closeLauncher();
    }
}
</script>

<svelte:window
    onclick={handleOutsideClick}
    onkeydown={handleKeyDown}
/>

{#if bootStage < 2}
    <div
        class="boot-black-screen"
        class:fade-out={bootStage >= 1}
    ></div>
{/if}

{#if !bootCompleted}
    <div
        class="boot-loading-panel"
class:fade-out={bootStage >= 20}
    >
        <BootScreen progress={bootProgress} />
    </div>
{/if}

<div
    class="flex min-h-dvh flex-col lg:min-h-screen"
    inert={!bootCompleted}
>

<div
    class="flex justify-end px-4 py-3"
class:invisible={bootStage < 17}
>
    <AnimatedThemeToggler />
</div>

<main class="grid content-start gap-6 p-4 lg:flex-1 lg:grid-cols-[160px_minmax(0,1fr)]">

        <section aria-label="Desktop applications"            
            class="grid grid-cols-2 content-start gap-1 sm:grid-cols-3 sm:gap-3 lg:grid-cols-1 lg:gap-1">

{#each desktopProjects as project, i}
    <div
        class="contents"
        class:invisible={bootStage < 11 + i}
    >
        <ApplicationShortcut
            {project}
            onselect={selectProject}
            onactivate={activateDesktopProject}
            selected={
                project.name === 'Stock Ticker Monitor' &&
                selectedDesktopIcon === 'My Network'
            }
        />
    </div>
{/each}

<button
    type="button"
    aria-label="Open Terminal"
    onpointerdown={(event) => {
        terminalPointerType = event.pointerType;
    }}
    onclick={(event) => {
        selectedDesktopIcon = 'Terminal';
        if (event.detail === 0 || terminalPointerType === 'touch' || terminalPointerType === 'pen') {
            navigateToTerminal();
        }
    }}
    ondblclick={() => {
        if (terminalPointerType === 'mouse') navigateToTerminal();
    }}
    class="explorer-shortcut flex cursor-pointer select-none flex-col items-center gap-2 rounded-lg border border-transparent p-3 text-center focus-visible:outline-2 focus-visible:outline-[var(--desktop-accent)]"
    class:selected={selectedDesktopIcon === 'Terminal'}
    class:invisible={bootStage < 13}
>
    <svg
        class="size-12"
        viewBox="0 0 48 48"
                    aria-hidden="true"
                >
                    <rect
                        x="0.5" y="0.5"
                        width="47" height="47"
                        rx="11"
                        fill="#111827"
                        stroke="#64748B"
                    />

                    <path
                        d="M9 14L18 23L9 32 M23 32H37"
                        fill="none"
                        stroke="#E2E8F0"
                        stroke-width="3"
                    />
                </svg>

                <span class="text-sm">Terminal</span>
            </button>

{#each desktopFolders as folder, i}
    <button
        type="button"
        aria-label={`Open ${folder}`}
        onpointerdown={(event) => {
            folderPointerType = event.pointerType;
        }}
        onclick={(event) =>
            handleFolderClick(event, folder)}
        ondblclick={() =>
            handleFolderDoubleClick(folder)}
        class="explorer-shortcut flex cursor-pointer select-none flex-col items-center gap-2 rounded-lg border border-transparent p-3 text-center focus-visible:outline-2 focus-visible:outline-[var(--desktop-accent)]"
        class:selected={selectedDesktopIcon === folder}
        class:invisible={bootStage < 14 + i}
    >
        <svg
            class="size-12"
            viewBox="0 0 64 64"
            aria-hidden="true"
        >
            <defs>
                <linearGradient
                    id={`folder-back-${i}`}
                    x2="0"
                    y2="1"
                >
                    <stop stop-color="#F8D477" />
                    <stop offset="100%"
                        stop-color="#C58A27" />
                </linearGradient>

                <linearGradient
                    id={`folder-front-${i}`}
                    x2="0"
                    y2="1"
                >
                    <stop stop-color="#FFF0BA" />
                    <stop offset="45%"
                        stop-color="#F8D477" />
                    <stop offset="100%"
                        stop-color="#E6AD43" />
                </linearGradient>
            </defs>

            <!-- Folder shadow -->
            <ellipse
                cx="32"
                cy="57"
                rx="27"
                ry="4"
                fill="#000000"
                opacity="0.18"
            />

            <!-- Rear folder -->
            <path
                d="M4 19V10Q4 6 9 6H24L32 14H55Q60 14 60 19V53H4Z"
                fill={`url(#folder-back-${i})`}
                stroke="#B7791F"
            />

            <!-- Front folder -->
            <path
                d="M5 23H59Q62 23 61 27L56 54H8L3 27Q2 23 5 23Z"
                fill={`url(#folder-front-${i})`}
                stroke="#C58A27"
                stroke-linejoin="round"
            />

            <!-- Upper reflection -->
            <path
                d="M7 25H57"
                stroke="#FFF5D3"
                stroke-width="2"
                stroke-linecap="round"
            />
        </svg>

        <span class="text-sm">{folder}</span>
    </button>
{/each}

<div
    class="flex flex-col items-center gap-2 p-3 text-center"
    class:invisible={bootStage < 16}
>
    <svg
        class="size-12"
        viewBox="0 0 64 64"
                    aria-hidden="true"
                >
                    <defs>
                        <linearGradient id="bin-body" x2="1" y2=".2">
                            <stop stop-color="#8495AB" />
                            <stop offset="26%" stop-color="#F1F5F9" />
                            <stop offset="55%" stop-color="#CBD5E1" />
                            <stop offset="100%" stop-color="#64748B" />
                        </linearGradient>

                        <linearGradient id="bin-inner" x2="0" y2="1">
                            <stop stop-color="#334155" />
                            <stop offset="100%" stop-color="#94A3B8" />
                        </linearGradient>

                        <linearGradient id="bin-rim" x2="0" y2="1">
                            <stop stop-color="#FFFFFF" />
                            <stop offset="50%" stop-color="#CBD5E1" />
                            <stop offset="100%" stop-color="#94A3B8" />
                        </linearGradient>

                        <linearGradient id="bin-green" x2="1" y2="1">
                            <stop stop-color="#86EFAC" />
                            <stop offset="50%" stop-color="#22C55E" />
                            <stop offset="100%" stop-color="#166534" />
                        </linearGradient>
                    </defs>

                    <!-- Ground shadow -->
                    <ellipse
                        cx="32" cy="59"
                        rx="22" ry="4"
                        fill="#000000"
                        opacity="0.2"
                    />

                    <!-- Metallic container -->
                    <path
                        d="M8 15L14 53C16 64 48 64 50 53L56 15Z"
                        fill="url(#bin-body)"
                        stroke="#94A3B8"
                    />

                    <!-- Upper metallic rim -->
                    <ellipse
                        cx="32" cy="15"
                        rx="24" ry="10"
                        fill="url(#bin-rim)"
                        stroke="#E2E8F0"
                    />

                    <!-- Container interior -->
                    <ellipse
                        cx="32" cy="15"
                        rx="20" ry="7"
                        fill="url(#bin-inner)"
                    />

                    <!-- Surface reflection -->
                    <path
                        d="M11 23L16 51Q18 55 22 56L19 25Z"
                        fill="#FFFFFF"
                        opacity="0.35"
                    />

                    <!-- Side shading -->
                    <path
                        d="M49 24L45 53"
                        stroke="#475569"
                        stroke-width="2"
                        opacity="0.4"
                    />

                    <!-- Recycling symbol -->
                    <g
transform="translate(32 42)"
                        fill="url(#bin-green)"
                        stroke="#166534"
                        stroke-width="0.45"
                        stroke-linejoin="round"
                    >
                        {#each [0, 120, 240] as angle}
                            <path
                                transform={`rotate(${angle})`}
                                d="M-11 -3L-5 -13Q-3 -16 0 -13L5 -5L9 -7L6 4L-5 1L-1 -2L-4 -7L-7 0Z"
                            />
                        {/each}
                    </g>
                </svg>
                <span class="text-sm">Recycle Bin</span>
            </div>

        </section>

    </main>

    {#snippet consoleContent()}

            <div class="space-y-4 p-4 font-mono text-sm break-words">

                {#if selectedProject}

                    <p class="text-[var(--desktop-accent)]">
                        $ portfolio --project
                    </p>

                    <p class="font-semibold">{selectedProject.name}</p>

                    <p>{selectedProject.description}</p>

                    <div>
                        <p class="text-[var(--desktop-accent)]">
                            Technologies:
                        </p>

                        <p>{selectedProject.technologies.join(', ')}</p>
                    </div>

                    {#if selectedProject.achievement}
                        <div>
                            <p class="text-[var(--desktop-accent)]">
                                Technical achievement:
                            </p>
                            <p>{selectedProject.achievement}</p>
                        </div>
                    {/if}

                    {#if selectedProject.screenshot}
                        <img
                            src={selectedProject.screenshot}
                            alt={`${selectedProject.name} application screenshot`}
                            class="h-auto max-w-full rounded-lg border border-[var(--desktop-border)]"
                            loading="lazy"
                        />
                    {/if}

                    {#if selectedProject.demoUrl}
                        <p>
                            <a
                                href={selectedProject.demoUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                class="text-[#93C5FD] underline"
                            >
                                Launch Demo (opens in a new tab)
                            </a>
                        </p>
                    {/if}

                    {#if selectedProject.sourceUrl}
                        <p>
                            <a
                                href={selectedProject.sourceUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                class="text-[#93C5FD] underline"
                            >
                                View Source (opens in a new tab)
                            </a>
                        </p>
                    {/if}

                {:else}

                    <p class="text-[var(--desktop-accent)]">
                        $ portfolio --info
                    </p>

                    <p>Software Engineering Portfolio</p>

                    <div>
                        <p>Interactive applications</p>
                        <p>Physics simulations</p>
                        <p>Technical experiments</p>
                    </div>

                    <p class="text-[var(--desktop-accent)]">
                        Select an application to explore.
                    </p>

                {/if}

            </div>

    {/snippet}

<section
    class:invisible={bootStage < 18}
    aria-label="Welcome window mockup"
    class="pointer-events-none relative z-[15] mx-4 mb-4 h-auto w-auto overflow-hidden rounded-xl border border-[#64748B] bg-[#101827] text-slate-100 shadow-xl lg:fixed lg:left-[190px] lg:right-auto lg:top-14 lg:z-[5] lg:m-0 lg:h-[280px] lg:w-[458px]"
>
        <div class="flex min-h-[38px] items-center justify-between gap-2 bg-[#223146] px-3 py-1 text-xs lg:h-[38px] lg:gap-0 lg:px-4 lg:py-0">
            <span>◈ Welcome — Software Engineering Portfolio</span>

            <div class="flex shrink-0 items-center gap-2 text-xl leading-none text-[#CBD5E1] lg:gap-4">
			<!--
                <span>−</span>
                <span>□</span>
                <span>×</span>
			-->
            </div>
        </div>

        <div class="px-4 py-4 lg:px-6 lg:py-5">
            <p class="text-[10px] tracking-[0.2em] text-[#93C5FD]">
                NOTEBOOK
            </p>

            <h2 class="mt-2 text-2xl font-bold text-[#F8FAFC]">
                Hello my name is Juan, welcome to my portfolio.
            </h2>

            <p class="mt-1 text-[15px] text-[#A5B4FC]">
                An ongoing collection of software projects.
            </p>

            <p class="mt-4 text-xs leading-relaxed text-[#CBD5E1]">
                Ideas are not the problem. Knowing which ones to implement is. <br /> What should I build next?
            </p>
<!--
            <div class="mt-5 inline-flex rounded-md bg-[#2563EB] px-7 py-2 text-xs font-medium text-white">
                Explore projects
            </div>
 -->
        </div>
    </section>

{#if terminalVisible}
<section
    aria-label="Terminal window"
    class="relative z-10 mx-4 mb-4 w-auto overflow-hidden rounded-xl border border-[#64748B] bg-[#020617] text-white shadow-lg lg:fixed lg:bottom-20 lg:left-auto lg:right-8 lg:m-0 lg:w-[410px]"
>
        <div class="flex h-8 items-center justify-between border-b border-[#1E293B] bg-[#1E2E44] px-4 text-sm text-[#E2E8F0]">
            <span>&gt;_ Terminal</span>

            <div class="flex items-center gap-4 text-xl leading-none text-[#E2E8F0]">
                <span>−</span>
                <span>□</span>
                <button
                    type="button"
                    aria-label="Close Terminal"
                    onclick={closeTerminalAndNavigate}
                    class="cursor-pointer rounded px-1 hover:bg-slate-600 focus-visible:outline-2 focus-visible:outline-blue-400"
                >×</button>
            </div>
        </div>

<div class="h-[calc(10*1.625em+2rem)] overflow-y-auto text-[14px]">
            {#if selectedProject}
                {@render consoleContent()}
            {:else}
                <div class="space-y-4 px-5 py-4 font-mono text-[14px] leading-relaxed">
                    <p class="text-[#93C5FD]">{terminalCommand}</p>

                    <pre class="whitespace-pre-wrap break-words text-[#E2E8F0]">{#each terminalTokens as token, i}<span style:color={token.color}>{getVisibleToken(i)}</span>{/each}</pre>

                    {#if outputCompleted}
                        <p class="text-[#93C5FD]">$ <span class:invisible={!cursorVisible}>_</span></p>
                    {/if}
                </div>
            {/if}
        </div>
    </section>
{/if}

{#if activeFolder}
    {#key activeFolder}
<ExplorerWindow
    title={activeFolder}
    items={folderContents[activeFolder] ?? []}
    onactivate={activateExplorerShortcut}
    onclose={closeFolder}
/>
    {/key}
{/if}

{#if activeApplication === 'Calculator'}
    <ApplicationWindow
        title="Calculator"
        onclose={closeApplication}
    >
        <Calculator />
    </ApplicationWindow>

{:else if activeApplication === 'Textpad'}
    <ApplicationWindow
        title="Textpad — Plain Text Editor"
        width={760}
        zIndex={34}
        explorer={true}
        onclose={closeApplication}
    >
        <Textpad />
    </ApplicationWindow>

{:else if activeApplication === 'Doc Editor'}
    <ApplicationWindow
        title="Doc Editor — Rich Text Editor"
        maximized={true}
        zIndex={34}
        onclose={closeApplication}
    >
        <DocEditor />
    </ApplicationWindow>

{:else if activeApplication === 'Spreadsheet'}
    <ApplicationWindow
        title="Spreadsheet — Worksheet"
        maximized={true}
        zIndex={34}
        onclose={closeApplication}
    >
        <Spreadsheet />
    </ApplicationWindow>

{:else if activeApplication === 'Clock'}
    <ApplicationWindow
        title="Clock"
        onclose={closeApplication}
    >
        <Clock />
    </ApplicationWindow>
{:else if activeApplication === 'Calendar'}
    <ApplicationWindow
        title="Calendar"
        onclose={closeApplication}
    >
        <Calendar />
    </ApplicationWindow>
{:else if activeApplication === 'ASCII Donut'}
    <ApplicationWindow
        title="ASCII Donut"
        width={640}
        onclose={closeApplication}
    >
        <AsciiDonut />
    </ApplicationWindow>
{:else if activeApplication === 'Mines'}
    <ApplicationWindow
        title="Mines"
        width={360}
        onclose={closeApplication}
    >
        <Mines />
    </ApplicationWindow>

{:else if activeApplication === 'Falling Blocks'}
    <ApplicationWindow
        title="Falling Blocks"
        width={440}
        explorer={true}
        onclose={closeApplication}
    >
        <FallingBlocks />
    </ApplicationWindow>

{:else if activeApplication === 'Breakout'}
    <ApplicationWindow
        title="Breakout"
        width={460}
        explorer={true}
        onclose={closeApplication}
    >
        <Breakout />
    </ApplicationWindow>

{:else if activeApplication === 'App Invaders'}
    <ApplicationWindow
        title="App Invaders"
        width={560}
        explorer={true}
        onclose={closeApplication}
    >
        <AppInvaders />
    </ApplicationWindow>

{:else if activeApplication === 'Guide A Frog'}
    <ApplicationWindow
        title="Guide A Frog"
        width={560}
        explorer={true}
        onclose={closeApplication}
    >
        <GuideAFrog />
    </ApplicationWindow>

{:else if activeApplication === 'GravitySim'}
    <ApplicationWindow
        title="GravitySim — Gravitational Simulation"
        maximized={true}
        zIndex={34}
        onclose={closeApplication}
    >
        <GravitySim />
    </ApplicationWindow>

{:else if activeApplication === 'Periodic Table'}
    <ApplicationWindow
        title="Periodic Table — Chemical Elements"
        maximized={true}
        zIndex={34}
        onclose={closeApplication}
    >
        <PeriodicTable />
    </ApplicationWindow>

{:else if activeApplication === 'City Simulator'}
    <ApplicationWindow
        title="City Simulator — Urban Development"
        maximized={true}
        zIndex={34}
        onclose={closeApplication}
    >
        <CitySimulator />
    </ApplicationWindow>

{:else if activeApplication === 'Project Manager'}
    <ApplicationWindow
        title="Project Manager"
        width={1200}
        explorer={true}
        onclose={closeApplication}
    >
        <ProjectManager />
    </ApplicationWindow>
{:else if activeApplication === 'Contact Us'}
    <ApplicationWindow
        title="Contact Us"
        width={460}
        zIndex={34}
        explorer={true}
        onclose={closeApplication}
    >
        <ContactUs
            onOpenMessageCenter={() =>
                navigateToApplication('Message Center')}
        />
    </ApplicationWindow>

{:else if activeApplication === 'Message Center'}
    <ApplicationWindow
        title="Message Center"
        width={480}
        zIndex={34}
        explorer={true}
        onclose={closeApplication}
    >
        <MessageCenter />
    </ApplicationWindow>
{:else if activeApplication === 'RAD with AI'}
    <ApplicationWindow
        title="RAD with AI — From Idea to Software Delivery"
        maximized={true}
        zIndex={34}
        onclose={closeApplication}
    >
        <RadWithAi />
    </ApplicationWindow>

{:else if activeApplication === 'Man–Machine Coordination'}
    <ApplicationWindow
        title="MMCS — Coordinated Intelligence"
        maximized={true}
        zIndex={34}
        onclose={closeApplication}
    >
        <Mmcs />
    </ApplicationWindow>

{:else if activeApplication === 'ANP Web Store'}
    <ApplicationWindow
        title="ANP Web Store — Application-Native Persistence"
        maximized={true}
        zIndex={34}
        onclose={closeApplication}
    >
        <AnpCatalog />
    </ApplicationWindow>
{/if}

<footer
    class="z-[35] mx-3 mb-3 mt-auto flex h-12 shrink-0 items-center justify-between rounded-xl border border-slate-500/60 bg-[#111827]/90 px-2 text-white shadow-lg backdrop-blur-md lg:px-4"
    class:relative={!maximizedPresentation}
    class:fixed={maximizedPresentation}
    class:inset-x-0={maximizedPresentation}
    class:bottom-0={maximizedPresentation}
    class:invisible={bootStage < 2}
>

        <div class="flex items-center gap-2 lg:gap-4">
<div
    class="relative"
    class:invisible={bootStage < 3}
    data-launcher
>
                <button
                    type="button"
                    onclick={toggleLauncher}
                    aria-label="Application launcher"
                    aria-expanded={launcherOpen}
                    aria-controls="application-launcher"
                    class="flex size-8 cursor-pointer items-center justify-center rounded-md hover:bg-slate-700 focus-visible:outline-2 focus-visible:outline-blue-400"
                    class:bg-slate-700={launcherOpen}
                >
                    <LayoutGrid size={24} class="text-blue-400" />
                </button>

                {#if launcherOpen}
                    <section
                        id="application-launcher"
                        aria-label="Applications"
class="absolute bottom-full left-0 mb-3 w-[280px] max-w-[calc(100vw-2rem)] rounded-xl border border-[#93A9C4] bg-[#F1F5F9] shadow-2xl"
                    >
                        <!-- Menu header -->
<div class="flex items-center gap-3 rounded-t-[11px] bg-[#234F91] p-4">
                            <Monitor
                                size={24}
                                class="text-[#BFDBFE]"
                            />

                            <div>
                                <p class="font-semibold text-white">
                                    Developer Desktop
                                </p>

                                <p class="text-xs text-[#BFDBFE]">
                                    Applications
                                </p>
                            </div>
                        </div>

<!-- Application shortcuts -->
<div class="space-y-1 p-2">

    <!-- Productivity submenu -->
    <div class="relative">

        <button
            type="button"
            aria-expanded={productivityOpen}
            aria-controls="productivity-submenu"
            onpointerenter={(event) => {
                if (event.pointerType === 'mouse') {
                    productivityOpen = true;
                }
            }}
            onclick={() => productivityOpen = true}
            class="flex w-full cursor-pointer items-center gap-3 rounded-md px-3 py-2 text-left text-sm font-medium text-[#172554] hover:bg-[#DBEAFE] focus-visible:outline-2 focus-visible:outline-blue-500"
            class:bg-blue-100={productivityOpen}
        >
            <span class="flex size-9 shrink-0 items-center justify-center">
                <BriefcaseBusiness
                    size={30}
                    class="text-[#475569]"
                />
            </span>

            <span class="flex-1">
                Productivity
            </span>

            <ChevronRight
                size={16}
                class="shrink-0 text-[#475569]"
            />
        </button>

        {#if productivityOpen}
            <div
                id="productivity-submenu"
                role="group"
                aria-label="Productivity applications"
                class="relative mt-1 space-y-1 rounded-lg border border-[#93A9C4] bg-[#F1F5F9] p-2 shadow-xl sm:absolute sm:left-full sm:top-0 sm:z-10 sm:mt-0 sm:w-[224px]"
            >
{#each productivityApplications as item}
    <button
        type="button"
onclick={() => navigateToApplication(item.name, {
    openParentFolder: false
})}
        class="flex w-full cursor-pointer items-center gap-3 rounded-md px-3 py-2 text-left text-sm font-medium text-[#172554] hover:bg-[#DBEAFE] active:bg-[#BFDBFE] focus-visible:outline-2 focus-visible:outline-blue-500"
    >
        <item.icon
            size={24}
            class="shrink-0 text-[#64748B]"
        />

        <span>{item.name}</span>
    </button>
{/each}
            </div>
        {/if}

    </div>

    {#each applications as application}
                                <button
                                    type="button"
onpointerenter={(event) => {
    if (event.pointerType === 'mouse') {
        productivityOpen = false;
    }
}}
onfocus={() => productivityOpen = false}
onclick={() => navigateToApplication(application, {
    openParentFolder: false
})}
                                    class="flex w-full cursor-pointer items-center gap-3 rounded-md px-3 py-2 text-left text-sm font-medium text-[#172554] hover:bg-[#DBEAFE] focus-visible:outline-2 focus-visible:outline-blue-500 active:bg-[#BFDBFE]"
                                >
                                    <svg
                                        class="size-9 shrink-0"
                                        viewBox="0 0 48 48"
                                        aria-hidden="true"
                                    >
                                        {#if application === 'Calculator'}
                                            <defs>
                                                <linearGradient id="launcher-calculator" x2="1" y2="1">
                                                    <stop stop-color="#F8FAFC" />
                                                    <stop offset="100%" stop-color="#64748B" />
                                                </linearGradient>
                                            </defs>

                                            <rect x="9" y="2"
                                                width="30" height="44" rx="4"
                                                fill="url(#launcher-calculator)"
                                                stroke="#94A3B8" />

                                            <rect x="13" y="7"
                                                width="22" height="11" rx="2"
                                                fill="#B5DBA3" />

                                            <text x="32" y="15"
                                                fill="#365314"
                                                font-size="8"
                                                text-anchor="end">123</text>

                                            {#each Array.from({ length: 9 }) as _, i}
                                                <rect
                                                    x={13 + (i % 3) * 8}
                                                    y={23 + Math.floor(i / 3) * 7}
                                                    width="6"
                                                    height="5"
                                                    rx="1"
                                                    fill={i === 8 ? '#2563EB' : '#475569'}
                                                />
                                            {/each}

                                        {:else if application === 'Clock'}
                                            <defs>
                                                <linearGradient id="launcher-clock" x2="1" y2="1">
                                                    <stop stop-color="#FFFFFF" />
                                                    <stop offset="100%" stop-color="#64748B" />
                                                </linearGradient>
                                            </defs>

                                            <circle cx="24" cy="24" r="22"
                                                fill="url(#launcher-clock)"
                                                stroke="#94A3B8" />

                                            <circle cx="24" cy="24" r="18"
                                                fill="#F8FAFC"
                                                stroke="#64748B" />

                                            {#each [0, 90, 180, 270] as angle}
                                                <path
                                                    d="M24 8V12"
                                                    transform={`rotate(${angle} 24 24)`}
                                                    stroke="#475569"
                                                    stroke-width="2"
                                                />
                                            {/each}

                                            <path
                                                d="M24 13V24L34 29"
                                                stroke="#334155"
                                                stroke-width="2.8"
                                                fill="none"
                                                stroke-linecap="round"
                                            />

                                            <circle cx="24" cy="24" r="2"
                                                fill="#DC2626" />

                                        {:else if application === 'Calendar'}
                                            <rect x="4" y="7"
                                                width="40" height="37" rx="4"
                                                fill="#CBD5E1"
                                                stroke="#94A3B8" />

                                            <rect x="5" y="8"
                                                width="38" height="13" rx="3"
                                                fill="#DC2626" />

                                            <rect x="8" y="21"
                                                width="32" height="19" rx="1"
                                                fill="#FFFFFF" />

                                            <path
                                                d="M14 3V12M34 3V12"
                                                stroke="#64748B"
                                                stroke-width="4"
                                                stroke-linecap="round"
                                            />

                                            <text
                                                x="24"
                                                y="36"
                                                text-anchor="middle"
                                                fill="#334155"
                                                font-size="15"
                                                font-weight="bold"
                                            >26</text>

{:else if application === 'Textpad'}
                                            <rect x="9" y="3"
                                                width="32" height="42" rx="3"
                                                fill="#94A3B8" />

                                            <rect x="6" y="3"
                                                width="31" height="39" rx="3"
                                                fill="#FFFDF0"
                                                stroke="#94A3B8" />

                                            <path
                                                d="M15 13H32M15 20H32M15 27H32M15 34H32"
                                                stroke="#93C5FD"
                                                stroke-width="1.5"
                                            />

                                            {#each [8, 17, 26, 35] as y}
                                                <path
                                                    d={`M4 ${y}H12`}
                                                    stroke="#64748B"
                                                    stroke-width="3"
                                                    stroke-linecap="round"
                                                />
                                            {/each}

                                            <path
                                                d="M28 34L39 12L43 14L32 36L26 39Z"
                                                fill="#FBBF24"
                                                stroke="#B45309"
                                            />

                                        {:else if application === 'Mines'}
                                            <defs>
                                                <radialGradient
                                                    id="launcher-mine"
                                                    cx="30%"
                                                    cy="25%"
                                                    r="80%"
                                                >
                                                    <stop stop-color="#94A3B8" />
                                                    <stop offset="50%" stop-color="#475569" />
                                                    <stop offset="100%" stop-color="#0F172A" />
                                                </radialGradient>
                                            </defs>

                                            {#each [0, 45, 90, 135] as angle}
                                                <rect
                                                    x="21"
                                                    y="1"
                                                    width="6"
                                                    height="46"
                                                    rx="2"
                                                    transform={`rotate(${angle} 24 24)`}
                                                    fill="#334155"
                                                />
                                            {/each}

                                            <circle
                                                cx="24"
                                                cy="24"
                                                r="16"
                                                fill="url(#launcher-mine)"
                                                stroke="#334155"
                                            />

                                            <ellipse
                                                cx="19"
                                                cy="17"
                                                rx="6"
                                                ry="4"
                                                fill="#FFFFFF"
                                                opacity="0.45"
                                            />

                                        {:else if application === 'Reboot...'}
                                            <rect
                                                x="5"
                                                y="5"
                                                width="38"
                                                height="38"
                                                rx="6"
                                                fill="#1F2937"
                                                stroke="#475569"
                                            />

                                            <path
                                                d="M24 12V23M17 16A12 12 0 1 0 31 16"
                                                fill="none"
                                                stroke="#F8FAFC"
                                                stroke-width="2.5"
                                                stroke-linecap="round"
                                            />
                                        {/if}
                                    </svg>

                                    <span>{application}</span>
                                </button>
                            {/each}
                        </div>

                        <!-- Menu footer -->
<div class="rounded-b-[11px] bg-[#234F91] px-3 py-2 text-right text-xs text-[#DBEAFE]">
                            Developer Workspace
                        </div>
                    </section>
                {/if}
            </div>

<Folder
    size={28}
    fill="#FDE68A"
    class={`text-yellow-400 ${bootStage < 4 ? 'invisible' : ''}`}
/>

<Coins
    size={28}
    fill="#FBBF24"
    class={`text-yellow-200 ${bootStage < 5 ? 'invisible' : ''}`}
/>

<div
    class="flex size-8 items-center justify-center rounded-md bg-emerald-800"
    class:invisible={bootStage < 6}
>
                <TrendingUp size={24} class="text-emerald-300" />
            </div>

<div
    class="relative flex size-8 items-center justify-center rounded-md bg-slate-700"
    class:invisible={bootStage < 7}
>
                <Terminal size={22} class="text-slate-200" />

                <div class="absolute bottom-0.5 h-0.5 w-3 rounded-full bg-blue-300"></div>
            </div>
        </div>

<span
    class="absolute left-1/2 hidden -translate-x-1/2 text-[10px] tracking-[0.2em] text-slate-200 md:block"
    class:invisible={bootStage < 8}
>
            DEVELOPER DESKTOP
        </span>

        <div class="flex items-center gap-2 lg:gap-5">
<Sun
    size={24}
    class={`text-yellow-400 ${bootStage < 9 ? 'invisible' : ''}`}
/>

<div
    class="text-center text-[10px] leading-tight"
    class:invisible={bootStage < 10}
>
<div>{toolbarDateTime.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit'
})}</div>

<div>{toolbarDateTime.toLocaleDateString()}</div>
            </div>
        </div>

    </footer>

</div>
