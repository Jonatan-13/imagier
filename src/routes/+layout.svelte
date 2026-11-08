<script lang="ts">
	import '../app.css';
	import { onMount } from 'svelte';
	import { i18n, t } from '$lib/i18n.svelte';
	import Header from '$lib/components/Header.svelte';

	let { children } = $props();

	// La preferencia de idioma solo se puede leer en el navegador, después de hidratar.
	onMount(() => i18n.init());

	$effect(() => {
		document.documentElement.lang = i18n.lang;
	});
</script>

<Header />

<main class="container">
	{@render children()}
</main>

<footer class="container">
	<p>{t('footer.note')}</p>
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
