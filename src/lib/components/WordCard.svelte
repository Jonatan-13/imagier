<script lang="ts">
	import { base } from '$app/paths';
	import { i18n } from '$lib/i18n.svelte';
	import { imageUrl } from '$lib/assets';
	import type { Card } from '$lib/types';
	import Photo from './Photo.svelte';
	import Word from './Word.svelte';

	let { card }: { card: Card } = $props();
</script>

<a class="card" href="{base}/w/{card.id}">
	<Photo src={imageUrl(card.id, 1)} alt={card.word} label={card.word} tone={card.gender} />
	<div class="body">
		<div class="title"><Word word={card.word} article={card.article} gender={card.gender} /></div>
		<div class="tr">{i18n.lang === 'es' ? card.translations.es : card.translations.en}</div>
	</div>
	<span class="level">{card.level.toUpperCase()}</span>
</a>

<style>
	.card {
		position: relative;
		display: grid;
		gap: 0.6rem;
		padding: 0.6rem;
		border-radius: calc(var(--radius) + 4px);
		background: var(--surface);
		border: 1px solid var(--border);
		box-shadow: var(--shadow);
		color: inherit;
		text-decoration: none;
		transition: transform 0.12s ease;

		&:hover {
			transform: translateY(-2px);
		}
	}

	.body {
		padding: 0 0.25rem 0.25rem;
	}

	.title {
		font-size: 1.3rem;
	}

	.tr {
		color: var(--muted);
		font-size: 0.95rem;
	}

	.level {
		position: absolute;
		top: 1rem;
		right: 1rem;
		padding: 0.05rem 0.5rem;
		border-radius: 999px;
		font-size: 0.75rem;
		font-weight: 600;
		background: color-mix(in srgb, var(--surface) 88%, transparent);
		border: 1px solid var(--border);
	}
</style>
