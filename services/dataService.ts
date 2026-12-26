import {
  collection,
  deleteDoc,
  doc,
  getCountFromServer,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './firebase.ts';
import {
  ALLOWED_CATEGORIES,
  clampString,
  isValidDocId,
  sanitizeAmount,
  VALIDATION_LIMITS,
} from './validation.ts';
import { Expense, ExpenseCategory, HistoricalBudget } from '../types.ts';

function toMillis(ts: unknown): number {
  if (ts instanceof Timestamp) return ts.toMillis();
  if (typeof ts === 'string') {
    const parsed = Date.parse(ts);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
}

export const dataService = {
  // --- ส่วนของผู้ใช้ทั่วไป ---
  fetchProfile: async (userId: string): Promise<{ id: string; fullName: string; salary: number } | null> => {
    if (!isValidDocId(userId)) return null;
    const path = `profiles/${userId}`;
    try {
      const snap = await getDoc(doc(db, 'profiles', userId));
      if (!snap.exists()) return null;
      const data = snap.data();
      return {
        id: data.id,
        fullName: typeof data.fullName === 'string' ? data.fullName : '',
        salary: typeof data.salary === 'number' ? data.salary : 0,
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, path);
    }
  },

  updateSalary: async (userId: string, salary: number, fallbackName = 'ผู้ใช้งาน SmartBudget'): Promise<void> => {
    if (!isValidDocId(userId)) {
      throw new Error('Invalid userId');
    }
    const safeSalary = sanitizeAmount(salary);
    const path = `profiles/${userId}`;
    const ref = doc(db, 'profiles', userId);

    let exists = false;
    try {
      const existing = await getDoc(ref);
      exists = existing.exists();
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, path);
    }

    if (exists) {
      try {
        await updateDoc(ref, {
          salary: safeSalary,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    } else {
      try {
        await setDoc(ref, {
          id: userId,
          fullName: clampString(fallbackName, 'ผู้ใช้งาน SmartBudget', VALIDATION_LIMITS.FULL_NAME_MAX_LENGTH),
          salary: safeSalary,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, path);
      }
    }
  },

  fetchExpenses: async (userId: string): Promise<Expense[]> => {
    if (!isValidDocId(userId)) return [];
    const path = 'expenses';
    try {
      const q = query(
        collection(db, path),
        where('userId', '==', userId),
        limit(200)
      );
      const snap = await getDocs(q);
      const rows = snap.docs.map((d) => {
        const data = d.data();
        return {
          expense: {
            id: d.id,
            userId: String(data.userId),
            category: data.category as ExpenseCategory,
            amount: Number(data.amount) || 0,
            description: String(data.description || ''),
            date: String(data.date || ''),
          },
          sortKey: toMillis(data.createdAt),
        };
      });
      rows.sort((a, b) => b.sortKey - a.sortKey);
      return rows.map((r) => r.expense);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  },

  saveExpense: async (expense: Expense): Promise<void> => {
    const uid = auth.currentUser?.uid;
    if (!uid || expense.userId !== uid) {
      throw new Error('กรุณาเข้าสู่ระบบก่อนบันทึกรายการ');
    }
    if (!isValidDocId(expense.id) || !isValidDocId(expense.userId)) {
      throw new Error('รหัสรายการไม่ถูกต้อง');
    }
    const safeAmount = sanitizeAmount(expense.amount);
    if (safeAmount <= 0) {
      throw new Error('จำนวนเงินต้องมากกว่า 0');
    }
    const safeCategory = ALLOWED_CATEGORIES.includes(expense.category)
      ? expense.category
      : ExpenseCategory.OTHERS;
    const safeDescription = clampString(
      expense.description,
      safeCategory,
      VALIDATION_LIMITS.DESCRIPTION_MAX_LENGTH
    );
    const safeDate = clampString(
      expense.date,
      new Date().toLocaleDateString('th-TH'),
      VALIDATION_LIMITS.DATE_MAX_LENGTH
    );

    const path = `expenses/${expense.id}`;
    try {
      await setDoc(doc(db, 'expenses', expense.id), {
        id: expense.id,
        userId: uid,
        category: safeCategory,
        amount: safeAmount,
        description: safeDescription,
        date: safeDate,
        createdAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  },

  updateExpense: async (expense: Expense): Promise<void> => {
    const uid = auth.currentUser?.uid;
    if (!uid || expense.userId !== uid) {
      throw new Error('กรุณาเข้าสู่ระบบก่อนแก้ไขรายการ');
    }
    if (!isValidDocId(expense.id)) {
      throw new Error('รหัสรายการไม่ถูกต้อง');
    }
    const safeAmount = sanitizeAmount(expense.amount);
    if (safeAmount <= 0) {
      throw new Error('จำนวนเงินต้องมากกว่า 0');
    }
    const safeCategory = ALLOWED_CATEGORIES.includes(expense.category)
      ? expense.category
      : ExpenseCategory.OTHERS;
    const safeDescription = clampString(
      expense.description,
      safeCategory,
      VALIDATION_LIMITS.DESCRIPTION_MAX_LENGTH
    );
    const safeDate = clampString(
      expense.date,
      new Date().toLocaleDateString('th-TH'),
      VALIDATION_LIMITS.DATE_MAX_LENGTH
    );

    const path = `expenses/${expense.id}`;
    try {
      await updateDoc(doc(db, 'expenses', expense.id), {
        category: safeCategory,
        amount: safeAmount,
        description: safeDescription,
        date: safeDate,
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  deleteExpense: async (id: string): Promise<void> => {
    if (!isValidDocId(id)) return;
    const path = `expenses/${id}`;
    try {
      await deleteDoc(doc(db, 'expenses', id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },

  fetchHistory: async (userId: string): Promise<HistoricalBudget[]> => {
    if (!isValidDocId(userId)) return [];
    const path = 'history';
    try {
      const q = query(
        collection(db, path),
        where('userId', '==', userId),
        limit(50)
      );
      const snap = await getDocs(q);
      const rows = snap.docs.map((d) => {
        const data = d.data();
        const rawExpenses = Array.isArray(data.expenses) ? data.expenses : [];
        return {
          entry: {
            id: d.id,
            userId: String(data.userId),
            salary: Number(data.salary) || 0,
            expenses: rawExpenses.map((item: any) => ({
              id: String(item.id || ''),
              userId: String(item.userId || data.userId),
              category: item.category as ExpenseCategory,
              amount: Number(item.amount) || 0,
              description: String(item.description || ''),
              date: String(item.date || ''),
            })),
            savedAt: String(data.savedAt || ''),
            monthName: String(data.monthName || ''),
          } as HistoricalBudget,
          sortKey: toMillis(data.createdAt) || toMillis(data.savedAt),
        };
      });
      rows.sort((a, b) => b.sortKey - a.sortKey);
      return rows.map((r) => r.entry);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  },

  saveHistory: async (history: HistoricalBudget): Promise<void> => {
    const uid = auth.currentUser?.uid;
    if (!uid || history.userId !== uid) {
      throw new Error('กรุณาเข้าสู่ระบบก่อนบันทึกประวัติ');
    }
    if (!isValidDocId(history.id) || !isValidDocId(history.userId)) {
      throw new Error('รหัสประวัติไม่ถูกต้อง');
    }

    const boundedExpenses = history.expenses
      .slice(0, VALIDATION_LIMITS.MAX_HISTORY_EXPENSES)
      .map((item) => {
        const safeCategory = ALLOWED_CATEGORIES.includes(item.category)
          ? item.category
          : ExpenseCategory.OTHERS;
        return {
          id: isValidDocId(item.id) ? item.id : 'item',
          userId: uid,
          category: safeCategory,
          amount: sanitizeAmount(item.amount),
          description: clampString(item.description, safeCategory, VALIDATION_LIMITS.DESCRIPTION_MAX_LENGTH),
          date: clampString(item.date, new Date().toLocaleDateString('th-TH'), VALIDATION_LIMITS.DATE_MAX_LENGTH),
        };
      });

    const totalExpenses = sanitizeAmount(
      history.expenses.reduce((sum, item) => sum + (Number(item.amount) || 0), 0)
    );
    const safeSalary = sanitizeAmount(history.salary);
    const safeMonthName = clampString(
      history.monthName,
      new Date().toLocaleDateString('th-TH', { month: 'long', year: 'numeric' }),
      VALIDATION_LIMITS.MONTH_NAME_MAX_LENGTH
    );
    const safeSavedAt = clampString(
      history.savedAt,
      new Date().toISOString(),
      VALIDATION_LIMITS.SAVED_AT_MAX_LENGTH
    );

    const path = `history/${history.id}`;
    try {
      await setDoc(doc(db, 'history', history.id), {
        id: history.id,
        userId: uid,
        salary: safeSalary,
        totalExpenses,
        expenseCount: history.expenses.length,
        expenses: boundedExpenses,
        monthName: safeMonthName,
        savedAt: safeSavedAt,
        createdAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  },

  deleteHistory: async (id: string): Promise<void> => {
    if (!isValidDocId(id)) return;
    const path = `history/${id}`;
    try {
      await deleteDoc(doc(db, 'history', id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },

  // --- ส่วนของ Admin (บังคับสิทธิ์ด้วย Firestore Security Rules) ---
  admin: {
    fetchAllUsers: async () => {
      const path = 'profiles';
      try {
        const q = query(collection(db, path), limit(100));
        const snap = await getDocs(q);
        return snap.docs.map((d) => d.data());
      } catch (error) {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    },

    fetchSystemStats: async () => {
      const today = new Date().toLocaleDateString('th-TH');
      try {
        const userCountSnap = await getCountFromServer(collection(db, 'profiles'));
        const expQuery = query(
          collection(db, 'expenses'),
          where('date', '==', today),
          limit(200)
        );
        const expSnap = await getDocs(expQuery);
        const todayVolume = expSnap.docs.reduce(
          (sum, d) => sum + (Number(d.data().amount) || 0),
          0
        );
        return {
          totalUsers: userCountSnap.data().count,
          todayTransactions: expSnap.size,
          todayVolume,
        };
      } catch (error) {
        handleFirestoreError(error, OperationType.LIST, 'expenses');
      }
    },

    fetchGlobalLogs: async () => {
      const path = 'expenses';
      try {
        const q = query(collection(db, path), limit(20));
        const snap = await getDocs(q);
        return snap.docs.map((d) => d.data());
      } catch (error) {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    },
  },
};
