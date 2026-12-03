<script lang="ts">
	import { base } from '$app/paths';
	import { i18n, t, type UiKey } from '$lib/i18n.svelte';
	import { present, passeCompose, futurProche, type Row } from '$lib/conjugation';
	import { imageUrl, audioUrl } from '$lib/assets';
	import { slug } from '$lib/schema/paths';
	import Word from '$lib/components/Word.svelte';
	import Photo from '$lib/components/Photo.svelte';
	import AudioButton from '$lib/components/AudioButton.svelte';
	import EyeIcon from '$lib/components/EyeIcon.svelte';

	let { data } = $props();

	const entry = $derived(data.entry);
	const card = $derived(data.card);

	let selected = $state(0);
	// The translations (of the word, the definition and the examples) start hidden and are
	// shown or hidden all at once. Not saved: every word you open starts hidden.
	let showTranslations = $state(false);

	// When moving to another word: first photo and translations hidden.
	$effect(() => {
		void entry.id;
		selected = 0;
		showTranslations = false;
	});

	const translation = $derived(i18n.lang === 'es' ? entry.translations.es : entry.translations.en);
	const definition = $derived(entry.definitions[i18n.lang]);
</script>

<svelte:head>
	<title>{entry.word} · imagier</title>
</svelte:head>

{#snippet hidable(text: string)}
	{#if showTranslations}{text}{:else}<span class="masked" aria-hidden="true"></span>{/if}
{/snippet}

{#snippet conjugation(title: string, rows: Row[])}
	<section class="tense">
		<h3>{title}</h3>
		<table>
			<tbody>
				{#each rows as row (row.pronoun)}
					<tr>
						<th scope="row">{row.pronoun}{row.pronoun.endsWith("'") ? '' : ' '}</th>
						<td>{row.form}</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</section>
{/snippet}

<nav class="crumbs">
	<a href="{base}/t/{entry.theme}">← {t(`theme.${entry.theme}` as UiKey)}</a>
</nav>

<article class="entry">
	<div class="gallery">
		{#key `${entry.id}-${selected}`}
			<Photo
				src={imageUrl(entry.theme, entry.id, selected + 1)}
				alt={entry.images[selected].alt[i18n.lang]}
				label={entry.word}
				tone={card.gender}
				ai={data.aiPhotos.includes(selected + 1)}
			/>
		{/key}
		{#if entry.images.length > 1}
			<div class="thumbs">
				{#each entry.images as image, i (i)}
					<button
						type="button"
						class:active={i === selected}
						onclick={() => (selected = i)}
						aria-label="{t('entry.images')} {i + 1}"
					>
						<Photo
							src={imageUrl(entry.theme, entry.id, i + 1)}
							alt={image.alt[i18n.lang]}
							label={entry.word}
							tone={card.gender}
							ai={data.aiPhotos.includes(i + 1)}
						/>
					</button>
				{/each}
			</div>
		{/if}
	</div>

	<div class="info">
		<header>
			<h1>
				<Word word={entry.word} article={card.article} gender={card.gender} />
			</h1>
			<div class="word-audio">
				<AudioButton src={audioUrl(entry.theme, entry.id)} />
			</div>
		</header>

		<p class="chips">
			<span class="chip">{t(`type.${entry.type}` as UiKey)}</span>
			{#if card.gender}<span class="chip">{t(`gender.${card.gender}` as UiKey)}</span>{/if}
			<span class="chip">{entry.level.toUpperCase()}</span>
			{#if entry.status === 'draft'}<span class="chip draft">{t('status.draft')}</span>{/if}
		</p>

		<button
			type="button"
			class="reveal"
			aria-pressed={showTranslations}
			onclick={() => (showTranslations = !showTranslations)}
		>
			<EyeIcon off={showTranslations} />
			<span>{showTranslations ? t('translation.hideAll') : t('translation.showAll')}</span>
		</button>
		<p class="translation">{@render hidable(translation)}</p>

		<section>
			<h2>{t('entry.definition')}</h2>
			<p class="definition-fr">{entry.definitions.fr}</p>
			<p class="definition-ui">{@render hidable(definition)}</p>
		</section>

		<!-- Forms depending on the word type -->
		{#if entry.type === 'noun'}
			<section>
				<h2>{t('entry.forms')}</h2>
				<dl class="forms">
					<dt>{t('entry.plural')}</dt>
					<dd>
						<span class="art {card.gender ?? ''}">les</span>
						<span class="word">{entry.plural}</span>
					</dd>
					{#if entry.feminine}
						<dt>{t('entry.feminine')}</dt>
						<dd class="with-audio">
							<span>
								<Word word={entry.feminine.word} article={entry.feminine.article} gender="f" />
								·
								<span class="art f">les</span>
								<span class="word">{entry.feminine.plural}</span>
							</span>
							<AudioButton src={audioUrl(entry.theme, slug(entry.feminine.word))} />
						</dd>
					{/if}
				</dl>
			</section>
		{:else if entry.type === 'adjective'}
			<section>
				<h2>{t('entry.forms')}</h2>
				<dl class="forms">
					<dt>{t('entry.m')}</dt>
					<dd class="word">{entry.forms.m}</dd>
					<dt>{t('entry.f')}</dt>
					<dd class="word">{entry.forms.f}</dd>
					<dt>{t('entry.mp')}</dt>
					<dd class="word">{entry.forms.mp}</dd>
					<dt>{t('entry.fp')}</dt>
					<dd class="word">{entry.forms.fp}</dd>
				</dl>
			</section>
		{:else if entry.type === 'phrase'}
			<section>
				<h2>{t('entry.forms')}</h2>
				{#if entry.grammar.kind === 'nounPhrase'}
					{#if entry.grammar.number === 'plural'}
						<p class="note">{t('entry.pluralOnly')}</p>
					{:else if entry.grammar.plural}
						<dl class="forms">
							<dt>{t('entry.plural')}</dt>
							<dd class="word">{entry.grammar.plural}</dd>
						</dl>
					{/if}
				{:else}
					<p class="note">{t('entry.fixedExpression')}</p>
				{/if}
			</section>
		{/if}
	</div>
</article>

{#if entry.type === 'verb'}
	<section class="verb">
		<h2>
			{t('entry.forms')}
			<small>
				{t('entry.auxiliary')}: <strong>{entry.auxiliary}</strong> ·
				{t('entry.participle')}: <strong>{entry.participle}</strong> ·
				{t('entry.group')}: <strong>{entry.group}</strong>
			</small>
		</h2>
		<div class="tenses">
			{@render conjugation(t('tense.present'), present(entry))}
			{@render conjugation(t('tense.passeCompose'), passeCompose(entry))}
			{@render conjugation(t('tense.futurProche'), futurProche(entry))}
		</div>
		{#if entry.auxiliary === 'être'}
			<p class="note">{t('entry.agreement')}</p>
		{/if}
	</section>
{/if}

{#if entry.synonyms.length || entry.antonyms.length}
	<section class="related">
		{#if entry.synonyms.length}
			<div>
				<h2>{t('entry.synonyms')}</h2>
				<p class="chips">
					{#each entry.synonyms as s (s)}<span class="chip">{s}</span>{/each}
				</p>
			</div>
		{/if}
		{#if entry.antonyms.length}
			<div>
				<h2>{t('entry.antonyms')}</h2>
				<p class="chips">
					{#each entry.antonyms as a (a)}<span class="chip">{a}</span>{/each}
				</p>
			</div>
		{/if}
	</section>
{/if}

<section class="examples">
	<h2>{t('entry.examples')}</h2>
	<ul>
		{#each entry.examples as example, i (i)}
			<li>
				<AudioButton src={audioUrl(entry.theme, `${entry.id}.ex${i + 1}`)} />
				<div>
					<p class="fr word">{example.fr}</p>
					<p class="ui">{@render hidable(example[i18n.lang])}</p>
				</div>
			</li>
		{/each}
	</ul>
</section>

<style>
	.crumbs {
		margin-bottom: 0.75rem;

		a {
			text-decoration: none;
		}
	}

	.entry {
		display: grid;
		gap: 1.5rem;

		@media (min-width: 52rem) {
			grid-template-columns: minmax(0, 5fr) minmax(0, 6fr);
			align-items: start;
		}
	}

	.gallery {
		display: grid;
		gap: 0.6rem;
	}

	.thumbs {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(5rem, 1fr));
		gap: 0.5rem;

		button {
			padding: 0;
			border: 2px solid transparent;
			border-radius: calc(var(--radius) + 2px);
			background: none;
			cursor: pointer;

			&.active {
				border-color: var(--accent);
			}
		}
	}

	.info {
		display: grid;
		gap: 1rem;

		header {
			--word-heading-size: clamp(2rem, 6vw, 3rem);
			display: flex;
			align-items: baseline;
			gap: 0.75rem;
		}

		h1 {
			font-size: var(--word-heading-size);
			overflow-wrap: anywhere;
		}
	}

	.word-audio {
		display: grid;
		flex: none;
		translate: 0 calc((2rem - var(--word-heading-size)) * 0.375);
	}

	h2 {
		margin-bottom: 0.4rem;
		font-size: 0.8rem;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--muted);

		small {
			margin-left: 0.5rem;
			text-transform: none;
			letter-spacing: 0;
			font-size: 0.9rem;
		}
	}

	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem;
		margin: 0;

		.draft {
			border-style: dashed;
		}
	}

	.translation {
		margin: 0;
		min-height: 2.25rem;
		font-size: 1.5rem;
		font-weight: 600;

		/* Size of the bar standing in for the hidden translation (see .masked in app.css). */
		--masked-w: 8ch;
		--masked-h: 1rem;
	}

	.reveal {
		display: inline-flex;
		justify-self: start;
		align-items: center;
		gap: 0.4rem;
		padding: 0.3rem 0.8rem;
		border-radius: 999px;
		border: 1px solid var(--border);
		background: var(--surface);
		font-size: 0.9rem;
		cursor: pointer;

		&:hover {
			background: var(--surface-2);
			&[aria-pressed='true'] {
				background: color-mix(in srgb, var(--accent) 15%, var(--surface));
			}
		}

		&[aria-pressed='true'] {
			border-color: var(--accent);
			color: var(--accent);
		}
	}

	.definition-fr,
	.definition-ui {
		margin: 0 0 0.3rem;
	}

	.definition-ui {
		color: var(--muted);
	}

	.forms {
		display: grid;
		grid-template-columns: max-content 1fr;
		align-items: baseline;
		gap: 0.35rem 1rem;
		margin: 0;

		dt {
			color: var(--muted);
		}

		dd {
			margin: 0;
			font-size: 1.15rem;
		}

		.with-audio {
			display: flex;
			align-items: center;
			gap: 0.6rem;
		}
	}

	.note {
		color: var(--muted);
		margin: 0.4rem 0 0;
	}

	.verb,
	.related,
	.examples {
		margin-top: 2rem;
	}

	.tenses {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr));
		gap: 1rem;
	}

	.tense {
		padding: 0.9rem 1rem;
		border-radius: var(--radius);
		background: var(--surface);
		border: 1px solid var(--border);

		h3 {
			margin-bottom: 0.4rem;
			font-size: 1rem;
		}

		table {
			border-collapse: collapse;
			width: 100%;
		}

		th {
			padding: 0.15rem 0.5rem 0.15rem 0;
			text-align: left;
			font-weight: 400;
			color: var(--muted);
			white-space: nowrap;
		}

		td {
			padding: 0.15rem 0;
			font-family: var(--font-word);
			font-size: 1.1rem;
		}
	}

	.related {
		display: flex;
		flex-wrap: wrap;
		gap: 2rem;
	}

	.examples ul {
		display: grid;
		gap: 0.8rem;
		margin: 0;
		padding: 0;
		list-style: none;

		li {
			display: flex;
			gap: 0.8rem;
			align-items: center;
			padding: 0.8rem 1rem;
			border-radius: var(--radius);
			background: var(--surface);
			border: 1px solid var(--border);
		}

		p {
			margin: 0;
		}

		.fr {
			font-size: 1.2rem;
		}

		.ui {
			color: var(--muted);
		}
	}
</style>
