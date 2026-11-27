<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import CheckupIcon from './CheckupIcon.vue';
import { placeInk, startPrinter } from './animations';
import { formatPrice, serviceCount } from './catalog';
import { money, orderPayload } from './order';
import { useCheckup } from './useCheckup';

const { config, state, order, orderError, payStatus, demoStatus, isGift, lines, amounts, catalog, startOver, retryPayment, refreshStatus, openDialog } = useCheckup();
const segment = ref(null);
const paper = ref(null), feed = ref(null), housing = ref(null), status = ref(null);
const orderNumber = computed(() => order.value?.number || order.value?.id);
const gift = computed(() => config.demo ? isGift.value : order.value?.purchase_mode === 'gift');
const email = computed(() => (config.demo ? state.form.email : order.value?.receipt_email_hint) || 'вашу почту');
const receipt = computed(() => {
	if (payStatus.value !== 'paid') return null;
	if (config.demo) return {
		lines: lines.value.map(line => ({ title: line.title, price: line.price, count: line.items.length })),
		full: amounts.value.full,
		total: amounts.value.total,
		discount: catalog.value.discountPercent,
		date: new Date(),
	};
	const snapshot = order.value?.receipt;
	if (!Array.isArray(snapshot?.lines) || !Number.isSafeInteger(snapshot.total_minor)) return null;
	const date = new Date(snapshot.paid_at);
	return {
		lines: snapshot.lines.map(line => ({ title: line.title, price: line.price_minor / 100, count: line.service_count })),
		full: Number.isSafeInteger(snapshot.full_total_minor) ? snapshot.full_total_minor / 100 : null,
		total: snapshot.total_minor / 100,
		discount: snapshot.discount_percent,
		date: Number.isFinite(date.getTime()) ? date : null,
	};
});
const barWidths = Array.from({ length: 38 }, (_, index) => [1, 2, 1, 3, 1, 2][index % 6]);
const statuses = [
	{ id: 'paid', label: 'Оплачен' },
	{ id: 'pending', label: 'Проверяем' },
	{ id: 'failed', label: 'Не прошла' },
];
let cancelPrinter;

function print() {
	cancelPrinter?.();
	cancelPrinter = startPrinter({ paper: paper.value, feed: feed.value, housing: housing.value, status: status.value });
}

function updateSegment() {
	placeInk(segment.value);
}

function showMail() {
	openDialog({
		type: 'mail', title: 'Письмо администраторам', subtitle: 'Демо: так заказ увидят в клинике',
		payload: orderPayload(state, catalog.value, amounts.value.total),
	});
}

watch([payStatus, receipt], async () => {
	cancelPrinter?.();
	await nextTick();
	updateSegment();
	if (receipt.value) print();
});

onMounted(() => {
	updateSegment();
	window.addEventListener('resize', updateSegment);
	document.fonts?.ready.then(updateSegment);
	if (receipt.value) print();
});
onBeforeUnmount(() => {
	cancelPrinter?.();
	window.removeEventListener('resize', updateSegment);
});
</script>

