/**
 * Scroll-linked depth for the simple-mode home (hero scene, pinned stage,
 * proof count). One passive scroll listener, work only while a section is
 * on screen, writes CSS custom properties and transforms only. No scroll
 * hijacking, no layout reads inside the frame except one rect per stage.
 * Does nothing under prefers-reduced-motion: the CSS fallback is complete.
 */

const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');

const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (t: number) => t * t * (3 - 2 * t);

type Pose = { x: number; y: number; r: number; s: number };

function initHero(hero: HTMLElement): () => boolean {
  const scene = hero.querySelector<HTMLElement>('.hero-scene');
  if (!scene) return () => false;
  let visible = true;
  let height = hero.offsetHeight;
  let pending = false;

  const paint = () => {
    pending = false;
    const y = clamp(window.scrollY, 0, height);
    scene.style.setProperty('--y', `${y.toFixed(1)}px`);
    scene.style.setProperty('--p', (y / height).toFixed(3));
  };

  const request = () => {
    if (visible && !pending) {
      pending = true;
      requestAnimationFrame(paint);
    }
  };

  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    hero.classList.toggle('is-off', !visible);
    if (visible) request();
  }).observe(hero);

  new ResizeObserver(() => {
    height = hero.offsetHeight;
    request();
  }).observe(hero);

  window.addEventListener('scroll', request, { passive: true });

  // Desktop only: a few degrees of tilt that follow the pointer, eased
  if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    let tx = 0;
    let ty = 0;
    let cx = 0;
    let cy = 0;
    let running = false;
    const step = () => {
      cx += (tx - cx) * 0.08;
      cy += (ty - cy) * 0.08;
      scene.style.setProperty('--mx', cx.toFixed(4));
      scene.style.setProperty('--my', cy.toFixed(4));
      if (visible && (Math.abs(tx - cx) > 0.002 || Math.abs(ty - cy) > 0.002)) {
        requestAnimationFrame(step);
      } else {
        running = false;
      }
    };
    hero.addEventListener(
      'pointermove',
      (e) => {
        const r = hero.getBoundingClientRect();
        tx = clamp((e.clientX - r.left) / r.width, 0, 1) * 2 - 1;
        ty = clamp((e.clientY - r.top) / r.height, 0, 1) * 2 - 1;
        if (!running && visible) {
          running = true;
          requestAnimationFrame(step);
        }
      },
      { passive: true }
    );
  }

  paint();
  return () => visible;
}

// Four pages: scattered files -> one merged stack -> separate pages -> small stack
const POSES: Pose[][] = [
  [
    { x: -150, y: -34, r: -11, s: 0.86 },
    { x: -52, y: 42, r: 6, s: 0.86 },
    { x: 56, y: -44, r: -5, s: 0.86 },
    { x: 152, y: 30, r: 10, s: 0.86 },
  ],
  [
    { x: 0, y: 12, r: -2, s: 1 },
    { x: 0, y: 4, r: 1.5, s: 1 },
    { x: 0, y: -4, r: -1, s: 1 },
    { x: 0, y: -12, r: 0, s: 1 },
  ],
  [
    { x: -168, y: 0, r: 0, s: 0.74 },
    { x: -56, y: 0, r: 0, s: 0.74 },
    { x: 56, y: 0, r: 0, s: 0.74 },
    { x: 168, y: 0, r: 0, s: 0.74 },
  ],
  [
    { x: 0, y: 6, r: 0, s: 0.52 },
    { x: 0, y: 2, r: 0, s: 0.52 },
    { x: 0, y: -2, r: 0, s: 0.52 },
    { x: 0, y: -6, r: 0, s: 0.52 },
  ],
];

