<script lang="ts">
	import { base } from '$app/paths';
	import { t, type UiKey } from '$lib/i18n.svelte';
	import WordCard from '$lib/components/WordCard.svelte';

	let { data } = $props();

	type LevelFilter = 'all' | 'a1' | 'a2';
	const levels: LevelFilter[] = ['all', 'a1', 'a2'];

	let level = $state<LevelFilter>('all');

	const shown = $derived(
		level === 'all' ? data.cards : data.cards.filter((c) => c.level === level)
	);
	const themeName = $derived(t(`theme.${data.theme}` as UiKey));
</script>

<svelte:head>
	<title>{themeName} · imagier</title>
</svelte:head>

<nav class="crumbs"><a href="{base}/">← {t('nav.home')}</a></nav>

<div class="head">
	<h1>{themeName}</h1>
	<div class="filters" role="group" aria-label={t('level.label')}>
		{#each levels as l (l)}
			<button type="button" aria-pressed={level === l} onclick={() => (level = l)}>
				{t(`level.${l}` as UiKey)}
			</button>
		{/each}
	</div>
</div>

<ul class="grid">
	{#each shown as card (card.id)}
		<li><WordCard {card} /></li>
	{/each}
</ul>

<style>
	.crumbs {
		margin-bottom: 0.75rem;

		a {
			text-decoration: none;
		}
	}

	.head {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		margin-bottom: 1.25rem;

		h1 {
			font-family: var(--font-word);
		}
	}

	.filters {
		display: flex;
		gap: 0.4rem;

		button {
			padding: 0.35rem 0.9rem;
			border-radius: 999px;
			border: 1px solid var(--border);
			background: var(--surface);
			cursor: pointer;

			&[aria-pressed='true'] {
				background: var(--accent);
				border-color: var(--accent);
				color: var(--accent-contrast);
			}
		}
	}

	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(12.5rem, 1fr));
		gap: 1rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}
</style>
