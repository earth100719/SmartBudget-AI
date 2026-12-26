import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import {
  Plus,
  Wallet,
  Receipt,
  Download,
  History as HistoryIcon,
  Save,
  QrCode,
  LogOut,
  Loader2,
  Calculator as CalcIcon,
  CheckCircle2,
  AlertCircle,
  Trash2,
  Search,
  X,
  ChevronRight,
} from 'lucide-react';
import { User, Expense, ExpenseCategory, HistoricalBudget } from './types.ts';
import { ExpenseItem } from './components/ExpenseItem.tsx';
import { BillReceipt } from './components/BillReceipt.tsx';
import { SpendingCharts } from './components/SpendingCharts.tsx';
import { QRCodeModal } from './components/QRCodeModal.tsx';
import { Calculator } from './components/Calculator.tsx';
import { AuthOverlay } from './components/AuthOverlay.tsx';
import { CATEGORY_META, ORDERED_CATEGORIES } from './components/categoryMeta.tsx';
import { authService } from './services/authService.ts';
import { googleApiService } from './services/googleApiService.ts';
import { dataService } from './services/dataService.ts';
import { generateSafeId, sanitizeAmount, VALIDATION_LIMITS } from './services/validation.ts';
import piggyEmpty from './src/assets/images/piggy_empty_state_1798255391341.jpg';

interface ToastState {
  type: 'success' | 'error';
  message: string;
}

