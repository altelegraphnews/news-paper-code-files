'use client';

import { useEffect, useState } from 'react';
import { API_URL } from '@/lib/api';
import { Send, CheckCircle2, Loader2 } from 'lucide-react';

const inputClass =
  'w-full rounded-sm border px-4 py-2.5 text-sm font-body focus:outline-none focus:ring-2 focus:ring-accent/40 focus:border-accent/50 transition-colors';
const inputStyle = {
  background: 'var(--color-surface)',
  borderColor: 'var(--color-border)',
  color: 'var(--color-text-primary)',
} as React.CSSProperties;

const labelClass = 'block font-arabic text-sm font-medium mb-1.5';
const labelStyle = { color: 'var(--color-text-primary)' } as React.CSSProperties;

const KINDS = [
  { value: 'problem', label: 'مشكلة في الموقع', hint: 'صفحة لا تعمل، صورة لا تظهر، رابط معطّل…' },
  { value: 'correction', label: 'خطأ في مقال', hint: 'خطأ إملائي أو معلومة غير دقيقة أو اسم كاتب خاطئ…' },
  { value: 'suggestion', label: 'اقتراح تعديل', hint: 'فكرة لتحسين الموقع أو المحتوى' },
  { value: 'other', label: 'أخرى', hint: '' },
] as const;

type Kind = (typeof KINDS)[number]['value'];

// Hidden from people, visible to bots; see the same field in SubmitForm.
const honeypotStyle: React.CSSProperties = {
  position: 'absolute', width: 1, height: 1, padding: 0, margin: -1, overflow: 'hidden',
  clip: 'rect(0 0 0 0)', clipPath: 'inset(50%)', whiteSpace: 'nowrap', border: 0,
};

