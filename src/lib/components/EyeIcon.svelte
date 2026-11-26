<script lang="ts">
	// `off` draws the crossed-out eye (the translation is visible and can be hidden).
	let { off = false, size = 18 }: { off?: boolean; size?: number } = $props();
</script>

<svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
	<path
		fill="currentColor"
		fill-rule="evenodd"
		d="M12 5c5.5 0 9.3 4.2 10.5 7-1.2 2.8-5 7-10.5 7S2.7 14.8 1.5 12C2.7 9.2 6.5 5 12 5Zm0 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm0 2a2 2 0 1 1 0 4 2 2 0 0 1 0-4Z"
	/>
	{#if off}
		<path d="M3 3l18 18" stroke="var(--surface, #fff)" stroke-width="4.5" stroke-linecap="round" />
		<path d="M3 3l18 18" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
	{/if}
</svg>
