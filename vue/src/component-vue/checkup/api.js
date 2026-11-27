import { demoCatalog } from './catalog';

export class CheckupApiError extends Error {
	constructor(status) {
		super('Check-up API request failed');
		this.status = status;
	}
}

function sameOriginUrl(value) {
	const url = new URL(value, window.location.origin);
	if (!value || url.origin !== window.location.origin) throw new Error('Check-up API URLs must be same-origin.');
	return url;
}

function orderUrl(pattern, orderId) {
	if (!pattern || !pattern.includes('{id}')) throw new Error('Order endpoints must include {id}.');
	return pattern.replace('{id}', encodeURIComponent(orderId));
}

export function paymentLocation(value) {
	const url = new URL(value, window.location.origin);
	if (url.protocol !== 'https:' && !(url.protocol === 'http:' && url.origin === window.location.origin)) {
		throw new Error('Invalid payment URL.');
	}
	return url.href;
}

export function createCheckupApi(config) {
	if (config.demo) {
		return {
			loadCatalog: async () => demoCatalog,
			createOrder: async () => {
				await new Promise(resolve => setTimeout(resolve, 1100));
				const id = crypto.randomUUID?.() || String(Date.now());
				return { id, number: 'MC-' + id.slice(0, 8).toUpperCase(), status: 'paid' };
			},
			submitCorporate: async () => ({ preview: true }),
		};
	}

	async function request(endpoint, { signal, payload, idempotencyKey } = {}) {
		const headers = { Accept: 'application/json' };
		if (payload) headers['Content-Type'] = 'application/json';
		if (payload && config.csrfToken) headers['X-CSRF-Token'] = config.csrfToken;
		if (idempotencyKey) headers['Idempotency-Key'] = idempotencyKey;
		const response = await fetch(sameOriginUrl(endpoint), {
			method: payload ? 'POST' : 'GET',
			body: payload ? JSON.stringify(payload) : undefined,
			credentials: 'same-origin',
			headers,
			signal,
		});
		if (!response.ok) throw new CheckupApiError(response.status);
		if (response.status === 204) return null;
		return response.json();
	}

	return {
		loadCatalog: signal => request(config.catalogUrl, { signal }),
		createOrder: (payload, idempotencyKey, signal) =>
			request(config.orderUrl, { payload, idempotencyKey, signal }),
		getOrder: (id, signal) => request(orderUrl(config.statusUrl, id), { signal }),
		retryPayment: (id, idempotencyKey, signal) =>
			request(orderUrl(config.retryUrl, id), { payload: {}, idempotencyKey, signal }),
		submitCorporate: (payload, idempotencyKey, signal) =>
			request(config.corporateUrl, { payload, idempotencyKey, signal }),
	};
}