function initStage(stage: HTMLElement) {
  const visual = stage.querySelector<HTMLElement>('.stage-visual');
  const pages = Array.from(stage.querySelectorAll<HTMLElement>('.sp'));
  const steps = Array.from(
    stage.querySelectorAll<HTMLElement>('.stage-steps li')
  );
  if (!visual || pages.length !== 4) return;

  let visible = false;
  let pending = false;
  let activeStep = -1;
  let k = 1;

  const measure = () => {
    const w = visual.clientWidth;
    const h = visual.clientHeight;
    const sw = clamp(Math.min(w * 0.4, h * 0.5), 100, 240);
    visual.style.setProperty('--sw', `${sw}px`);
    // pose x offsets are authored for a 440px wide stage
    k = clamp(w / 440, 0.55, 1.3);
  };

  const paint = () => {
    pending = false;
    const rect = stage.getBoundingClientRect();
    const top = 64; // sticky offset
    const run = rect.height - (window.innerHeight - top);
    const q = clamp((top - rect.top) / run);
    const seg = clamp(Math.floor(q * 3), 0, 2);
    const local = smooth(clamp((q * 3 - seg - 0.12) / 0.76));

    pages.forEach((el, i) => {
      const a = POSES[seg][i];
      const b = POSES[seg + 1][i];
      const x = lerp(a.x, b.x, local) * k;
      const y = lerp(a.y, b.y, local) * k;
      const r = lerp(a.r, b.r, local);
      const s = lerp(a.s, b.s, local);
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(
        1
      )}px, 0) rotate(${r.toFixed(2)}deg) scale(${s.toFixed(3)})`;
    });

    const step = seg;
    if (step !== activeStep) {
      activeStep = step;
      steps.forEach((li, i) => li.toggleAttribute('data-on', i === step));
    }
  };

  const request = () => {
    if (visible && !pending) {
      pending = true;
      requestAnimationFrame(paint);
    }
  };

  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) request();
  }).observe(stage);

  new ResizeObserver(() => {
    measure();
    request();
  }).observe(visual);

  window.addEventListener('scroll', request, { passive: true });
  measure();
  paint();
}

/** Roll the tool count up once, when the proof row first scrolls into view. */
function initProof() {
  const el = document.getElementById('proof-tools');
  const grid = document.getElementById('tool-grid');
  if (!el || !grid) return;

  const countTools = () => {
    const names = new Set<string>();
    grid.querySelectorAll('.tool-tile .tool-card h3').forEach((h) => {
      if (h.textContent) names.add(h.textContent.trim());
    });
    return names.size;
  };

  let total = countTools();
  let played = false;

  const play = () => {
    played = true;
    total = countTools();
    if (!total) {
      el.textContent = '0';
      return;
    }
    if (reduce.matches) {
      el.textContent = `${total}`;
      return;
    }
    const start = performance.now();
    const dur = 900;
    const tick = (now: number) => {
      const t = clamp((now - start) / dur);
      el.textContent = `${Math.round(total * (1 - Math.pow(1 - t, 3)))}`;
      if (t < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };

  // The grid is rendered by main.ts after i18n loads, so wait for it.
  new IntersectionObserver((entries, io) => {
    if (entries[0].isIntersecting && !played) {
      if (countTools() === 0) {
        const mo = new MutationObserver(() => {
          if (countTools() > 0) {
            mo.disconnect();
            play();
          }
        });
        mo.observe(grid, { childList: true, subtree: true });
      } else {
        play();
      }
      io.disconnect();
    }
  }).observe(el);

  if (total > 0 && reduce.matches) el.textContent = `${total}`;
  else if (reduce.matches) {
    const mo = new MutationObserver(() => {
      const n = countTools();
      if (n > 0) {
        el.textContent = `${n}`;
        mo.disconnect();
      }
    });
    mo.observe(grid, { childList: true, subtree: true });
  }
}

/** While a search is typed, collapse the scene so results sit right under the box. */
function initSearchMode() {
  const input = document.getElementById(
    'search-bar'
  ) as HTMLInputElement | null;
  if (!input) return;
  const sync = () =>
    document.body.classList.toggle('is-searching', input.value.trim() !== '');
  input.addEventListener('input', sync);
  sync();
}

function boot() {
  initSearchMode();
  initProof();
  if (reduce.matches) return;
  const hero = document.querySelector<HTMLElement>('[data-hero]');
  const stage = document.querySelector<HTMLElement>('[data-stage]');
  if (hero) initHero(hero);
  if (stage) initStage(stage);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot, { once: true });
} else {
  boot();
}
