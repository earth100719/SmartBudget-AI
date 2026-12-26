import React, { useState, useEffect } from 'react';
import { X, Download, Smartphone, Copy, Check } from 'lucide-react';
import QRCode from 'qrcode';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  amount: number;
}

export const QRCodeModal: React.FC<Props> = ({ isOpen, onClose, amount }) => {
  const [promptPayId, setPromptPayId] = useState(
    () => localStorage.getItem('promptpay_id') || ''
  );
  const [qrUrl, setQrUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);

  const cleanId = promptPayId.replace(/[^0-9]/g, '');
  const isValidId = cleanId.length === 10 || cleanId.length === 13 || cleanId.length === 15;

  const generatePromptPayPayload = (target: string, amt: number) => {
    let tag = '01';
    let formatId = target;

    if (target.length === 10) {
      tag = '01';
      formatId = `0066${target.substring(1)}`;
    } else if (target.length === 13) {
      tag = '02';
      formatId = target;
    } else if (target.length === 15) {
      tag = '03';
      formatId = target;
    }

    const idField = `${tag}${String(formatId.length).padStart(2, '0')}${formatId}`;
    const merchantInfo = `0016A000000677010111${idField}`;
    const formattedAmt = amt.toFixed(2);

    const payload = [
      '000201',
      '010212',
      `29${String(merchantInfo.length).padStart(2, '0')}${merchantInfo}`,
      '5303764',
      `54${String(formattedAmt.length).padStart(2, '0')}${formattedAmt}`,
      '5802TH',
      '6304',
    ].join('');

    const crc16 = (data: string) => {
      let crc = 0xffff;
      for (let i = 0; i < data.length; i++) {
        crc ^= data.charCodeAt(i) << 8;
        for (let j = 0; j < 8; j++) {
          crc = (crc & 0x8000) !== 0 ? (crc << 1) ^ 0x1021 : crc << 1;
        }
      }
      return (crc & 0xffff).toString(16).toUpperCase().padStart(4, '0');
    };

    return payload + crc16(payload);
  };

  useEffect(() => {
    if (isOpen && isValidId && amount > 0) {
      const payload = generatePromptPayPayload(cleanId, amount);
      QRCode.toDataURL(
        payload,
        {
          width: 600,
          margin: 2,
          color: {
            dark: '#2E2A3B',
            light: '#ffffff',
          },
        },
        (err, url) => {
          if (!err) setQrUrl(url);
        }
      );
      localStorage.setItem('promptpay_id', promptPayId);
    } else {
      setQrUrl('');
    }
  }, [isOpen, cleanId, isValidId, promptPayId, amount]);

  const handleCopy = () => {
    if (!promptPayId) return;
    navigator.clipboard.writeText(promptPayId);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = () => {
    if (!qrUrl) return;
    const link = document.createElement('a');
    link.href = qrUrl;
    link.download = `PromptPay_${amount}THB.png`;
    link.click();
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-[#2E2A3B]/40 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-[2rem] border border-[#ECE8F4] w-full max-w-md overflow-hidden shadow-[0_24px_60px_rgba(46,42,59,0.18)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-[#F1EEF7] flex justify-between items-center">
          <h3 className="font-display font-bold text-base text-[#2E2A3B]">
            สร้าง QR พร้อมเพย์
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[40px] min-h-[40px] flex items-center justify-center text-[#6B657B] hover:bg-[#FAF8FF] rounded-xl transition-colors"
            aria-label="ปิดหน้าต่าง"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div>
            <label className="block text-xs font-medium text-[#6B657B] mb-2">
              เบอร์โทร / เลขบัตรประชาชน / E-Wallet
            </label>
            <div className="relative">
              <input
                type="text"
                inputMode="numeric"
                value={promptPayId}
                onChange={(e) => setPromptPayId(e.target.value)}
                placeholder="เช่น 08X-XXX-XXXX"
                className="w-full pl-4 pr-12 py-3 bg-[#FAF8FF] border border-[#ECE8F4] rounded-2xl focus:ring-2 focus:ring-[#6C5CE7] outline-none text-base font-medium text-[#2E2A3B] tabular-nums"
              />
              <button
                type="button"
                onClick={handleCopy}
                disabled={!promptPayId}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center absolute right-1.5 top-1/2 -translate-y-1/2 text-[#6B657B] hover:text-[#6C5CE7] disabled:opacity-40"
                aria-label="คัดลอกหมายเลข"
              >
                {copied ? (
                  <Check className="w-4 h-4 text-[#2A9D8F]" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          <div className="flex flex-col items-center justify-center bg-[#FAF8FF] rounded-3xl p-6 border border-[#ECE8F4] min-h-[260px]">
            {qrUrl ? (
              <>
                <div className="bg-white p-3 rounded-2xl border border-[#ECE8F4]">
                  <img
                    src={qrUrl}
                    alt="PromptPay QR Code"
                    className="w-48 h-48"
                  />
                </div>
                <p className="text-xs text-[#6B657B] mt-3">พร้อมเพย์ (PromptPay)</p>
                <p className="font-display text-xl font-bold text-[#2E2A3B] tabular-nums">
                  ฿{amount.toLocaleString()}
                </p>
              </>
            ) : (
              <div className="text-center text-[#6B657B] space-y-2">
                <Smartphone className="w-10 h-10 mx-auto text-[#BFB8D0]" />
                <p className="text-sm leading-relaxed">
                  {amount <= 0
                    ? 'ยอดคงเหลือต้องมากกว่า 0 บาท จึงจะสร้าง QR รับเงินได้'
                    : 'กรอกหมายเลขพร้อมเพย์ให้ครบ 10, 13 หรือ 15 หลัก'}
                </p>
              </div>
            )}
          </div>
        </div>

        <div className="px-6 py-4 bg-[#FAF8FF] border-t border-[#F1EEF7] grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[46px] px-4 rounded-2xl border border-[#ECE8F4] bg-white text-sm font-medium text-[#6B657B] hover:text-[#2E2A3B] transition-colors"
          >
            ปิด
          </button>
          <button
            type="button"
            onClick={handleDownload}
            disabled={!qrUrl}
            className="min-h-[46px] px-4 rounded-2xl bg-[#6C5CE7] hover:bg-[#5A4BD1] text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
          >
            <Download className="w-4 h-4" /> บันทึกรูป
          </button>
        </div>
      </div>
    </div>
  );
};
