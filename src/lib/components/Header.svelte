<script lang="ts">
	import MiniSearch from 'minisearch';
	import { base } from '$app/paths';
	import { afterNavigate, goto } from '$app/navigation';
	import { i18n, t, type Lang } from '$lib/i18n.svelte';
	import { searchOptions, type SearchDoc } from '$lib/search';
	import type { Gender } from '$lib/types';
	import Word from './Word.svelte';
	import ThemeToggle from './ThemeToggle.svelte';

	interface Hit {
		id: string;
		word: string;
		es: string;
		en: string;
		article: string;
		gender: string;
	}

	let query = $state('');
	let scrollY = $state(0);
	const headerBlend = $derived(Math.min(Math.max(scrollY, 0) / 72, 1) * 100);
	let searchInput: HTMLInputElement;
	let ready = $state(false);
	let focused = $state(false);
	let engine: MiniSearch<SearchDoc> | null = null;
	let loading = false;

	// The index is downloaded the first time the search box is focused.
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

<svelte:window bind:scrollY />

<header class="site-header" style:--header-blend={`${headerBlend}%`}>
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
				bind:this={searchInput}
				bind:value={query}
				placeholder={t('search.placeholder')}
				aria-label={t('search.label')}
				autocomplete="off"
				onkeydown={(e) => {
					if (e.key === 'Escape') query = '';
				}}
			/>

			{#if query.length > 0}
				<button
					type="button"
					class="clear-search"
					aria-label={t('search.clear')}
					onclick={() => {
						query = '';
						searchInput.focus();
					}}
				>
					<svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
						<path d="m4 4 8 8m0-8-8 8" />
					</svg>
				</button>
			{/if}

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

		<div class="controls">
			<div class="lang" role="group" aria-label={t('lang.label')}>
				{#each langs as l (l)}
					<button type="button" aria-pressed={i18n.lang === l} onclick={() => i18n.setLang(l)}>
						{l.toUpperCase()}
					</button>
				{/each}
			</div>
			<button
				type="button"
				class="fr-toggle"
				aria-pressed={i18n.fr}
				title={t('fr.label')}
				aria-label={t('fr.label')}
				onclick={() => i18n.setFr(!i18n.fr)}
			>
				FR
			</button>
			<ThemeToggle />
		</div>
	</div>
</header>

<style>
	@property --search-focus {
		syntax: '<percentage>';
		inherits: false;
		initial-value: 0%;
	}

	.site-header {
		position: sticky;
		top: 0;
		z-index: 10;
		--header-scrolled-bg: color-mix(in srgb, var(--bg) 92%, transparent);
		background: color-mix(in srgb, var(--header-scrolled-bg) var(--header-blend), var(--header-top-bg));
		backdrop-filter: blur(8px);
		border-bottom: 1px solid var(--border);
		box-shadow: 0 0px 10px color-mix(in srgb, var(--accent) 10%, transparent);
	}

	.inner {
		display: flex;
		align-items: center;
		gap: 0.6rem 0.75rem;
		padding-block: 0.6rem;

		@media (max-width: 42rem) {
			flex-wrap: wrap;
		}
	}

	.controls {
		display: flex;
		align-items: center;
		gap: 0.5rem;

		@media (max-width: 42rem) {
			margin-inline-start: auto;
		}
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
		flex: 0 1 60%;
		min-width: 0;
		margin-inline: auto;

		/* On narrow screens the search box moves to its own row. */
		@media (max-width: 42rem) {
			order: 3;
			flex-basis: 100%;
			margin-inline: 0;
		}

		input {
			--search-focus: 0%;
			width: 100%;
			padding: 0.55rem 0.9rem;
			padding-inline-end: 2.75rem;
			border-radius: 999px;
			border: 2px solid color-mix(in srgb, var(--accent) var(--search-focus), var(--border));
			background: color-mix(
				in srgb,
				light-dark(var(--surface), var(--bg)) var(--header-blend),
				var(--bg)
			);
			color: var(--text);
			font: inherit;

			@media (prefers-reduced-motion: no-preference) {
				transition: --search-focus 140ms ease;
			}

			&:focus {
				--search-focus: 100%;
				outline: none;
			}

			&::-webkit-search-cancel-button {
				display: none;
			}

			@media (forced-colors: active) {
				&:focus {
					border-color: Highlight;
				}
			}
		}
	}

	.clear-search {
		position: absolute;
		inset-block: 0;
		inset-inline-end: 0.4rem;
		margin-block: auto;
		display: grid;
		place-items: center;
		width: 2rem;
		height: 2rem;
		padding: 0;
		border: 0;
		border-radius: 50%;
		background: transparent;
		color: var(--accent);
		cursor: pointer;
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

	.fr-toggle {
		padding: 0.35rem 0.7rem;
		border-radius: 999px;
		border: 1px solid var(--border);
		background: var(--surface);
		cursor: pointer;
		font-size: 0.85rem;
		font-weight: 600;

		&[aria-pressed='true'] {
			background: var(--accent);
			border-color: var(--accent);
			color: var(--accent-contrast);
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
			background: color-mix(
				in srgb,
				var(--surface) var(--header-blend),
				light-dark(var(--bg), var(--surface))
			);
			cursor: pointer;
			font-size: 0.85rem;

			&[aria-pressed='true'] {
				background: var(--accent);
				color: var(--accent-contrast);
			}
		}
	}
</style>
