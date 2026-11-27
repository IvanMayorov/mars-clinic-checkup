<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import CheckupIcon from './CheckupIcon.vue';
import { animate, animateFlow, ease, roll as vRoll } from './animations';
import { formatPrice, serviceCount } from './catalog';
import { money } from './order';
import { useCheckup } from './useCheckup';

const { state, catalog, lines, amounts, desktop, picked, isGift, mobileOpen, go } = useCheckup();
const props = defineProps({ stage: { type: Object, default: null } });
const aside = ref(null);
const itemCount = ref(null);
const showMobile = computed(() => state.step >= 2 && state.step <= 3 && lines.value.length > 0);
const showDiscount = computed(() => lines.value.length && catalog.value?.discountPercent
	&& amounts.value.total != null && amounts.value.full != null && amounts.value.full > amounts.value.total);
const busy = computed(() => state.phase !== 'idle');

function fit() {
	if (aside.value) aside.value.style.top = Math.min(20, window.innerHeight - aside.value.offsetHeight - 20) + 'px';
}

watch(() => lines.value.length, () => {
	const counter = itemCount.value;
	if (counter?.offsetParent) animate(counter,
		[{ opacity: 0, transform: 'translateY(4px)' }, { opacity: 1, transform: 'none' }], { duration: 320, easing: ease });
}, { flush: 'post' });

function enter(element, done) {
	animateFlow(element, true, done);
}

function leave(element, done) {
	animateFlow(element, false, done);
}

function dockEnter(element, done) {
	const delay = element.dataset.checkupNext ? 90 : 40;
	const effect = animate(element, [{ opacity: 0, transform: 'scale(.96)' }, { opacity: 1, transform: 'none' }],
		{ duration: 380, delay, easing: ease, fill: 'backwards' });
	if (effect) effect.onfinish = effect.oncancel = done;
	else done();
}

function dockLeave(element, done) {
	const effect = animate(element, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-6px)' }],
		{ duration: 200, easing: 'ease-in' });
	if (effect) effect.onfinish = effect.oncancel = done;
	else done();
}

function mobileAction(action) {
	mobileOpen.value = false;
	if (action === 'addons') props.stage?.querySelector('.b-checkup-addons__section')?.scrollIntoView({ block: 'start', behavior: 'smooth' });
	else if (action === 'pay') {
		const button = props.stage?.querySelector('#payBtn');
		button?.scrollIntoView({ block: 'center', behavior: 'smooth' });
		button?.click();
	} else go(action);
}

let observer;
onMounted(() => {
	if (!aside.value) return;
	observer = new ResizeObserver(fit);
	observer.observe(aside.value);
	window.addEventListener('resize', fit);
	fit();
});
onUnmounted(() => {
	observer?.disconnect();
	window.removeEventListener('resize', fit);
});
</script>

