<script setup>
defineProps({
	name: { type: String, required: true },
	width: { type: Number, default: 2 },
});

const paths = {
	check: 'M5 12l5 5 9-11',
	arrow: 'M5 12h14M13 6l6 6-6 6',
	back: 'M19 12H5M11 6l-6 6 6 6',
	chev: 'M6 9l6 6 6-6',
	alert: 'M12 3l9.5 17h-19z',
};
</script>

<template>
	<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" :stroke-width="width" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
		<path :d="paths[name]" />
	</svg>
</template>
