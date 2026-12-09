<script>
    let { size = 24, strokeWidth = 2, color = 'currentColor', ...rest } = $props();
</script>

<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"
    width={size} height={size} fill="none" stroke={color}
    stroke-width={strokeWidth} stroke-linecap="round" stroke-linejoin="round"
    {...rest}>
    <path d="M5 10a4 4 0 1 1 6-5h2a4 4 0 1 1 6 5c2 2 3 5 1 7-3 3-13 3-16 0-2-2-1-5 1-7Z" />
    <path d="M8 8h.01M16 8h.01M8 14q4 4 8 0M5 18l-3 3m17-3 3 3" />
</svg>
