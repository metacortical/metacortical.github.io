<script>
    import { Mail } from 'lucide-svelte';

    let { onOpenMessageCenter } = $props();
</script>

<div class="space-y-5 p-6">

    <div class="flex items-center gap-4">
        <div class="flex size-14 shrink-0 items-center justify-center rounded-xl bg-blue-500/10 text-blue-400">
            <Mail size={32} aria-hidden="true" />
        </div>

        <div>
            <h2 class="text-xl font-semibold">
                Contact Us
            </h2>

            <p class="text-xs opacity-70">
                Software Delivery Factory
            </p>
        </div>
    </div>

    <div class="space-y-3 text-sm leading-relaxed">

        <p>
            Have a question, suggestion, project idea,
            or feedback about this portfolio?
        </p>

        <p>
            You can send a message directly through
            the Message Center.
        </p>

        <p class="text-xs opacity-70">
            Providing your name and email address
            is optional.
        </p>

    </div>

    <div class="border-t border-[var(--desktop-border)] pt-4">

        <button
            type="button"
            onclick={onOpenMessageCenter}
            class="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-3 text-sm font-medium text-white hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-blue-400"
        >
            <Mail size={18} aria-hidden="true" />
            Open Message Center
        </button>

    </div>

</div>