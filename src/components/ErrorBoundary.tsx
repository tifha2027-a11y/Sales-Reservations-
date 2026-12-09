import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
  isQuotaError: boolean;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
      isQuotaError: false,
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    const raw = error?.message || 'حدث خطأ غير متوقع.';
    let friendly = raw;
    let isQuota = raw.toLowerCase().includes('quota exceeded');
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed.error === 'string') {
        friendly = parsed.error;
        if (parsed.error.toLowerCase().includes('quota exceeded')) {
          isQuota = true;
        }
      }
    } catch {
      // keep raw message
    }
    return {
      hasError: true,
      errorMessage: friendly,
      isQuotaError: isQuota,
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('Application ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#CFCBC4] p-6">
          <div className="w-full max-w-md rounded-3xl bg-white p-7 shadow-2xl border border-rose-200 text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-rose-100 text-rose-700 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h1 className="font-display text-lg font-bold text-slate-900">
              {this.state.isQuotaError
                ? 'تم تجاوز حد الحصة اليومية لـ Firestore'
                : 'تعذر إتمام العملية'}
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed break-words">
              {this.state.isQuotaError
                ? 'تم الوصول إلى الحد المجاني اليومي لقراءة/كتابة البيانات. يُعاد تصفير الحصة تلقائياً منتصف الليل بتوقيت المحيط الهادئ.'
                : this.state.errorMessage}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              <span>إعادة تحميل المنظومة</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
