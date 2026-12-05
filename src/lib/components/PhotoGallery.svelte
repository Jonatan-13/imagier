<script lang="ts">
	import { imageUrl } from '$lib/assets';
	import { i18n, t } from '$lib/i18n.svelte';
	import type { Entry } from '$lib/schema/vocab';
	import type { Gender } from '$lib/types';
	import Photo from './Photo.svelte';

	let { entry, tone, aiPhotos }: { entry: Entry; tone: Gender | null; aiPhotos: number[] } =
		$props();

	type Slide = { index: number; ready: boolean };

	let current = $state.raw<Slide>({ index: 0, ready: false });
	let previous = $state.raw<Slide>();
	let pending = $state.raw<Slide>();
	const count = $derived(entry.images.length);
	const slides = $derived([...new Set([current, previous, pending])].filter((slide) => slide !== undefined));

	function markReady(slide: Slide) {
		slide.ready = true;
		if (slide !== pending) return;

		previous = current;
		current = slide;
		pending = undefined;
	}

	function select(index: number) {
		if (index === current.index) {
			pending = undefined;
			return;
		}

		pending = slides.find((slide) => slide.index === index) ?? { index, ready: false };
		if (pending.ready) markReady(pending);
	}

	function move(step: -1 | 1) {
		const index = pending?.index ?? current.index;
		select((index + step + count) % count);
	}
</script>

<div role="group" aria-label={t('entry.images')}>
	<div class="frame">
		<div class="slides" aria-live={count > 1 ? 'polite' : undefined} aria-atomic="true">
			{#each slides as slide (slide)}
				<div
					class="slide"
					class:current={slide === current}
					class:previous-slide={slide === previous}
					class:entering={slide === current && previous !== undefined}
					aria-hidden={slide !== current}
				>
					<Photo
						src={imageUrl(entry.theme, entry.id, slide.index + 1)}
						alt={entry.images[slide.index].alt[i18n.lang]}
						label={entry.word}
						{tone}
						ai={aiPhotos.includes(slide.index + 1)}
						loading={slide.index === 0 ? 'lazy' : 'eager'}
						onReady={() => markReady(slide)}
					/>
				</div>
			{/each}
		</div>

		{#if count > 1}
			<button
				type="button"
				class="arrow previous"
				aria-label={t('gallery.previous')}
				onclick={() => move(-1)}
			></button>
			<button
				type="button"
				class="arrow next"
				aria-label={t('gallery.next')}
				onclick={() => move(1)}
			></button>
		{/if}
	</div>

	{#if count > 1}
		<div class="dots">
			{#each entry.images as _, i (i)}
				<button
					type="button"
					aria-label={t('gallery.image', { n: i + 1, total: count })}
					aria-current={i === current.index ? 'true' : undefined}
					onclick={() => select(i)}
				></button>
			{/each}
		</div>
	{/if}
</div>

<style>
	.frame {
		position: relative;
	}

	.slides {
		display: grid;
		isolation: isolate;
	}

	.slide {
		grid-area: 1 / 1;
		min-width: 0;
		visibility: hidden;
		pointer-events: none;
	}

	.previous-slide {
		visibility: visible;
	}

	.current {
		z-index: 1;
		visibility: visible;
		pointer-events: auto;
	}

	@media (prefers-reduced-motion: no-preference) {
		.entering {
			animation: photo-fade 180ms ease-out;
		}
	}

	@keyframes photo-fade {
		from {
			opacity: 0;
		}
	}

	.arrow,
	.dots button {
		display: grid;
		place-items: center;
		padding: 0;
		border-radius: 50%;
		cursor: pointer;
	}

	.arrow {
		position: absolute;
		z-index: 2;
		inset-block-start: 50%;
		translate: 0 -50%;
		width: 2.75rem;
		height: 2.75rem;
		border: 1px solid rgb(255 255 255 / 0.45);
		background: rgb(0 0 0 / 0.62);
		color: white;
		transition: opacity 0.12s ease-in-out;

		&:hover,
		&:focus-visible {
			background: rgb(0 0 0 / 0.82);
		}

		&::before {
			content: '';
			width: 0.6rem;
			height: 0.6rem;
			border: solid currentColor;
			border-width: 0 2px 2px 0;
		}
	}

	.previous {
		left: 0.65rem;

		&::before {
			transform: translateX(2px) rotate(135deg);
		}
	}

	.next {
		right: 0.65rem;

		&::before {
			transform: translateX(-2px) rotate(-45deg);
		}
	}

	@media (hover: hover) {
		.frame:not(:hover, :has(.arrow:focus-visible)) .arrow {
			opacity: 0;
		}
	}

	.dots {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		padding-block: 0.25rem;

		button {
			width: 1.75rem;
			height: 1.75rem;
			border: 0;
			background: transparent;
			color: var(--muted);

			&::before {
				content: '';
				width: 0.55rem;
				height: 0.55rem;
				border: 1.5px solid currentColor;
				border-radius: 50%;
			}

			&:hover,
			&[aria-current='true'] {
				color: var(--accent);
			}

			&[aria-current='true']::before {
				background: currentColor;
			}
		}
	}
</style>
