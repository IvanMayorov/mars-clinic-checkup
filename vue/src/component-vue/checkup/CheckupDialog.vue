<script setup>
import { computed, ref } from 'vue';
import CheckupIcon from './CheckupIcon.vue';
import { formatPrice, groupServices, programs, serviceGroups, serviceCount } from './catalog';
import { useCheckup } from './useCheckup';

const { dialog, closeDialog, catalog, lines, order, amounts } = useCheckup();
const diffOnly = ref(false);
const groups = computed(() => groupServices(dialog.value?.items || []));
const comparison = computed(() => Object.entries(serviceGroups).map(([id, title]) => {
	const names = new Set(programs.flatMap(program => catalog.value?.programs[program.id]
		.filter(item => item[1] === id).map(item => item[0]) || []));
	const rows = Array.from(names, name => ({
		name,
		cells: programs.map(program => catalog.value.programs[program.id].some(item => item[0] === name && item[1] === id)),
	}));
	return { id, title, rows: diffOnly.value ? rows.filter(row => !row.cells.every(Boolean)) : rows };
}).filter(group => group.rows.length));

function trapTab(event) {
	const controls = Array.from(event.currentTarget.querySelectorAll('button, a[href], input, summary'))
		.filter(element => !element.disabled && element.offsetParent);
	const first = controls[0], last = controls.at(-1);
	if (!first) return;
	if (event.shiftKey && document.activeElement === first) {
		event.preventDefault();
		last.focus();
	} else if (!event.shiftKey && document.activeElement === last) {
		event.preventDefault();
		first.focus();
	}
}
</script>

