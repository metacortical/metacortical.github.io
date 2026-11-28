import {
    Coins,
    ChartNoAxesCombined,
    Trees
} from 'lucide-svelte';

export const projects = [
    {
        name: 'Coin Pusher Simulator',
        description: 'Procedurally generated physics-based arcade machine.',
        achievement: 'Deterministic, seed-based procedural generation of physics-enabled arcade machines.',
        screenshot: null,
        technologies: [
            'JavaScript',
            'Svelte',
            'Vite',
            'PixiJS',
            'Matter.js'
        ],
        demoUrl: null,
        sourceUrl: null,
        icon: Coins
    },
    {
        name: 'Stock Ticker Monitor',
        description: 'Interactive financial data visualization dashboard.',
        achievement: 'Interactive financial data visualization using native SVG rendering.',
        screenshot: null,
        technologies: [
            'JavaScript',
            'Svelte',
            'Vite',
            'SVG'
        ],
        demoUrl: null,
        sourceUrl: null,
        icon: ChartNoAxesCombined
    },
    {
        name: 'Zoo Website',
        description: 'Zoo website demonstration.',
        screenshot: null,
        technologies: [],
        demoUrl: null,
        sourceUrl: null,
        icon: Trees
    }
];