<template>
	<aside class="b-checkup-summary__aside" aria-label="Ваш заказ">
		<div ref="aside" class="b-checkup-summary__aside-inner">
			<div class="b-checkup-summary__island">
				<h4><span>Ваш заказ</span><span ref="itemCount">{{ lines.length ? lines.length + ' поз.' : '' }}</span></h4>
				<TransitionGroup tag="div" class="b-checkup-summary__lines" :css="false" @enter="enter" @leave="leave">
					<div v-for="line in lines" :key="line.id" class="b-checkup-summary__line">
						<div>{{ line.title }}<small>{{ line.sub }} · {{ serviceCount(line.items.length) }}</small></div>
						<span class="b-checkup-ui__mono">{{ line.price == null ? '—' : formatPrice(line.price) }}</span>
					</div>
				</TransitionGroup>
				<div class="b-checkup-summary__total"><span>Итого</span><span v-roll="amounts.total" class="b-checkup-summary__roll"></span></div>
				<div class="b-checkup-summary__save">
					<template v-if="showDiscount"><s>{{ formatPrice(amounts.full) }}</s><span>−{{ catalog.discountPercent }}%, экономия {{ formatPrice(money([amounts.full, -amounts.total])) }}</span></template>
				</div>
				<div class="b-checkup-summary__note">Оплата не бронирует время. Дату визита администратор согласует с вами после оплаты.</div>
				<Transition :css="false" @enter="enter" @leave="leave">
					<div v-if="isGift && state.step === 3" class="b-checkup-summary__gift">
						<b>Получатель подарка</b><span :class="{ 'b-checkup-summary__empty': !state.gift.name.trim() }">{{ state.gift.name.trim() || 'ФИО не указано' }}</span><br>
						<span :class="{ 'b-checkup-summary__empty': !state.gift.phone }">{{ state.gift.phone || 'Телефон не указан' }}</span>
					</div>
				</Transition>
				<div class="b-checkup-summary__spacer"></div>
				<div id="asideActions" class="b-checkup-summary__actions">
					<TransitionGroup :css="false" @enter="dockEnter" @leave="dockLeave">
						<button v-if="desktop && state.step === 2" key="next" type="button" class="b-checkup-ui__btn b-checkup-ui__btn--dark b-checkup-ui__btn--lg" data-checkup-next="true" @click="go(3)">{{ picked ? 'Дальше' : 'Без дополнений' }} <CheckupIcon name="arrow" /></button>
						<button v-if="desktop && state.step >= 2 && state.step <= 3" key="back" type="button" class="b-checkup-summary__back" :disabled="busy" @click="go(state.step - 1)"><CheckupIcon name="back" />Назад</button>
					</TransitionGroup>
				</div>
			</div>
		</div>
	</aside>
	<Teleport defer to="#checkup-overlays">
		<div class="b-checkup-summary__bar" :class="{ 'b-checkup-summary__bar--show': showMobile, 'b-checkup-summary__bar--open': mobileOpen }" :inert="!showMobile">
			<div class="b-checkup-summary__bar-inner">
				<button type="button" class="b-checkup-summary__bar-head" :aria-expanded="mobileOpen" aria-controls="checkup-mobile-detail" @click="mobileOpen = !mobileOpen">
					<span class="b-checkup-summary__bar-title"><span class="b-checkup-summary__badge">{{ lines.length }}</span>Ваш заказ</span>
					<span class="b-checkup-summary__bar-total"><span v-roll="amounts.total" class="b-checkup-summary__roll"></span><CheckupIcon name="chev" /></span>
				</button>
				<div id="checkup-mobile-detail" class="b-checkup-summary__bar-body" :inert="!mobileOpen"><div>
					<TransitionGroup tag="div" class="b-checkup-summary__lines" :css="false" @enter="enter" @leave="leave">
						<div v-for="line in lines" :key="line.id" class="b-checkup-summary__line">
							<div>{{ line.title }}<small>{{ line.sub }} · {{ serviceCount(line.items.length) }}</small></div>
							<span class="b-checkup-ui__mono">{{ line.price == null ? '—' : formatPrice(line.price) }}</span>
						</div>
					</TransitionGroup>
					<div class="b-checkup-summary__bar-actions">
						<template v-if="state.step === 2">
							<button type="button" class="b-checkup-ui__btn b-checkup-ui__btn--light" @click="mobileAction('addons')">Дополнения</button>
							<button type="button" class="b-checkup-ui__btn b-checkup-ui__btn--dark" @click="mobileAction(3)">К оформлению <CheckupIcon name="arrow" /></button>
						</template>
						<template v-else-if="state.step === 3">
							<button type="button" class="b-checkup-ui__btn b-checkup-ui__btn--dark" :disabled="busy || amounts.total == null" @click="mobileAction('pay')">Оплатить <CheckupIcon name="arrow" /></button>
							<button type="button" class="b-checkup-summary__back" :disabled="busy" @click="mobileAction(2)"><CheckupIcon name="back" />Назад</button>
						</template>
					</div>
				</div></div>
			</div>
		</div>
	</Teleport>
</template>
