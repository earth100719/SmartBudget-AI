import React, { useMemo } from 'react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';
import { Expense, ExpenseCategory } from '../types.ts';
import { CATEGORY_META } from './categoryMeta.tsx';

interface Props {
  expenses: Expense[];
  selectedCategory?: ExpenseCategory | 'ALL';
  onSelectCategory?: (category: ExpenseCategory | 'ALL') => void;
}

export const SpendingCharts: React.FC<Props> = ({
  expenses,
  selectedCategory = 'ALL',
  onSelectCategory,
}) => {
  const { data, total } = useMemo(() => {
    const categoryTotals: Partial<Record<ExpenseCategory, number>> = {};
    let sum = 0;
    expenses.forEach((e) => {
      categoryTotals[e.category] = (categoryTotals[e.category] || 0) + e.amount;
      sum += e.amount;
    });

    const rows = (Object.entries(categoryTotals) as [ExpenseCategory, number][])
      .map(([category, value]) => ({
        category,
        name: CATEGORY_META[category]?.shortLabel || category,
        fullName: category,
        value,
        color: CATEGORY_META[category]?.chartColor || '#A9A2BC',
        percent: sum > 0 ? (value / sum) * 100 : 0,
      }))
      .sort((a, b) => b.value - a.value);

    return { data: rows, total: sum };
  }, [expenses]);

  if (expenses.length === 0) return null;

  const handleToggle = (category: ExpenseCategory) => {
    if (!onSelectCategory) return;
    onSelectCategory(selectedCategory === category ? 'ALL' : category);
  };

  return (
    <div className="bg-white p-6 rounded-3xl border border-[#ECE8F4] shadow-[0_4px_20px_rgba(74,63,115,0.04)]">
      <div className="flex items-center justify-between gap-2 mb-4">
        <h3 className="font-display font-bold text-base text-[#2E2A3B]">
          สัดส่วนการใช้จ่าย
        </h3>
        {selectedCategory !== 'ALL' && onSelectCategory && (
          <button
            type="button"
            onClick={() => onSelectCategory('ALL')}
            className="text-xs font-medium text-[#6C5CE7] hover:text-[#5A4BD1] whitespace-nowrap shrink-0"
          >
            แสดงทั้งหมด
          </button>
        )}
      </div>

      <div className="h-[220px] w-full relative">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              cx="50%"
              cy="50%"
              innerRadius={62}
              outerRadius={88}
              paddingAngle={3}
              cornerRadius={6}
              dataKey="value"
              stroke="none"
              onClick={(entry) => handleToggle(entry.category)}
            >
              {data.map((entry) => {
                const isDimmed =
                  selectedCategory !== 'ALL' && selectedCategory !== entry.category;
                return (
                  <Cell
                    key={entry.category}
                    fill={entry.color}
                    fillOpacity={isDimmed ? 0.28 : 1}
                    style={{ cursor: onSelectCategory ? 'pointer' : 'default' }}
                  />
                );
              })}
            </Pie>
            <Tooltip
              contentStyle={{
                borderRadius: '1rem',
                border: '1px solid #ECE8F4',
                boxShadow: '0 10px 24px rgba(46,42,59,0.08)',
                padding: '10px 14px',
                fontSize: '13px',
                color: '#2E2A3B',
              }}
              formatter={(value: number, _name: string, props: any) => [
                `฿${value.toLocaleString()}`,
                props?.payload?.fullName || 'ยอดใช้จ่าย',
              ]}
            />
          </PieChart>
        </ResponsiveContainer>

        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
          <span className="text-[11px] font-medium text-[#6B657B]">รวมทั้งหมด</span>
          <span className="font-display text-lg font-bold text-[#2E2A3B] tabular-nums">
            ฿{total.toLocaleString()}
          </span>
        </div>
      </div>

      <div className="mt-5 pt-4 border-t border-[#F1EEF7]">
        <div className="flex items-center justify-between text-xs text-[#6B657B] mb-2">
          <span>สรุปตามหมวดหมู่</span>
          <span className="tabular-nums">{data.length} หมวด</span>
        </div>

        <div className="space-y-1">
          {data.slice(0, 6).map((item) => {
            const isSelected = selectedCategory === item.category;
            return (
              <button
                key={item.category}
                type="button"
                onClick={() => handleToggle(item.category)}
                className={`w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-left transition-colors ${
                  isSelected
                    ? 'bg-[#F3F0FF] text-[#2E2A3B]'
                    : 'hover:bg-[#FAF8FF] text-[#2E2A3B]'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                    style={{ backgroundColor: item.color }}
                    aria-hidden="true"
                  />
                  <span className="text-sm font-medium truncate">{item.name}</span>
                </div>
                <div className="flex items-center gap-2.5 flex-shrink-0 pl-2 tabular-nums">
                  <span className="text-xs text-[#6B657B]">
                    {item.percent.toFixed(0)}%
                  </span>
                  <span className="text-sm font-semibold text-[#2E2A3B]">
                    ฿{item.value.toLocaleString()}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {data.length > 6 && (
          <p className="text-center text-xs text-[#6B657B] pt-2">
            และอีก {data.length - 6} หมวดหมู่
          </p>
        )}
      </div>
    </div>
  );
};
