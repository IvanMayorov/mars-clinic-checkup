<script setup>
import { computed } from 'vue';
import CheckupIcon from './CheckupIcon.vue';
import { formatPrice, serviceCount } from './catalog';
import { giftMessageLimit, normalizedName, phoneMask } from './order';
import { useCheckup } from './useCheckup';

const { state, config, isGift, lines, amounts, desktop, go, setMode, openServices, formErrors, orderError, submitOrder } = useCheckup();
const busy = computed(() => state.phase !== 'idle');
const missing = computed(() => amounts.value.total == null);
const label = computed(() => {
	if (state.phase === 'busy') return 'Переходим к оплате…';
	if (state.phase === 'done') return 'Оплачено';
	return missing.value ? 'Стоимость уточнит администратор' : 'Оплатить ' + formatPrice(amounts.value.total);
});
const buyerFields = [
	{ key: 'name', label: 'Имя', autocomplete: 'name', placeholder: 'Анна', max: 150 },
	{ key: 'phone', label: 'Телефон', autocomplete: 'tel', type: 'tel', placeholder: '+7 (900) 000-00-00', max: 23 },
	{ key: 'email', label: 'Email', autocomplete: 'email', type: 'email', placeholder: 'anna@mail.ru', max: 254 },
];

function setPhone(event, target, error) {
	event.target.value = target.phone = phoneMask(event.target.value);
	delete state.errors[error];
}
</script>

