<script lang="ts">
	import type { Gender } from '$lib/types';

	let {
		word,
		article = null,
		gender = null
	}: { word: string; article?: string | null; gender?: Gender | null } = $props();

	// Con apóstrofo (l') no hay espacio entre artículo y palabra.
	const spaced = $derived(article !== null && !article.endsWith("'"));
</script>

{#if article}<span class="art {gender ?? ''}">{article}</span>{#if spaced}{' '}{/if}{/if}<span class="word"
		>{word}</span
	>
