<script lang="ts">
	import '../app.css';
	import { onMount } from 'svelte';
	import { base } from '$app/paths';
	import { i18n, t } from '$lib/i18n.svelte';
	import { theme } from '$lib/theme.svelte';
	import Header from '$lib/components/Header.svelte';

	let { children } = $props();

	// Preferences (language, FR, appearance) can only be read in the browser, after hydration.
	onMount(() => {
		i18n.init();
		theme.init();
	});

	// The lang attribute describes the language of the UI text.
	$effect(() => {
		document.documentElement.lang = i18n.ui;
	});
</script>

<Header />

<main class="container">
	{@render children()}
</main>

<footer class="container">
	<p>{t('footer.note')} · <a href="{base}/credits">{t('footer.credits')}</a></p>
</footer>

<style>
	main {
		padding-block: 1.5rem 3rem;
		min-height: 70vh;
	}

	footer {
		padding-block: 1.5rem 2.5rem;
		color: var(--muted);
		font-size: 0.9rem;
		border-top: 1px solid var(--border);
	}
</style>
