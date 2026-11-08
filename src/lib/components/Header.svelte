<script lang="ts">
	import MiniSearch from 'minisearch';
	import { base } from '$app/paths';
	import { afterNavigate, goto } from '$app/navigation';
	import { i18n, t, type Lang } from '$lib/i18n.svelte';
	import { searchOptions, type SearchDoc } from '$lib/search';
	import type { Gender } from '$lib/types';
	import Word from './Word.svelte';

	interface Hit {
		id: string;
		word: string;
		es: string;
		en: string;
		article: string;
		gender: string;
	}

	let query = $state('');
	let ready = $state(false);
	let focused = $state(false);
	let engine: MiniSearch<SearchDoc> | null = null;
	let loading = false;

	// El índice se descarga la primera vez que se enfoca el buscador.
	async function ensureIndex() {
		if (engine || loading) return;
		loading = true;
		try {
			const res = await fetch(`${base}/search-index.json`);
			if (!res.ok) throw new Error(`HTTP ${res.status}`);
			engine = MiniSearch.loadJSON<SearchDoc>(await res.text(), searchOptions);
			ready = true;
		} catch (err) {
			console.error('No se pudo cargar el índice de búsqueda', err);
		} finally {
			loading = false;
		}
	}

	const hits = $derived.by((): Hit[] => {
		const q = query.trim();
		if (!ready || !engine || q.length === 0) return [];
		return engine.search(q).slice(0, 8) as unknown as Hit[];
	});

	const open = $derived(focused && query.trim().length > 0);

	function onsubmit(event: SubmitEvent) {
		event.preventDefault();
		if (hits[0]) goto(`${base}/w/${hits[0].id}`);
	}

	afterNavigate(() => {
		query = '';
		focused = false;
	});

	const langs: Lang[] = ['es', 'en'];
</script>

<header class="site-header">
	<div class="container inner">
		<a class="brand" href="{base}/">imagier</a>

		<form
			class="search"
			role="search"
			{onsubmit}
			onfocusin={() => {
				focused = true;
				ensureIndex();
			}}
			onfocusout={(e) => {
				if (!e.currentTarget.contains(e.relatedTarget as Node | null)) focused = false;
			}}
		>
			<input
				type="search"
				bind:value={query}
				placeholder={t('search.placeholder')}
				aria-label={t('search.label')}
				autocomplete="off"
				onkeydown={(e) => {
					if (e.key === 'Escape') query = '';
				}}
			/>

			{#if open}
				<ul class="results">
					{#each hits as hit (hit.id)}
						<li>
							<a href="{base}/w/{hit.id}">
								<span class="w">
									<Word
										word={hit.word}
										article={hit.article || null}
										gender={(hit.gender || null) as Gender | null}
									/>
								</span>
								<span class="tr">{i18n.lang === 'es' ? hit.es : hit.en}</span>
							</a>
						</li>
					{:else}
						<li class="empty">{ready ? t('search.empty') : '…'}</li>
					{/each}
				</ul>
			{/if}
		</form>

		<div class="lang" role="group" aria-label={t('lang.label')}>
			{#each langs as l (l)}
				<button type="button" aria-pressed={i18n.lang === l} onclick={() => i18n.set(l)}>
					{l.toUpperCase()}
				</button>
			{/each}
		</div>
	</div>
</header>

<style>
	.site-header {
		position: sticky;
		top: 0;
		z-index: 10;
		background: color-mix(in srgb, var(--bg) 92%, transparent);
		backdrop-filter: blur(8px);
		border-bottom: 1px solid var(--border);
	}

	.inner {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		padding-block: 0.6rem;
	}

	.brand {
		font-family: var(--font-word);
		font-size: 1.4rem;
		font-weight: 700;
		color: var(--text);
		text-decoration: none;
	}

	.search {
		position: relative;
		flex: 1;
		min-width: 0;

		input {
			width: 100%;
			padding: 0.55rem 0.9rem;
			border-radius: 999px;
			border: 1px solid var(--border);
			background: var(--surface);
			color: var(--text);
			font: inherit;
		}
	}

	.results {
		position: absolute;
		inset-inline: 0;
		top: calc(100% + 0.4rem);
		margin: 0;
		padding: 0.3rem;
		list-style: none;
		background: var(--surface);
		border: 1px solid var(--border);
		border-radius: var(--radius);
		box-shadow: var(--shadow);

		a {
			display: flex;
			justify-content: space-between;
			gap: 1rem;
			padding: 0.5rem 0.7rem;
			border-radius: 10px;
			color: var(--text);
			text-decoration: none;

			&:hover,
			&:focus-visible {
				background: var(--surface-2);
			}
		}

		.w {
			font-size: 1.1rem;
		}

		.tr,
		.empty {
			color: var(--muted);
		}

		.empty {
			padding: 0.5rem 0.7rem;
		}
	}

	.lang {
		display: flex;
		border: 1px solid var(--border);
		border-radius: 999px;
		overflow: hidden;

		button {
			padding: 0.35rem 0.7rem;
			border: 0;
			background: var(--surface);
			cursor: pointer;
			font-size: 0.85rem;

			&[aria-pressed='true'] {
				background: var(--accent);
				color: var(--accent-contrast);
			}
		}
	}
</style>
