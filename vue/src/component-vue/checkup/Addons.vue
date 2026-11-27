<script setup>
import { computed } from 'vue';
import CheckupIcon from './CheckupIcon.vue';
import { addons, formatPrice, genderAddons, programIllustrations, programs, serviceCount, themeAddons } from './catalog';
import { useCheckup } from './useCheckup';

const { state, catalog, desktop, picked, go, openAddon, toggleAddon, image } = useCheckup();
const program = computed(() => programs.find(item => item.id === state.level));
const count = id => serviceCount(catalog.value.addons[id][state.level].length);
const price = id => {
	const amount = catalog.value.prices[id][state.level];
	return amount == null ? formatPrice(amount) : '+' + formatPrice(amount);
};
</script>

<template>
	<div class="b-checkup-addons__banner">
		<picture class="b-checkup-addons__banner-picture">
			<source media="(max-width: 429px)" :srcset="image('lv-' + programIllustrations[state.level])">
			<img class="b-checkup-addons__banner-icon" :src="image('lv-' + (state.level === 'start' ? 'stethoscope-banner' : programIllustrations[state.level]))" alt="" aria-hidden="true">
		</picture>
		<div class="b-checkup-addons__banner-text">
			<b>Выбрана программа «{{ program.name }}» · {{ formatPrice(catalog.prices.base[state.level]) }}</b>
			<span>Ниже можно добавить к ней дополнения, это необязательно.</span>
		</div>
		<button type="button" class="b-checkup-ui__btn" @click="go(1)">Сменить программу</button>
	</div>
	<section class="b-checkup-addons__section">
		<div class="b-checkup-addons__section-head"><h3>Женское и мужское здоровье</h3><span>Необязательно, можно выбрать один модуль</span></div>
		<div class="b-checkup-addons__cards b-checkup-addons__cards--cols2" role="radiogroup" aria-label="Женский или мужской модуль">
			<div
				v-for="id in genderAddons" :key="id" class="b-checkup-addons__card b-checkup-addons__card--photo" :class="{ 'b-checkup-addons__card--on': state.gender === id }"
				role="radio" :aria-checked="state.gender === id" tabindex="0"
				@click="toggleAddon(id, 'gender')" @keydown.enter.self.prevent="toggleAddon(id, 'gender')"
				@keydown.space.self.prevent="toggleAddon(id, 'gender')"
			>
				<span class="b-checkup-addons__photo"><img :src="image(id === 'female' ? 'woman-cutout' : 'man-cutout')" alt=""></span>
				<div class="b-checkup-addons__body">
					<span class="b-checkup-ui__radio"></span>
					<div><b>{{ addons[id].name }}</b><p>{{ addons[id].short }}</p></div>
					<div class="b-checkup-addons__foot">
						<span class="b-checkup-addons__price">{{ price(id) }}</span>
						<button type="button" class="b-checkup-ui__link b-checkup-ui__link--dotted" :aria-label="'Состав: ' + count(id)" @click.stop="openAddon(id)">{{ count(id) }}</button>
					</div>
				</div>
			</div>
		</div>
	</section>
	<section class="b-checkup-addons__section">
		<div class="b-checkup-addons__section-head"><h3>Тематические модули</h3><span>Необязательно, можно выбрать оба</span></div>
		<div class="b-checkup-addons__cards b-checkup-addons__cards--cols2">
			<div
				v-for="id in themeAddons" :key="id" class="b-checkup-addons__card" :class="{ 'b-checkup-addons__card--on': state.themes.has(id) }"
				role="switch" :aria-checked="state.themes.has(id)" tabindex="0"
				@click="toggleAddon(id, 'theme')" @keydown.enter.self.prevent="toggleAddon(id, 'theme')"
				@keydown.space.self.prevent="toggleAddon(id, 'theme')"
			>
				<span class="b-checkup-addons__switch"></span>
				<div><b>{{ addons[id].name }}</b><p>{{ addons[id].short }}</p></div>
				<div class="b-checkup-addons__foot">
					<span class="b-checkup-addons__price">{{ price(id) }}</span>
					<button type="button" class="b-checkup-ui__link b-checkup-ui__link--dotted" :aria-label="'Состав: ' + count(id)" @click.stop="openAddon(id)">{{ count(id) }}</button>
				</div>
			</div>
		</div>
	</section>
	<div class="b-checkup-ui__nav" :class="{ 'b-checkup-ui__nav--docked': desktop }">
		<button type="button" class="b-checkup-ui__btn b-checkup-ui__btn--ghost" @click="go(1)"><CheckupIcon name="back" />Назад</button>
		<button type="button" class="b-checkup-ui__btn b-checkup-ui__btn--dark b-checkup-ui__btn--lg" @click="go(3)">{{ picked ? 'Дальше' : 'Без дополнений' }} <CheckupIcon name="arrow" /></button>
	</div>
</template>
