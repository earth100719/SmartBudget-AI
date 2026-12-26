import React, { useState } from 'react';
import { X, Delete, Check } from 'lucide-react';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onApply: (value: string) => void;
}

function safeEvaluate(expr: string): number {
  const sanitized = expr.replace(/×/g, '*').replace(/÷/g, '/').replace(/\s+/g, '');
  if (!sanitized || !/^[0-9+\-*/.]+$/.test(sanitized)) {
    throw new Error('Invalid expression');
  }

  const tokens = sanitized.match(/(\d+(?:\.\d+)?|\.\d+|[+\-*/])/g);
  if (!tokens || tokens.length === 0) {
    throw new Error('Empty expression');
  }

  // Handle leading unary minus or plus
  const normalized: (number | string)[] = [];
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    const prev = i === 0 ? null : tokens[i - 1];
    if ((t === '-' || t === '+') && (prev === null || '+-*/'.includes(prev))) {
      const next = tokens[i + 1];
      if (!next || '+-*/'.includes(next)) throw new Error('Invalid unary');
      normalized.push(parseFloat(t + next));
      i++;
    } else if ('+-*/'.includes(t)) {
      normalized.push(t);
    } else {
      normalized.push(parseFloat(t));
    }
  }

  // First pass: * and /
  const pass1: (number | string)[] = [];
  for (let i = 0; i < normalized.length; i++) {
    const item = normalized[i];
    if (item === '*' || item === '/') {
      const left = pass1.pop();
      const right = normalized[++i];
      if (typeof left !== 'number' || typeof right !== 'number') {
        throw new Error('Invalid operand');
      }
      if (item === '/' && right === 0) throw new Error('Divide by zero');
      pass1.push(item === '*' ? left * right : left / right);
    } else {
      pass1.push(item);
    }
  }

  // Second pass: + and -
  let total = pass1[0];
  if (typeof total !== 'number') throw new Error('Invalid start');
  for (let i = 1; i < pass1.length; i += 2) {
    const op = pass1[i];
    const right = pass1[i + 1];
    if (typeof right !== 'number') throw new Error('Invalid rhs');
    if (op === '+') total += right;
    else if (op === '-') total -= right;
  }

  if (!Number.isFinite(total)) throw new Error('Non-finite result');
  return Math.round(total * 100) / 100;
}

