import React, { useState } from 'react';
import { Trash2, Pencil, Check, X } from 'lucide-react';
import { Expense, ExpenseCategory } from '../types.ts';
import { CATEGORY_META, ORDERED_CATEGORIES } from './categoryMeta.tsx';
import { VALIDATION_LIMITS } from '../services/validation.ts';

interface Props {
  expense: Expense;
  onDelete: (id: string) => void;
  onUpdate: (updated: Expense) => Promise<void>;
}

export const ExpenseItem: React.FC<Props> = ({ expense, onDelete, onUpdate }) => {
  const [isEditing, setIsEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const [editDesc, setEditDesc] = useState(expense.description);
  const [editAmount, setEditAmount] = useState(String(expense.amount));
  const [editCategory, setEditCategory] = useState<ExpenseCategory>(expense.category);

  const meta = CATEGORY_META[expense.category] || CATEGORY_META[ExpenseCategory.OTHERS];

  const handleOpenEdit = () => {
    setEditDesc(expense.description);
    setEditAmount(String(expense.amount));
    setEditCategory(expense.category);
    setConfirmDelete(false);
    setIsEditing(true);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseFloat(editAmount);
    if (!Number.isFinite(parsed) || parsed <= 0 || isSaving) return;

    setIsSaving(true);
    try {
      await onUpdate({
        ...expense,
        description: (editDesc.trim() || editCategory).slice(
          0,
          VALIDATION_LIMITS.DESCRIPTION_MAX_LENGTH
        ),
        category: editCategory,
        amount: Math.min(Math.round(parsed * 100) / 100, VALIDATION_LIMITS.MAX_AMOUNT),
      });
      setIsEditing(false);
    } finally {
      setIsSaving(false);
    }
  };

  if (isEditing) {
    return (
      <form
        onSubmit={handleSaveEdit}
        className="p-4 bg-[#FAF8FF] border border-[#D9D1F7] rounded-2xl space-y-3"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <input
            type="text"
            maxLength={VALIDATION_LIMITS.DESCRIPTION_MAX_LENGTH}
            value={editDesc}
            onChange={(e) => setEditDesc(e.target.value)}
            placeholder="รายละเอียดรายการ"
            className="w-full px-3.5 py-2.5 bg-white border border-[#ECE8F4] rounded-xl text-sm font-medium text-[#2E2A3B] focus:outline-none focus:ring-2 focus:ring-[#6C5CE7]"
          />
          <select
            value={editCategory}
            onChange={(e) => setEditCategory(e.target.value as ExpenseCategory)}
            className="w-full px-3.5 py-2.5 bg-white border border-[#ECE8F4] rounded-xl text-sm font-medium text-[#2E2A3B] focus:outline-none focus:ring-2 focus:ring-[#6C5CE7]"
          >
            {ORDERED_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="relative flex-1 min-w-[140px]">
            <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-[#6B657B]">
              ฿
            </span>
            <input
              type="number"
              step="any"
              min="0.01"
              max={VALIDATION_LIMITS.MAX_AMOUNT}
              value={editAmount}
              onChange={(e) => setEditAmount(e.target.value)}
              className="w-full pl-8 pr-3.5 py-2 bg-white border border-[#ECE8F4] rounded-xl text-sm font-semibold text-[#2E2A3B] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#6C5CE7]"
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsEditing(false)}
              className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[#ECE8F4] bg-white text-xs font-medium text-[#6B657B] hover:text-[#2E2A3B] flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <X className="w-3.5 h-3.5" /> ยกเลิก
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-[#6C5CE7] hover:bg-[#5A4BD1] text-white text-xs font-semibold flex items-center gap-1 whitespace-nowrap shrink-0 disabled:opacity-60"
            >
              <Check className="w-3.5 h-3.5" /> บันทึก
            </button>
          </div>
        </div>
      </form>
    );
  }

  return (
    <div className="flex items-center justify-between gap-3 py-3.5 px-2 sm:px-3 border-b border-[#F1EEF7] last:border-b-0 hover:bg-[#FAF8FF] rounded-2xl transition-colors">
      <div className="flex items-center gap-3.5 min-w-0">
        <div
          className={`w-11 h-11 rounded-2xl flex items-center justify-center flex-shrink-0 ${meta.bgClass} ${meta.iconClass}`}
        >
          {meta.renderIcon('w-5 h-5')}
        </div>
        <div className="min-w-0">
          <p className="font-semibold text-sm text-[#2E2A3B] truncate">
            {expense.description || expense.category}
          </p>
          <p className="text-xs text-[#6B657B] mt-0.5 truncate">
            <span>{meta.shortLabel}</span>
            <span className="mx-1.5" aria-hidden="true">·</span>
            <span className="tabular-nums">{expense.date}</span>
          </p>
        </div>
      </div>

      <div className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0">
        <span className="font-display font-bold text-sm sm:text-base text-[#2E2A3B] tabular-nums mr-1">
          ฿{expense.amount.toLocaleString()}
        </span>

        {confirmDelete ? (
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onDelete(expense.id)}
              className="min-h-[36px] px-2.5 py-1.5 rounded-xl bg-[#E76F51] hover:bg-[#D55E40] text-white text-xs font-semibold whitespace-nowrap shrink-0"
            >
              ลบเลย
            </button>
            <button
              type="button"
              onClick={() => setConfirmDelete(false)}
              className="min-h-[36px] px-2 py-1.5 rounded-xl bg-[#F2F0F7] text-[#6B657B] text-xs font-medium whitespace-nowrap shrink-0"
            >
              ยกเลิก
            </button>
          </div>
        ) : (
          <>
            <button
              type="button"
              onClick={handleOpenEdit}
              className="min-w-[40px] min-h-[40px] flex items-center justify-center text-[#8B849B] hover:text-[#6C5CE7] hover:bg-[#F3F0FF] rounded-xl transition-colors"
              title="แก้ไขรายการ"
              aria-label="แก้ไขรายการ"
            >
              <Pencil className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="min-w-[40px] min-h-[40px] flex items-center justify-center text-[#8B849B] hover:text-[#D55E40] hover:bg-[#FFF1EC] rounded-xl transition-colors"
              title="ลบรายการ"
              aria-label="ลบรายการ"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </>
        )}
      </div>
    </div>
  );
};
