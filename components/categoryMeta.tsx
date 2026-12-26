import React from 'react';
import {
  Home,
  Utensils,
  Car,
  Bike,
  CreditCard,
  Zap,
  Phone,
  Tv,
  Plane,
  ShoppingBag,
  ShieldCheck,
  PiggyBank,
  MoreHorizontal,
} from 'lucide-react';
import { ExpenseCategory } from '../types.ts';

export interface CategoryMeta {
  shortLabel: string;
  bgClass: string;
  iconClass: string;
  activeRingClass: string;
  chartColor: string;
  isFixedBill: boolean;
  renderIcon: (className?: string) => React.ReactNode;
}

export const CATEGORY_META: Record<ExpenseCategory, CategoryMeta> = {
  [ExpenseCategory.FOOD]: {
    shortLabel: 'อาหาร',
    bgClass: 'bg-[#FFF1E8]',
    iconClass: 'text-[#D96B27]',
    activeRingClass: 'ring-[#F2A679] bg-[#FFF1E8]',
    chartColor: '#F4976C',
    isFixedBill: false,
    renderIcon: (c = 'w-5 h-5') => <Utensils className={c} />,
  },
  [ExpenseCategory.TRANSPORT]: {
    shortLabel: 'เดินทาง',
    bgClass: 'bg-[#EEF3F8]',
    iconClass: 'text-[#4F6D8A]',
    activeRingClass: 'ring-[#9FB5CA] bg-[#EEF3F8]',
    chartColor: '#7FA3C4',
    isFixedBill: false,
    renderIcon: (c = 'w-5 h-5') => <Car className={c} />,
  },
  [ExpenseCategory.SHOPPING]: {
    shortLabel: 'ช้อปปิ้ง',
    bgClass: 'bg-[#FDEFF5]',
    iconClass: 'text-[#C85382]',
    activeRingClass: 'ring-[#E89BBC] bg-[#FDEFF5]',
    chartColor: '#E58BB0',
    isFixedBill: false,
    renderIcon: (c = 'w-5 h-5') => <ShoppingBag className={c} />,
  },
  [ExpenseCategory.HOUSING]: {
    shortLabel: 'ที่พัก',
    bgClass: 'bg-[#F0EEFF]',
    iconClass: 'text-[#6C5CE7]',
    activeRingClass: 'ring-[#B4A9F7] bg-[#F0EEFF]',
    chartColor: '#8B7EF0',
    isFixedBill: true,
    renderIcon: (c = 'w-5 h-5') => <Home className={c} />,
  },
  [ExpenseCategory.UTILITIES]: {
    shortLabel: 'น้ำ/ไฟ',
    bgClass: 'bg-[#FEF7E3]',
    iconClass: 'text-[#B88412]',
    activeRingClass: 'ring-[#EBC86E] bg-[#FEF7E3]',
    chartColor: '#E8BE5E',
    isFixedBill: true,
    renderIcon: (c = 'w-5 h-5') => <Zap className={c} />,
  },
  [ExpenseCategory.COMMUNICATION]: {
    shortLabel: 'เน็ต/โทร',
    bgClass: 'bg-[#EAF6FB]',
    iconClass: 'text-[#2D7FA1]',
    activeRingClass: 'ring-[#8AC4DC] bg-[#EAF6FB]',
    chartColor: '#6BB8D8',
    isFixedBill: true,
    renderIcon: (c = 'w-5 h-5') => <Phone className={c} />,
  },
  [ExpenseCategory.VEHICLE_LOAN]: {
    shortLabel: 'ผ่อนรถ',
    bgClass: 'bg-[#E8F7F4]',
    iconClass: 'text-[#2A8A7E]',
    activeRingClass: 'ring-[#88CFC5] bg-[#E8F7F4]',
    chartColor: '#5EB8AC',
    isFixedBill: true,
    renderIcon: (c = 'w-5 h-5') => <Bike className={c} />,
  },
  [ExpenseCategory.CREDIT_CARD]: {
    shortLabel: 'บัตรเครดิต',
    bgClass: 'bg-[#FDEEEF]',
    iconClass: 'text-[#C44E5B]',
    activeRingClass: 'ring-[#E59BA3] bg-[#FDEEEF]',
    chartColor: '#DE7F8A',
    isFixedBill: true,
    renderIcon: (c = 'w-5 h-5') => <CreditCard className={c} />,
  },
  [ExpenseCategory.ENTERTAINMENT]: {
    shortLabel: 'บันเทิง',
    bgClass: 'bg-[#F5EEFD]',
    iconClass: 'text-[#8952C4]',
    activeRingClass: 'ring-[#C39EEB] bg-[#F5EEFD]',
    chartColor: '#AD86DC',
    isFixedBill: false,
    renderIcon: (c = 'w-5 h-5') => <Tv className={c} />,
  },
  [ExpenseCategory.FLIGHTS]: {
    shortLabel: 'ท่องเที่ยว',
    bgClass: 'bg-[#EDF3FF]',
    iconClass: 'text-[#4B6FCB]',
    activeRingClass: 'ring-[#9FB7EE] bg-[#EDF3FF]',
    chartColor: '#7E9CE2',
    isFixedBill: false,
    renderIcon: (c = 'w-5 h-5') => <Plane className={c} />,
  },
  [ExpenseCategory.HEALTH]: {
    shortLabel: 'สุขภาพ',
    bgClass: 'bg-[#FDEFF2]',
    iconClass: 'text-[#BD4E68]',
    activeRingClass: 'ring-[#E4A1B1] bg-[#FDEFF2]',
    chartColor: '#DB8398',
    isFixedBill: false,
    renderIcon: (c = 'w-5 h-5') => <ShieldCheck className={c} />,
  },
  [ExpenseCategory.SAVINGS]: {
    shortLabel: 'ออมเงิน',
    bgClass: 'bg-[#E9F8EF]',
    iconClass: 'text-[#288557]',
    activeRingClass: 'ring-[#88CFA9] bg-[#E9F8EF]',
    chartColor: '#69C295',
    isFixedBill: false,
    renderIcon: (c = 'w-5 h-5') => <PiggyBank className={c} />,
  },
  [ExpenseCategory.OTHERS]: {
    shortLabel: 'อื่นๆ',
    bgClass: 'bg-[#F2F0F7]',
    iconClass: 'text-[#6B657B]',
    activeRingClass: 'ring-[#BEB8CE] bg-[#F2F0F7]',
    chartColor: '#A9A2BC',
    isFixedBill: false,
    renderIcon: (c = 'w-5 h-5') => <MoreHorizontal className={c} />,
  },
};

export const ORDERED_CATEGORIES: ExpenseCategory[] = [
  ExpenseCategory.FOOD,
  ExpenseCategory.TRANSPORT,
  ExpenseCategory.SHOPPING,
  ExpenseCategory.HOUSING,
  ExpenseCategory.UTILITIES,
  ExpenseCategory.COMMUNICATION,
  ExpenseCategory.VEHICLE_LOAN,
  ExpenseCategory.CREDIT_CARD,
  ExpenseCategory.ENTERTAINMENT,
  ExpenseCategory.FLIGHTS,
  ExpenseCategory.HEALTH,
  ExpenseCategory.SAVINGS,
  ExpenseCategory.OTHERS,
];
