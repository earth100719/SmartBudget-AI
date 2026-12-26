import React, { useState } from 'react';
import { Loader2, Wallet, AlertCircle } from 'lucide-react';
import { authService } from '../services/authService.ts';
import { User } from '../types.ts';
import walletMascot from '../src/assets/images/wallet_mascot_login_1798255391883.jpg';

interface Props {
  onLoginSuccess: (user: User) => void;
}

export const AuthOverlay: React.FC<Props> = ({ onLoginSuccess }) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [imgFailed, setImgFailed] = useState(false);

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
      } else if (code === 'auth/unauthorized-domain') {
        setError(
          `โดเมน ${window.location.hostname} ยังไม่ได้รับอนุญาตใน Firebase กรุณาเพิ่มโดเมนนี้ใน Firebase Console > Authentication > Settings > Authorized domains`
        );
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
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-[#F4F1FF] via-[#FAF8FF] to-[#EEF9F6] px-4 py-10">
      <div className="w-full max-w-md bg-white rounded-[2.25rem] border border-[#ECE8F4] shadow-[0_18px_48px_rgba(108,92,231,0.09)] overflow-hidden">
        <div className="px-8 pt-10 pb-6 text-center">
          <div className="mx-auto w-44 h-44 rounded-3xl overflow-hidden bg-[#FAF8FF] mb-6 flex items-center justify-center">
            {!imgFailed ? (
              <img
                src={walletMascot}
                alt="ภาพประกอบกระเป๋าเงิน SmartBudget"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-24 h-24 rounded-3xl bg-[#F3F0FF] text-[#6C5CE7] flex items-center justify-center">
                <Wallet className="w-12 h-12" />
              </div>
            )}
          </div>

          <h1 className="font-display text-3xl font-bold tracking-tight text-[#2E2A3B]">
            SmartBudget
          </h1>
          <p className="text-sm text-[#6B657B] mt-2 leading-relaxed">
            สมุดบันทึกรายจ่ายรายเดือนที่ดูง่าย สบายตา และซิงค์ข้อมูลเก็บไว้ให้ตลอดเวลา
          </p>
        </div>

        <div className="px-8 pb-10 space-y-4">
          {error && (
            <div className="flex items-start gap-2.5 text-[#B4432C] text-xs font-medium bg-[#FFF1EC] p-3.5 rounded-2xl border border-[#F8D3C6]">
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="button"
            onClick={handleGoogleLogin}
            disabled={loading}
            className="w-full min-h-[52px] py-3.5 px-5 bg-[#6C5CE7] hover:bg-[#5A4BD1] text-white rounded-2xl font-semibold text-sm flex items-center justify-center gap-3 transition-all shadow-[0_8px_20px_rgba(108,92,231,0.22)] disabled:opacity-60 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C5CE7] focus-visible:ring-offset-2"
          >
            {loading ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <span className="w-6 h-6 rounded-full bg-white flex items-center justify-center flex-shrink-0">
                <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#EA4335"
                    d="M12 10.2v3.9h5.4c-.2 1.3-1.5 3.9-5.4 3.9-3.2 0-5.9-2.7-5.9-6s2.7-6 5.9-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.4 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12S6.8 21.5 12 21.5c6.9 0 9.1-4.8 9.1-7.3 0-.5-.1-.9-.1-1.3H12z"
                  />
                </svg>
              </span>
            )}
            <span className="whitespace-nowrap">
              {loading ? 'กำลังเข้าสู่ระบบ...' : 'เข้าสู่ระบบด้วย Google'}
            </span>
          </button>

          <p className="text-center text-xs text-[#6B657B] pt-1">
            เก็บข้อมูลส่วนตัวบนคลาวด์อย่างปลอดภัย · ไม่หยุดพักเอง
          </p>
        </div>
      </div>
    </div>
  );
};