<template>
	<div class="b-checkup-dialog__backdrop" :class="{ 'b-checkup-dialog__backdrop--show': dialog }" aria-hidden="true" @click="closeDialog()"></div>
	<aside class="b-checkup-dialog__sheet" :class="{ 'b-checkup-dialog__sheet--show': dialog, 'b-checkup-dialog__sheet--wide': dialog && dialog.type !== 'services' }"
		role="dialog" aria-modal="true" aria-labelledby="sheetTitle" :aria-hidden="!dialog" :inert="!dialog"
		@keydown.tab="trapTab">
		<div class="b-checkup-dialog__head">
			<div><h3 id="sheetTitle">{{ dialog?.title }}</h3><p>{{ dialog?.subtitle }}</p></div>
			<button type="button" id="sheetX" class="b-checkup-dialog__close" aria-label="Закрыть" @click="closeDialog()">
				<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>
			</button>
		</div>
		<div class="b-checkup-dialog__body" v-if="dialog">
			<template v-if="dialog.type === 'services'">
				<div v-for="group in groups" :key="group.id" class="b-checkup-dialog__group">
					<h5>{{ group.name }} · {{ group.items.length }}</h5>
					<ul><li v-for="(item, index) in group.items" :key="index">{{ item[0] }}</li></ul>
				</div>
			</template>
			<template v-else-if="dialog.type === 'compare'">
				<label class="b-checkup-dialog__toggle"><input v-model="diffOnly" type="checkbox"> Показать только различия</label>
				<div class="b-checkup-dialog__table-wrap b-checkup-dialog__table">
					<table>
						<thead><tr><th>Услуга</th><th v-for="program in programs" :key="program.id">{{ program.name }}</th></tr></thead>
						<tbody>
							<template v-for="group in comparison" :key="group.id">
								<tr><td class="b-checkup-dialog__group-cell" colspan="4">{{ group.title }}</td></tr>
								<tr v-for="row in group.rows" :key="row.name">
									<td>{{ row.name }}</td>
									<td v-for="(has, index) in row.cells" :key="index" :class="has ? 'b-checkup-dialog__yes' : 'b-checkup-dialog__no'" :aria-label="has ? 'Входит' : 'Не входит'">
										<CheckupIcon v-if="has" name="check" :width="2.5" /><template v-else>—</template>
									</td>
								</tr>
							</template>
						</tbody>
					</table>
				</div>
			</template>
			<div v-else-if="dialog.type === 'corporate'" class="b-checkup-dialog__mail">
				<div v-for="field in dialog.fields" :key="field.label" class="b-checkup-dialog__mail-block">
					<h5>{{ field.label }}</h5><p class="b-checkup-dialog__mail-value">{{ field.value }}</p>
				</div>
				<p class="b-checkup-dialog__mail-note">Отправка в клинику в режиме предпросмотра отключена.</p>
			</div>
			<div v-else-if="dialog.type === 'mail'" class="b-checkup-dialog__mail">
				<div class="b-checkup-dialog__mail-subject"><span>Тема письма</span><b>Оплачен чек-ап{{ dialog.payload.gift ? ' В ПОДАРОК' : '' }} — заказ №{{ order?.number }} — {{ formatPrice(amounts.total) }}</b></div>
				<div class="b-checkup-dialog__mail-block"><h5>Заказ</h5>№{{ order?.number }} · {{ new Date().toLocaleString('ru-RU') }} <span v-if="dialog.payload.gift" class="b-checkup-dialog__mail-tag">Покупка в подарок</span></div>
				<div class="b-checkup-dialog__mail-block"><h5>Покупатель</h5>{{ dialog.payload.buyer.name }}<br>{{ dialog.payload.buyer.phone }}<br>{{ dialog.payload.buyer.email }}</div>
				<div v-if="dialog.payload.gift" class="b-checkup-dialog__mail-block b-checkup-dialog__mail-block--gift">
					<h5>Получатель подарка</h5><b>{{ dialog.payload.gift.recipient_full_name }}</b><br>{{ dialog.payload.gift.recipient_phone }}
					<p>Позвонить получателю подарка для согласования даты и времени обследования. Чек об оплате направить покупателю.</p>
				</div>
				<div v-if="dialog.payload.gift?.sender_name || dialog.payload.gift?.message" class="b-checkup-dialog__mail-block">
					<h5>Подпись и поздравление</h5><template v-if="dialog.payload.gift.sender_name">От кого: {{ dialog.payload.gift.sender_name }}<br></template>{{ dialog.payload.gift.message }}
				</div>
				<div class="b-checkup-dialog__mail-block">
					<h5>Состав заказа</h5>
					<template v-for="line in lines" :key="line.id">
						<div class="b-checkup-dialog__mail-row"><span>{{ line.title }} <span class="b-checkup-dialog__mail-sub">· {{ line.sub }} · {{ serviceCount(line.items.length) }}</span></span><b class="b-checkup-ui__mono">{{ formatPrice(line.price) }}</b></div>
						<div class="b-checkup-dialog__mail-codes">{{ line.items.map(item => item[2]).join(', ') }}</div>
					</template>
					<div class="b-checkup-dialog__mail-row b-checkup-dialog__mail-row--spaced"><span>Без скидки · скидка {{ catalog.discountPercent }}%</span><span class="b-checkup-ui__mono">{{ formatPrice(amounts.full) }}</span></div>
					<div class="b-checkup-dialog__mail-row"><b>Итого к оплате</b><b class="b-checkup-ui__mono">{{ formatPrice(amounts.total) }}</b></div>
					<details><summary>Полный сохранённый состав</summary>
						<div v-for="line in lines" :key="line.id" class="b-checkup-dialog__group"><h5>{{ line.title }}</h5>
							<ul><li v-for="(item, index) in line.items" :key="index">{{ item[0] }}</li></ul>
						</div>
					</details>
				</div>
				<p class="b-checkup-dialog__mail-note">Демонстрация письма после подтверждения оплаты. Письмо отправляет сервер.</p>
				<details><summary>Данные заказа для разработчика (JSON)</summary><pre>{{ JSON.stringify(dialog.payload, null, 2) }}</pre></details>
			</div>
		</div>
	</aside>
</template>
