/**
 * 浮動「預約諮詢」按鈕：捲動超過 data-show-after（px）才顯示；0 代表一開始就顯示。
 * 換頁時按鈕元素會被替換，所以每次都重新查找；scroll 監聽只註冊一次。
 */
let listening = false;

function update() {
  const el = document.getElementById('floating-cta');
  if (!el) return;
  const showAfter = Number(el.dataset.showAfter ?? 0);
  const show = showAfter === 0 || window.scrollY > showAfter;
  el.classList.toggle('opacity-0', !show);
  el.classList.toggle('translate-y-4', !show);
  el.classList.toggle('pointer-events-none', !show);
  el.classList.toggle('invisible', !show);
}

export function initFloatingCta() {
  if (!listening) {
    window.addEventListener('scroll', update, { passive: true });
    listening = true;
  }
  update();
}
