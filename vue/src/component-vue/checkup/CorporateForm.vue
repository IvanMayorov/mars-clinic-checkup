<script setup>
import { ref, watch } from 'vue';
import { useCheckup } from './useCheckup';

const { config, state, submitCorporate, openDialog } = useCheckup();
const open = ref(state.step === 1);
const busy = ref(false);
const message = ref('');
watch(() => state.step, step => open.value = step === 1);

const labels = {
	full_name: 'ФИО',
	phone: 'Телефон',
	email: 'Электронная почта',
	details: 'Детали заказа',
};

function clearField(event) {
	event.target.setCustomValidity?.('');
}

async function submit(event) {
	const form = event.currentTarget;
	if (busy.value) return;
	const fields = new FormData(form);
	const data = Object.fromEntries(Object.keys(labels).map(key => [key, String(fields.get(key) || '').trim()]));
	const digits = data.phone.replace(/\D/g, '');
	form.elements.phone.setCustomValidity(digits.length >= 10 && digits.length <= 15 ? '' : 'Укажите корректный телефон: от 10 до 15 цифр');
	for (const key of ['full_name', 'details']) {
		form.elements[key].setCustomValidity(data[key] ? '' : 'Заполните это поле');
	}
	if (!form.reportValidity()) return;
	const payload = {
		...data,
		consents: { privacy_policy: fields.has('consent_policy'), personal_data: fields.has('consent_data') },
	};
	busy.value = true;
	message.value = '';
	try {
		const result = await submitCorporate(payload);
		if (result?.preview) {
			openDialog({ type: 'corporate', title: 'Корпоративная заявка', subtitle: 'Предпросмотр заявки',
				fields: Object.entries(labels).map(([key, label]) => ({ label, value: data[key] })) });
		} else {
			form.reset();
			message.value = 'Заявка отправлена.';
		}
	} catch {
		message.value = 'Не удалось отправить заявку. Попробуйте ещё раз.';
	} finally {
		busy.value = false;
	}
}
</script>

<template>
  <section class="b-checkup-corporate" :class="{ 'b-checkup-corporate--open': open }" id="corporate" aria-labelledby="corporateTitle">
    <h2 id="corporateTitle"><button type="button" class="b-checkup-corporate__toggle" id="corporateToggle" :aria-expanded="open" @click="open = !open" aria-controls="corporatePanel"><span>Для корпоративных клиентов</span><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 10L12 14L16 10"/></svg></button></h2>
    <div class="b-checkup-corporate__panel" id="corporatePanel" :inert="!open"><div class="b-checkup-corporate__panel-inner">
    <p class="b-checkup-corporate__intro">Если вы хотите приобрести чек-апы от имени организации, пожалуйста, заполните форму обратной связи.</p>
    <form id="corporateForm" aria-labelledby="corporateTitle" @submit.prevent="submit" @input="clearField">
      <div class="b-checkup-ui__form">
        <label class="b-checkup-ui__field" for="corporateName">ФИО
          <input id="corporateName" name="full_name" autocomplete="name" required minlength="2" maxlength="150" placeholder="Иванов Иван Иванович">
        </label>
        <label class="b-checkup-ui__field" for="corporatePhone">Телефон
          <input id="corporatePhone" name="phone" type="tel" autocomplete="tel" inputmode="tel" required maxlength="30" placeholder="+7 (900) 000-00-00">
        </label>
        <label class="b-checkup-ui__field" for="corporateEmail">Электронная почта
          <input id="corporateEmail" name="email" type="email" autocomplete="email" required maxlength="254" placeholder="name@company.ru">
        </label>
        <label class="b-checkup-ui__field b-checkup-corporate__details" for="corporateDetails">Детали заказа
          <textarea id="corporateDetails" name="details" required maxlength="3000" placeholder="Укажите, сколько чек-апов нужно и какие программы вас заинтересовали"></textarea>
        </label>
      </div>
      <div class="b-checkup-ui__consents b-checkup-corporate__consents">
        <label><input type="checkbox" id="corporateConsentPolicy" name="consent_policy" required><i class="b-checkup-ui__checkbox" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></i><span>Отправляя заполненную вами форму, вы соглашаетесь на обработку ваших персональных данных, указанных в форме, а также соглашаетесь с Политикой обработки персональных данных <a href="https://mars-clinic.ru/upload/iblock/de8/l0cevmtogokdzwqifjq8y6cnsw1wu4ph.pdf" target="_blank" rel="noopener noreferrer">ООО «Олимп Клиник Марс»</a></span></label>
        <label><input type="checkbox" id="corporateConsentData" name="consent_data" required><i class="b-checkup-ui__checkbox" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></i><span>Даете согласие на обработку ваших персональных данных в соответствии с формой <a href="https://mars-clinic.ru/upload/iblock/678/ymornmtpn7zyisq06wetf3cgbbin086g.pdf" target="_blank" rel="noopener noreferrer">ООО «Олимп Клиник Марс»</a></span></label>
      </div>
      <div class="b-checkup-corporate__actions">
        <button class="b-checkup-ui__btn b-checkup-ui__btn--dark" type="submit" :disabled="busy">{{ busy ? 'Отправляем…' : 'Отправить заявку' }}</button>
        <p v-if="config.demo" class="b-checkup-corporate__note">В прототипе доступен предпросмотр заявки. Отправка в клинику пока не подключена.</p>
        <p v-if="message" class="b-checkup-corporate__note" role="status">{{ message }}</p>
      </div>
    </form>
    </div></div>
  </section>
</template>
