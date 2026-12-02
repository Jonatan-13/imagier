<script lang="ts">
	import { base } from '$app/paths';
	import { i18n, t } from '$lib/i18n.svelte';
	import { audioUrl, imageUrl } from '$lib/assets';
	import type { Card } from '$lib/types';
	import AudioButton from './AudioButton.svelte';
	import EyeIcon from './EyeIcon.svelte';
	import Photo from './Photo.svelte';
	import Word from './Word.svelte';

	let { card }: { card: Card } = $props();

	// The translation starts hidden and is not saved: reloading the page hides it again.
	let revealed = $state(false);

	const translation = $derived(
		i18n.lang === 'es' ? card.translations.es : card.translations.en
	);
	const label = $derived(revealed ? t('translation.hide') : t('translation.show'));
</script>

<article class="card">
	<Photo src={imageUrl(card.theme, card.id, 1)} alt={card.word} label={card.word} tone={card.gender} ai={card.ai} />

	<div class="body">
		<div class="word-row">
			<h2 class="title">
				<!-- The stretched link covers the card beneath its buttons. -->
				<a href="{base}/w/{card.id}">
					<Word word={card.word} article={card.article} gender={card.gender} />
				</a>
			</h2>
			<div class="play-word">
				<AudioButton src={audioUrl(card.theme, card.id)} />
			</div>
		</div>

		<button
			type="button"
			class="tr"
			aria-pressed={revealed}
			aria-label={label}
			title={label}
			onclick={() => (revealed = !revealed)}
		>
			<span class="text">
				{#if revealed}{translation}{:else}<span class="masked" aria-hidden="true"></span>{/if}
			</span>
			<span class="eye"><EyeIcon off={revealed} /></span>
		</button>
	</div>

	<span class="level">{card.level.toUpperCase()}</span>
</article>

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
		transition: transform 0.12s ease;

		&:hover {
			transform: translateY(-2px);
		}
	}

	.body {
		padding: 0 0.25rem 0.25rem;
	}

	.word-row {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem;
	}

	.play-word {
		position: relative;
		z-index: 1;
		display: grid;
	}

	.title {
		margin: 0;
		font-size: 1.3rem;
		font-weight: 400;
		overflow-wrap: anywhere;

		a {
			color: inherit;
			text-decoration: none;

			/* Makes the whole card clickable. */
			&::after {
				content: '';
				position: absolute;
				inset: 0;
				border-radius: inherit;
			}
		}
	}

	.tr {
		position: relative; /* above the stretched link */
		z-index: 1;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem;
		width: 100%;
		min-height: 2rem;
		margin-top: 0.15rem;
		padding: 0.2rem 0.4rem;
		border: 0;
		border-radius: 8px;
		background: transparent;
		color: var(--muted);
		text-align: left;
		cursor: pointer;
		transition: background 0.12s ease;

		&:hover {
			background: var(--surface-2);
			.masked {
				border-color: transparent;
			}
		}

		.text {
			flex: 1;
			min-width: 0;
			font-size: 0.95rem;
		}

		.eye {
			display: inline-flex;
			opacity: 0;
			transition: opacity 0.12s ease;
		}

	}

	/* The eye appears when hovering the card or focusing the button. */
	.card:hover .tr .eye,
	.tr:focus-visible .eye {
		opacity: 1;
	}

	/* Touch screens have no hover: the eye is always visible. */
	@media (hover: none) {
		.tr .eye {
			opacity: 1;
		}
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
		pointer-events: none;
	}
</style>
