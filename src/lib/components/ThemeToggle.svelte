<script lang="ts">
	import { t, type UiKey } from '$lib/i18n.svelte';
	import { theme } from '$lib/theme.svelte';

	const label = $derived(
		`${t('appearance.label')}: ${t(`appearance.${theme.value}` as UiKey)}`
	);
</script>

<button type="button" class="theme-toggle" onclick={() => theme.next()} aria-label={label} title={label}>
	<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
		{#if theme.value === 'light'}
			<circle cx="12" cy="12" r="4" />
			<path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
		{:else if theme.value === 'dark'}
			<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" />
		{:else}
			<rect x="3" y="4" width="18" height="12" rx="2" />
			<path d="M8 20h8M12 16v4" />
		{/if}
	</svg>
</button>

<style>
	.theme-toggle {
		display: inline-grid;
		place-items: center;
		width: 2.25rem;
		height: 2.25rem;
		border-radius: 50%;
		border: 1px solid var(--border);
		background: var(--surface);
		cursor: pointer;

		&:hover {
			background: var(--surface-2);
		}
	}
</style>
