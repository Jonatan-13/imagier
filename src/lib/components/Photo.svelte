<script lang="ts">
	import { onMount } from 'svelte';
	import { t } from '$lib/i18n.svelte';
	import type { Gender } from '$lib/types';

	let {
		src,
		alt,
		label,
		tone = null
	}: { src: string; alt: string; label: string; tone?: Gender | null } = $props();

	let failed = $state(false);
	let img: HTMLImageElement | undefined = $state();

	// Si la imagen falló antes de que la página se hidratara, el evento "error" ya pasó.
	onMount(() => {
		if (img && img.complete && img.naturalWidth === 0) failed = true;
	});
</script>

<div class="photo {tone ?? ''}">
	{#if failed}
		<div class="placeholder">
			<span class="initial" aria-hidden="true">{label.charAt(0).toUpperCase()}</span>
			<small>{t('entry.noImage')}</small>
		</div>
	{:else}
		<img bind:this={img} {src} {alt} loading="lazy" onerror={() => (failed = true)} />
	{/if}
</div>

<style>
	.photo {
		--tone: var(--muted);
		aspect-ratio: 4 / 3;
		border-radius: var(--radius);
		overflow: hidden;
		background: var(--surface-2);
		border: 1px solid var(--border);

		&.m {
			--tone: var(--m);
		}
		&.f {
			--tone: var(--f);
		}
		&.mf {
			--tone: var(--mf);
		}
	}

	img {
		width: 100%;
		height: 100%;
		object-fit: cover;
		display: block;
	}

	.placeholder {
		height: 100%;
		display: grid;
		place-content: center;
		justify-items: center;
		gap: 0.25rem;
		color: var(--tone);
		background: color-mix(in srgb, var(--tone) 10%, transparent);

		.initial {
			font-family: var(--font-word);
			font-size: clamp(2.5rem, 8vw, 4rem);
			line-height: 1;
		}

		small {
			color: var(--muted);
		}
	}
</style>
