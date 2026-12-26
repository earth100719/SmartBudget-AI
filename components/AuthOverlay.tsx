import React, { useState } from 'react';
import { Loader2, Wallet, AlertCircle, ShieldCheck } from 'lucide-react';
import { authService } from '../services/authService.ts';
import { User } from '../types.ts';

interface Props {
  onLoginSuccess: (user: User) => void;
}

export const AuthOverlay: React.FC<Props> = ({ onLoginSuccess }) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleGoogleLogin = async () => {
    setError('');
    setLoading(true);
    try {
      const user = await authService.signInWithGoogle();
      onLoginSuccess(user);
    } catch (err: any) {
      const code = err?.code || '';
      if (code === 'auth/popup-closed-by-user') {
        setError('ปิดหน้าต่างเข้าสู่ระบบก่อนดำเนินการเสร็จสิ้น กรุณาลองใหม่อีกครั้ง');
      } else if (code === 'auth/popup-blocked') {
        setError('เบราว์เซอร์บล็อกหน้าต่างป๊อปอัป กรุณาอนุญาตป๊อปอัปแล้วลองใหม่อีกครั้ง');
      } else if (code === 'auth/network-request-failed') {
        setError('เชื่อมต่อเครือข่ายไม่ได้ กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองใหม่');
      } else {
        setError(err?.message || 'ไม่สามารถเข้าสู่ระบบได้ กรุณาลองใหม่อีกครั้ง');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950 px-4">
      <div className="absolute inset-0 overflow-hidden opacity-30 pointer-events-none">
        <div className="absolute top-0 left-0 w-full h-full bg-[radial-gradient(circle_at_50%_50%,#4f46e5_0%,transparent_50%)]"></div>
      </div>

      <div className="w-full max-w-md relative z-10">
        <div className="bg-white/95 backdrop-blur-xl rounded-[3rem] shadow-2xl overflow-hidden border border-white/20">
          <div className="p-8 pt-12 text-center">
            <div className="inline-flex p-5 bg-indigo-600 rounded-[2rem] text-white mb-6 shadow-xl shadow-indigo-200">
              <Wallet className="w-10 h-10" />
            </div>
            <h2 className="text-4xl font-black text-slate-900 tracking-tighter mb-2">
              SmartBudget
            </h2>
            <p className="text-slate-500 text-sm font-medium tracking-wide">
              จัดการเงินรายเดือนง่ายๆ ข้อมูลซิงค์บนคลาวด์ตลอดเวลา
            </p>
          </div>

          <div className="px-8 pb-12 space-y-5">
            {error && (
              <div className="flex items-start gap-2 text-red-600 text-xs font-bold bg-red-50 p-4 rounded-2xl border border-red-100">
                <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="button"
              onClick={handleGoogleLogin}
              disabled={loading}
              className="w-full py-4 px-5 bg-slate-900 text-white rounded-2xl font-black text-base flex items-center justify-center gap-3 hover:bg-slate-800 transition-all shadow-xl disabled:opacity-60 active:scale-[0.99]"
            >
              {loading ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <svg className="w-5 h-5" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#EA4335"
                    d="M12 10.2v3.9h5.4c-.2 1.3-1.5 3.9-5.4 3.9-3.2 0-5.9-2.7-5.9-6s2.7-6 5.9-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.4 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12S6.8 21.5 12 21.5c6.9 0 9.1-4.8 9.1-7.3 0-.5-.1-.9-.1-1.3H12z"
                  />
                </svg>
              )}
              <span>{loading ? 'กำลังเข้าสู่ระบบ...' : 'เข้าสู่ระบบด้วย Google'}</span>
            </button>

            <div className="flex items-center justify-center gap-2 text-xs text-slate-500 font-medium pt-2">
              <ShieldCheck className="w-4 h-4 text-emerald-500 flex-shrink-0" />
              <span>ฐานข้อมูล Firebase Cloud Firestore — ไม่หยุดพักแม้ไม่ได้ใช้นาน</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
