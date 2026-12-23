<script lang="ts">
	import type { LanguageClassName } from '#lib/types';

	let { label, className }: { label: string; className: LanguageClassName } = $props();
</script>

<div class="row-langs">
	<span class="circle {className}"></span>
	<p>{label}</p>
</div>
