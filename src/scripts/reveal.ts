/**
 * 捲動進場動畫：帶有 data-reveal 的元素捲進畫面時淡入上移。
 * CSS 只在 <html class="reveal-ready"> 時才先隱藏元素，所以 JS 沒執行時內容照常顯示。
 */
let observer: IntersectionObserver | null = null;

declare global {
  interface Window {
    __revealStarted?: boolean;
  }
}

export function initReveal() {
  // 告訴 Layout 的保險機制：主程式已啟動，不用強制顯示
  window.__revealStarted = true;
  observer?.disconnect();
  const items = document.querySelectorAll<HTMLElement>('[data-reveal]');
  if (!('IntersectionObserver' in window)) {
    items.forEach((el) => el.classList.add('is-visible'));
    return;
  }
  observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add('is-visible');
        observer?.unobserve(entry.target);
      }
    },
    { rootMargin: '0px 0px -10% 0px', threshold: 0.1 },
  );
  items.forEach((el) => observer!.observe(el));
}
