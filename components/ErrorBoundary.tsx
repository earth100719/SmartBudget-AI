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
        <div className="min-h-screen flex items-center justify-center bg-[#FAF8FF] px-4">
          <div className="max-w-md w-full bg-white rounded-3xl border border-[#ECE8F4] p-8 text-center shadow-[0_12px_36px_rgba(74,63,115,0.06)]">
            <div className="inline-flex p-4 bg-[#FFF1EC] text-[#E76F51] rounded-2xl mb-4">
              <AlertCircle className="w-8 h-8" />
            </div>
            <h2 className="font-display text-xl font-bold text-[#2E2A3B] mb-2">
              ไม่สามารถแสดงผลหน้านี้ได้
            </h2>
            <p className="text-sm text-[#6B657B] mb-6 leading-relaxed">
              {this.state.errorMessage}
            </p>
            <button
              onClick={() => window.location.reload()}
              className="w-full min-h-[48px] py-3 bg-[#6C5CE7] text-white rounded-2xl font-semibold text-sm flex items-center justify-center gap-2 hover:bg-[#5A4BD1] transition-colors"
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
