<script setup>
import CheckupIcon from './CheckupIcon.vue';
import { formatPrice, programGenitives, programIllustrations, programs, serviceCount } from './catalog';
import { useCheckup } from './useCheckup';

const { state, catalog, openProgram, pickProgram, image } = useCheckup();
const starterHighlights = [
	'Терапевт: первичный и повторный приём',
	'Стоматолог и офтальмолог',
	'ЭКГ, УЗИ брюшной полости и почек',
	'Рентгенография лёгких',
];
function highlights(id) {
	if (id === 'start') return starterHighlights;
	const previous = id === 'optimal' ? 'start' : 'optimal';
	const existing = new Set(catalog.value.programs[previous].map(item => item[0]));
	return catalog.value.programs[id].filter(item => !existing.has(item[0]))
		.sort((a, b) => 'cil'.indexOf(a[1]) - 'cil'.indexOf(b[1])).map(item => item[0]);
}
</script>

<template>
	<div class="b-checkup-programs__cards" role="radiogroup" aria-label="Основная программа">
		<article
			v-for="(program, index) in programs" :key="program.id" class="b-checkup-programs__card"
			:class="['b-checkup-programs__card--lv-' + program.id, { 'b-checkup-programs__card--selected': state.level === program.id }]"
			role="radio" tabindex="0" :aria-checked="state.level === program.id"
			:aria-label="'Программа «' + program.name + '», ' + formatPrice(catalog.prices.base[program.id])"
			@click="pickProgram(program.id)" @keydown.enter.self.prevent="pickProgram(program.id)"
			@keydown.space.self.prevent="pickProgram(program.id)"
		>
			<img class="b-checkup-programs__icon" :src="image('lv-' + programIllustrations[program.id])" alt="" aria-hidden="true">
			<div class="b-checkup-programs__top"><h3>{{ program.name }}</h3><p class="b-checkup-programs__desc">{{ program.desc }}</p></div>
			<div class="b-checkup-ui__price">
				<span :class="{ 'b-checkup-programs__unavailable': catalog.prices.base[program.id] == null }">{{ formatPrice(catalog.prices.base[program.id]) }}</span>
				<small>{{ serviceCount(catalog.programs[program.id].length) }}</small>
				<span v-if="catalog.fullPrices.base[program.id] != null && catalog.prices.base[program.id] != null && catalog.discountPercent" class="b-checkup-programs__was">
					<s>{{ formatPrice(catalog.fullPrices.base[program.id]) }}</s><i>−{{ catalog.discountPercent }}%</i>
				</span>
			</div>
			<ul class="b-checkup-programs__list">
				<li v-if="index > 0" class="b-checkup-programs__list-more">Всё из {{ programGenitives[programs[index - 1].id] }}, плюс:</li>
				<li v-for="title in highlights(program.id).slice(0, 4)" :key="title">{{ title }}</li>
				<li v-if="highlights(program.id).length > 4" class="b-checkup-programs__list-more">и ещё {{ serviceCount(highlights(program.id).length - 4) }}</li>
			</ul>
			<div class="b-checkup-programs__foot">
				<button type="button" class="b-checkup-programs__more" @click.stop="openProgram(program.id)">Что входит <CheckupIcon name="arrow" /></button>
				<span class="b-checkup-programs__pick" aria-hidden="true">
					<template v-if="state.level === program.id"><CheckupIcon name="check" :width="3" />Выбрано</template>
					<template v-else>Выбрать</template>
				</span>
			</div>
		</article>
	</div>
	<section class="b-checkup-programs__contact" aria-labelledby="checkupContactTitle">
	  <div>
	    <h2 id="checkupContactTitle">Если вам нужна помощь с подбором программы или у вас возник любой другой вопрос, пожалуйста, свяжитесь с менеджером.</h2>
	  </div>
	  <div class="b-checkup-programs__contact-links">
	    <div class="b-checkup-programs__phone"><span>Позвоните нам</span><a href="tel:+74952555003">+7 495 255-50-03</a></div>
	    <a href="https://wa.me/74952555003" target="_blank" rel="noopener noreferrer"><span class="b-checkup-programs__messenger b-checkup-programs__messenger--whatsapp" aria-hidden="true"></span>WhatsApp</a>
	    <a href="https://t.me/+79686363868/" target="_blank" rel="noopener noreferrer"><svg class="b-checkup-programs__messenger" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11.795 16.906L9.73 18.915C9.372 19.263 8.773 19.109 8.628 18.631L7.252 14.101"/><path d="M14.104 10.927C14.104 10.927 11.515 13.263 10.187 14.462C9.79 14.82 9.823 15.45 10.253 15.767L15.631 19.74C16.16 20.131 16.916 19.844 17.053 19.2L19.694 6.753C19.822 6.151 19.231 5.648 18.657 5.869L3.142 11.853C2.685 12.029 2.707 12.682 3.174 12.828L7.251 14.1"/></svg>Telegram</a>
	  </div>
	</section>
</template>
