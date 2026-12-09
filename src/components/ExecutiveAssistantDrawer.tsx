import { useCallback, useEffect, useState } from 'react';
import { Bot, Check, Copy, RefreshCw, Send, Sparkles, X } from 'lucide-react';
import type { AppDatabase, Language } from '../types/system.ts';

interface ExecutiveAssistantPanelProps {
  lang: Language;
  db?: AppDatabase | null;
  isModal?: boolean;
  onClose?: () => void;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  engine?: 'gemini' | 'deterministic';
}

export function ExecutiveAssistantPanel({
  lang,
  db,
  isModal = false,
  onClose,
}: ExecutiveAssistantPanelProps) {
  const [mode, setMode] = useState<'briefing' | 'chat'>('briefing');
  const [briefingText, setBriefingText] = useState('');
  const [briefingEngine, setBriefingEngine] = useState<'gemini' | 'deterministic'>(
    'deterministic'
  );
  const [loadingBriefing, setLoadingBriefing] = useState(false);

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const loadBriefing = useCallback(async () => {
    setLoadingBriefing(true);
    try {
      const res = db
        ? await fetch('/api/assistant/briefing', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ lang, db }),
          })
        : await fetch(`/api/assistant/briefing?lang=${lang}`);
      const data = await res.json();
      setBriefingText(data.reply || '');
      setBriefingEngine(data.engine || 'deterministic');
    } catch {
      setBriefingText(
        lang === 'ar'
          ? 'تعذر تحميل الموجز التنفيذي حالياً.'
          : 'Unable to load executive briefing.'
      );
    } finally {
      setLoadingBriefing(false);
    }
  }, [lang, db]);

  useEffect(() => {
    loadBriefing();
  }, [loadBriefing]);

  const sendPrompt = async (promptText: string) => {
    const trimmed = promptText.trim();
    if (!trimmed || sending) return;
    setMode('chat');
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setSending(true);
    try {
      const res = await fetch('/api/assistant/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: trimmed, lang, db }),
      });
      const data = await res.json();
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: data.reply || data.error || '',
          engine: data.engine,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text:
            lang === 'ar'
              ? 'حدث خطأ أثناء تحليل الطلب.'
              : 'Error processing request.',
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedId(id);
    window.setTimeout(() => setCopiedId(null), 1800);
  };

  const quickPrompts =
    lang === 'ar'
      ? [
          'ما هي المتابعات المتأخرة حالياً؟',
          'صياغة رسالة واتساب لمتابعة ICT-1003',
          'استعرض حالة الفرصة ICT-1002',
          'ما هي محافظ PM المستحقة للإغلاق؟',
        ]
      : [
          'Show overdue follow-ups',
          'Draft WhatsApp follow-up for ICT-1003',
          'Inspect opportunity ICT-1002',
          'List open PM folios due today or overdue',
        ];

  const containerClass = isModal
    ? 'w-full max-w-3xl rounded-[28px] bg-[#23262B] text-white border border-white/15 shadow-2xl overflow-hidden flex flex-col max-h-[85vh]'
    : 'rounded-[28px] bg-[#23262B] text-white border border-white/10 shadow-xl overflow-hidden flex flex-col min-h-[540px]';

  return (
    <div className={containerClass}>
      {/* Header */}
      <div className="px-6 py-5 border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-[#13D185] text-slate-950 flex items-center justify-center">
            <Bot className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-display text-lg font-bold">
              {lang === 'ar'
                ? 'المساعد الشخصي التنفيذي للعمليات التجارية'
                : 'Executive Commercial Operations Assistant'}
            </h2>
            <p className="text-xs text-white/60">
              {briefingEngine === 'gemini'
                ? lang === 'ar'
                  ? 'تحليل حي مدعوم بـ Gemini والبيانات التشغيلية'
                  : 'Live Gemini + Operational Data Analysis'
                : lang === 'ar'
                ? 'تحليل حي مباشر من بيانات المنظومة وتقارير OPERA'
                : 'Live Deterministic Analysis from Operational Data'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-white/10 rounded-xl">
            <button
              type="button"
              onClick={() => setMode('briefing')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                mode === 'briefing'
                  ? 'bg-white text-slate-900'
                  : 'text-white/75 hover:text-white'
              }`}
            >
              {lang === 'ar' ? 'الموجز اليومي' : 'Daily Briefing'}
            </button>
            <button
              type="button"
              onClick={() => setMode('chat')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                mode === 'chat'
                  ? 'bg-white text-slate-900'
                  : 'text-white/75 hover:text-white'
              }`}
            >
              {lang === 'ar' ? 'المحادثة والصياغة' : 'Chat & Drafting'}
            </button>
          </div>

          {isModal && onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-white/60 hover:text-white hover:bg-white/10 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-6 space-y-5">
        {mode === 'briefing' ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#13D185] flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                <span>
                  {lang === 'ar'
                    ? 'تحليل الحالة التشغيلية الحية'
                    : 'Live Operational Snapshot'}
                </span>
              </span>
              <button
                type="button"
                onClick={loadBriefing}
                disabled={loadingBriefing}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs cursor-pointer"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${loadingBriefing ? 'animate-spin' : ''}`}
                />
                <span>{lang === 'ar' ? 'تحديث' : 'Refresh'}</span>
              </button>
            </div>

            <div className="rounded-2xl bg-white/5 border border-white/10 p-5 text-sm leading-relaxed whitespace-pre-line tabular-nums">
              {loadingBriefing
                ? lang === 'ar'
                  ? 'جاري تحليل البيانات...'
                  : 'Analyzing live state...'
                : briefingText}
            </div>

            <div className="space-y-2 pt-2">
              <div className="text-xs text-white/60">
                {lang === 'ar' ? 'أوامر سريعة:' : 'Quick Actions:'}
              </div>
              <div className="flex flex-wrap gap-2">
                {quickPrompts.map((qp) => (
                  <button
                    key={qp}
                    type="button"
                    onClick={() => sendPrompt(qp)}
                    className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs text-white transition-colors cursor-pointer"
                  >
                    {qp}
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {messages.length === 0 && (
              <div className="py-6 text-center text-sm text-white/60 space-y-3">
                <p>
                  {lang === 'ar'
                    ? 'ابحث برقم الفرصة (مثل ICT-1002) أو اسم العميل، أو اطلب صياغة رسالة متابعة بالواتساب أو البريد الإلكتروني.'
                    : 'Search by ICT-XXXX ID or guest name, or ask to draft a WhatsApp/Email follow-up.'}
                </p>
                <div className="flex flex-wrap justify-center gap-2">
                  {quickPrompts.map((qp) => (
                    <button
                      key={qp}
                      type="button"
                      onClick={() => sendPrompt(qp)}
                      className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs text-white cursor-pointer"
                    >
                      {qp}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((m) => (
              <div
                key={m.id}
                className={`rounded-2xl p-4 text-sm whitespace-pre-line leading-relaxed ${
                  m.role === 'user'
                    ? 'bg-[#4AB8E8]/20 border border-[#4AB8E8]/40 text-white'
                    : 'bg-white/8 border border-white/10 text-white/95'
                }`}
              >
                <div className="flex items-center justify-between mb-1.5 text-[11px] text-white/50">
                  <span>
                    {m.role === 'user'
                      ? lang === 'ar'
                        ? 'أنت'
                        : 'You'
                      : lang === 'ar'
                      ? 'المساعد التنفيذي'
                      : 'Assistant'}
                  </span>
                  {m.role === 'assistant' && (
                    <button
                      type="button"
                      onClick={() => handleCopy(m.id, m.text)}
                      className="inline-flex items-center gap-1 hover:text-white cursor-pointer"
                    >
                      {copiedId === m.id ? (
                        <Check className="w-3 h-3 text-[#13D185]" />
                      ) : (
                        <Copy className="w-3 h-3" />
                      )}
                      <span>{copiedId === m.id ? 'Copied' : 'Copy'}</span>
                    </button>
                  )}
                </div>
                {m.text}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Input Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendPrompt(input);
        }}
        className="p-4 border-t border-white/10 flex items-center gap-2.5 bg-black/20"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={
            lang === 'ar'
              ? 'اكتب رقم فرصة ICT-XXXX أو اطلب تحليل أو صياغة رسالة...'
              : 'Ask about ICT-XXXX, overdue alerts, or draft a follow-up...'
          }
          className="flex-1 px-4 py-2.5 rounded-xl bg-white/10 border border-white/15 text-sm text-white placeholder:text-white/45 focus:outline-none focus:ring-2 focus:ring-[#13D185]"
        />
        <button
          type="submit"
          disabled={sending || !input.trim()}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#13D185] text-slate-950 font-semibold text-sm hover:opacity-90 disabled:opacity-40 cursor-pointer"
        >
          <Send className="w-4 h-4" />
          <span>{lang === 'ar' ? 'إرسال' : 'Send'}</span>
        </button>
      </form>
    </div>
  );
}
