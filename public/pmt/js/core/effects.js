// Micro-interactions: pointer spotlight on cards, number count-up, magnetic buttons.
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** One delegated listener: any element with .spot gets --mx/--my for a radial glow that follows the pointer. */
export function initSpotlight() {
    document.addEventListener('pointermove', event => {
        const el = event.target.closest?.('.spot');
        if (!el) return;
        const rect = el.getBoundingClientRect();
        el.style.setProperty('--mx', (event.clientX - rect.left) + 'px');
        el.style.setProperty('--my', (event.clientY - rect.top) + 'px');
    }, { passive: true });
}

/** Animate an element's text from 0 to the target number. */
export function countUp(el, target, duration = 900) {
    const end = Number(target) || 0;
    if (reduced() || end === 0) { el.textContent = String(end); return; }
    const start = performance.now();
    const step = now => {
        const t = Math.min(1, (now - start) / duration);
        const eased = 1 - Math.pow(1 - t, 4);
        el.textContent = String(Math.round(end * eased));
        if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
}

/** Subtle 3D tilt that follows the pointer (used on the hero only). */
export function tilt(el, strength = 6) {
    if (reduced()) return;
    el.addEventListener('pointermove', event => {
        const r = el.getBoundingClientRect();
        const x = (event.clientX - r.left) / r.width - 0.5;
        const y = (event.clientY - r.top) / r.height - 0.5;
        el.style.transform = `perspective(900px) rotateX(${(-y * strength).toFixed(2)}deg) rotateY(${(x * strength).toFixed(2)}deg)`;
    });
    el.addEventListener('pointerleave', () => { el.style.transform = ''; });
}
