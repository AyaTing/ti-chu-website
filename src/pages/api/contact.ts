import type { APIRoute } from 'astro';
import { Resend } from 'resend';

export const prerender = false;

const MAX_FIELD_LENGTH = 200;

const toStr = (v: unknown) => typeof v === 'string' ? v : '';

async function verifyTurnstile(token: string, secret: string, ip: string | null): Promise<boolean> {
  const form = new FormData();
  form.append('secret', secret);
  form.append('response', token);
  if (ip) form.append('remoteip', ip);
  try {
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      body: form,
      signal: AbortSignal.timeout(10_000),
    });
    const data = (await res.json()) as { success?: boolean };
    return data.success === true;
  } catch {
    return false;
  }
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export const POST: APIRoute = async ({ request }) => {
  const apiKey = import.meta.env.RESEND_API_KEY as string;
  const toEmail = import.meta.env.CONTACT_EMAIL as string;
  const turnstileSecret = import.meta.env.TURNSTILE_SECRET_KEY as string;

  if (!apiKey || !toEmail || !turnstileSecret) {
    return new Response(JSON.stringify({ error: 'Server misconfiguration' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return new Response(JSON.stringify({ error: 'Invalid request' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const name = toStr(body['name']);
  const phone = toStr(body['phone']);
  const lineId = toStr(body['lineId']);
  const email = toStr(body['email']);
  const address = toStr(body['address']);
  const size = toStr(body['size']);
  const type = toStr(body['type']);
  const budget = toStr(body['budget']);
  const time = toStr(body['time']);

  // Honeypot: bots fill the hidden field. Reply success so they don't retry, but send nothing.
  if (toStr(body['website'])) {
    return new Response(JSON.stringify({ success: true }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  if ([name, phone, lineId, email, address, size, type, budget, time].some((v) => v.length > MAX_FIELD_LENGTH)) {
    return new Response(JSON.stringify({ error: '欄位內容過長' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  if (!name || !phone) {
    return new Response(JSON.stringify({ error: '姓名與電話為必填' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  // Turnstile: verify the visitor is human before spending a Resend send.
  const turnstileToken = toStr(body['turnstileToken']);
  if (!turnstileToken || turnstileToken.length > 2048) {
    return new Response(JSON.stringify({ error: '請先完成人機驗證' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }
  const ip = request.headers.get('CF-Connecting-IP');
  if (!(await verifyTurnstile(turnstileToken, turnstileSecret, ip))) {
    return new Response(JSON.stringify({ error: '人機驗證失敗，請重新驗證後再送出' }), {
      status: 403,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const resend = new Resend(apiKey);

  const html = `
    <h2>帝筑室內設計｜新詢問表單</h2>
    <table cellpadding="8" style="border-collapse:collapse;width:100%;max-width:500px">
      <tr><td style="background:#f5f5f5;font-weight:bold;width:40%">姓名</td><td>${escapeHtml(name)}</td></tr>
      <tr><td style="background:#f5f5f5;font-weight:bold">連絡電話</td><td>${escapeHtml(phone)}</td></tr>
      <tr><td style="background:#f5f5f5;font-weight:bold">Line ID</td><td>${lineId ? escapeHtml(lineId) : '—'}</td></tr>
      <tr><td style="background:#f5f5f5;font-weight:bold">Email</td><td>${email ? escapeHtml(email) : '—'}</td></tr>
      <tr><td style="background:#f5f5f5;font-weight:bold">房屋所在地／建案名稱</td><td>${address ? escapeHtml(address) : '—'}</td></tr>
      <tr><td style="background:#f5f5f5;font-weight:bold">空間坪數</td><td>${size ? escapeHtml(size) : '—'}</td></tr>
      <tr><td style="background:#f5f5f5;font-weight:bold">空間性質</td><td>${type ? escapeHtml(type) : '—'}</td></tr>
      <tr><td style="background:#f5f5f5;font-weight:bold">房屋預算</td><td>${budget ? escapeHtml(budget) : '—'}</td></tr>
      <tr><td style="background:#f5f5f5;font-weight:bold">方便聯繫時間</td><td>${time ? escapeHtml(time) : '—'}</td></tr>
    </table>
  `;

  const { error } = await resend.emails.send({
    // 測試模式用 onboarding@resend.dev，買網域後改成 contact@your-domain.com
    from: 'onboarding@resend.dev',
    to: toEmail,
    subject: `【帝筑】新詢問：${name.replace(/[\r\n]/g, ' ')}`,
    html,
  });

  if (error) {
    console.error('Resend send failed:', error.message);
    return new Response(JSON.stringify({ error: '發送失敗，請稍後再試' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  return new Response(JSON.stringify({ success: true }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
};