export const Calculator: React.FC<Props> = ({ isOpen, onClose, onApply }) => {
  const [display, setDisplay] = useState('0');
  const [expression, setExpression] = useState('');

  const handleDigit = (digit: string) => {
    if (display === 'Error') {
      setDisplay(digit === '.' ? '0.' : digit);
      setExpression(digit === '.' ? '0.' : digit);
      return;
    }
    if (digit === '.' && display.includes('.')) return;
    setDisplay((prev) => (prev === '0' && digit !== '.' ? digit : prev + digit));
    setExpression((prev) => prev + digit);
  };

  const handleOperator = (op: string) => {
    if (display === 'Error') return;
    if (!expression && op === '-') {
      setDisplay('-');
      setExpression('-');
      return;
    }
    if (!expression) return;
    const trimmed = expression.trimEnd();
    if (/[+\-×÷]$/.test(trimmed)) {
      setExpression(trimmed.slice(0, -1) + op + ' ');
    } else {
      setExpression(`${trimmed} ${op} `);
    }
    setDisplay('0');
  };

  const calculate = () => {
    try {
      const result = safeEvaluate(expression || display);
      const formatted = String(result);
      setDisplay(formatted);
      setExpression(formatted);
    } catch {
      setDisplay('Error');
      setExpression('');
    }
  };

  const clear = () => {
    setDisplay('0');
    setExpression('');
  };

  const deleteLast = () => {
    if (display === 'Error') {
      clear();
      return;
    }
    if (display.length > 1) {
      setDisplay(display.slice(0, -1));
      setExpression(expression.slice(0, -1));
    } else {
      setDisplay('0');
      setExpression((prev) => prev.trimEnd().slice(0, -1));
    }
  };

  if (!isOpen) return null;

  const buttons = [
    { label: 'C', action: clear, cls: 'bg-[#FFF1EC] text-[#D55E40] hover:bg-[#FFE3D9]' },
    {
      label: 'DEL',
      action: deleteLast,
      cls: 'bg-[#FEF7E3] text-[#B88412] hover:bg-[#FCEEC7]',
      icon: <Delete className="w-5 h-5" />,
    },
    { label: '÷', action: () => handleOperator('÷'), cls: 'bg-[#F3F0FF] text-[#6C5CE7] hover:bg-[#E7E1FF]' },
    { label: '×', action: () => handleOperator('×'), cls: 'bg-[#F3F0FF] text-[#6C5CE7] hover:bg-[#E7E1FF]' },
    { label: '7', action: () => handleDigit('7') },
    { label: '8', action: () => handleDigit('8') },
    { label: '9', action: () => handleDigit('9') },
    { label: '-', action: () => handleOperator('-'), cls: 'bg-[#F3F0FF] text-[#6C5CE7] hover:bg-[#E7E1FF]' },
    { label: '4', action: () => handleDigit('4') },
    { label: '5', action: () => handleDigit('5') },
    { label: '6', action: () => handleDigit('6') },
    { label: '+', action: () => handleOperator('+'), cls: 'bg-[#F3F0FF] text-[#6C5CE7] hover:bg-[#E7E1FF]' },
    { label: '1', action: () => handleDigit('1') },
    { label: '2', action: () => handleDigit('2') },
    { label: '3', action: () => handleDigit('3') },
    {
      label: '=',
      action: calculate,
      cls: 'bg-[#6C5CE7] text-white hover:bg-[#5A4BD1] row-span-2',
    },
    { label: '0', action: () => handleDigit('0'), colSpan: 'col-span-2' },
    { label: '.', action: () => handleDigit('.') },
  ];

  const handleApply = () => {
    const val = display === 'Error' ? '0' : display;
    if (parseFloat(val) > 0) {
      onApply(val);
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-4 bg-[#2E2A3B]/40 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="bg-white w-full max-w-sm rounded-[2rem] border border-[#ECE8F4] shadow-[0_24px_60px_rgba(46,42,59,0.18)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 flex justify-between items-center border-b border-[#F1EEF7]">
          <span className="font-display font-bold text-base text-[#2E2A3B]">
            เครื่องคิดเลข
          </span>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[40px] min-h-[40px] flex items-center justify-center text-[#6B657B] hover:bg-[#FAF8FF] rounded-xl transition-colors"
            aria-label="ปิดเครื่องคิดเลข"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-6 py-6 bg-[#FAF8FF] text-right">
          <div className="text-[#6B657B] text-xs h-5 mb-1 overflow-hidden truncate tabular-nums">
            {expression || '0'}
          </div>
          <div className="font-display text-4xl font-bold text-[#2E2A3B] truncate tabular-nums">
            {display}
          </div>
        </div>

        <div className="p-4 grid grid-cols-4 gap-2.5">
          {buttons.map((btn, i) => (
            <button
              key={i}
              type="button"
              onClick={btn.action}
              className={`min-h-[56px] flex items-center justify-center rounded-2xl font-display font-bold text-lg transition-all active:scale-95 ${
                btn.colSpan || ''
              } ${
                btn.cls ||
                'bg-[#FAF8FF] text-[#2E2A3B] hover:bg-[#F1EEF7] border border-[#ECE8F4]'
              }`}
            >
              {btn.icon || btn.label}
            </button>
          ))}
        </div>

        <div className="px-4 pb-5 pt-1">
          <button
            type="button"
            onClick={handleApply}
            className="w-full min-h-[50px] bg-[#2A9D8F] hover:bg-[#23877B] text-white rounded-2xl font-semibold text-sm flex items-center justify-center gap-2 transition-colors shadow-[0_8px_18px_rgba(42,157,143,0.2)]"
          >
            <Check className="w-4 h-4" /> ใช้ยอดเงินนี้
          </button>
        </div>
      </div>
    </div>
  );
};