<template>
	<div class="b-checkup-checkout__order">
		<div v-for="(line, index) in lines" :key="line.id" class="b-checkup-checkout__line" :class="{ 'b-checkup-checkout__line--main': index === 0 }">
			<div class="b-checkup-checkout__line-title">{{ line.title }}</div>
			<small>{{ line.sub }}</small><span class="b-checkup-ui__mono">{{ formatPrice(line.price) }}</span>
			<button type="button" class="b-checkup-ui__link b-checkup-ui__link--dotted" :aria-label="'Состав: ' + serviceCount(line.items.length)" @click="openServices(line.title, line.items, line.price, line.sub)">{{ serviceCount(line.items.length) }}</button>
		</div>
	</div>
	<div class="b-checkup-checkout__sum">
		<button type="button" class="b-checkup-ui__btn b-checkup-ui__btn--ghost b-checkup-checkout__edit" :disabled="busy" @click="go(1)">
			<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17.539 10.12L13.88 6.46"/><path fill-rule="evenodd" clip-rule="evenodd" d="M6.251 21.001H3V17.75C3 17.484 3.105 17.23 3.293 17.042L16.627 3.709C17.018 3.316 17.649 3.316 18.042 3.709L20.294 5.956C20.683 6.349 20.683 6.984 20.294 7.373L6.958 20.706C6.771 20.894 6.516 21.001 6.251 21.001V21.001Z"/></svg>Изменить выбор
		</button>
		<div class="b-checkup-ui__price"><span class="b-checkup-checkout__total-label">Итого</span>{{ formatPrice(amounts.total) }}</div>
	</div>
	<h3 class="b-checkup-checkout__title" id="modeH">Для кого оформляете чек-ап?</h3>
	<div class="b-checkup-checkout__modes" role="radiogroup" aria-labelledby="modeH">
		<button type="button" class="b-checkup-checkout__mode" :class="{ 'b-checkup-checkout__mode--on': !isGift }" role="radio" :aria-checked="!isGift" :disabled="busy" @click="setMode('self')">
			<span class="b-checkup-ui__radio" aria-hidden="true"></span><b>Для себя</b><small>Обследование пройдёте вы</small>
		</button>
		<button type="button" class="b-checkup-checkout__mode" :class="{ 'b-checkup-checkout__mode--on': isGift }" role="radio" :aria-checked="isGift" :disabled="busy" @click="setMode('gift')">
			<span class="b-checkup-ui__radio" aria-hidden="true"></span><b>В подарок</b><small>Оплачиваете вы, обследование пройдёт другой человек</small>
		</button>
	</div>
	<div class="b-checkup-checkout__collapse" :class="{ 'b-checkup-checkout__collapse--open': isGift }" :inert="!isGift">
		<div class="b-checkup-checkout__collapse-inner">
			<div class="b-checkup-checkout__gift">
				<h4>Кому дарим чек-ап?</h4>
				<p class="b-checkup-checkout__gift-lead">Укажите данные человека, которому дарите чек-ап. Они будут переданы администраторам клиники для оформления подарка и организации обследования.</p>
				<div class="b-checkup-ui__form">
					<label class="b-checkup-ui__field" :class="{ 'b-checkup-ui__field--error': state.errors.giftName }">
						<span>ФИО получателя <span class="b-checkup-ui__required" aria-hidden="true">*</span></span>
						<input v-model="state.gift.name" autocomplete="off" aria-required="true" maxlength="150" placeholder="Иванова Мария Петровна"
							:disabled="busy" :aria-invalid="!!state.errors.giftName" aria-describedby="g-name-error"
							@input="delete state.errors.giftName" @blur="state.gift.name = normalizedName(state.gift.name)">
						<span class="b-checkup-ui__hint">Укажите фамилию, имя и отчество, если есть</span>
						<span class="b-checkup-ui__error" id="g-name-error">{{ state.errors.giftName }}</span>
					</label>
					<label class="b-checkup-ui__field" :class="{ 'b-checkup-ui__field--error': state.errors.giftPhone }">
						<span>Телефон получателя <span class="b-checkup-ui__required" aria-hidden="true">*</span></span>
						<input :value="state.gift.phone" type="tel" autocomplete="off" inputmode="tel" aria-required="true" placeholder="+7 (900) 000-00-00"
							:disabled="busy" :aria-invalid="!!state.errors.giftPhone" aria-describedby="g-phone-error"
							@input="setPhone($event, state.gift, 'giftPhone')">
						<span class="b-checkup-ui__error" id="g-phone-error">{{ state.errors.giftPhone }}</span>
					</label>
					<label class="b-checkup-ui__field">
						<span>От кого <span class="b-checkup-ui__optional">· необязательно</span></span>
						<input v-model="state.gift.from" autocomplete="off" maxlength="80" placeholder="Например: от Анны и Сергея" :disabled="busy">
					</label>
					<label class="b-checkup-ui__field" :class="{ 'b-checkup-ui__field--error': state.errors.giftMessage }">
						<span>Поздравление <span class="b-checkup-ui__optional">· необязательно</span></span>
						<textarea v-model="state.gift.message" :maxlength="giftMessageLimit" rows="3" placeholder="Пара тёплых слов"
							:disabled="busy" :aria-invalid="!!state.errors.giftMessage" aria-describedby="g-message-error"
							@input="delete state.errors.giftMessage"></textarea>
						<span class="b-checkup-ui__counter">{{ state.gift.message.length }} / {{ giftMessageLimit }}</span>
						<span class="b-checkup-ui__error" id="g-message-error">{{ state.errors.giftMessage }}</span>
					</label>
				</div>
				<p class="b-checkup-checkout__gift-note"><CheckupIcon name="clock" /><span>После оплаты администратор позвонит получателю подарка по указанному телефону и согласует дату и время обследования.</span></p>
			</div>
		</div>
	</div>
	<h3 class="b-checkup-checkout__title" id="buyerH">{{ isGift ? 'Ваши контакты · покупатель' : 'Ваши контакты' }}</h3>
	<div class="b-checkup-checkout__collapse" :class="{ 'b-checkup-checkout__collapse--open': isGift }" :inert="!isGift">
		<div class="b-checkup-checkout__collapse-inner"><p class="b-checkup-checkout__subtitle">Чек об оплате придёт на ваш email. Для согласования визита администратор позвонит получателю подарка.</p></div>
	</div>
	<form class="b-checkup-ui__form" id="form" novalidate @submit.prevent="submitOrder">
		<label v-for="field in buyerFields" :key="field.key" class="b-checkup-ui__field" :class="{ 'b-checkup-ui__field--error': state.errors[field.key] }">
			{{ field.label }}
			<input :value="state.form[field.key]" :type="field.type || 'text'" :autocomplete="field.autocomplete"
				:maxlength="field.max" :placeholder="field.placeholder" :disabled="busy" :aria-invalid="!!state.errors[field.key]"
				:aria-describedby="'buyer-error-' + field.key"
				@input="field.key === 'phone' ? setPhone($event, state.form, 'phone') : (state.form[field.key] = $event.target.value, delete state.errors[field.key])">
			<span class="b-checkup-ui__error" :id="'buyer-error-' + field.key">{{ state.errors[field.key] }}</span>
		</label>
	</form>
	<div class="b-checkup-ui__consents">
		<label>
			<input v-model="state.form.c1" type="checkbox" :disabled="busy" :aria-invalid="!!state.errors.consent">
			<i class="b-checkup-ui__checkbox" aria-hidden="true"><CheckupIcon name="check" /></i>
			<span>Принимаю <template v-if="config.offerUrl"><a :href="config.offerUrl">условия покупки</a> и <a :href="config.offerUrl">публичную оферту</a></template><template v-else>условия покупки и публичную оферту</template></span>
		</label>
		<label>
			<input v-model="state.form.c2" type="checkbox" :disabled="busy" :aria-invalid="!!state.errors.consent">
			<i class="b-checkup-ui__checkbox" aria-hidden="true"><CheckupIcon name="check" /></i>
			<span>Согласен на обработку персональных данных<span v-if="isGift">, в том числе данных получателя подарка</span></span>
		</label>
		<span class="b-checkup-ui__error b-checkup-ui__error--consent" role="status">{{ state.errors.consent }}</span>
	</div>
	<div class="b-checkup-checkout__collapse" :class="{ 'b-checkup-checkout__collapse--open': isGift }" :inert="!isGift">
		<div class="b-checkup-checkout__collapse-inner"><div class="b-checkup-checkout__review">
			<span class="b-checkup-checkout__review-label">Получатель подарка</span>
			<span class="b-checkup-checkout__review-values">
				<span class="b-checkup-checkout__review-value" :class="{ 'b-checkup-checkout__review-value--missing': !state.gift.name.trim() }">{{ state.gift.name.trim() || 'ФИО не указано' }}</span>
				<span class="b-checkup-checkout__review-value" :class="{ 'b-checkup-checkout__review-value--missing': !state.gift.phone }">{{ state.gift.phone || 'телефон не указан' }}</span>
			</span>
		</div></div>
	</div>
	<div class="b-checkup-checkout__notice">Оплата не бронирует дату и время. После оплаты администратор позвонит<span v-if="isGift"> получателю подарка</span>, чтобы согласовать визит.</div>
	<p v-if="orderError" class="b-checkup-ui__feedback" role="alert">{{ orderError }}</p>
	<button id="payBtn" type="submit" form="form" class="b-checkup-ui__btn b-checkup-ui__btn--dark b-checkup-ui__btn--lg b-checkup-checkout__pay"
		:class="{ 'b-checkup-checkout__pay--locked': Object.keys(formErrors).length || missing, 'b-checkup-checkout__pay--busy': state.phase === 'busy', 'b-checkup-checkout__pay--done': state.phase === 'done' }"
		:aria-busy="busy" :disabled="missing">
		<span>{{ label }}</span>
		<span class="b-checkup-checkout__pay-icon">
			<span v-if="state.phase === 'busy'" class="b-checkup-checkout__spinner"></span>
			<CheckupIcon v-else :name="state.phase === 'done' ? 'check' : 'arrow'" :width="state.phase === 'done' ? 3 : 2" />
		</span>
	</button>
	<div class="b-checkup-ui__nav" :class="{ 'b-checkup-ui__nav--docked': desktop }">
		<button type="button" class="b-checkup-ui__btn b-checkup-ui__btn--ghost" :disabled="busy" @click="go(2)"><CheckupIcon name="back" />Назад</button>
	</div>
</template>
