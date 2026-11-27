<script setup>
import { computed, nextTick, provide, ref, watch } from 'vue';
import Addons from './Addons.vue';
import CheckupDialog from './CheckupDialog.vue';
import CheckupIcon from './CheckupIcon.vue';
import Checkout from './Checkout.vue';
import CorporateForm from './CorporateForm.vue';
import OrderSummary from './OrderSummary.vue';
import Programs from './Programs.vue';
import Result from './Result.vue';
import { checkupKey, createCheckup } from './useCheckup';
import microscope from '../../../img/checkup/lv-microscope.webp';
import monitor from '../../../img/checkup/lv-monitor.webp';
import stethoscope from '../../../img/checkup/lv-stethoscope.webp';
import stethoscopeBanner from '../../../img/checkup/lv-stethoscope-banner.webp';
import woman from '../../../img/checkup/woman-cutout.webp';
import man from '../../../img/checkup/man-cutout.webp';

const props = defineProps({ config: { type: Object, required: true } });
const images = {
	'lv-microscope': microscope, 'lv-monitor': monitor, 'lv-stethoscope': stethoscope,
	'lv-stethoscope-banner': stethoscopeBanner, 'woman-cutout': woman, 'man-cutout': man,
};
const root = ref(null), stage = ref(null), heading = ref(null), stepper = ref(null);
const flow = createCheckup(props.config, { root, stage, heading });
provide(checkupKey, { ...flow, image: name => images[name] });
const { state, catalog, catalogError, loadCatalog, dialog, closeDialog, mobileOpen, pointer, openCompare, toastMessage } = flow;
const views = [Programs, Addons, Checkout, Result];
const steps = ['Программа', 'Дополнения', 'Заказ', 'Оплата'];
const headings = {
	2: ['Хотите дополнить программу?', 'Показаны дополнения только к выбранной программе: в них нет услуг, которые уже в неё входят.'],
	3: ['Оформление заказа', 'Проверьте состав, укажите, для кого чек-ап, и оплатите онлайн.'],
	4: ['Статус заказа', 'После оплаты администратор согласует дату визита.'],
};
const ready = computed(() => state.step === 4 || catalog.value);
watch(() => state.step, async () => {
	await nextTick();
	const nav = stepper.value;
	const current = nav?.querySelector('.b-checkup__step--current');
	if (current && nav.scrollWidth > nav.clientWidth) nav.scrollLeft = current.offsetLeft - (nav.clientWidth - current.offsetWidth) / 2;
});

function escape() {
	if (dialog.value) closeDialog();
	else mobileOpen.value = false;
}
</script>

<template>
	<div id="checkup-root" ref="root" class="b-checkup" :class="{ 'b-checkup--step1': state.step === 1, ['b-checkup--lv-' + state.level]: state.level }"
		:data-input="pointer ? 'pointer' : 'keyboard'"
		@pointerdown.capture="pointer = true" @keydown.capture="pointer = false" @keydown.escape="escape">
		<div class="b-checkup__wrap">
			<header id="flowHead" class="b-checkup__head">
				<div class="b-checkup__heading" ref="heading">
					<template v-if="state.step === 1">
						<div><h1>Персональный чек-ап</h1><p>Обследование в Олимп Клиник МАРС — быстро и комфортно. Лабораторная и лучевая диагностика в одной клинике, которая работает 24/7.</p></div>
						<button v-if="catalog" type="button" class="b-checkup__compare b-checkup-ui__btn b-checkup-ui__btn--outline" @click="openCompare">Сравнить программы</button>
					</template>
					<template v-else><h2>{{ headings[state.step][0] }}</h2><p>{{ headings[state.step][1] }}</p></template>
				</div>
				<nav ref="stepper" class="b-checkup__stepper" aria-label="Шаги">
					<div v-for="(step, index) in steps" :key="step" class="b-checkup__step" :class="{ 'b-checkup__step--current': state.step === index + 1, 'b-checkup__step--done': state.step > index + 1 }"
						:aria-current="state.step === index + 1 ? 'step' : undefined">
						<b><CheckupIcon v-if="state.step > index + 1" name="check" :width="3" /><template v-else>{{ index + 1 }}</template></b><span>{{ step }}</span>
					</div>
				</nav>
			</header>
			<div class="b-checkup__grid" :class="{ 'b-checkup__grid--solo': state.step === 1 || (state.step === 4 && !config.demo) }">
				<div ref="stage" class="b-checkup__stage" aria-live="polite">
					<div v-if="ready" :key="state.step" class="b-checkup__view">
						<component :is="views[state.step - 1]" />
					</div>
					<div v-else-if="catalogError" class="b-checkup-ui__feedback" role="alert">
						<p>Не удалось загрузить программы чек-апа.</p>
						<button type="button" class="b-checkup-ui__btn b-checkup-ui__btn--outline" @click="loadCatalog">Попробовать ещё раз</button>
					</div>
					<p v-else role="status">Загружаем программы чек-апа…</p>
				</div>
				<OrderSummary :stage="stage" />
			</div>
			<CorporateForm />
		</div>
		<div id="checkup-overlays"></div>
		<div class="b-checkup__toast" :class="{ 'b-checkup__toast--show': toastMessage }" role="status"><i><CheckupIcon name="check" :width="3" /></i><span>{{ toastMessage }}</span></div>
		<CheckupDialog />
	</div>
</template>

<style lang="scss" src="./checkup.scss"></style>
