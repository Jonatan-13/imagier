<script lang="ts">
	import { base } from '$app/paths';
	import { t, type UiKey } from '$lib/i18n.svelte';

	let { data } = $props();

	const illustrations: Record<string, string> = {
		weather: 'weather',
		places: 'places',
		food: 'food'
	};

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
				<a class="theme" class:illustrated={!!illustrations[theme]} href="{base}/t/{theme}">
					{#if illustrations[theme]}
						<img class="artwork" src="{base}/img/themes/{illustrations[theme]}.webp" alt="" width="960" height="640" loading="lazy" decoding="async" />
					{:else}
						<span class="icon" aria-hidden="true">{icons[theme]}</span>
					{/if}
					<span class="caption">
						<span class="name">{t(`theme.${theme}` as UiKey)}</span>
						<span class="count">{t('home.words', { n: count })}</span>
					</span>
					<span class="arrow" aria-hidden="true">↗</span>
				</a>
			{:else}
				<div class="theme soon">
					<span class="icon" aria-hidden="true">{icons[theme]}</span>
					<span class="caption">
						<span class="name">{t(`theme.${theme}` as UiKey)}</span>
						<span class="count">{t('home.soon')}</span>
					</span>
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
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 1.25rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.theme {
		position: relative;
		isolation: isolate;
		display: flex;
		flex-direction: column;
		justify-content: space-between;
		min-width: 0;
		aspect-ratio: 3 / 2;
		padding: 1.4rem;
		overflow: hidden;
		border-radius: calc(var(--radius) + 4px);
		background: radial-gradient(ellipse at top right, light-dark(#f4e4d3, #302b2a), transparent 75%), var(--surface);
		border: 1px solid var(--border);
		box-shadow: 0 2px 8px light-dark(rgb(82 43 23 / 0.04), rgb(0 0 0 / 0.15));
		color: inherit;
		text-decoration: none;

		&.illustrated {
			background: #fff2dc;
			color: #482a1b;

			&::after {
				content: '';
				position: absolute;
				inset: 0;
				z-index: -1;
				background: linear-gradient(25deg, #fff4e4 0%, rgb(255 244 228 / 0.96) 15%, rgb(255 244 228 / 0.2) 44%, transparent 65%);
			}
		}

		@media (hover: hover) {
			&:is(a):hover {
				border-color: var(--accent);
				box-shadow: 0 6px 20px light-dark(rgb(82 43 23 / 0.1), rgb(0 0 0 / 0.3));
				transform: translateY(-3px);
			}
		}

		@media (prefers-reduced-motion: no-preference) {
			transition: transform 180ms ease, border-color 180ms ease, box-shadow 180ms ease;
		}

		&.soon {
			opacity: 0.55;
			box-shadow: none;
		}
	}

	.artwork {
		position: absolute;
		inset: 0;
		z-index: -2;
		width: 100%;
		height: 100%;
		object-fit: cover;
	}

	.caption {
		display: grid;
		gap: 0.15rem;
		margin-top: auto;
		padding-right: 2rem;
	}

	.name {
		font-family: var(--font-word);
		font-size: clamp(1.1rem, 2vw, 1.35rem);
		font-weight: 650;
		line-height: 1.2;
		text-wrap: balance;
	}

	.count {
		color: var(--muted);
		font-size: 0.85rem;
	}

	.illustrated .count {
		color: #704e39;
	}

	.icon {
		position: absolute;
		top: 1.4rem;
		right: 1.4rem;
		font-size: 3.5rem;
		line-height: 1;
		filter: grayscale(1) sepia(1);
		opacity: 0.3;
	}

	.arrow {
		position: absolute;
		right: 1.2rem;
		bottom: 1.4rem;
		color: var(--accent);
		font-size: 1.2rem;
	}

	:global([data-theme='dark']) .illustrated {
		background: var(--surface);
		color: var(--text);

		&::after {
			background: linear-gradient(25deg, #1d2028 0%, rgb(29 32 40 / 0.97) 20%, rgb(29 32 40 / 0.45) 55%, rgb(29 32 40 / 0.12) 100%);
		}

		.artwork {
			filter: brightness(0.65) saturate(0.75);
		}

		.count {
			color: #d1beb0;
		}
	}

	@media (max-width: 800px) {
		.themes {
			grid-template-columns: repeat(2, minmax(0, 1fr));
			gap: 1rem;
		}
	}

	@media (max-width: 480px) {
		.themes {
			grid-template-columns: minmax(0, 1fr);
		}

		.theme {
			padding: 1.25rem;
		}

		.name {
			font-size: 1.25rem;
		}
	}

</style>
