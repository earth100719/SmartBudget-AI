import React from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    let message = 'เกิดข้อผิดพลาดที่ไม่คาดคิด กรุณาลองโหลดหน้าใหม่อีกครั้ง';
    try {
      const parsed = JSON.parse(error.message);
      if (parsed && parsed.error && parsed.operationType) {
        if (String(parsed.error).includes('Quota exceeded')) {
          message =
            'โควต้าการใช้งานฐานข้อมูลรายวันเต็มแล้ว ระบบจะรีเซ็ตใหม่ในวันถัดไป';
        } else if (String(parsed.error).toLowerCase().includes('permission')) {
          message = 'คุณไม่มีสิทธิ์เข้าถึงข้อมูลนี้ กรุณาเข้าสู่ระบบใหม่อีกครั้ง';
        } else {
          message = String(parsed.error);
        }
      }
    } catch {
      if (error?.message) message = error.message;
    }
    return { hasError: true, errorMessage: message };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('Unhandled application error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-slate-50 px-4">
          <div className="max-w-md w-full bg-white rounded-[2rem] border border-slate-200 p-8 text-center shadow-sm">
            <div className="inline-flex p-4 bg-red-50 text-red-500 rounded-2xl mb-4">
              <AlertCircle className="w-8 h-8" />
            </div>
            <h2 className="text-xl font-black text-slate-900 mb-2">
              ไม่สามารถแสดงผลหน้านี้ได้
            </h2>
            <p className="text-sm text-slate-600 mb-6">{this.state.errorMessage}</p>
            <button
              onClick={() => window.location.reload()}
              className="w-full py-3.5 bg-indigo-600 text-white rounded-2xl font-bold flex items-center justify-center gap-2 hover:bg-indigo-700 transition-colors"
            >
              <RefreshCw className="w-4 h-4" />
              โหลดหน้าใหม่
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
