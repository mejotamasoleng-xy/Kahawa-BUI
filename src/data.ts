import { MenuItem, Transaction, Expense, User } from './types';

export const DEFAULT_USERS: User[] = [
  { username: 'admin', role: 'Superadmin' },
  { username: 'kasir', role: 'Operator' }
];

export const DEFAULT_MENU: MenuItem[] = [];

export const DEFAULT_TRANSACTIONS: Transaction[] = [];

export const DEFAULT_EXPENSES: Expense[] = [];

// LocalStorage helpers to load/save state
export const initializeDB = () => {
  if (typeof window !== 'undefined') {
    const cachedMenu = localStorage.getItem('kb_menu');
    const cachedTxs = localStorage.getItem('kb_transactions');
    const cachedExps = localStorage.getItem('kb_expenses');

    if (!cachedMenu) localStorage.setItem('kb_menu', JSON.stringify(DEFAULT_MENU));
    if (!cachedTxs) localStorage.setItem('kb_transactions', JSON.stringify(DEFAULT_TRANSACTIONS));
    if (!cachedExps) localStorage.setItem('kb_expenses', JSON.stringify(DEFAULT_EXPENSES));
  }
};

export const getStoredMenu = (): MenuItem[] => {
  if (typeof window === 'undefined') return DEFAULT_MENU;
  const data = localStorage.getItem('kb_menu');
  return data ? JSON.parse(data) : DEFAULT_MENU;
};

export const getStoredTransactions = (): Transaction[] => {
  if (typeof window === 'undefined') return DEFAULT_TRANSACTIONS;
  const data = localStorage.getItem('kb_transactions');
  return data ? JSON.parse(data) : DEFAULT_TRANSACTIONS;
};

export const getStoredExpenses = (): Expense[] => {
  if (typeof window === 'undefined') return DEFAULT_EXPENSES;
  const data = localStorage.getItem('kb_expenses');
  return data ? JSON.parse(data) : DEFAULT_EXPENSES;
};

export const saveStoredMenu = (menu: MenuItem[]) => {
  localStorage.setItem('kb_menu', JSON.stringify(menu));
  if (menu && menu.length > 0) {
    localStorage.setItem('kb_menu_safety_backup', JSON.stringify(menu));
  }
};

export const saveStoredTransactions = (txs: Transaction[]) => {
  localStorage.setItem('kb_transactions', JSON.stringify(txs));
  if (txs && txs.length > 0) {
    localStorage.setItem('kb_transactions_safety_backup', JSON.stringify(txs));
  }
};

export const saveStoredExpenses = (exps: Expense[]) => {
  localStorage.setItem('kb_expenses', JSON.stringify(exps));
  if (exps && exps.length > 0) {
    localStorage.setItem('kb_expenses_safety_backup', JSON.stringify(exps));
  }
};

export const getSafetyBackupMenu = (): MenuItem[] | null => {
  if (typeof window === 'undefined') return null;
  const data = localStorage.getItem('kb_menu_safety_backup');
  return data ? JSON.parse(data) : null;
};

export const getSafetyBackupTransactions = (): Transaction[] | null => {
  if (typeof window === 'undefined') return null;
  const data = localStorage.getItem('kb_transactions_safety_backup');
  return data ? JSON.parse(data) : null;
};

export const getSafetyBackupExpenses = (): Expense[] | null => {
  if (typeof window === 'undefined') return null;
  const data = localStorage.getItem('kb_expenses_safety_backup');
  return data ? JSON.parse(data) : null;
};
