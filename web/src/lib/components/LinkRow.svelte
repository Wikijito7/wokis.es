<script lang="ts">
	let { label, href }: { label: string; href: string } = $props();
</script>

<div class="row-project">
	<a {href} target="_blank">{label}</a>
</div>