const QUICK_AMOUNTS = [50, 100, 500, 1000];

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [activeTab, setActiveTab] = useState<'dashboard' | 'history' | 'bill'>('dashboard');

  const [salary, setSalary] = useState<number>(0);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [history, setHistory] = useState<HistoricalBudget[]>([]);

  const [loadingData, setLoadingData] = useState(false);
  const [isSavingExpense, setIsSavingExpense] = useState(false);
  const [isSavingHistory, setIsSavingHistory] = useState(false);
  const [isQRModalOpen, setIsQRModalOpen] = useState(false);
  const [isCalculatorOpen, setIsCalculatorOpen] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [emptyImgFailed, setEmptyImgFailed] = useState(false);

  // Add expense form state
  const [desc, setDesc] = useState('');
  const [amount, setAmount] = useState<string>('');
  const [category, setCategory] = useState<ExpenseCategory>(ExpenseCategory.FOOD);

  // Filter & search state
  const [searchQuery, setSearchQuery] = useState('');
  const [filterCategory, setFilterCategory] = useState<ExpenseCategory | 'ALL'>('ALL');

  // History UX state
  const [selectedHistory, setSelectedHistory] = useState<HistoricalBudget | null>(null);
  const [confirmDeleteHistoryId, setConfirmDeleteHistoryId] = useState<string | null>(null);

  const lastSavedSalaryRef = useRef<number>(0);
  const salaryDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((type: 'success' | 'error', message: string) => {
    setToast({ type, message });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 3200);
  }, []);

  useEffect(() => {
    const unsubscribe = authService.onAuthChange((currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
    });

    googleApiService.init().catch(console.warn);

    return () => {
      unsubscribe();
      if (salaryDebounceRef.current) clearTimeout(salaryDebounceRef.current);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const loadUserData = useCallback(
    async (currentUser: User) => {
      setLoadingData(true);
      try {
        const [profile, cloudExpenses, cloudHistory] = await Promise.all([
          dataService.fetchProfile(currentUser.id),
          dataService.fetchExpenses(currentUser.id),
          dataService.fetchHistory(currentUser.id),
        ]);

        const fetchedSalary = profile?.salary ?? 0;
        setSalary(fetchedSalary);
        lastSavedSalaryRef.current = fetchedSalary;
        setExpenses(cloudExpenses || []);
        setHistory(cloudHistory || []);
      } catch (err) {
        console.error('Failed to load cloud data', err);
        showToast('error', 'ไม่สามารถโหลดข้อมูลจากฐานข้อมูลได้ กรุณาลองใหม่อีกครั้ง');
      } finally {
        setLoadingData(false);
      }
    },
    [showToast]
  );

  const userId = user?.id ?? null;

  useEffect(() => {
    if (authReady && userId && user) {
      loadUserData(user);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authReady, userId, loadUserData]);

  const persistSalary = useCallback(
    async (val: number) => {
      if (!user) return;
      const safeVal = sanitizeAmount(val);
      if (safeVal === lastSavedSalaryRef.current) return;
      try {
        await dataService.updateSalary(user.id, safeVal, user.fullName);
        lastSavedSalaryRef.current = safeVal;
      } catch (err) {
        console.error('Failed to update salary', err);
        showToast('error', 'ไม่สามารถบันทึกรายได้ประจำเดือนได้');
      }
    },
    [user, showToast]
  );

  const handleSalaryChange = (val: number) => {
    const safeVal = sanitizeAmount(val);
    setSalary(safeVal);
    if (salaryDebounceRef.current) clearTimeout(salaryDebounceRef.current);
    salaryDebounceRef.current = setTimeout(() => {
      persistSalary(safeVal);
    }, 1200);
  };

  const handleSalaryBlur = () => {
    if (salaryDebounceRef.current) clearTimeout(salaryDebounceRef.current);
    persistSalary(salary);
  };

  const totalExpenses = useMemo(
    () => expenses.reduce((sum, e) => sum + e.amount, 0),
    [expenses]
  );
  const balance = salary - totalExpenses;
  const usedPercent = salary > 0 ? Math.min(Math.round((totalExpenses / salary) * 100), 100) : 0;
  const isOverBudget = salary > 0 && totalExpenses > salary;
  const isNearBudget = salary > 0 && !isOverBudget && usedPercent >= 80;

  const filteredExpenses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return expenses.filter((exp) => {
      const matchCat = filterCategory === 'ALL' || exp.category === filterCategory;
      const matchText =
        !q ||
        exp.description.toLowerCase().includes(q) ||
        exp.category.toLowerCase().includes(q);
      return matchCat && matchText;
    });
  }, [expenses, filterCategory, searchQuery]);

  const activeCategoryTabs = useMemo(() => {
    const present = new Set(expenses.map((e) => e.category));
    return ORDERED_CATEGORIES.filter((cat) => present.has(cat));
  }, [expenses]);

  const handleLogout = async () => {
    if (salaryDebounceRef.current) clearTimeout(salaryDebounceRef.current);
    await authService.logout();
    setUser(null);
    setSalary(0);
    lastSavedSalaryRef.current = 0;
    setExpenses([]);
    setHistory([]);
    setSelectedHistory(null);
    setFilterCategory('ALL');
    setSearchQuery('');
    setActiveTab('dashboard');
  };

  const addQuickAmount = (delta: number) => {
    const current = parseFloat(amount) || 0;
    const next = sanitizeAmount(current + delta);
    setAmount(String(next));
  };

  const addExpense = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!user || isSavingExpense) return;
    const parsedAmount = sanitizeAmount(parseFloat(amount));
    if (parsedAmount <= 0) {
      showToast('error', 'กรุณากรอกจำนวนเงินที่มากกว่า 0');
      return;
    }

    const newExpense: Expense = {
      id: generateSafeId('exp'),
      userId: user.id,
      category,
      amount: parsedAmount,
      description: (desc.trim() || CATEGORY_META[category].shortLabel).slice(
        0,
        VALIDATION_LIMITS.DESCRIPTION_MAX_LENGTH
      ),
      date: new Date().toLocaleDateString('th-TH'),
    };

    setIsSavingExpense(true);
    try {
      await dataService.saveExpense(newExpense);
      setExpenses((prev) => [newExpense, ...prev]);
      setDesc('');
      setAmount('');
      showToast('success', 'บันทึกรายการเรียบร้อยแล้ว');
    } catch (err) {
      showToast('error', 'ไม่สามารถบันทึกข้อมูลได้ กรุณาลองใหม่อีกครั้ง');
      console.error(err);
    } finally {
      setIsSavingExpense(false);
    }
  };

  const updateExpense = async (updated: Expense) => {
    try {
      await dataService.updateExpense(updated);
      setExpenses((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      showToast('success', 'แก้ไขรายการเรียบร้อยแล้ว');
    } catch (err) {
      showToast('error', 'ไม่สามารถแก้ไขรายการได้');
      console.error(err);
      throw err;
    }
  };

  const deleteExpense = async (id: string) => {
    try {
      await dataService.deleteExpense(id);
      setExpenses((prev) => prev.filter((e) => e.id !== id));
      showToast('success', 'ลบรายการเรียบร้อยแล้ว');
    } catch (err) {
      showToast('error', 'ไม่สามารถลบรายการได้');
      console.error(err);
    }
  };

  const saveToHistory = async () => {
    if (!user || expenses.length === 0 || isSavingHistory) return;
    const monthName = new Date().toLocaleDateString('th-TH', {
      month: 'long',
      year: 'numeric',
    });
    const newEntry: HistoricalBudget = {
      id: generateSafeId('hist'),
      userId: user.id,
      salary: sanitizeAmount(salary),
      expenses: [...expenses],
      savedAt: new Date().toISOString(),
      monthName,
    };

    setIsSavingHistory(true);
    try {
      await dataService.saveHistory(newEntry);
      setHistory((prev) => [newEntry, ...prev]);
      showToast('success', 'บันทึกสรุปเดือนนี้ลงประวัติเรียบร้อยแล้ว');
      setActiveTab('history');
    } catch (err) {
      showToast('error', 'เกิดข้อผิดพลาดในการบันทึกประวัติ');
      console.error(err);
    } finally {
      setIsSavingHistory(false);
    }
  };

  const deleteHistoryEntry = async (id: string) => {
    try {
      await dataService.deleteHistory(id);
      setHistory((prev) => prev.filter((h) => h.id !== id));
      setConfirmDeleteHistoryId(null);
      if (selectedHistory?.id === id) setSelectedHistory(null);
      showToast('success', 'ลบประวัติเรียบร้อยแล้ว');
    } catch (err) {
      showToast('error', 'ไม่สามารถลบประวัติได้');
      console.error(err);
    }
  };

  const currentMonthTitle = new Date().toLocaleDateString('th-TH', {
    month: 'long',
    year: 'numeric',
  });

  if (!authReady) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#FAF8FF] text-[#2E2A3B]">
        <Loader2 className="w-8 h-8 animate-spin text-[#6C5CE7] mb-3" />
        <p className="text-sm font-medium text-[#6B657B]">กำลังเปิดสมุดบันทึก...</p>
      </div>
    );
  }

  if (!user) {
    return <AuthOverlay onLoginSuccess={(u) => setUser(u)} />;
  }

  const budgetStatusLabel = isOverBudget
    ? `ใช้เกินงบ ฿${Math.abs(balance).toLocaleString()}`
    : isNearBudget
      ? `ใช้ไปแล้ว ${usedPercent}% ของรายได้ · ใกล้เต็มงบแล้ว`
      : salary > 0
        ? `ใช้ไปแล้ว ${usedPercent}% ของรายได้เดือนนี้`
        : 'กรอกรายได้ประจำเดือนเพื่อดูสัดส่วนคงเหลือ';

  const progressBarColor = isOverBudget
    ? 'bg-[#E76F51]'
    : isNearBudget
      ? 'bg-[#E8B84B]'
      : 'bg-[#2A9D8F]';

  const navItems: { id: 'dashboard' | 'history' | 'bill'; label: string }[] = [
    { id: 'dashboard', label: 'หน้าหลัก' },
    { id: 'history', label: 'ประวัติ' },
    { id: 'bill', label: 'สรุปบิล' },
  ];

  return (
    <div className="min-h-screen bg-[#FAF8FF] text-[#2E2A3B] pb-24 md:pb-12">
      <QRCodeModal
        isOpen={isQRModalOpen}
        onClose={() => setIsQRModalOpen(false)}
        amount={balance > 0 ? balance : 0}
      />
      <Calculator
        isOpen={isCalculatorOpen}
        onClose={() => setIsCalculatorOpen(false)}
        onApply={(val) => setAmount(val)}
      />

      {/* History Detail Modal */}
      {selectedHistory && (
        <div
          className="fixed inset-0 z-[75] flex items-end sm:items-center justify-center p-4 bg-[#2E2A3B]/40 backdrop-blur-sm no-print"
          onClick={() => setSelectedHistory(null)}
        >
          <div
            className="bg-white w-full max-w-lg rounded-[2rem] border border-[#ECE8F4] shadow-[0_24px_60px_rgba(46,42,59,0.18)] overflow-hidden max-h-[85vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-[#F1EEF7] flex items-center justify-between flex-shrink-0">
              <div>
                <h3 className="font-display font-bold text-lg text-[#2E2A3B]">
                  {selectedHistory.monthName}
                </h3>
                <p className="text-xs text-[#6B657B]">
                  บันทึกเมื่อ{' '}
                  {selectedHistory.savedAt
                    ? new Date(selectedHistory.savedAt).toLocaleDateString('th-TH')
                    : '-'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedHistory(null)}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[#6B657B] hover:bg-[#FAF8FF]"
                aria-label="ปิดรายละเอียด"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-5">
              {(() => {
                const hTotal = selectedHistory.expenses.reduce(
                  (sum, e) => sum + e.amount,
                  0
                );
                const hBalance = selectedHistory.salary - hTotal;
                return (
                  <div className="grid grid-cols-3 gap-3 text-center">
                    <div className="bg-[#FAF8FF] p-3 rounded-2xl">
                      <p className="text-[11px] text-[#6B657B]">รายได้</p>
                      <p className="font-display font-bold text-sm sm:text-base text-[#2E2A3B] tabular-nums mt-0.5">
                        ฿{selectedHistory.salary.toLocaleString()}
                      </p>
                    </div>
                    <div className="bg-[#FFF1EC] p-3 rounded-2xl">
                      <p className="text-[11px] text-[#B4432C]">จ่ายรวม</p>
                      <p className="font-display font-bold text-sm sm:text-base text-[#B4432C] tabular-nums mt-0.5">
                        ฿{hTotal.toLocaleString()}
                      </p>
                    </div>
                    <div className="bg-[#E8F7F4] p-3 rounded-2xl">
                      <p className="text-[11px] text-[#1E6B61]">คงเหลือ</p>
                      <p className="font-display font-bold text-sm sm:text-base text-[#1E6B61] tabular-nums mt-0.5">
                        {hBalance < 0 ? '-' : ''}฿{Math.abs(hBalance).toLocaleString()}
                      </p>
                    </div>
                  </div>
                );
              })()}

              <div className="divide-y divide-[#F1EEF7]">
                {selectedHistory.expenses.map((item, idx) => {
                  const meta =
                    CATEGORY_META[item.category] ||
                    CATEGORY_META[ExpenseCategory.OTHERS];
                  return (
                    <div
                      key={`${item.id}-${idx}`}
                      className="py-3 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 ${meta.bgClass} ${meta.iconClass}`}
                        >
                          {meta.renderIcon('w-4 h-4')}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-[#2E2A3B] truncate">
                            {item.description || item.category}
                          </p>
                          <p className="text-[11px] text-[#6B657B]">
                            {meta.shortLabel} · {item.date}
                          </p>
                        </div>
                      </div>
                      <span className="font-semibold text-sm text-[#2E2A3B] tabular-nums flex-shrink-0">
                        ฿{item.amount.toLocaleString()}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Toast Banner */}
      {toast && (
        <div className="fixed bottom-24 md:bottom-6 right-4 left-4 md:left-auto md:w-80 z-[80] no-print">
          <div
            className={`flex items-center gap-2.5 px-4 py-3.5 rounded-2xl shadow-[0_12px_28px_rgba(46,42,59,0.14)] text-sm font-medium border ${
              toast.type === 'success'
                ? 'bg-[#1E6B61] text-white border-[#1A5D54]'
                : 'bg-[#C94B32] text-white border-[#B4432C]'
            }`}
          >
            {toast.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
            )}
            <span>{toast.message}</span>
          </div>
        </div>
      )}

      {/* Clean 3-Zone Top Bar */}
      <header className="bg-white/90 backdrop-blur-md border-b border-[#ECE8F4] sticky top-0 z-50 no-print">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => setActiveTab('dashboard')}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C5CE7] rounded-xl"
          >
            <span className="w-9 h-9 rounded-xl bg-[#F3F0FF] text-[#6C5CE7] flex items-center justify-center">
              <Wallet className="w-5 h-5" />
            </span>
            <span className="font-display font-bold text-lg tracking-tight text-[#2E2A3B]">
              SmartBudget
            </span>
          </button>

          <nav className="hidden md:flex items-center gap-6" aria-label="เมนูหลัก">
            {navItems.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`py-1.5 text-sm font-medium whitespace-nowrap shrink-0 transition-colors border-b-2 ${
                    active
                      ? 'text-[#6C5CE7] border-[#6C5CE7] font-semibold'
                      : 'text-[#6B657B] border-transparent hover:text-[#2E2A3B]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <span className="hidden sm:inline text-sm text-[#6B657B] max-w-[140px] truncate">
              {user.fullName}
            </span>
            <button
              type="button"
              onClick={handleLogout}
              title="ออกจากระบบ"
              aria-label="ออกจากระบบ"
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[#6B657B] hover:text-[#D55E40] hover:bg-[#FFF1EC] transition-colors"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {loadingData && (
          <div className="flex items-center justify-center gap-2 py-3 px-4 mb-6 text-[#6C5CE7] text-sm font-medium bg-[#F3F0FF] rounded-2xl">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>กำลังซิงค์ข้อมูลล่าสุด...</span>
          </div>
        )}

        {activeTab === 'dashboard' && (
          <div className="space-y-6 sm:space-y-8">
            {/* Hero Budget Summary Card */}
            <section className="bg-white rounded-3xl border border-[#ECE8F4] shadow-[0_8px_28px_rgba(74,63,115,0.05)] p-6 sm:p-8">
              <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
                <div className="space-y-2">
                  <p className="text-xs font-medium text-[#6B657B]">
                    คงเหลือเดือนนี้ · {currentMonthTitle}
                  </p>
                  <p
                    className={`font-display text-4xl sm:text-5xl font-bold tracking-tight tabular-nums ${
                      isOverBudget ? 'text-[#D55E40]' : 'text-[#2E2A3B]'
                    }`}
                  >
                    {balance < 0 ? '-' : ''}฿{Math.abs(balance).toLocaleString()}
                  </p>
                  <p className="text-sm text-[#6B657B]">{budgetStatusLabel}</p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 lg:min-w-[380px]">
                  <div className="bg-[#FAF8FF] rounded-2xl px-4 py-3.5 border border-[#F1EEF7]">
                    <label
                      htmlFor="salary-input"
                      className="block text-xs font-medium text-[#6B657B] mb-1"
                    >
                      รายได้ประจำเดือน
                    </label>
                    <div className="flex items-center gap-1.5">
                      <span className="font-display font-bold text-lg text-[#6C5CE7]">
                        ฿
                      </span>
                      <input
                        id="salary-input"
                        type="number"
                        min="0"
                        max={VALIDATION_LIMITS.MAX_AMOUNT}
                        value={salary || ''}
                        onChange={(e) =>
                          handleSalaryChange(parseFloat(e.target.value) || 0)
                        }
                        onBlur={handleSalaryBlur}
                        placeholder="0"
                        className="w-full bg-transparent outline-none font-display text-xl font-bold text-[#2E2A3B] tabular-nums placeholder:text-[#C5BFD4]"
                      />
                    </div>
                  </div>

                  <div className="bg-[#FFF1EC]/70 rounded-2xl px-4 py-3.5 border border-[#F8DFD6]">
                    <p className="text-xs font-medium text-[#B4432C] mb-1">
                      ใช้จ่ายไปแล้ว
                    </p>
                    <p className="font-display text-xl font-bold text-[#2E2A3B] tabular-nums">
                      ฿{totalExpenses.toLocaleString()}
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-6">
                <div className="h-2.5 w-full bg-[#F1EEF7] rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${progressBarColor}`}
                    style={{ width: `${usedPercent}%` }}
                  />
                </div>
              </div>
            </section>

            {/* Main 2-column workspace */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-start">
              {/* Left Column: Add Expense Form + Expense List */}
              <div className="lg:col-span-7 xl:col-span-8 space-y-6">
                <form
                  onSubmit={addExpense}
                  className="bg-white rounded-3xl border border-[#ECE8F4] shadow-[0_4px_20px_rgba(74,63,115,0.04)] p-6 sm:p-7 space-y-5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-display font-bold text-lg text-[#2E2A3B]">
                      จดรายจ่ายใหม่
                    </h2>
                    <button
                      type="button"
                      onClick={() => setIsCalculatorOpen(true)}
                      className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#F3F0FF] hover:bg-[#E7E1FF] text-[#6C5CE7] text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                    >
                      <CalcIcon className="w-3.5 h-3.5" /> เครื่องคิดเลข
                    </button>
                  </div>

                  {/* Visual Pastel Category Grid */}
                  <div>
                    <p className="text-xs font-medium text-[#6B657B] mb-2.5">
                      เลือกหมวดหมู่
                    </p>
                    <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                      {ORDERED_CATEGORIES.map((cat) => {
                        const meta = CATEGORY_META[cat];
                        const isActive = category === cat;
                        return (
                          <button
                            key={cat}
                            type="button"
                            onClick={() => setCategory(cat)}
                            className={`min-h-[64px] px-2 py-2.5 rounded-2xl flex flex-col items-center justify-center gap-1.5 transition-all active:scale-95 ${
                              isActive
                                ? `${meta.activeRingClass} ring-2 font-semibold text-[#2E2A3B]`
                                : 'bg-[#FAF8FF] hover:bg-[#F3F0FF]/60 text-[#6B657B]'
                            }`}
                          >
                            <span className={meta.iconClass}>
                              {meta.renderIcon('w-4 h-4')}
                            </span>
                            <span className="text-[11px] leading-tight whitespace-nowrap truncate max-w-full">
                              {meta.shortLabel}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="expense-desc"
                        className="block text-xs font-medium text-[#6B657B] mb-1.5"
                      >
                        รายละเอียด
                      </label>
                      <input
                        id="expense-desc"
                        type="text"
                        maxLength={VALIDATION_LIMITS.DESCRIPTION_MAX_LENGTH}
                        value={desc}
                        onChange={(e) => setDesc(e.target.value)}
                        placeholder={`เช่น ค่า${CATEGORY_META[category].shortLabel}...`}
                        className="w-full min-h-[48px] px-4 py-3 bg-[#FAF8FF] border border-[#ECE8F4] rounded-2xl text-sm font-medium text-[#2E2A3B] outline-none focus:ring-2 focus:ring-[#6C5CE7] placeholder:text-[#A9A2BC]"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="expense-amount"
                        className="block text-xs font-medium text-[#6B657B] mb-1.5"
                      >
                        จำนวนเงิน (บาท)
                      </label>
                      <div className="relative">
                        <span className="absolute left-4 top-1/2 -translate-y-1/2 font-display font-bold text-[#6B657B]">
                          ฿
                        </span>
                        <input
                          id="expense-amount"
                          type="number"
                          step="any"
                          min="0"
                          max={VALIDATION_LIMITS.MAX_AMOUNT}
                          value={amount}
                          onChange={(e) => setAmount(e.target.value)}
                          placeholder="0.00"
                          className="w-full min-h-[48px] pl-9 pr-4 py-3 bg-[#FAF8FF] border border-[#ECE8F4] rounded-2xl text-base font-bold text-[#2E2A3B] tabular-nums outline-none focus:ring-2 focus:ring-[#6C5CE7] placeholder:text-[#A9A2BC]"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Quick Amount Buttons + Submit */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {QUICK_AMOUNTS.map((val) => (
                        <button
                          key={val}
                          type="button"
                          onClick={() => addQuickAmount(val)}
                          className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#FAF8FF] hover:bg-[#F3F0FF] border border-[#ECE8F4] text-xs font-semibold text-[#6B657B] hover:text-[#6C5CE7] tabular-nums transition-colors whitespace-nowrap shrink-0"
                        >
                          +{val.toLocaleString()}
                        </button>
                      ))}
                      {amount && (
                        <button
                          type="button"
                          onClick={() => setAmount('')}
                          className="min-h-[36px] px-2.5 py-1.5 rounded-xl text-xs font-medium text-[#6B657B] hover:text-[#D55E40] whitespace-nowrap shrink-0"
                        >
                          ล้าง
                        </button>
                      )}
                    </div>

                    <button
                      type="submit"
                      disabled={isSavingExpense}
                      className="min-h-[48px] px-6 py-3 bg-[#6C5CE7] hover:bg-[#5A4BD1] text-white rounded-2xl font-semibold text-sm flex items-center justify-center gap-2 transition-all active:scale-[0.98] shadow-[0_8px_20px_rgba(108,92,231,0.2)] disabled:opacity-60 whitespace-nowrap shrink-0"
                    >
                      {isSavingExpense ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Plus className="w-4 h-4" />
                      )}
                      บันทึกรายการ
                    </button>
                  </div>
                </form>

                {/* Expense List Card */}
                <section className="bg-white rounded-3xl border border-[#ECE8F4] shadow-[0_4px_20px_rgba(74,63,115,0.04)] p-6 sm:p-7">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                    <div>
                      <h2 className="font-display font-bold text-lg text-[#2E2A3B]">
                        รายการเดือนนี้
                      </h2>
                      <p className="text-xs text-[#6B657B] tabular-nums">
                        แสดง {filteredExpenses.length} จาก {expenses.length} รายการ
                      </p>
                    </div>

                    {expenses.length > 0 && (
                      <div className="relative w-full sm:w-56">
                        <Search className="w-4 h-4 text-[#A9A2BC] absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          placeholder="ค้นหารายการ..."
                          className="w-full min-h-[40px] pl-10 pr-8 py-2 bg-[#FAF8FF] border border-[#ECE8F4] rounded-xl text-sm text-[#2E2A3B] outline-none focus:ring-2 focus:ring-[#6C5CE7]"
                        />
                        {searchQuery && (
                          <button
                            type="button"
                            onClick={() => setSearchQuery('')}
                            className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-[#A9A2BC] hover:text-[#2E2A3B]"
                            aria-label="ล้างคำค้นหา"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {activeCategoryTabs.length > 1 && (
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-3 mb-2">
                      <button
                        type="button"
                        onClick={() => setFilterCategory('ALL')}
                        className={`min-h-[34px] px-3 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                          filterCategory === 'ALL'
                            ? 'bg-[#6C5CE7] text-white'
                            : 'bg-[#FAF8FF] text-[#6B657B] hover:bg-[#F3F0FF]'
                        }`}
                      >
                        ทั้งหมด
                      </button>
                      {activeCategoryTabs.map((cat) => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setFilterCategory(cat)}
                          className={`min-h-[34px] px-3 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                            filterCategory === cat
                              ? 'bg-[#6C5CE7] text-white'
                              : 'bg-[#FAF8FF] text-[#6B657B] hover:bg-[#F3F0FF]'
                          }`}
                        >
                          {CATEGORY_META[cat].shortLabel}
                        </button>
                      ))}
                    </div>
                  )}

                  {expenses.length === 0 ? (
                    <div className="py-10 text-center">
                      <div className="mx-auto w-36 h-36 rounded-3xl overflow-hidden bg-white mb-4 flex items-center justify-center">
                        {!emptyImgFailed ? (
                          <img
                            src={piggyEmpty}
                            alt="กระปุกออมสิน"
                            referrerPolicy="no-referrer"
                            onError={() => setEmptyImgFailed(true)}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-20 h-20 rounded-3xl bg-[#FFF1EC] text-[#E76F51] flex items-center justify-center">
                            <Wallet className="w-10 h-10" />
                          </div>
                        )}
                      </div>
                      <p className="font-display font-bold text-base text-[#2E2A3B]">
                        ยังไม่มีรายจ่ายในเดือนนี้
                      </p>
                      <p className="text-sm text-[#6B657B] mt-1">
                        เลือกหมวดหมู่ด้านบนแล้วลองจดรายการแรกดูนะ
                      </p>
                    </div>
                  ) : filteredExpenses.length === 0 ? (
                    <div className="py-10 text-center space-y-2">
                      <p className="text-sm font-medium text-[#2E2A3B]">
                        ไม่พบรายการที่ตรงกับเงื่อนไข
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setSearchQuery('');
                          setFilterCategory('ALL');
                        }}
                        className="text-xs font-semibold text-[#6C5CE7] hover:underline"
                      >
                        ล้างตัวกรองทั้งหมด
                      </button>
                    </div>
                  ) : (
                    <div>
                      {filteredExpenses.map((exp) => (
                        <ExpenseItem
                          key={exp.id}
                          expense={exp}
                          onDelete={deleteExpense}
                          onUpdate={updateExpense}
                        />
                      ))}
                    </div>
                  )}
                </section>
              </div>

              {/* Right Column: Chart + Actions */}
              <div className="lg:col-span-5 xl:col-span-4 space-y-5">
                <SpendingCharts
                  expenses={expenses}
                  selectedCategory={filterCategory}
                  onSelectCategory={(cat) => setFilterCategory(cat)}
                />

                <div className="bg-white rounded-3xl border border-[#ECE8F4] shadow-[0_4px_20px_rgba(74,63,115,0.04)] p-5 space-y-2.5">
                  <button
                    type="button"
                    onClick={() => setActiveTab('bill')}
                    className="w-full min-h-[48px] px-4 py-3 bg-[#2E2A3B] hover:bg-[#3F3A50] text-white rounded-2xl font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
                  >
                    <Receipt className="w-4 h-4" /> ดูใบสรุปบิลเดือนนี้
                  </button>
                  <button
                    type="button"
                    onClick={saveToHistory}
                    disabled={expenses.length === 0 || isSavingHistory}
                    className="w-full min-h-[48px] px-4 py-3 bg-[#F3F0FF] hover:bg-[#E7E1FF] text-[#6C5CE7] rounded-2xl font-semibold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
                  >
                    {isSavingHistory ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Save className="w-4 h-4" />
                    )}
                    บันทึกเก็บไว้ในประวัติ
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'bill' && (
          <div className="space-y-6 py-2">
            <BillReceipt state={{ salary, expenses }} />
            <div className="flex flex-wrap justify-center gap-3 no-print">
              <button
                type="button"
                onClick={() => setActiveTab('dashboard')}
                className="min-h-[46px] px-6 py-2.5 bg-white border border-[#ECE8F4] text-[#2E2A3B] hover:bg-[#FAF8FF] rounded-2xl text-sm font-semibold transition-colors"
              >
                ย้อนกลับ
              </button>
              <button
                type="button"
                onClick={() => setIsQRModalOpen(true)}
                className="min-h-[46px] px-6 py-2.5 bg-[#FFF1EC] hover:bg-[#FFE3D9] text-[#B4432C] rounded-2xl text-sm font-semibold flex items-center gap-2 transition-colors"
              >
                <QrCode className="w-4 h-4" /> สร้าง QR พร้อมเพย์
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="min-h-[46px] px-6 py-2.5 bg-[#6C5CE7] hover:bg-[#5A4BD1] text-white rounded-2xl text-sm font-semibold flex items-center gap-2 transition-colors shadow-[0_8px_18px_rgba(108,92,231,0.2)]"
              >
                <Download className="w-4 h-4" /> พิมพ์ / บันทึก PDF
              </button>
            </div>
          </div>
        )}

        {activeTab === 'history' && (
          <div className="space-y-6">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#2E2A3B]">
                ประวัติการเงินรายเดือน
              </h2>
              <p className="text-sm text-[#6B657B] mt-1">
                กดที่แต่ละเดือนเพื่อเปิดดูรายการค่าใช้จ่ายทั้งหมด
              </p>
            </div>

            {history.length === 0 ? (
              <div className="bg-white rounded-3xl border border-[#ECE8F4] py-16 px-6 text-center">
                <div className="mx-auto w-36 h-36 rounded-3xl overflow-hidden bg-white mb-4 flex items-center justify-center">
                  {!emptyImgFailed ? (
                    <img
                      src={piggyEmpty}
                      alt="กระปุกออมสิน"
                      referrerPolicy="no-referrer"
                      onError={() => setEmptyImgFailed(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-20 h-20 rounded-3xl bg-[#F3F0FF] text-[#6C5CE7] flex items-center justify-center">
                      <HistoryIcon className="w-10 h-10" />
                    </div>
                  )}
                </div>
                <p className="font-display font-bold text-base text-[#2E2A3B]">
                  ยังไม่พบประวัติที่บันทึกไว้
                </p>
                <p className="text-sm text-[#6B657B] mt-1 mb-5">
                  เมื่อสรุปเดือนไหนเสร็จแล้ว กดบันทึกจากหน้าหลักเพื่อเก็บย้อนหลังได้เลย
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab('dashboard')}
                  className="min-h-[44px] px-5 py-2.5 rounded-2xl bg-[#6C5CE7] hover:bg-[#5A4BD1] text-white text-sm font-semibold transition-colors"
                >
                  กลับไปหน้าหลัก
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {history.map((h) => {
                  const hTotal = h.expenses.reduce((sum, e) => sum + e.amount, 0);
                  const hBalance = h.salary - hTotal;
                  const confirming = confirmDeleteHistoryId === h.id;
                  return (
                    <div
                      key={h.id}
                      className="bg-white p-6 rounded-3xl border border-[#ECE8F4] shadow-[0_4px_20px_rgba(74,63,115,0.04)] flex flex-col justify-between"
                    >
                      <div className="flex items-start justify-between gap-2 mb-5">
                        <button
                          type="button"
                          onClick={() => setSelectedHistory(h)}
                          className="text-left min-w-0 group"
                        >
                          <h3 className="font-display font-bold text-lg text-[#2E2A3B] group-hover:text-[#6C5CE7] transition-colors truncate">
                            {h.monthName}
                          </h3>
                          <p className="text-xs text-[#6B657B] mt-0.5 tabular-nums">
                            {h.savedAt
                              ? new Date(h.savedAt).toLocaleDateString('th-TH')
                              : '-'}{' '}
                            · {h.expenses.length} รายการ
                          </p>
                        </button>

                        {confirming ? (
                          <div className="flex items-center gap-1 flex-shrink-0">
                            <button
                              type="button"
                              onClick={() => deleteHistoryEntry(h.id)}
                              className="min-h-[34px] px-2.5 py-1 rounded-xl bg-[#E76F51] text-white text-xs font-semibold"
                            >
                              ลบ
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteHistoryId(null)}
                              className="min-h-[34px] px-2 py-1 rounded-xl bg-[#F2F0F7] text-[#6B657B] text-xs"
                            >
                              ยกเลิก
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteHistoryId(h.id)}
                            className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl text-[#A9A2BC] hover:text-[#D55E40] hover:bg-[#FFF1EC] transition-colors flex-shrink-0"
                            title="ลบประวัติ"
                            aria-label="ลบประวัติ"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>

                      <div className="space-y-2 pt-4 border-t border-[#F1EEF7] text-sm">
                        <div className="flex justify-between text-[#6B657B]">
                          <span>รายได้</span>
                          <span className="font-semibold text-[#2E2A3B] tabular-nums">
                            ฿{h.salary.toLocaleString()}
                          </span>
                        </div>
                        <div className="flex justify-between text-[#6B657B]">
                          <span>จ่ายรวม</span>
                          <span className="font-semibold text-[#D55E40] tabular-nums">
                            ฿{hTotal.toLocaleString()}
                          </span>
                        </div>
                        <div className="flex justify-between items-center pt-2 border-t border-[#F1EEF7]">
                          <span className="font-semibold text-[#2E2A3B]">คงเหลือ</span>
                          <span
                            className={`font-display text-lg font-bold tabular-nums ${
                              hBalance >= 0 ? 'text-[#2A9D8F]' : 'text-[#D55E40]'
                            }`}
                          >
                            {hBalance < 0 ? '-' : ''}฿{Math.abs(hBalance).toLocaleString()}
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setSelectedHistory(h)}
                        className="mt-5 w-full min-h-[42px] px-4 py-2 rounded-2xl bg-[#FAF8FF] hover:bg-[#F3F0FF] text-[#6C5CE7] text-xs font-semibold flex items-center justify-center gap-1 transition-colors"
                      >
                        ดูรายละเอียดรายการ <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </main>

      {/* Mobile Bottom Tab Bar */}
      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 bg-white/95 backdrop-blur-md border-t border-[#ECE8F4] grid grid-cols-3 h-16 z-50 no-print"
        aria-label="เมนูนำทางมือถือ"
      >
        {navItems.map((tab) => {
          const active = activeTab === tab.id;
          const Icon =
            tab.id === 'dashboard'
              ? Wallet
              : tab.id === 'history'
                ? HistoryIcon
                : Receipt;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex flex-col items-center justify-center gap-1 min-h-[48px] transition-colors ${
                active ? 'text-[#6C5CE7]' : 'text-[#8B849B]'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[11px] font-medium whitespace-nowrap">
                {tab.label}
              </span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
