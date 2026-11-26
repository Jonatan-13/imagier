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
		{#each data.photosByTheme as group (group.theme)}
			<h3>{t(`theme.${group.theme}` as UiKey)}</h3>
			<ul class="grid">
				{#each group.items as item (item.key)}
					<li>
						<Photo src={imageUrl(item.theme, item.id, item.n)} alt={item.word} label={item.word} />
						<p class="word">
							<a href="{base}/w/{item.id}">{item.word}</a>
						</p>
						<p class="meta">
							{t('credits.by')}
							{#if item.authorUrl}<a href={item.authorUrl} rel="noopener">{item.author}</a>{:else}{item.author}{/if}
							· <a href={item.url} rel="noopener">{item.source}</a>
						</p>
					</li>
				{/each}
			</ul>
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
					<p class="word">
						<a href="{base}/w/{item.id}">{item.word}</a>
					</p>
					<p class="meta">
						{item.tool}{#if item.model} · {item.model}{/if}{#if item.date} · {item.date}{/if}
					</p>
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

	h3 {
		margin: 1.25rem 0 0.5rem;
		font-size: 0.8rem;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--muted);
	}

	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(11rem, 1fr));
		gap: 1rem;
		margin: 0;
		padding: 0;
		list-style: none;

		li {
			display: grid;
			gap: 0.25rem;
			align-content: start;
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
