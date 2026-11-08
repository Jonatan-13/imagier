<script lang="ts">
	import { base } from '$app/paths';
	import { t } from '$lib/i18n.svelte';
</script>

<svelte:head><title>imagier</title></svelte:head>

<h1>{t('error.notFound')}</h1>
<p><a href="{base}/">{t('error.goHome')}</a></p>
