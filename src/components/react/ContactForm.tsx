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

// Must match MAX_FIELD_LENGTH in src/pages/api/contact.ts.
const MAX_FIELD_LENGTH = 200;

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

type FormKey = 'address' | 'size' | 'type' | 'budget' | 'name' | 'phone' | 'lineId' | 'email' | 'time';

const INPUT_CLASS =
  'w-full px-4 py-3 border border-gray-200 rounded-lg focus:outline-none focus:border-brand transition-colors';

/** 文字輸入欄：label 透過 id 綁定 input，報讀軟體才念得出欄位名稱 */
function Field(props: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: 'text' | 'tel' | 'email';
  required?: boolean;
  placeholder?: string;
}) {
  const { id, label, value, onChange, type = 'text', required, placeholder } = props;
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-gray-700 mb-1">
        {label} {required && <span className="text-gray-500" aria-hidden="true">*</span>}
      </label>
      <input
        id={id}
        type={type}
        maxLength={MAX_FIELD_LENGTH}
        required={required}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={INPUT_CLASS}
      />
    </div>
  );
}

/** 單選膠囊按鈕組：aria-pressed 告訴報讀軟體目前選了哪一個；再點一次已選的項目可取消 */
function PillGroup(props: { id: string; label: string; options: string[]; value: string; onChange: (value: string) => void }) {
  const { id, label, options, value, onChange } = props;
  return (
    <div role="group" aria-labelledby={id}>
      <p id={id} className="block text-sm font-medium text-gray-700 mb-2">{label}</p>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={value === option}
            onClick={() => onChange(value === option ? '' : option)}
            className={`px-4 py-2 rounded-full border text-sm transition-colors ${
              value === option ? 'bg-brand text-white border-brand' : 'border-gray-200 text-gray-600 hover:border-brand hover:text-brand-dark'
            }`}
          >
            {option}
          </button>
        ))}
      </div>
    </div>
  );
}

export default function ContactForm() {
  const [form, setForm] = useState({
    address: '', size: '', type: '', budget: '', name: '', phone: '', lineId: '', email: '', time: '',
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

  const set = (key: FormKey) => (value: string) => setForm((prev) => ({ ...prev, [key]: value }));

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
        <div className="w-16 h-16 rounded-full bg-brand flex items-center justify-center">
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

      <Field id="cf-address" label="房屋所在地／建案名稱" value={form.address} onChange={set('address')} placeholder="例：台北市大安區 / 某建案" />
      <PillGroup id="cf-size" label="空間坪數" options={SIZES} value={form.size} onChange={set('size')} />
      <PillGroup id="cf-type" label="空間性質" options={TYPES} value={form.type} onChange={set('type')} />
      <Field id="cf-budget" label="房屋預算" value={form.budget} onChange={set('budget')} placeholder="例：150萬" />
      <Field id="cf-name" label="您的姓名" value={form.name} onChange={set('name')} required />
      <Field id="cf-phone" label="連絡電話" type="tel" value={form.phone} onChange={set('phone')} required />
      <Field id="cf-line" label="Line ID" value={form.lineId} onChange={set('lineId')} />
      <Field id="cf-email" label="Email" type="email" value={form.email} onChange={set('email')} />
      <PillGroup id="cf-time" label="方便聯繫時間" options={TIMES} value={form.time} onChange={set('time')} />

      <div ref={widgetEl} />
      {turnstileFailed && (
        <p className="text-sm text-red-600">人機驗證載入失敗，請重新整理頁面，或直接以電話與我們聯繫。</p>
      )}

      {status === 'error' && (
        <p className="text-sm text-red-600" role="alert">{errorMsg}</p>
      )}

      <button
        type="submit"
        disabled={status === 'loading' || !turnstileToken}
        className="w-full px-8 py-4 bg-brand text-white rounded-full hover:bg-brand-dark transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {status === 'loading' ? '傳送中…' : '送出詢問'}
      </button>
    </form>
  );
}
