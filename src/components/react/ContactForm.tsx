import { useEffect, useRef, useState } from 'react';
import { TURNSTILE_SITE_KEY } from '@/config/turnstile';

interface TurnstileApi {
  render(el: HTMLElement, options: Record<string, unknown>): string;
  reset(widgetId?: string): void;
  remove(widgetId: string): void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

const TURNSTILE_SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

function loadTurnstile(): Promise<TurnstileApi> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  return new Promise((resolve, reject) => {
    let script = document.querySelector<HTMLScriptElement>(`script[src="${TURNSTILE_SRC}"]`);
    if (!script) {
      script = document.createElement('script');
      script.src = TURNSTILE_SRC;
      script.async = true;
      document.head.appendChild(script);
    }
    script.addEventListener('load', () => (window.turnstile ? resolve(window.turnstile) : reject(new Error('Turnstile unavailable'))));
    script.addEventListener('error', () => reject(new Error('Turnstile failed to load')));
  });
}

const SIZES = ['30坪以內', '30–50坪', '50–100坪', '100坪以上'];
const TYPES = ['預售屋', '毛胚屋', '新成屋', '透天', '商業空間'];
const TIMES = ['隨時皆可', '上午 9:00–12:00', '中午 12:00–13:00', '下午 13:00–17:00', '晚上 17:00–20:00'];

type Status = 'idle' | 'loading' | 'success' | 'error';

