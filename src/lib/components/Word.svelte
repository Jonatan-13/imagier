<script lang="ts">
	import type { Gender } from '$lib/types';

	let {
		word,
		article = null,
		gender = null
	}: { word: string; article?: string | null; gender?: Gender | null } = $props();

	// With an apostrophe (l') there is no space between article and word.
	const spaced = $derived(article !== null && !article.endsWith("'"));
</script>

{#if article}<span class="art {gender ?? ''}">{article}</span>{#if spaced}{' '}{/if}{/if}<span class="word"
		>{word}</span
	>
