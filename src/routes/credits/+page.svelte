<script lang="ts">
	import { base } from '$app/paths';
	import { t, type UiKey } from '$lib/i18n.svelte';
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
		<p class="note">{t('credits.photos.note')}</p>
		{#each data.photosByTheme as group, i (group.theme)}
			<details open={i === 0}>
				<summary><h3>{t(`theme.${group.theme}` as UiKey)}</h3></summary>
				<div class="category-content">
					<ul class="grid">
						{#each group.items as item (item.key)}
							<li>
								<Photo src={imageUrl(item.theme, item.id, item.n)} alt={item.word} label={item.word} />
								<div class="credit">
									<p class="word">
										<a href="{base}/w/{item.id}">{item.word}</a>
									</p>
									<p class="meta">
										{t('credits.by')}
										{#if item.authorUrl}<a href={item.authorUrl} rel="noopener">{item.author}</a>{:else}{item.author}{/if}
										· <a href={item.url} rel="noopener">{item.source}</a>
									</p>
								</div>
							</li>
						{/each}
					</ul>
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

	details[open] > summary::before {
		transform: rotate(45deg);
	}

	summary h3 {
		font-size: 0.875rem;
		letter-spacing: 0.06em;
		text-transform: uppercase;
	}

	details .grid {
		padding: 0.35rem 0.35rem 1rem;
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