<template>
	<div v-if="config.demo" class="b-checkup-result__demo">
		Демо статуса:
		<div id="paySeg" ref="segment" class="b-checkup-result__seg" role="tablist" aria-label="Демонстрационные статусы оплаты">
			<button v-for="tab in statuses" :key="tab.id" type="button" role="tab" :aria-selected="demoStatus === tab.id" @click="demoStatus = tab.id">{{ tab.label }}</button>
			<div class="b-checkup-result__seg-ink" aria-hidden="true"><span v-for="tab in statuses" :key="tab.id">{{ tab.label }}</span></div>
		</div>
	</div>
	<div class="b-checkup-result__body">
		<div>
			<template v-if="payStatus === 'paid'">
				<span class="b-checkup-result__status b-checkup-result__status--ok"><CheckupIcon class="b-checkup-result__draw" name="check" :width="3" />Оплачено</span>
				<h2 v-if="gift" class="b-checkup-result__title">Подарочный чек-ап оплачен. Заказ <span class="b-checkup-result__nowrap">№{{ orderNumber }}</span></h2>
				<h2 v-else class="b-checkup-result__title">Заказ <span class="b-checkup-result__nowrap">№{{ orderNumber }}</span> оплачен</h2>
				<p v-if="config.demo" class="b-checkup-result__lead">Спасибо! Это демонстрация подтверждённого заказа и письма администраторам.</p>
				<p v-else class="b-checkup-result__lead">Спасибо! Оплата заказа подтверждена.</p>
				<ol class="b-checkup-result__steps">
					<li><b>1</b><span>{{ gift ? 'Администратор позвонит получателю подарка в течение рабочего дня и согласует дату и время обследования.' : 'Администратор позвонит в течение рабочего дня и согласует дату и время обследования.' }}</span></li>
					<li><b>2</b><span>{{ gift ? 'Получателю пришлём памятку о подготовке к обследованию.' : 'Накануне пришлём памятку о подготовке: натощак, без кофе, с собой паспорт.' }}</span></li>
					<li><b>3</b><span>Чек об оплате придёт на {{ email }}.</span></li>
				</ol>
				<div class="b-checkup-ui__nav b-checkup-ui__nav--start">
					<button type="button" class="b-checkup-ui__btn" @click="startOver">К выбору программы</button>
					<button v-if="config.demo" type="button" class="b-checkup-ui__btn b-checkup-ui__btn--ghost" @click="showMail">Письмо администраторам · демо <CheckupIcon name="arrow" /></button>
				</div>
			</template>
			<template v-else-if="payStatus === 'pending'">
				<div class="b-checkup-result__loader"><i></i><i></i></div><span class="b-checkup-result__status b-checkup-result__status--wait">Подтверждение ожидается</span>
				<h2 class="b-checkup-result__title">Проверяем статус оплаты</h2>
				<p class="b-checkup-result__lead">Пожалуйста, не оплачивайте заказ повторно. Страница обновится после подтверждения платежа.</p>
				<button v-if="!config.demo && order" type="button" class="b-checkup-ui__btn b-checkup-ui__btn--ghost" @click="refreshStatus()">Проверить статус</button>
			</template>
			<template v-else>
				<span class="b-checkup-result__status b-checkup-result__status--bad"><CheckupIcon name="alert" />Оплата не завершена</span>
				<h2 class="b-checkup-result__title">Платёж не прошёл</h2>
				<p class="b-checkup-result__lead">Выбранная программа сохранена, вы можете повторить попытку.</p>
				<div class="b-checkup-ui__nav b-checkup-ui__nav--start">
					<button type="button" class="b-checkup-ui__btn b-checkup-ui__btn--dark b-checkup-ui__btn--lg" :disabled="state.phase !== 'idle'" @click="retryPayment">Повторить оплату <CheckupIcon name="arrow" /></button>
					<button type="button" class="b-checkup-ui__btn" :disabled="state.phase !== 'idle'" @click="startOver">Изменить выбор</button>
				</div>
			</template>
			<p v-if="orderError" class="b-checkup-ui__feedback" role="alert">{{ orderError }}</p>
		</div>
		<div v-if="receipt">
			<div class="b-checkup-result__printer">
				<div ref="housing" class="b-checkup-result__housing"><b>ЧЕК-АП</b><span><i></i><em ref="status" class="b-checkup-result__housing-status">Печать…</em></span></div>
				<div ref="feed" class="b-checkup-result__feed">
					<div ref="paper" class="b-checkup-result__paper">
						<div class="b-checkup-result__center b-checkup-result__accent">ЧЕК-АП</div><div class="b-checkup-result__center b-checkup-result__dim">заказ {{ orderNumber }}</div><div v-if="receipt.date" class="b-checkup-result__center b-checkup-result__dim">{{ receipt.date.toLocaleString('ru-RU') }}</div>
						<div class="b-checkup-result__dim">--------------------------------</div>
						<template v-for="(line, index) in receipt.lines" :key="index">
							<div class="b-checkup-result__row"><span>{{ line.title.replace('Чек-ап ', '') }}</span><span>{{ formatPrice(line.price).replace(/\s₽$/, '') }}</span></div>
							<div v-if="line.count != null" class="b-checkup-result__dim">  {{ serviceCount(line.count) }}</div>
						</template>
						<div class="b-checkup-result__dim">--------------------------------</div>
						<template v-if="receipt.full != null && receipt.full > receipt.total">
							<div class="b-checkup-result__row b-checkup-result__dim"><span>Без скидки</span><span>{{ formatPrice(receipt.full) }}</span></div>
							<div class="b-checkup-result__row b-checkup-result__dim"><span>Скидка<span v-if="receipt.discount != null"> {{ receipt.discount }}%</span></span><span>−{{ formatPrice(money([receipt.full, -receipt.total])) }}</span></div>
						</template>
						<div class="b-checkup-result__row b-checkup-result__total"><span>ИТОГО</span><span>{{ formatPrice(receipt.total) }}</span></div>
						<div class="b-checkup-result__row b-checkup-result__dim"><span>Оплата</span><span>онлайн</span></div>
						<div v-if="gift" class="b-checkup-result__center b-checkup-result__accent b-checkup-result__center--gift">★ В ПОДАРОК ★</div>
						<div class="b-checkup-result__barcode"><i v-for="(width, index) in barWidths" :key="index" :style="{ width: width + 'px' }"></i></div>
						<div class="b-checkup-result__center b-checkup-result__dim">дату визита согласует</div><div class="b-checkup-result__center b-checkup-result__dim">администратор</div>
					</div>
				</div>
			</div>
			<button type="button" class="b-checkup-ui__btn b-checkup-ui__btn--ghost b-checkup-result__reprint" @click="print">Напечатать ещё раз</button>
		</div>
	</div>
</template>
