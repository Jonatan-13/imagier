<script lang="ts">
	import { onMount } from 'svelte';
	import { t } from '$lib/i18n.svelte';
	import type { Gender } from '$lib/types';

	let {
		src,
		alt,
		label,
		tone = null,
		ai = false,
		loading = 'lazy',
		onReady
	}: {
		src: string;
		alt: string;
		label: string;
		tone?: Gender | null;
		ai?: boolean;
		loading?: 'eager' | 'lazy';
		onReady?: () => void;
	} = $props();

	let failed = $state(false);
	let img: HTMLImageElement | undefined = $state();

	function handleError() {
		failed = true;
		onReady?.();
	}

	async function handleLoad() {
		if (!onReady || !img) return;

		try {
			await img.decode();
		} catch {
			handleError();
			return;
		}

		onReady?.();
	}

	// A cached image may already have fired its load or error event before hydration.
	onMount(() => {
		if (!img?.complete) return;
		if (img.naturalWidth === 0) handleError();
		else void handleLoad();
	});
</script>

<div class="photo {tone ?? ''}">
	{#if failed}
		<div class="placeholder">
			<span class="initial" aria-hidden="true">{label.charAt(0).toUpperCase()}</span>
			<small>{t('entry.noImage')}</small>
		</div>
	{:else}
		<img bind:this={img} {src} {alt} {loading} onload={handleLoad} onerror={handleError} />
		{#if ai}
			<span class="ai-badge" role="img" title={t('ai.label')} aria-label={t('ai.label')}>{t('ai.badge')}</span>
		{/if}
	{/if}
</div>

<style>
	.photo {
		position: relative;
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

	/* Small "AI" label in the bottom-left corner of AI-generated photos. */
	.ai-badge {
		position: absolute;
		left: 0.4rem;
		bottom: 0.4rem;
		padding: 0.05rem 0.4rem;
		border-radius: 999px;
		font-size: 0.7rem;
		font-weight: 700;
		letter-spacing: 0.04em;
		line-height: 1.4;
		color: var(--text);
		background: color-mix(in srgb, var(--surface) 88%, transparent);
		border: 1px solid var(--border);
		cursor: help;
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
			font-family: var(--font-serif);
			font-size: clamp(2.5rem, 8vw, 4rem);
			line-height: 1;
		}

		small {
			color: var(--muted);
		}
	}
</style>
