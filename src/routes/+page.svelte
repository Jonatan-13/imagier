<script lang="ts">
	import { base } from '$app/paths';
	import { t, type UiKey } from '$lib/i18n.svelte';

	let { data } = $props();

	const icons: Record<string, string> = {
		animals: '🐾',
		places: '🏠',
		objects: '🧳',
		people: '🧑',
		actions: '🏃',
		adjectives: '✨',
		weather: '⛅',
		numbers: '🔢',
		courtesy: '💬',
		colors: '🎨',
		food: '🍊',
		nature: '🌿',
		clothing: '👕'
	};
</script>

<svelte:head>
	<title>imagier · {t('app.tagline')}</title>
</svelte:head>

<section class="hero">
	<h1>{t('home.title')}</h1>
	<p>{t('home.subtitle')}</p>
</section>

<ul class="themes">
	{#each data.themes as { theme, count } (theme)}
		<li>
			{#if count > 0}
				<a class="theme" href="{base}/t/{theme}">
					<span class="icon" aria-hidden="true">{icons[theme]}</span>
					<span class="name">{t(`theme.${theme}` as UiKey)}</span>
					<span class="count">{t('home.words', { n: count })}</span>
				</a>
			{:else}
				<div class="theme soon">
					<span class="icon" aria-hidden="true">{icons[theme]}</span>
					<span class="name">{t(`theme.${theme}` as UiKey)}</span>
					<span class="count">{t('home.soon')}</span>
				</div>
			{/if}
		</li>
	{/each}
</ul>

<style>
	.hero {
		padding-block: 1rem 2rem;

		h1 {
			font-family: var(--font-word);
			font-size: clamp(1.8rem, 5vw, 2.8rem);
		}

		p {
			margin: 0.5rem 0 0;
			color: var(--muted);
			font-size: 1.1rem;
		}
	}

	.themes {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(11rem, 1fr));
		gap: 1rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.theme {
		display: grid;
		gap: 0.2rem;
		justify-items: start;
		padding: 1.1rem;
		height: 100%;
		border-radius: calc(var(--radius) + 4px);
		background: var(--surface);
		border: 1px solid var(--border);
		box-shadow: var(--shadow);
		color: inherit;
		text-decoration: none;

		@media (hover: hover) {
			&:is(a):hover {
				/*box-shadow: 0px 0px 0px 1px var(--accent);*/
				border: 1px solid var(--accent);
			}
		}

		@media (prefers-reduced-motion: no-preference) {
			transition: box-shadow 140ms ease;
		}

		&.soon {
			opacity: 0.55;
			box-shadow: none;
		}

		.icon {
			font-size: 1.8rem;
		}

		.name {
			font-size: 1.15rem;
			font-weight: 600;
		}

		.count {
			color: var(--muted);
			font-size: 0.9rem;
		}
	}
</style>
