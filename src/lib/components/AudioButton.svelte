<script lang="ts">
	import { t } from '$lib/i18n.svelte';

	let { src }: { src: string } = $props();

	let status = $state<'idle' | 'playing' | 'missing'>('idle');
	let audio: HTMLAudioElement | undefined;

	async function play() {
		if (status === 'missing') return;
		try {
			if (!audio) {
				audio = new Audio(src);
				audio.addEventListener('ended', () => (status = 'idle'));
				audio.addEventListener('error', () => (status = 'missing'));
			}
			audio.currentTime = 0;
			status = 'playing';
			await audio.play();
		} catch {
			// Missing file or playback blocked.
			status = 'missing';
		}
	}

	const label = $derived(status === 'missing' ? t('entry.audioMissing') : t('entry.listen'));
</script>

<button
	type="button"
	class="audio"
	class:playing={status === 'playing'}
	disabled={status === 'missing'}
	onclick={play}
	aria-label={label}
	title={label}
>
	<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
		<path
			fill="currentColor"
			d="M3 10v4h4l5 4V6L7 10H3Zm13.5 2a4.5 4.5 0 0 0-2.5-4.03v8.06A4.5 4.5 0 0 0 16.5 12ZM14 3.23v2.06a7 7 0 0 1 0 13.42v2.06a9 9 0 0 0 0-17.54Z"
		/>
	</svg>
</button>

<style>
	.audio {
		display: inline-grid;
		place-items: center;
		width: 2.25rem;
		height: 2.25rem;
		flex: none;
		border-radius: 50%;
		border: 1px solid var(--border);
		background: var(--surface);
		color: var(--accent);
		cursor: pointer;

		&:hover:not(:disabled) {
			background: color-mix(in srgb, var(--accent) 15%, var(--surface));
		}

		&.playing {
			background: var(--accent);
			color: var(--accent-contrast);
		}

		&:disabled {
			color: var(--muted);
			opacity: 0.5;
			cursor: not-allowed;
		}
	}
</style>
