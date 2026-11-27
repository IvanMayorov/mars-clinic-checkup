import { addons, genderAddons, programGenitives, programs, themeAddons } from './catalog';

export const giftMessageLimit = 300;
export const money = amounts => amounts.reduce((cents, amount) => cents + Math.round(amount * 100), 0) / 100;

export function selectionLines(catalog, state) {
	if (!catalog || !state.level) return [];
	const { level, gender, themes } = state;
	const levelName = programs.find(program => program.id === level).name;
	const line = (id, title, sub, items) => ({
		id, title, sub, items,
		price: catalog.prices[id][level],
		full: catalog.fullPrices[id][level],
	});

	return [
		line('base', 'Чек-ап «' + levelName + '»', 'Основная программа', catalog.programs[level]),
		...[gender, ...themeAddons.filter(id => themes.has(id))].filter(Boolean).map(id =>
			line(id, addons[id].name, 'к ' + programGenitives[level], catalog.addons[id][level])),
	];
}

export function validateCatalog(catalog) {
	if (!catalog || !Number.isFinite(catalog.discountPercent) || catalog.discountPercent < 0 || catalog.discountPercent > 100) {
		throw new Error('Invalid check-up catalog.');
	}
	const validServices = items => Array.isArray(items) && items.every(item =>
		Array.isArray(item) && typeof item[0] === 'string' && ['c', 'l', 'i'].includes(item[1]) && typeof item[2] === 'string');
	const validPrice = value => value === null || (Number.isFinite(value) && value >= 0);
	for (const { id: level } of programs) {
		if (!validServices(catalog.programs?.[level])) throw new Error('Invalid check-up program.');
		for (const id of ['base', ...genderAddons, ...themeAddons]) {
			if (id !== 'base' && !validServices(catalog.addons?.[id]?.[level])) throw new Error('Invalid check-up module.');
			if (!validPrice(catalog.prices?.[id]?.[level]) || !validPrice(catalog.fullPrices?.[id]?.[level])) {
				throw new Error('Invalid check-up price.');
			}
		}
	}
	return catalog;
}

export function validateOrder({ form, gift, mode }) {
	const errors = {};
	if (form.name.trim().length < 2) errors.name = 'Укажите имя';
	if (form.phone.replace(/\D/g, '').length !== 11) errors.phone = 'Номер из 11 цифр';
	if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.email.trim())) errors.email = 'Проверьте адрес почты';
	if (!form.c1 || !form.c2) errors.consent = 'Отметьте оба согласия, чтобы продолжить';
	if (mode === 'gift') {
		const name = normalizedName(gift.name);
		if (name.length < 2) errors.giftName = 'Укажите ФИО получателя';
		else if (name.length > 150) errors.giftName = 'ФИО получателя — не длиннее 150 символов';
		if (gift.phone.replace(/\D/g, '').length !== 11) errors.giftPhone = 'Укажите корректный телефон получателя';
		if (gift.message.length > giftMessageLimit) errors.giftMessage = 'Поздравление — не длиннее ' + giftMessageLimit + ' символов';
	}
	return errors;
}

export const normalizedName = value => value.trim().replace(/\s+/g, ' ');

export function phoneMask(value) {
	let digits = value.replace(/\D/g, '');
	if (!digits) return '';
	if (digits.startsWith('8')) digits = '7' + digits.slice(1);
	if (!digits.startsWith('7')) digits = '7' + digits;
	const [area, start, middle, end] = [digits.slice(1, 4), digits.slice(4, 7), digits.slice(7, 9), digits.slice(9, 11)];
	return '+7' + (area ? ' (' + area : '') + (area.length === 3 ? ')' : '')
		+ (start ? ' ' + start : '') + (middle ? '-' + middle : '') + (end ? '-' + end : '');
}

export function orderPayload(state, catalog, amount) {
	const { form, gift, mode } = state;
	const payload = {
		catalog_version: catalog.version ?? null,
		expected_total_minor: Math.round(amount * 100),
		purchase_mode: mode,
		program_id: state.level,
		addon_ids: [state.gender, ...themeAddons.filter(id => state.themes.has(id))].filter(Boolean),
		buyer: { name: normalizedName(form.name), phone: form.phone, email: form.email.trim() },
		consents: { purchase_terms: form.c1, personal_data: form.c2 },
	};
	if (mode === 'gift') {
		payload.gift = {
			recipient_full_name: normalizedName(gift.name),
			recipient_phone: gift.phone,
			sender_name: gift.from.trim() || null,
			message: gift.message.trim() || null,
		};
	}
	return payload;
}

export function orderResult(data) {
	const statuses = ['paid', 'pending', 'failed', 'cancelled', 'expired'];
	if (!data || typeof data.id !== 'string' || !data.id || !statuses.includes(data.status)) {
		throw new Error('Invalid check-up order response.');
	}
	return data;
}
