import { computed, inject, nextTick, onMounted, onUnmounted, reactive, ref, shallowRef } from 'vue';
import { createCheckupApi, paymentLocation } from './api';
import { addons, formatPrice, programGenitives, programs, serviceCount } from './catalog';
import { animate } from './animations';
import { money, orderPayload, orderResult, selectionLines, validateCatalog, validateOrder } from './order';

export const checkupKey = Symbol('checkup');
export const useCheckup = () => inject(checkupKey);
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
const newKey = () => crypto.randomUUID?.() || Date.now() + '-' + Math.random().toString(36).slice(2);

export function createCheckup(config, elements) {
	const api = createCheckupApi(config);
	const controller = new AbortController();
	const { signal } = controller;
	const catalog = shallowRef(null);
	const catalogError = ref(false);
	const order = shallowRef(null);
	const orderError = ref('');
	const state = reactive({
		step: 1,
		level: null,
		gender: null,
		themes: new Set(),
		mode: 'self',
		form: { name: '', phone: '', email: '', c1: false, c2: false },
		gift: { name: '', phone: '', from: '', message: '' },
		errors: {},
		phase: 'idle',
	});
	const dialog = shallowRef(null);
	const toastMessage = ref('');
	const mobileOpen = ref(false);
	const pointer = ref(false);
	const desktop = ref(false);
	const query = matchMedia('(min-width: 1024px)');
	const demoStatus = ref('paid');
	const lines = computed(() => selectionLines(catalog.value, state));
	const amounts = computed(() => {
		const priced = lines.value.every(line => line.price != null);
		const fullPriced = lines.value.every(line => line.full != null);
		return {
			total: priced ? money(lines.value.map(line => line.price)) : null,
			full: fullPriced ? money(lines.value.map(line => line.full)) : null,
		};
	});
	const picked = computed(() => !!(state.gender || state.themes.size));
	const isGift = computed(() => state.mode === 'gift');
	const payStatus = computed(() => config.demo ? demoStatus.value : order.value?.status || 'pending');
	const formErrors = computed(() => validateOrder(state));
	let toastTimer, selectTimer, statusTimer, stepAnimation, lastFocus, previousBodyPadding, creation, retryKey, corporateKey, targetStep;
	let statusRevision = 0;

	async function loadCatalog() {
		catalogError.value = false;
		try {
			const result = validateCatalog(await api.loadCatalog(signal));
			if (!signal.aborted) catalog.value = result;
		} catch {
			if (!signal.aborted) catalogError.value = true;
		}
	}

	function toast(message) {
		toastMessage.value = message;
		clearTimeout(toastTimer);
		toastTimer = setTimeout(() => toastMessage.value = '', 3200);
	}

	function go(step) {
		if (state.step === step || signal.aborted) return;
		if (state.phase === 'busy' && step !== 4) return;
		clearTimeout(selectTimer);
		if (stepAnimation) {
			targetStep = step;
			return;
		}

		const swap = async () => {
			state.step = targetStep ?? step;
			targetStep = null;
			stepAnimation = null;
			state.errors = {};
			mobileOpen.value = false;
			if (state.step !== 4) demoStatus.value = 'paid';
			await nextTick();
			if (signal.aborted) return;
			window.scrollTo({ top: 0, behavior: 'instant' });
			animate(elements.heading.value, [{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }],
				{ duration: 420, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' });
		};
		stepAnimation = animate(elements.stage.value?.firstElementChild,
			[{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-14px)' }],
			{ duration: 240, easing: 'cubic-bezier(.4,0,1,1)', fill: 'forwards' });
		if (stepAnimation) stepAnimation.onfinish = () => {
			stepAnimation.cancel();
			swap();
		};
		else swap();
	}

	function pickProgram(id) {
		clearTimeout(selectTimer);
		const changed = state.level && state.level !== id;
		state.level = id;
		if (changed && picked.value) toast('Состав и стоимость дополнений обновлены для выбранной программы');
		selectTimer = setTimeout(() => go(2), matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 260);
	}

	function toggleAddon(id, kind) {
		if (kind === 'gender') state.gender = state.gender === id ? null : id;
		else if (state.themes.has(id)) state.themes.delete(id);
		else state.themes.add(id);
	}

	function setMode(mode) {
		if (state.mode === mode) return;
		state.mode = mode;
		for (const key of ['giftName', 'giftPhone', 'giftMessage']) delete state.errors[key];
		animate(elements.root.value.querySelector('#buyerH'), [{ opacity: .2 }, { opacity: 1 }],
			{ duration: 360, easing: 'ease-out' });
	}

	function openDialog(value) {
		if (!dialog.value) {
			lastFocus = document.activeElement;
			previousBodyPadding = document.body.style.paddingRight;
			const gap = window.innerWidth - document.documentElement.clientWidth;
			document.documentElement.classList.add('checkup-scroll-lock');
			if (gap) document.body.style.paddingRight = (parseFloat(getComputedStyle(document.body).paddingRight) + gap) + 'px';
		}
		dialog.value = value;
		nextTick(() => elements.root.value?.querySelector('#sheetX')?.focus());
	}

	function closeDialog(restoreFocus = true) {
		if (!dialog.value) return;
		dialog.value = null;
		document.documentElement.classList.remove('checkup-scroll-lock');
		document.body.style.paddingRight = previousBodyPadding;
		if (restoreFocus) lastFocus?.focus();
	}

	function openServices(title, items, price, caption) {
		openDialog({
			type: 'services',
			title,
			subtitle: [caption, serviceCount(items.length), formatPrice(price)].filter(Boolean).join(' · '),
			items,
		});
	}

	function openProgram(id) {
		const program = programs.find(item => item.id === id);
		openServices('Программа «' + program.name + '»', catalog.value.programs[id], catalog.value.prices.base[id]);
	}

	function openAddon(id) {
		const { level } = state;
		openServices(addons[id].name, catalog.value.addons[id][level], catalog.value.prices[id][level], 'к ' + programGenitives[level]);
	}

	function openCompare() {
		openDialog({ type: 'compare', title: 'Сравнение программ', subtitle: 'Что входит в каждую программу, построчно' });
	}

	function setOrder(data) {
		const result = orderResult(data);
		order.value = result;
		return result;
	}

	function rememberOrderId(id) {
		const url = new URL(location.href);
		if (id) url.searchParams.set(config.returnParam, id);
		else url.searchParams.delete(config.returnParam);
		history.replaceState(history.state, '', url);
	}

	function scheduleStatus() {
		clearTimeout(statusTimer);
		if (!signal.aborted && order.value?.status === 'pending') {
			statusTimer = setTimeout(() => refreshStatus(order.value.id), 5000);
		}
	}

	async function refreshStatus(id = order.value?.id) {
		if (!id || config.demo || signal.aborted) return;
		clearTimeout(statusTimer);
		const revision = ++statusRevision;
		try {
			const result = orderResult(await api.getOrder(id, signal));
			if (revision !== statusRevision || signal.aborted) return;
			if (result.id !== id) throw new Error('Unexpected order ID.');
			setOrder(result);
			orderError.value = '';
			if (state.step !== 4) go(4);
		} catch {
			if (!signal.aborted && revision === statusRevision) {
				orderError.value = 'Не удалось проверить статус заказа. Попробуйте ещё раз.';
				if (!order.value) order.value = { id, status: 'pending' };
				if (state.step !== 4) go(4);
			}
		} finally {
			if (revision === statusRevision) scheduleStatus();
		}
	}

	async function submitOrder() {
		if (state.phase !== 'idle' || (order.value && !config.demo)) return;
		const errors = formErrors.value;
		state.errors = errors;
		if (Object.keys(errors).length) {
			const button = elements.root.value.querySelector('#payBtn');
			button.classList.remove('b-checkup-checkout__pay--shake');
			void button.offsetWidth;
			button.classList.add('b-checkup-checkout__pay--shake');
			await nextTick();
			elements.root.value?.querySelector('.b-checkup-ui__field--error :is(input,textarea), input[aria-invalid="true"]')?.focus();
			return;
		}
		if (amounts.value.total == null) return;
		const payload = orderPayload(state, catalog.value, amounts.value.total);
		const serialized = JSON.stringify(payload);
		if (!creation || creation.serialized !== serialized) creation = { serialized, key: newKey() };
		state.phase = 'busy';
		orderError.value = '';
		try {
			const response = await api.createOrder(payload, creation.key, signal);
			if (signal.aborted) return;
			const result = setOrder(response);
			if (!config.demo) rememberOrderId(result.id);
			if (config.demo) {
				demoStatus.value = 'paid';
				state.phase = 'done';
				await delay(700);
				if (signal.aborted) return;
			}
			if (result.status === 'pending' && result.payment_url) {
				window.location.assign(paymentLocation(result.payment_url));
			} else {
				go(4);
				scheduleStatus();
			}
		} catch (error) {
			if (signal.aborted) return;
			if (order.value && !config.demo) {
				orderError.value = 'Не удалось открыть страницу оплаты. Проверьте статус заказа.';
				go(4);
				scheduleStatus();
			} else if (error.status === 409) {
				await loadCatalog();
				orderError.value = 'Стоимость или состав заказа изменились. Проверьте итог перед оплатой.';
			} else {
				orderError.value = 'Не удалось начать оплату. Попробуйте ещё раз.';
			}
		} finally {
			state.phase = 'idle';
		}
	}

	async function retryPayment() {
		if (config.demo) return go(3);
		const id = order.value?.id;
		if (!id || state.phase !== 'idle') return;
		statusRevision++;
		clearTimeout(statusTimer);
		state.phase = 'busy';
		orderError.value = '';
		try {
			retryKey ??= newKey();
			const result = orderResult(await api.retryPayment(id, retryKey, signal));
			if (signal.aborted) return;
			if (result.id !== id) throw new Error('Unexpected order ID.');
			setOrder(result);
			retryKey = null;
			if (result.status === 'pending' && result.payment_url) window.location.assign(paymentLocation(result.payment_url));
			else scheduleStatus();
		} catch {
			if (!signal.aborted) {
				await refreshStatus(id);
				if (order.value?.status !== 'paid') orderError.value = 'Не удалось повторить оплату. Проверьте статус заказа.';
			}
		} finally {
			state.phase = 'idle';
		}
	}

	function startOver() {
		if (state.phase !== 'idle') return;
		statusRevision++;
		clearTimeout(statusTimer);
		order.value = null;
		orderError.value = '';
		creation = retryKey = null;
		if (!config.demo) {
			rememberOrderId(null);
			state.form = { name: '', phone: '', email: '', c1: false, c2: false };
			state.gift = { name: '', phone: '', from: '', message: '' };
		}
		go(1);
	}

	async function submitCorporate(payload) {
		const serialized = JSON.stringify(payload);
		if (corporateKey?.serialized !== serialized) corporateKey = { serialized, key: newKey() };
		const result = await api.submitCorporate(payload, corporateKey.key, signal);
		if (!result?.preview) corporateKey = null;
		return result;
	}

	function closeMobileOutside(event) {
		if (mobileOpen.value && !event.target.closest('.b-checkup .b-checkup-summary__bar-inner')) mobileOpen.value = false;
	}

	function resize() {
		desktop.value = query.matches;
	}

	function resumeOrder() {
		const id = new URLSearchParams(location.search).get(config.returnParam);
		if (config.demo || !id) return;
		state.step = 4;
		refreshStatus(id);
	}

	function restoreFromCache(event) {
		if (event.persisted) resumeOrder();
	}

	onMounted(() => {
		resize();
		query.addEventListener('change', resize);
		window.addEventListener('pointerdown', closeMobileOutside, true);
		window.addEventListener('pageshow', restoreFromCache);
		loadCatalog();
		resumeOrder();
	});

	onUnmounted(() => {
		controller.abort();
		clearTimeout(selectTimer);
		clearTimeout(statusTimer);
		clearTimeout(toastTimer);
		stepAnimation?.cancel();
		query.removeEventListener('change', resize);
		window.removeEventListener('pointerdown', closeMobileOutside, true);
		window.removeEventListener('pageshow', restoreFromCache);
		closeDialog(false);
	});

	return {
		config, state, desktop, catalog, catalogError, loadCatalog, order, orderError, lines, amounts, picked, isGift,
		payStatus, demoStatus, formErrors, submitOrder, retryPayment, refreshStatus, startOver, submitCorporate,
		dialog, openDialog, closeDialog, openServices, openProgram, openAddon, openCompare, toastMessage,
		mobileOpen, pointer, go, pickProgram, toggleAddon, setMode,
	};
}
