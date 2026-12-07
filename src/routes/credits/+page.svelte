<script lang="ts">
	import { base } from '$app/paths';
	import { t } from '$lib/i18n.svelte';
	import { imageUrl } from '$lib/assets';
	import Photo from '$lib/components/Photo.svelte';

	let { data } = $props();
</script>

<svelte:head>
	<title>{t('credits.title')} · imagier</title>
</svelte:head>

<nav class="crumbs">
	<a href="{base}/">← {t('nav.home')}</a>
</nav>

<h1>{t('credits.title')}</h1>
<p class="intro">{t('credits.intro')}</p>

<section>
	<h2>{t('credits.photos')}</h2>
	{#if data.photosByTheme.length === 0}
		<p class="empty">{t('credits.photos.empty')}</p>
	{:else}
		{#if data.photosByTheme.some((group) => group.photos.length)}
			<p class="note">{t('credits.photos.note')}</p>
		{/if}
		{#each data.photosByTheme as group, i (group.theme)}
			<details open={i === 0}>
				<summary><h3>{t(`theme.${group.theme}`)}</h3></summary>
				<div class="category-content">
					<section>
						<h4>{t('credits.themeArtwork')}</h4>
						{#each group.artwork as artwork (artwork.basename)}
							<div class="illustration">
								<img src="{base}/img/themes/{artwork.basename}.webp" alt="" width="960" height="640" loading="lazy" decoding="async" />
								<div class="credit">
									{#if artwork.dark}<p><strong>{t('credits.themeArtwork.dark')}</strong></p>{/if}
									{#if artwork.origin === 'ai'}
										<p class="meta">
											{[t('ai.label'), artwork.tool, artwork.model, artwork.date, artwork.status === 'draft' ? t('credits.draft') : null].filter(Boolean).join(' · ')}
										</p>
										{#if artwork.prompt}
											<p><strong>{t(artwork.isSummary ? 'credits.promptSummary' : 'credits.prompt')}</strong> {artwork.prompt}</p>
										{/if}
									{:else}
										<p class="meta">
											{#if artwork.author}
												{t('credits.illustrationBy')}
												{#if artwork.authorUrl}<a href={artwork.authorUrl} target="_blank" rel="noopener">{artwork.author}</a>{:else}{artwork.author}{/if}
											{/if}
											{#if artwork.source}
												{#if artwork.author} · {/if}
												{#if artwork.url}<a href={artwork.url} target="_blank" rel="noopener">{artwork.source}</a>{:else}{artwork.source}{/if}
											{/if}
											{#if artwork.status === 'draft'}
												{#if artwork.author || artwork.source} · {/if}
												{t('credits.draft')}
											{/if}
										</p>
									{/if}
								</div>
							</div>
						{:else}
							<p class="empty">{t('credits.themeArtwork.empty')}</p>
						{/each}
					</section>
					<section>
						<h4>{t('credits.vocabularyPhotos')}</h4>
						{#if group.photos.length}
							<ul class="grid">
								{#each group.photos as item (item.key)}
									<li>
										<Photo src={imageUrl(item.theme, item.id, item.n)} alt={item.word} label={item.word} />
										<div class="credit">
											<p class="word">
												<a href="{base}/w/{item.id}">{item.word}</a>
											</p>
											<p class="meta">
												{t('credits.by')}
												{#if item.authorUrl}<a href={item.authorUrl} target="_blank" rel="noopener">{item.author}</a>{:else}{item.author}{/if}
												· <a href={item.url} target="_blank" rel="noopener">{item.source}</a>
											</p>
										</div>
									</li>
								{/each}
							</ul>
						{:else}
							<p class="empty">{t('credits.photos.empty')}</p>
						{/if}
					</section>
				</div>
			</details>
		{/each}
	{/if}
</section>

{#if data.ai.length}
	<section>
		<h2>{t('credits.ai')}</h2>
		<p class="note">{t('credits.ai.note')}</p>
		<ul class="grid">
			{#each data.ai as item (item.key)}
				<li>
					<Photo src={imageUrl(item.theme, item.id, item.n)} alt={item.word} label={item.word} ai />
					<div class="credit">
						<p class="word">
							<a href="{base}/w/{item.id}">{item.word}</a>
						</p>
						<p class="meta">
							{item.tool}{#if item.model} · {item.model}{/if}{#if item.date} · {item.date}{/if}
						</p>
					</div>
				</li>
			{/each}
		</ul>
	</section>
{/if}

<section>
	<h2>{t('credits.audio')}</h2>
	<p class="note">{t('credits.audio.note')}</p>
	<ul class="plain">
		{#each data.audio as tool (tool.name)}
			<li>
				<strong>{tool.name}</strong>{#if tool.model}<span class="meta"> · {tool.model}</span>{/if}
			</li>
		{/each}
	</ul>
</section>

<section>
	<h2>{t('credits.licenses')}</h2>
	<ul class="plain">
		<li>{t('credits.license.code')}</li>
		<li>{t('credits.license.content')}</li>
		<li>{t('credits.license.photos')}</li>
		<li>{t('credits.license.audio')}</li>
	</ul>
</section>

<style>
	.crumbs {
		margin-bottom: 0.75rem;

		a {
			text-decoration: none;
		}
	}

	.intro,
	.note {
		color: var(--muted);
		max-width: 60ch;
	}

	section {
		margin-top: 2rem;
	}

	h2 {
		margin-bottom: 0.4rem;
	}

	details {
		border-block-start: 1px solid var(--border);
	}

	summary {
		display: flex;
		align-items: center;
		gap: 0.65rem;
		padding: 0.7rem 0.35rem;
		color: var(--muted);
		cursor: pointer;
		list-style: none;

		&::-webkit-details-marker {
			display: none;
		}

		&::before {
			content: '';
			flex: none;
			width: 0.45rem;
			height: 0.45rem;
			border: solid currentColor;
			border-width: 0 1.5px 1.5px 0;
			transform: rotate(-45deg);
		}

		&:hover,
		&:focus-visible {
			color: var(--accent);
		}
	}

	details[open] {
		padding-block-end: 1rem;
		summary {
			color: var(--accent);
		}
		summary::before {
			transform: rotate(45deg);
		}
	}

	summary h3 {
		font-size: 0.875rem;
		letter-spacing: 0.06em;
		text-transform: uppercase;
	}

	details .grid {
		padding: 0.35rem 0.35rem 1rem;
	}

	.category-content > section {
		margin-top: 0.65rem;

		h4 {
			margin: 0 0.35rem 0.3rem;
			font-size: 0.9rem;
		}

		.empty {
			margin: 0 0.35rem 0.8rem;
		}
	}

	@media (prefers-reduced-motion: no-preference) {
		summary::before {
			transition: transform 180ms ease;
		}

		@supports selector(details::details-content) {
			details::details-content {
				display: grid;
				grid-template-rows: 0fr;
				transition:
					grid-template-rows 180ms ease,
					content-visibility 180ms allow-discrete;
			}

			details[open]::details-content {
				grid-template-rows: 1fr;
			}

			.category-content {
				min-block-size: 0;
				overflow: clip;
			}
		}
	}

	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 17.5rem), 1fr));
		gap: 1rem;
		margin: 0;
		padding: 0;
		list-style: none;

		li {
			display: grid;
			grid-template-columns: 4.75rem minmax(0, 1fr);
			align-items: center;
			gap: 0.75rem;
		}

		p {
			margin: 0;
		}
	}

	.credit {
		display: grid;
		gap: 0.15rem;
		overflow-wrap: anywhere;
	}

	.illustration {
		display: grid;
		grid-template-columns: clamp(5rem, 20vw, 10rem) minmax(0, 1fr);
		align-items: start;
		gap: 0.75rem;
		padding: 0.35rem 0.35rem 1rem;

		img {
			width: 100%;
			height: auto;
			border-radius: var(--radius);
			border: 1px solid var(--border);
		}

		p {
			margin: 0;
		}
	}

	.word {
		font-family: var(--font-word);
		font-size: 1.1rem;

		a {
			color: inherit;
			text-decoration: none;
		}
	}

	.meta {
		color: var(--muted);
		font-size: 0.9rem;
	}

	.plain {
		display: grid;
		gap: 0.4rem;
		margin: 0;
		padding-left: 1.2rem;
	}

	.empty {
		color: var(--muted);
	}
</style>
