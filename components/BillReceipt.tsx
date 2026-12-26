import React, { useMemo } from 'react';
import { BudgetState, ExpenseCategory } from '../types.ts';
import { CATEGORY_META } from './categoryMeta.tsx';

interface Props {
  state: BudgetState;
}

export const BillReceipt: React.FC<Props> = ({ state }) => {
  const { total, remaining, fixedBills, variableExpenses, monthLabel, dateLabel } =
    useMemo(() => {
      const fixed = state.expenses.filter(
        (e) => CATEGORY_META[e.category]?.isFixedBill
      );
      const variable = state.expenses.filter(
        (e) => !CATEGORY_META[e.category]?.isFixedBill
      );
      const sum = state.expenses.reduce((acc, e) => acc + e.amount, 0);
      const now = new Date();
      return {
        total: sum,
        remaining: state.salary - sum,
        fixedBills: fixed,
        variableExpenses: variable,
        monthLabel: now.toLocaleDateString('th-TH', {
          month: 'long',
          year: 'numeric',
        }),
        dateLabel: now.toLocaleDateString('th-TH', {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        }),
      };
    }, [state.expenses, state.salary]);

  const fixedTotal = fixedBills.reduce((s, e) => s + e.amount, 0);
  const variableTotal = variableExpenses.reduce((s, e) => s + e.amount, 0);

  return (
    <div className="bg-white rounded-[2rem] border border-[#ECE8F4] shadow-[0_12px_36px_rgba(74,63,115,0.06)] max-w-lg mx-auto overflow-hidden print:shadow-none print:border-slate-200">
      <div className="bg-[#FAF8FF] px-7 sm:px-9 pt-8 pb-6 text-center border-b border-dashed border-[#DFD8EE]">
        <p className="text-xs font-medium text-[#6C5CE7]">ใบสรุปงบประมาณรายเดือน</p>
        <h2 className="font-display text-2xl font-bold text-[#2E2A3B] mt-1">
          {monthLabel}
        </h2>
        <p className="text-xs text-[#6B657B] mt-1.5 tabular-nums">
          ออกสรุปเมื่อ {dateLabel} · {state.expenses.length} รายการ
        </p>
      </div>

      <div className="px-7 sm:px-9 py-7 space-y-6">
        <div className="flex items-center justify-between py-3 px-4 rounded-2xl bg-[#E8F7F4]">
          <span className="text-sm font-medium text-[#1E6B61]">รายได้ประจำเดือน</span>
          <span className="font-display text-xl font-bold text-[#1E6B61] tabular-nums">
            ฿{state.salary.toLocaleString()}
          </span>
        </div>

        {state.expenses.length === 0 ? (
          <p className="text-center text-sm text-[#6B657B] py-6">
            ยังไม่มีรายการค่าใช้จ่ายในเดือนนี้
          </p>
        ) : (
          <div className="space-y-6">
            {fixedBills.length > 0 && (
              <div>
                <div className="flex items-center justify-between pb-2 mb-2 border-b border-[#F1EEF7]">
                  <h3 className="text-xs font-semibold text-[#6B657B]">
                    ค่าใช้จ่ายประจำ ({fixedBills.length})
                  </h3>
                  <span className="text-xs font-semibold text-[#2E2A3B] tabular-nums">
                    ฿{fixedTotal.toLocaleString()}
                  </span>
                </div>
                <div className="space-y-2">
                  {fixedBills.map((expense) => {
                    const meta =
                      CATEGORY_META[expense.category] ||
                      CATEGORY_META[ExpenseCategory.OTHERS];
                    return (
                      <div
                        key={expense.id}
                        className="flex items-center justify-between gap-4 text-sm"
                      >
                        <div className="min-w-0">
                          <span className="text-[#2E2A3B] font-medium block truncate">
                            {expense.description || expense.category}
                          </span>
                          <span className="text-[11px] text-[#6B657B]">
                            {meta.shortLabel} · {expense.date}
                          </span>
                        </div>
                        <span className="text-[#2E2A3B] font-semibold tabular-nums flex-shrink-0">
                          ฿{expense.amount.toLocaleString()}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {variableExpenses.length > 0 && (
              <div>
                <div className="flex items-center justify-between pb-2 mb-2 border-b border-[#F1EEF7]">
                  <h3 className="text-xs font-semibold text-[#6B657B]">
                    ค่าใช้จ่ายทั่วไป ({variableExpenses.length})
                  </h3>
                  <span className="text-xs font-semibold text-[#2E2A3B] tabular-nums">
                    ฿{variableTotal.toLocaleString()}
                  </span>
                </div>
                <div className="space-y-2">
                  {variableExpenses.map((expense) => {
                    const meta =
                      CATEGORY_META[expense.category] ||
                      CATEGORY_META[ExpenseCategory.OTHERS];
                    return (
                      <div
                        key={expense.id}
                        className="flex items-center justify-between gap-4 text-sm"
                      >
                        <div className="min-w-0">
                          <span className="text-[#2E2A3B] font-medium block truncate">
                            {expense.description || expense.category}
                          </span>
                          <span className="text-[11px] text-[#6B657B]">
                            {meta.shortLabel} · {expense.date}
                          </span>
                        </div>
                        <span className="text-[#2E2A3B] font-semibold tabular-nums flex-shrink-0">
                          ฿{expense.amount.toLocaleString()}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        <div className="pt-5 border-t border-dashed border-[#DFD8EE] space-y-2.5">
          <div className="flex items-center justify-between text-sm text-[#6B657B]">
            <span>รายจ่ายรวมทั้งหมด</span>
            <span className="font-semibold text-[#2E2A3B] tabular-nums">
              ฿{total.toLocaleString()}
            </span>
          </div>
          <div className="flex items-center justify-between pt-2">
            <span className="font-display font-bold text-base text-[#2E2A3B]">
              ยอดคงเหลือสุทธิ
            </span>
            <span
              className={`font-display text-2xl font-bold tabular-nums ${
                remaining >= 0 ? 'text-[#2A9D8F]' : 'text-[#D55E40]'
              }`}
            >
              {remaining < 0 ? '-' : ''}฿{Math.abs(remaining).toLocaleString()}
            </span>
          </div>
        </div>
      </div>

      <div className="px-7 sm:px-9 py-5 bg-[#FAF8FF] border-t border-[#F1EEF7] text-center">
        <p className="text-xs text-[#6B657B]">
          บันทึกสม่ำเสมอ เพื่อเป้าหมายการเงินที่สบายใจ · SmartBudget
        </p>
      </div>
    </div>
  );
};