export default function ContactForm() {
  const [form, setForm] = useState({
    address: '', size: '', type: '', budget: '', name: '', phone: '', lineId: '', email: '', time: '',
    website: '', // honeypot: real users never see or fill this
  });
  const [status, setStatus] = useState<Status>('idle');
  const [errorMsg, setErrorMsg] = useState('');
  const [turnstileToken, setTurnstileToken] = useState('');
  const [turnstileFailed, setTurnstileFailed] = useState(false);
  const widgetEl = useRef<HTMLDivElement>(null);
  const widgetId = useRef<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    loadTurnstile()
      .then((turnstile) => {
        if (cancelled || !widgetEl.current) return;
        widgetId.current = turnstile.render(widgetEl.current, {
          sitekey: TURNSTILE_SITE_KEY,
          language: 'zh-tw',
          callback: (token: string) => setTurnstileToken(token),
          'expired-callback': () => setTurnstileToken(''),
          'error-callback': () => setTurnstileToken(''),
        });
      })
      .catch(() => {
        if (!cancelled) setTurnstileFailed(true);
      });
    return () => {
      cancelled = true;
      if (widgetId.current && window.turnstile) window.turnstile.remove(widgetId.current);
      widgetId.current = null;
    };
  }, []);

  // A token is single-use: after any submit attempt, get a fresh one.
  const resetTurnstile = () => {
    setTurnstileToken('');
    if (widgetId.current && window.turnstile) window.turnstile.reset(widgetId.current);
  };

  const set = (key: string, value: string) => setForm(prev => ({ ...prev, [key]: value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!turnstileToken) {
      setStatus('error');
      setErrorMsg('請先完成人機驗證');
      return;
    }
    setStatus('loading');
    setErrorMsg('');

    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, turnstileToken }),
      });
      if (!res.ok) {
        const text = await res.text();
        let msg = '發送失敗';
        try { msg = JSON.parse(text).error || msg; } catch { /* non-JSON response */ }
        throw new Error(msg);
      }
      if (widgetId.current && window.turnstile) window.turnstile.remove(widgetId.current);
      widgetId.current = null;
      setStatus('success');
    } catch (err) {
      setStatus('error');
      setErrorMsg(err instanceof Error ? err.message : '發送失敗，請稍後再試');
      resetTurnstile();
    }
  };

  if (status === 'success') {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center gap-4">
        <div className="w-16 h-16 rounded-full bg-black flex items-center justify-center">
          <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          </svg>
        </div>
        <h3 className="text-2xl font-bold">已收到您的詢問</h3>
        <p className="text-gray-600">我們會盡快與您聯繫，謝謝！</p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <p className="text-lg font-semibold text-gray-800">填寫聯絡資訊</p>

      <input
        type="text"
        name="website"
        value={form.website}
        onChange={e => set('website', e.target.value)}
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        className="absolute left-[-9999px] h-0 w-0 opacity-0"
      />

      {/* 房屋所在地 */}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">房屋所在地／建案名稱</label>
        <input
          type="text"
          value={form.address}
          onChange={e => set('address', e.target.value)}
          placeholder="例：台北市大安區 / 某建案"
          className="w-full px-4 py-3 border border-gray-200 rounded-lg focus:outline-none focus:border-gray-800 transition-colors"
        />
      </div>

      {/* 空間坪數 */}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">空間坪數</label>
        <div className="flex flex-wrap gap-2">
          {SIZES.map(s => (
            <button
              key={s}
              type="button"
              onClick={() => set('size', s)}
              className={`px-4 py-2 rounded-full border text-sm transition-colors ${
                form.size === s
                  ? 'bg-black text-white border-black'
                  : 'border-gray-200 text-gray-600 hover:border-gray-400'
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {/* 空間性質 */}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">空間性質</label>
        <div className="flex flex-wrap gap-2">
          {TYPES.map(t => (
            <button
              key={t}
              type="button"
              onClick={() => set('type', t)}
              className={`px-4 py-2 rounded-full border text-sm transition-colors ${
                form.type === t
                  ? 'bg-black text-white border-black'
                  : 'border-gray-200 text-gray-600 hover:border-gray-400'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {/* 房屋預算 */}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">房屋預算</label>
        <input
          type="text"
          value={form.budget}
          onChange={e => set('budget', e.target.value)}
          placeholder="例：150萬"
          className="w-full px-4 py-3 border border-gray-200 rounded-lg focus:outline-none focus:border-gray-800 transition-colors"
        />
      </div>

      {/* 姓名 */}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          您的姓名 <span className="text-gray-400">*</span>
        </label>
        <input
          type="text"
          required
          value={form.name}
          onChange={e => set('name', e.target.value)}
          className="w-full px-4 py-3 border border-gray-200 rounded-lg focus:outline-none focus:border-gray-800 transition-colors"
        />
      </div>

      {/* 連絡電話 */}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          連絡電話 <span className="text-gray-400">*</span>
        </label>
        <input
          type="tel"
          required
          value={form.phone}
          onChange={e => set('phone', e.target.value)}
          className="w-full px-4 py-3 border border-gray-200 rounded-lg focus:outline-none focus:border-gray-800 transition-colors"
        />
      </div>

      {/* Line ID */}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Line ID</label>
        <input
          type="text"
          value={form.lineId}
          onChange={e => set('lineId', e.target.value)}
          className="w-full px-4 py-3 border border-gray-200 rounded-lg focus:outline-none focus:border-gray-800 transition-colors"
        />
      </div>

      {/* Email */}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
        <input
          type="email"
          value={form.email}
          onChange={e => set('email', e.target.value)}
          className="w-full px-4 py-3 border border-gray-200 rounded-lg focus:outline-none focus:border-gray-800 transition-colors"
        />
      </div>

      {/* 方便聯繫時間 */}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">方便聯繫時間</label>
        <div className="flex flex-wrap gap-2">
          {TIMES.map(t => (
            <button
              key={t}
              type="button"
              onClick={() => set('time', t)}
              className={`px-4 py-2 rounded-full border text-sm transition-colors ${
                form.time === t
                  ? 'bg-black text-white border-black'
                  : 'border-gray-200 text-gray-600 hover:border-gray-400'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      <div ref={widgetEl} />
      {turnstileFailed && (
        <p className="text-sm text-red-600">人機驗證載入失敗，請重新整理頁面，或直接以電話與我們聯繫。</p>
      )}

      {status === 'error' && (
        <p className="text-sm text-red-600">{errorMsg}</p>
      )}

      <button
        type="submit"
        disabled={status === 'loading' || !turnstileToken}
        className="w-full px-8 py-4 bg-black text-white rounded-full hover:bg-gray-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {status === 'loading' ? '傳送中…' : '送出詢問'}
      </button>
    </form>
  );
}
