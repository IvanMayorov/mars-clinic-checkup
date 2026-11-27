import services from './demo-services.json';

export const programs = [
	{id:'start', name:'Стартовая', desc:'Базовая проверка основных систем организма за один день.'},
	{id:'optimal', name:'Оптимальная', desc:'Сердце, щитовидная железа, инфекции и низкодозная КТ лёгких.'},
	{id:'extended', name:'Расширенная', desc:'Максимальный охват: обмен веществ, сосуды, кальциевый индекс коронарных артерий.'}
];
export const programIllustrations = {start:'stethoscope', optimal:'monitor', extended:'microscope'};
export const programGenitives = {start:'Стартовой', optimal:'Оптимальной', extended:'Расширенной'};
// Цены из таблиц клиники (doc/*.xlsx), ₽: со скидкой 15% (итог пакета округлён до рубля) и без неё
export const demoPrices = {
	base:{start:107483, optimal:162529, extended:246109},
	male:{start:9571, optimal:24735, extended:37060},
	female:{start:35148, optimal:58973, extended:58973},
	cardio:{start:84728, optimal:61005, extended:54604},
	gastro:{start:98235, optimal:92021, extended:82850}
};
export const demoFullPrices = {
	base:{start:126450, optimal:191210, extended:289540},
	male:{start:11260, optimal:29100, extended:43600},
	female:{start:41350, optimal:69380, extended:69380},
	cardio:{start:99680, optimal:71770, extended:64240},
	gastro:{start:115570, optimal:108260, extended:97470}
};
export const demoDiscount = 15;
export const addons = {
	female:{name:'Женский модуль', icon:'venus', short:'Гинеколог, цитология, ВПЧ, УЗИ малого таза и молочных желёз'},
	male:{name:'Мужской модуль', icon:'mars', short:'Тестостерон, ПСА, УЗИ простаты, уролог'},
	cardio:{name:'Кардио', icon:'heart', short:'Велоэргометрия, УЗДГ сосудов, NT-proBNP, ApoB, Lp(a)'},
	gastro:{name:'Гастро', icon:'apple', short:'Гастро- и колоноскопия под наркозом, гастроэнтеролог'},
};
export const serviceGroups = {c:'Консультации', l:'Анализы', i:'Исследования и процедуры'};

export const genderAddons = ['female', 'male'];
export const themeAddons = ['cardio', 'gastro'];

export const demoCatalog = {
	...services,
	prices: demoPrices,
	fullPrices: demoFullPrices,
	discountPercent: demoDiscount,
};

export function formatPrice(amount) {
	if (amount == null) return 'Стоимость уточнит администратор';
	const fractionDigits = Math.round(amount * 100) % 100 ? 2 : 0;
	return amount.toLocaleString('ru-RU', {
		minimumFractionDigits: fractionDigits,
		maximumFractionDigits: fractionDigits,
	}).replace(/\s/g, '\u00a0') + '\u00a0₽';
}

export function serviceCount(amount) {
	const remainder = amount % 100;
	const units = amount % 10;
	if (units === 1 && remainder !== 11) return amount + ' услуга';
	if (units >= 2 && units <= 4 && (remainder < 12 || remainder > 14)) return amount + ' услуги';
	return amount + ' услуг';
}

export function groupServices(items) {
	return Object.entries(serviceGroups)
		.map(([id, name]) => ({ id, name, items: items.filter(item => item[1] === id) }))
		.filter(group => group.items.length);
}