export default function ReportForm() {
  const [kind, setKind] = useState<Kind>('problem');
  const [message, setMessage] = useState('');
  const [pageUrl, setPageUrl] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [website, setWebsite] = useState(''); // honeypot
  const [status, setStatus] = useState<'idle' | 'sending' | 'success' | 'error'>('idle');
  const [error, setError] = useState('');

  // Arriving from a page of the site (e.g. the footer link on an article)
  // fills in which page the report is about.
  useEffect(() => {
    const fromQuery = new URLSearchParams(window.location.search).get('page');
    const ref = document.referrer;
    const sameSite = ref && new URL(ref).origin === window.location.origin && !ref.includes('/report');
    if (fromQuery) setPageUrl(fromQuery);
    else if (sameSite) setPageUrl(ref);
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (message.trim().length < 10) { setError('يرجى وصف المشكلة أو الاقتراح بشيءٍ من التفصيل (10 أحرف على الأقل).'); return; }
    if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { setError('البريد الإلكتروني غير صحيح.'); return; }

    setStatus('sending');
    try {
      const res = await fetch(`${API_URL}/reports`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind, message: message.trim(), pageUrl, name: name.trim(), email: email.trim(), website }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.success === false) {
        throw new Error(data.details?.[0]?.message || data.message || 'تعذّر الإرسال، يرجى المحاولة لاحقاً.');
      }
      setStatus('success');
      setMessage('');
    } catch (err: any) {
      setError(err.message || 'حدث خطأ ما.');
      setStatus('error');
    }
  };

  if (status === 'success') {
    return (
      <div className="relative rounded-sm border p-8 text-center" style={{ background: 'var(--color-surface)', borderColor: 'var(--color-border)' }}>
        <span className="absolute -top-px left-1/2 -translate-x-1/2 morse-line w-24" aria-hidden="true" />
        <span className="inline-flex w-14 h-14 rounded-full bg-accent/15 ring-1 ring-accent/40 items-center justify-center mb-4">
          <CheckCircle2 className="w-6 h-6 text-accent-700 dark:text-accent-300" />
        </span>
        <h3 className="font-heading font-bold text-xl mb-2" style={{ color: 'var(--color-text-primary)' }}>
          شكراً لك، وصلنا بلاغك
        </h3>
        <p className="font-body leading-loose text-sm" style={{ color: 'var(--color-text-secondary)' }}>
          ستراجعه هيئة التحرير في أقرب وقت. ملاحظاتك تجعل التلغراف أفضل.
        </p>
        <button
          type="button"
          onClick={() => setStatus('idle')}
          className="mt-6 font-arabic text-sm text-accent-700 dark:text-accent-300 hover:text-accent underline decoration-accent/40 underline-offset-4"
        >
          إرسال بلاغ آخر
        </button>
      </div>
    );
  }

  const hint = KINDS.find((k) => k.value === kind)?.hint;

  return (
    <form onSubmit={submit} className="relative rounded-sm border p-6 sm:p-8" style={{ background: 'var(--color-surface)', borderColor: 'var(--color-border)' }}>
      <span className="absolute -top-px right-8 morse-line w-20" aria-hidden="true" />

      <input type="text" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} style={honeypotStyle} aria-hidden="true" />

      <fieldset>
        <legend className={labelClass} style={labelStyle}>نوع البلاغ <span className="text-accent">*</span></legend>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {KINDS.map((k) => (
            <label
              key={k.value}
              className={`cursor-pointer rounded-sm border px-3 py-2.5 text-center text-sm font-arabic transition-colors ${
                kind === k.value ? 'border-accent bg-accent/10 font-semibold' : 'hover:border-accent/50'
              }`}
              style={{ borderColor: kind === k.value ? undefined : 'var(--color-border)', color: 'var(--color-text-primary)' }}
            >
              <input type="radio" name="kind" value={k.value} checked={kind === k.value} onChange={() => setKind(k.value)} className="sr-only" />
              {k.label}
            </label>
          ))}
        </div>
        {hint && <p className="text-xs font-body mt-2" style={{ color: 'var(--color-text-muted)' }}>{hint}</p>}
      </fieldset>

      <div className="mt-5">
        <label htmlFor="report-message" className={labelClass} style={labelStyle}>التفاصيل <span className="text-accent">*</span></label>
        <textarea
          id="report-message"
          required
          className={`${inputClass} resize-y min-h-[150px] leading-loose`}
          style={inputStyle}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="صِف المشكلة أو التعديل الذي تقترحه…"
          rows={6}
          maxLength={4000}
        />
      </div>

      <div className="mt-4">
        <label htmlFor="report-page" className={labelClass} style={labelStyle}>رابط الصفحة أو المقال (اختياري)</label>
        <input id="report-page" dir="ltr" className={inputClass} style={inputStyle} value={pageUrl} onChange={(e) => setPageUrl(e.target.value)} placeholder="https://al-telegraph.com/…" />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
        <div>
          <label htmlFor="report-name" className={labelClass} style={labelStyle}>الاسم (اختياري)</label>
          <input id="report-name" className={inputClass} style={inputStyle} value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div>
          <label htmlFor="report-email" className={labelClass} style={labelStyle}>البريد الإلكتروني (اختياري، للرد عليك)</label>
          <input id="report-email" type="email" dir="ltr" className={inputClass} style={inputStyle} value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
        </div>
      </div>

      {error && <p className="mt-4 text-sm font-body" style={{ color: 'var(--color-danger, #9e2b25)' }}>{error}</p>}

      <div className="mt-6 flex justify-end">
        <button
          type="submit"
          disabled={status === 'sending'}
          className="inline-flex items-center gap-2 rounded-sm px-6 py-2.5 font-arabic font-bold text-sm text-white transition-colors disabled:opacity-60"
          style={{ background: 'var(--color-accent)' }}
        >
          {status === 'sending' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
          {status === 'sending' ? 'جارِ الإرسال…' : 'أرسِل البلاغ'}
        </button>
      </div>
    </form>
  );
}
