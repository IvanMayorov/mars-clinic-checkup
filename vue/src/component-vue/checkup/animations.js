import NumberFlow from 'number-flow';
import { formatPrice } from './catalog';

export const motionEnabled = () => !matchMedia('(prefers-reduced-motion: reduce)').matches;
export const ease = 'cubic-bezier(.2,.8,.2,1)';
const flowMs = 420;
const flowProperties = ['height', 'paddingTop', 'paddingBottom', 'marginTop', 'marginBottom', 'borderTopWidth', 'borderBottomWidth'];

export function animate(element, frames, options) {
	if (element && motionEnabled() && element.animate) return element.animate(frames, options);
}

export function animateFlow(element, entering, done = () => {}, gap = 0) {
	if (!element.offsetParent || !motionEnabled() || !element.animate) {
		done();
		return;
	}
	const computed = getComputedStyle(element);
	const open = { opacity: 1 };
	const closed = { opacity: 0 };
	for (const property of flowProperties) {
		open[property] = computed[property];
		closed[property] = '0px';
	}
	if (gap) closed.marginTop = -gap + 'px';
	const overflow = element.style.overflow;
	element.style.overflow = 'hidden';
	const effect = element.animate(entering ? [closed, open] : [open, closed], { duration: flowMs, easing: ease });
	const finish = () => {
		element.style.overflow = overflow;
		done();
	};
	effect.onfinish = finish;
	effect.oncancel = finish;
}

const numbers = new WeakMap();
function updateRoll(element, amount) {
	const previous = numbers.get(element);
	if (previous?.amount === amount) return;
	element.setAttribute('aria-label', formatPrice(amount));
	if (amount == null) {
		element.textContent = '—';
		numbers.set(element, { amount });
		return;
	}
	let flow = previous?.flow;
	const first = !flow;
	if (first) {
		element.textContent = '';
		flow = document.createElement('number-flow');
		flow.locales = 'ru-RU';
		const timing = { duration: 900, easing: NumberFlow.defaultProps?.transformTiming?.easing || 'cubic-bezier(.22,1,.36,1)' };
		flow.transformTiming = timing;
		flow.spinTiming = timing;
		flow.style.setProperty('--number-flow-mask-height', '0.12em');
		element.appendChild(flow);
	}
	const fractionDigits = Math.round(amount * 100) % 100 ? 2 : 0;
	flow.format = { style: 'currency', currency: 'RUB', minimumFractionDigits: fractionDigits, maximumFractionDigits: fractionDigits };
	flow.animated = !first && motionEnabled();
	flow.update(amount);
	numbers.set(element, { amount, flow });
}

export const roll = {
	mounted: (element, binding) => updateRoll(element, binding.value),
	updated: (element, binding) => updateRoll(element, binding.value),
};

const clipHistory = new Map();
export function placeInk(segment) {
	const button = segment?.querySelector('[aria-selected="true"]');
	if (!button) return;
	const ink = segment.querySelector('.b-checkup-result__seg-ink');
	const left = button.offsetLeft - 4;
	const right = ink.offsetWidth - left - button.offsetWidth;
	const clip = `inset(0 ${right}px 0 ${left}px round 8px)`;
	const previous = clipHistory.get(segment.id);
	if (previous && previous !== clip && !ink.style.clipPath && motionEnabled()) {
		ink.style.transition = 'none';
		ink.style.clipPath = previous;
		void ink.offsetWidth;
		ink.style.transition = '';
	}
	ink.style.clipPath = clip;
	clipHistory.set(segment.id, clip);
}

export function startPrinter({ paper, feed, housing, status }) {
	if (!paper) return () => {};
	const height = paper.offsetHeight;
	feed.style.height = height + 20 + 'px';
	let frameId, position = -height, target = -height, wait = 250, last = performance.now();
	housing.classList.add('b-checkup-result__housing--busy');
	status.textContent = 'Печать…';

	function finish() {
		housing.classList.remove('b-checkup-result__housing--busy');
		housing.style.transform = 'none';
		paper.style.transform = 'none';
		status.textContent = 'Готово';
	}

	function frame(now) {
		const delta = Math.min(50, now - last);
		last = now;
		wait -= delta;
		if (wait <= 0 && target < 0) {
			target = Math.min(0, target + 15);
			wait = 55 + Math.random() * 50;
		}
		position += (target - position) * Math.min(1, delta / 1000 * 34);
		paper.style.transform = `translateY(${position}px)`;
		housing.style.transform = target < 0 ? `translateX(${Math.sin(now / 18) * .5}px)` : 'none';
		if (target >= 0 && Math.abs(position) < .3) finish();
		else frameId = requestAnimationFrame(frame);
	}

	if (motionEnabled()) {
		paper.style.transform = `translateY(${-height}px)`;
		frameId = requestAnimationFrame(frame);
	} else finish();
	return () => cancelAnimationFrame(frameId);
}
