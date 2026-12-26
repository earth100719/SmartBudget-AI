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
} from 'lucide-react';
import { User, Expense, ExpenseCategory, HistoricalBudget } from './types.ts';
import { ExpenseItem } from './components/ExpenseItem.tsx';
import { BillReceipt } from './components/BillReceipt.tsx';
import { SpendingCharts } from './components/SpendingCharts.tsx';
import { QRCodeModal } from './components/QRCodeModal.tsx';
import { Calculator } from './components/Calculator.tsx';
import { AuthOverlay } from './components/AuthOverlay.tsx';
import { authService } from './services/authService.ts';
import { googleApiService } from './services/googleApiService.ts';
import { dataService } from './services/dataService.ts';
import { generateSafeId, sanitizeAmount, VALIDATION_LIMITS } from './services/validation.ts';

interface ToastState {
  type: 'success' | 'error';
  message: string;
}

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

  const [desc, setDesc] = useState('');
  const [amount, setAmount] = useState<string>('');
  const [category, setCategory] = useState<ExpenseCategory>(ExpenseCategory.FOOD);

  const lastSavedSalaryRef = useRef<number>(0);
  const salaryDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((type: 'success' | 'error', message: string) => {
    setToast({ type, message });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 3500);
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

  const loadUserData = useCallback(async (currentUser: User) => {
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
  }, [showToast]);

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

  const handleLogout = async () => {
    if (salaryDebounceRef.current) clearTimeout(salaryDebounceRef.current);
    await authService.logout();
    setUser(null);
    setSalary(0);
    lastSavedSalaryRef.current = 0;
    setExpenses([]);
    setHistory([]);
    setActiveTab('dashboard');
  };

  const addExpense = async () => {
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
      description: (desc.trim() || category).slice(0, VALIDATION_LIMITS.DESCRIPTION_MAX_LENGTH),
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
      showToast('success', 'บันทึกประวัติลง Firebase Cloud เรียบร้อยแล้ว');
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
      showToast('success', 'ลบประวัติเรียบร้อยแล้ว');
    } catch (err) {
      showToast('error', 'ไม่สามารถลบประวัติได้');
      console.error(err);
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-900 text-white">
        <Loader2 className="w-12 h-12 animate-spin text-indigo-500 mb-4" />
        <p className="font-bold tracking-widest text-sm animate-pulse uppercase italic">
          SMART BUDGET LOADING...
        </p>
      </div>
    );
  }

  if (!user) {
    return <AuthOverlay onLoginSuccess={(u) => setUser(u)} />;
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 pb-20">
      <QRCodeModal
        isOpen={isQRModalOpen}
        onClose={() => setIsQRModalOpen(false)}
        amount={activeTab === 'bill' ? balance : 0}
      />
      <Calculator
        isOpen={isCalculatorOpen}
        onClose={() => setIsCalculatorOpen(false)}
        onApply={(val) => setAmount(val)}
      />

      {toast && (
        <div className="fixed bottom-24 md:bottom-6 right-4 left-4 md:left-auto md:w-96 z-[80] no-print">
          <div
            className={`flex items-center gap-3 px-5 py-4 rounded-2xl shadow-xl border font-bold text-sm ${
              toast.type === 'success'
                ? 'bg-emerald-600 text-white border-emerald-500'
                : 'bg-red-600 text-white border-red-500'
            }`}
          >
            {toast.type === 'success' ? (
              <CheckCircle2 className="w-5 h-5 flex-shrink-0" />
            ) : (
              <AlertCircle className="w-5 h-5 flex-shrink-0" />
            )}
            <span>{toast.message}</span>
          </div>
        </div>
      )}

      <header className="bg-white border-b border-slate-200 sticky top-0 z-50 no-print shadow-sm">
        <div className="max-w-5xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="p-2.5 bg-indigo-600 rounded-2xl text-white shadow-lg shadow-indigo-200">
              <Wallet className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-black tracking-tight text-slate-800 leading-none">
                SmartBudget
              </h1>
              <span className="text-[10px] font-bold text-emerald-600 uppercase tracking-tighter">
                Firebase Cloud Sync
              </span>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            <div className="hidden md:flex items-center bg-slate-100 p-1 rounded-full text-xs font-bold mr-2">
              <button
                onClick={() => setActiveTab('dashboard')}
                className={`px-5 py-2 rounded-full transition-all ${
                  activeTab === 'dashboard'
                    ? 'bg-white text-indigo-600 shadow-sm'
                    : 'text-slate-500'
                }`}
              >
                แดชบอร์ด
              </button>
              <button
                onClick={() => setActiveTab('history')}
                className={`px-5 py-2 rounded-full transition-all ${
                  activeTab === 'history'
                    ? 'bg-white text-indigo-600 shadow-sm'
                    : 'text-slate-500'
                }`}
              >
                ประวัติ
              </button>
            </div>
            <span className="hidden sm:inline text-xs font-bold text-slate-500 max-w-[140px] truncate mr-1">
              {user.fullName}
            </span>
            <button
              onClick={handleLogout}
              title="ออกจากระบบ"
              className="p-2 bg-red-50 text-red-500 rounded-xl hover:bg-red-100 transition-colors"
            >
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-8">
        {loadingData && (
          <div className="flex items-center justify-center gap-2 py-4 mb-6 text-indigo-600 text-sm font-bold bg-indigo-50 rounded-2xl border border-indigo-100">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>กำลังซิงค์ข้อมูลจาก Firebase Cloud...</span>
          </div>
        )}

        {activeTab === 'dashboard' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 animate-in fade-in duration-500">
            <div className="lg:col-span-1 space-y-6">
              <div className="bg-white p-6 rounded-[2rem] shadow-sm border border-slate-100">
                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">
                  รายได้ประจำเดือน (Salary)
                </label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 font-black text-slate-300 text-xl">
                    ฿
                  </span>
                  <input
                    type="number"
                    min="0"
                    max={VALIDATION_LIMITS.MAX_AMOUNT}
                    value={salary || ''}
                    onChange={(e) => handleSalaryChange(parseFloat(e.target.value) || 0)}
                    onBlur={handleSalaryBlur}
                    placeholder="0.00"
                    className="w-full pl-12 pr-4 py-4 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-2 focus:ring-indigo-500 outline-none font-black text-2xl"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="bg-white p-5 rounded-[2rem] border border-slate-100">
                  <p className="text-[10px] text-slate-400 font-black uppercase tracking-widest">
                    จ่ายไปแล้ว
                  </p>
                  <p className="text-xl font-black text-slate-800">
                    ฿{totalExpenses.toLocaleString()}
                  </p>
                </div>
                <div
                  className={`p-5 rounded-[2rem] border ${
                    balance >= 0
                      ? 'bg-emerald-50 border-emerald-100'
                      : 'bg-red-50 border-red-100'
                  }`}
                >
                  <p
                    className={`text-[10px] ${
                      balance >= 0 ? 'text-emerald-600' : 'text-red-500'
                    } font-black uppercase tracking-widest`}
                  >
                    คงเหลือ
                  </p>
                  <p className="text-xl font-black text-slate-800">
                    ฿{balance.toLocaleString()}
                  </p>
                </div>
              </div>

              <SpendingCharts expenses={expenses} />

              <div className="space-y-3">
                <button
                  onClick={() => setActiveTab('bill')}
                  className="w-full py-5 bg-slate-900 text-white rounded-[2rem] font-black flex items-center justify-center gap-2 hover:bg-slate-800 transition-colors"
                >
                  <Receipt className="w-5 h-5" /> สรุปบิลรายเดือน
                </button>
                <button
                  onClick={saveToHistory}
                  disabled={expenses.length === 0 || isSavingHistory}
                  className="w-full py-5 border-2 border-indigo-100 text-indigo-600 rounded-[2rem] font-black flex items-center justify-center gap-2 hover:bg-indigo-50 transition-colors disabled:opacity-50"
                >
                  {isSavingHistory ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    <Save className="w-5 h-5" />
                  )}
                  บันทึกประวัติ
                </button>
              </div>
            </div>

            <div className="lg:col-span-2 space-y-6">
              <div className="bg-white p-8 rounded-[2.5rem] shadow-sm border border-slate-100">
                <h3 className="font-black text-slate-800 mb-8 flex items-center space-x-3 text-xl">
                  <div className="w-3 h-8 bg-indigo-600 rounded-full"></div>
                  <span>บันทึกรายการ</span>
                </h3>

                <div className="mb-6">
                  <label className="block text-[10px] font-black text-slate-400 uppercase mb-2">
                    รายละเอียดรายการ
                  </label>
                  <input
                    type="text"
                    maxLength={VALIDATION_LIMITS.DESCRIPTION_MAX_LENGTH}
                    value={desc}
                    onChange={(e) => setDesc(e.target.value)}
                    placeholder="เช่น ค่าข้าวเย็น, ค่าน้ำมัน, ช้อปปิ้ง..."
                    className="w-full px-5 py-4 bg-slate-50 border border-slate-100 rounded-2xl outline-none font-bold focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
                  <div>
                    <label className="block text-[10px] font-black text-slate-400 uppercase mb-2">
                      หมวดหมู่
                    </label>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
                      className="w-full px-5 py-4 bg-slate-50 border border-slate-100 rounded-2xl outline-none font-bold"
                    >
                      {Object.values(ExpenseCategory).map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-slate-400 uppercase mb-2 flex justify-between">
                      <span>จำนวนเงิน (บาท)</span>
                      <button
                        type="button"
                        onClick={() => setIsCalculatorOpen(true)}
                        className="text-indigo-600 flex items-center gap-1"
                      >
                        <CalcIcon className="w-3 h-3" /> เปิดเครื่องคิดเลข
                      </button>
                    </label>
                    <input
                      type="number"
                      min="0"
                      max={VALIDATION_LIMITS.MAX_AMOUNT}
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      placeholder="0.00"
                      className="w-full px-5 py-4 bg-slate-50 border border-slate-100 rounded-2xl outline-none font-black text-lg"
                    />
                  </div>
                </div>

                <button
                  onClick={addExpense}
                  disabled={isSavingExpense}
                  className="w-full py-5 bg-indigo-600 text-white rounded-[2rem] font-black shadow-xl shadow-indigo-100 flex items-center justify-center gap-3 active:scale-95 transition-all disabled:opacity-60"
                >
                  {isSavingExpense ? (
                    <Loader2 className="w-6 h-6 animate-spin" />
                  ) : (
                    <Plus className="w-6 h-6" />
                  )}
                  บันทึกรายการ
                </button>
              </div>

              <div className="space-y-4">
                <div className="flex items-center justify-between px-2">
                  <h4 className="text-xs font-black text-slate-400 uppercase tracking-widest">
                    รายการใช้จ่ายล่าสุด
                  </h4>
                  <span className="text-[10px] bg-slate-100 text-slate-500 px-2 py-1 rounded font-bold">
                    {expenses.length} รายการ
                  </span>
                </div>
                {expenses.length === 0 ? (
                  <div className="text-center py-24 bg-white rounded-[2.5rem] border-2 border-dashed border-slate-100 text-slate-400 font-bold">
                    ยังไม่มีรายการค่าใช้จ่ายในเดือนนี้
                  </div>
                ) : (
                  <div className="space-y-3 animate-in fade-in slide-in-from-bottom-4 duration-500">
                    {expenses.map((exp) => (
                      <ExpenseItem key={exp.id} expense={exp} onDelete={deleteExpense} />
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'bill' && (
          <div className="space-y-8 animate-in fade-in">
            <BillReceipt state={{ salary, expenses }} />
            <div className="flex flex-wrap justify-center gap-4 no-print">
              <button
                onClick={() => setActiveTab('dashboard')}
                className="px-8 py-4 bg-white border border-slate-200 rounded-2xl font-black"
              >
                ย้อนกลับ
              </button>
              <button
                onClick={() => setIsQRModalOpen(true)}
                className="px-8 py-4 bg-orange-500 text-white rounded-2xl font-black flex items-center gap-2"
              >
                <QrCode className="w-5 h-5" /> สร้าง QR รับเงิน
              </button>
              <button
                onClick={() => window.print()}
                className="px-8 py-4 bg-indigo-600 text-white rounded-2xl font-black flex items-center gap-2"
              >
                <Download className="w-5 h-5" /> บันทึก PDF
              </button>
            </div>
          </div>
        )}

        {activeTab === 'history' && (
          <div className="space-y-8 animate-in slide-in-from-bottom-4">
            <h2 className="text-3xl font-black text-slate-800 flex items-center gap-4">
              <HistoryIcon className="w-8 h-8 text-indigo-600" /> ประวัติการเงิน
            </h2>
            {history.length === 0 ? (
              <div className="text-center py-32 bg-white rounded-[3rem] border border-slate-100 text-slate-400 font-bold">
                ยังไม่พบประวัติการบันทึก
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {history.map((h) => {
                  const hTotal = h.expenses.reduce((sum, e) => sum + e.amount, 0);
                  const hBalance = h.salary - hTotal;
                  return (
                    <div
                      key={h.id}
                      className="bg-white p-8 rounded-[2.5rem] border border-slate-100 shadow-sm relative group"
                    >
                      <button
                        onClick={() => deleteHistoryEntry(h.id)}
                        title="ลบประวัติ"
                        className="absolute top-6 right-6 p-2 text-slate-300 hover:text-red-500 hover:bg-red-50 rounded-xl transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                      <h4 className="font-black text-xl mb-1 pr-8">{h.monthName}</h4>
                      <p className="text-[10px] font-bold text-slate-400 mb-6 uppercase">
                        {h.savedAt ? new Date(h.savedAt).toLocaleDateString('th-TH') : ''}
                      </p>
                      <div className="space-y-3 pt-4 border-t border-slate-50">
                        <div className="flex justify-between text-xs font-medium text-slate-500">
                          <span>รายได้</span>
                          <span className="text-slate-900 font-bold">
                            ฿{h.salary.toLocaleString()}
                          </span>
                        </div>
                        <div className="flex justify-between text-xs font-medium text-slate-500">
                          <span>จ่ายรวม</span>
                          <span className="text-red-500 font-bold">
                            ฿{hTotal.toLocaleString()}
                          </span>
                        </div>
                        <div className="flex justify-between items-center pt-2 border-t border-slate-50">
                          <span className="text-xs font-black">คงเหลือ</span>
                          <span
                            className={`text-lg font-black ${
                              hBalance >= 0 ? 'text-emerald-500' : 'text-red-500'
                            }`}
                          >
                            ฿{hBalance.toLocaleString()}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </main>

      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-slate-100 px-6 py-4 flex justify-between items-center z-50 shadow-lg no-print">
        <button
          onClick={() => setActiveTab('dashboard')}
          className={`flex flex-col items-center gap-1 ${
            activeTab === 'dashboard' ? 'text-indigo-600' : 'text-slate-400'
          }`}
        >
          <Wallet className="w-6 h-6" />
          <span className="text-[10px] font-black uppercase">Home</span>
        </button>
        <button
          onClick={() => setActiveTab('history')}
          className={`flex flex-col items-center gap-1 ${
            activeTab === 'history' ? 'text-indigo-600' : 'text-slate-400'
          }`}
        >
          <HistoryIcon className="w-6 h-6" />
          <span className="text-[10px] font-black uppercase">History</span>
        </button>
        <button
          onClick={() => setActiveTab('bill')}
          className={`flex flex-col items-center gap-1 ${
            activeTab === 'bill' ? 'text-indigo-600' : 'text-slate-400'
          }`}
        >
          <Receipt className="w-6 h-6" />
          <span className="text-[10px] font-black uppercase">Bill</span>
        </button>
      </nav>
    </div>
  );
}
