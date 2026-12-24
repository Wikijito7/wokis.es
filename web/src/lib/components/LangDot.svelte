<script lang="ts">
	let {
		label,
		className,
		color
	}: { label: string; className: string; color?: string | null } = $props();
</script>

<div class="row-langs">
	<span class="circle {className}" style={color ? 'background-color: ' + color : undefined}></span>
	<p>{label}</p>
</div>
