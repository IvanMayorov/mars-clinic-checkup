import { createApp } from 'vue';
import Checkup from '../component-vue/checkup/Checkup.vue';

function mountCheckup() {
	const element = document.querySelector('[data-checkup]');
	if (!element || element.dataset.checkupMounted) return;
	try {
		const config = JSON.parse(element.dataset.checkup || '{}');
		createApp(Checkup, { config: { returnParam: 'checkup_order', ...config } }).mount(element);
		element.dataset.checkupMounted = 'true';
	} catch (error) {
		element.textContent = 'Не удалось запустить конструктор чек-апа.';
		console.error('Check-up initialization failed', error);
	}
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountCheckup, { once: true });
else mountCheckup();
