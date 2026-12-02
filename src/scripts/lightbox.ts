/**
 * 作品頁圖片放大：點 [data-lightbox-index] 的圖片開啟 <dialog id="lightbox">，
 * 支援左右鍵／按鈕／手機左右滑切換，Esc、點背景或關閉鈕關閉。
 */
export function initLightbox() {
  const dialog = document.getElementById('lightbox') as HTMLDialogElement | null;
  if (!dialog) return;
  const img = dialog.querySelector<HTMLImageElement>('[data-lightbox-img]')!;
  const counter = dialog.querySelector<HTMLElement>('[data-lightbox-counter]')!;
  const prevBtn = dialog.querySelector<HTMLButtonElement>('[data-lightbox-prev]')!;
  const nextBtn = dialog.querySelector<HTMLButtonElement>('[data-lightbox-next]')!;
  const triggers = [...document.querySelectorAll<HTMLElement>('[data-lightbox-index]')];
  const sources = triggers.map((t) => ({
    src: t.dataset.lightboxSrc!,
    alt: t.querySelector('img')?.alt ?? '',
  }));
  if (sources.length === 0) return;

  let current = 0;
  const multiple = sources.length > 1;
  prevBtn.hidden = !multiple;
  nextBtn.hidden = !multiple;
  counter.hidden = !multiple;

  const show = (i: number) => {
    current = (i + sources.length) % sources.length;
    img.src = sources[current].src;
    img.alt = sources[current].alt;
    counter.textContent = `${current + 1} / ${sources.length}`;
  };

  triggers.forEach((t, i) =>
    t.addEventListener('click', () => {
      show(i);
      dialog.showModal();
    }),
  );
  prevBtn.addEventListener('click', () => show(current - 1));
  nextBtn.addEventListener('click', () => show(current + 1));
  dialog.querySelector('[data-lightbox-close]')!.addEventListener('click', () => dialog.close());
  // 點圖片以外的背景關閉
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog || (e.target as HTMLElement).dataset.lightboxStage !== undefined) dialog.close();
  });
  dialog.addEventListener('keydown', (e) => {
    if (!multiple) return;
    if (e.key === 'ArrowLeft') show(current - 1);
    if (e.key === 'ArrowRight') show(current + 1);
  });

  let touchX: number | null = null;
  dialog.addEventListener('touchstart', (e) => (touchX = e.touches[0].clientX), { passive: true });
  dialog.addEventListener('touchend', (e) => {
    if (touchX === null || !multiple) return;
    const dx = e.changedTouches[0].clientX - touchX;
    if (Math.abs(dx) > 50) show(current + (dx < 0 ? 1 : -1));
    touchX = null;
  });
  // 關閉後釋放大圖，下一頁不會殘留
  dialog.addEventListener('close', () => img.removeAttribute('src'));
}
