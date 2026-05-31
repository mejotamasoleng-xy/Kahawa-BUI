import { useState, useEffect } from 'react';
import { 
  Menu as MenuIcon, X, TrendingUp, ShoppingCart, 
  BookOpen, Receipt, Calendar, LogOut, ShieldAlert, CheckCircle,
  Smartphone, Copy, QrCode, ExternalLink, Download, Coffee
} from 'lucide-react';

import { User, Transaction, Expense, MenuItem } from './types';
import { 
  initializeDB, getStoredMenu, getStoredTransactions, getStoredExpenses,
  saveStoredTransactions, saveStoredExpenses, saveStoredMenu, DEFAULT_MENU
} from './data';

import { db, handleFirestoreError, OperationType } from './firebase';
import { 
  collection, doc, setDoc, deleteDoc, getDocs, onSnapshot 
} from 'firebase/firestore';

import Login from './components/Login';
import Dashboard from './components/Dashboard';
import POS from './components/POS';
import DebtBook from './components/DebtBook';
import Expenses from './components/Expenses';
import Reports from './components/Reports';
import MenuManager from './components/MenuManager';
import { KahawaBuiLogo } from './components/KahawaBuiLogo';

// Robust timestamp parser used to safely get milliseconds from various types of timestamps
const getTimestampTime = (timestamp: any): number => {
  try {
    if (!timestamp) return 0;
    if (timestamp instanceof Date) return timestamp.getTime();
    if (typeof timestamp === 'number') return timestamp;
    if (typeof timestamp === 'object') {
      if (typeof timestamp.seconds === 'number') {
        return timestamp.seconds * 1000;
      }
      if (typeof timestamp._seconds === 'number') {
        return timestamp._seconds * 1000;
      }
      if (typeof timestamp.toDate === 'function') {
        return timestamp.toDate().getTime();
      }
    }
    if (typeof timestamp === 'string') {
      if (/^\d+$/.test(timestamp)) {
        return parseInt(timestamp, 10);
      }
    }
    const d = new Date(timestamp);
    return isNaN(d.getTime()) ? 0 : d.getTime();
  } catch {
    return 0;
  }
};

export default function App() {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [menu, setMenu] = useState<MenuItem[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  
  // Real-time Cloud Connection Monitoring status
  const [isCloudSyncing, setIsCloudSyncing] = useState(true);
  const [isCloudConnected, setIsCloudConnected] = useState(false);

  // Navigation & UI Layout Control
  const [activeTab, setActiveTab] = useState<'dashboard' | 'pos' | 'menu' | 'pay-debt' | 'expenses' | 'reports'>('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Custom visual alert notification toast
  const [alertState, setAlertState] = useState<{ title: string; desc: string; type: 'success' | 'warn' } | null>(null);

  // Connection utility states (Mobile browser support over internet)
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [appUrl, setAppUrl] = useState('');

  // Emergency local backup detection state
  const [hasSafetyBackup, setHasSafetyBackup] = useState(false);
  const [backupTxCount, setBackupTxCount] = useState(0);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      try {
        const backupTxRaw = localStorage.getItem('kb_transactions_safety_backup');
        if (backupTxRaw) {
          const parsed = JSON.parse(backupTxRaw);
          if (Array.isArray(parsed) && parsed.length > 0) {
            // Only suggest recovery if we have custom records in the backup that are NOT online yet
            const currentIds = new Set(transactions.map(t => t.id));
            const hasUnsynced = parsed.some(t => !currentIds.has(t.id));
            if (hasUnsynced) {
              setHasSafetyBackup(true);
              setBackupTxCount(parsed.length);
            } else {
              setHasSafetyBackup(false);
            }
          }
        }
      } catch (e) {
        console.error("Failed to parse safety backup:", e);
      }
    }
  }, [transactions]);

  const handleAutoRestoreFromSafetyBackup = async () => {
    try {
      const backupTxRaw = localStorage.getItem('kb_transactions_safety_backup');
      const backupExpRaw = localStorage.getItem('kb_expenses_safety_backup');
      const backupMenuRaw = localStorage.getItem('kb_menu_safety_backup');

      let restoredCount = 0;

      if (backupMenuRaw) {
        const items = JSON.parse(backupMenuRaw);
        if (Array.isArray(items) && items.length > 0) {
          await handleImportMenu(items, true);
        }
      }

      if (backupTxRaw) {
        const items = JSON.parse(backupTxRaw);
        if (Array.isArray(items) && items.length > 0) {
          await handleImportTransactions(items, true);
          restoredCount += items.length;
        }
      }

      if (backupExpRaw) {
        const items = JSON.parse(backupExpRaw);
        if (Array.isArray(items) && items.length > 0) {
          await handleImportExpenses(items, true);
        }
      }

      setHasSafetyBackup(false);
      triggerShowAlert(
        "Pemulihan Berhasil",
        "Menyinkronkan data cadangan darurat ke database online!",
        "success"
      );
      alert(`Selamat! Berhasil memulihkan ${restoredCount} transaksi ke database cloud!`);
    } catch (err) {
      console.error(err);
      alert("Gagal memulihkan cadangan darurat. Silakan coba impor manual lewat tab Pusat Laporan.");
    }
  };

  // 1. Boot up and pre-load database states
  useEffect(() => {
    // Ensure local storage has fallback structure
    initializeDB();

    // Load initial local-storage cache to memory immediately so the UI is NOT blank/empty while syncing!
    const initialLocalMenu = getStoredMenu();
    const initialLocalTxs = getStoredTransactions();
    const initialLocalExps = getStoredExpenses();
    setMenu(initialLocalMenu);
    setTransactions(initialLocalTxs);
    setExpenses(initialLocalExps);

    let unsubMenu = () => {};
    let unsubTxs = () => {};
    let unsubExps = () => {};

    // Live subscriptions generator (only triggered AFTER union-merge is safe!)
    const setupRealtimeSubscriptions = () => {
      unsubMenu = onSnapshot(collection(db, 'menu'), (snapshot) => {
        const items: MenuItem[] = [];
        snapshot.forEach(docSnap => {
          items.push(docSnap.data() as MenuItem);
        });
        setMenu(items);
        saveStoredMenu(items);
      }, (error) => {
        handleFirestoreError(error, OperationType.LIST, 'menu');
      });

      unsubTxs = onSnapshot(collection(db, 'transactions'), (snapshot) => {
        const items: Transaction[] = [];
        snapshot.forEach(docSnap => {
          items.push(docSnap.data() as Transaction);
        });
        // Sort descending by timestamp
        items.sort((a, b) => getTimestampTime(b.timestamp) - getTimestampTime(a.timestamp));
        setTransactions(items);
        saveStoredTransactions(items);
      }, (error) => {
        handleFirestoreError(error, OperationType.LIST, 'transactions');
      });

      unsubExps = onSnapshot(collection(db, 'expenses'), (snapshot) => {
        const items: Expense[] = [];
        snapshot.forEach(docSnap => {
          items.push(docSnap.data() as Expense);
        });
        items.sort((a, b) => getTimestampTime(b.timestamp) - getTimestampTime(a.timestamp));
        setExpenses(items);
        saveStoredExpenses(items);
      }, (error) => {
        handleFirestoreError(error, OperationType.LIST, 'expenses');
      });
    };

    // Cloud connection validation & subscription workflow
    const runMigrationAndSync = async () => {
      try {
        setIsCloudSyncing(true);

        // Fetch online entities once to verify we can connect to Firestore
        await getDocs(collection(db, 'menu'));
        console.log("Connected to Cloud Firestore database.");
        setIsCloudConnected(true);
      } catch (err) {
        console.error("Cloud database syncing failed, running in local-first sandbox:", err);
        setIsCloudConnected(false);
      } finally {
        setIsCloudSyncing(false);
        // Activate real-time snapshot listeners
        setupRealtimeSubscriptions();
      }
    };

    runMigrationAndSync();

    // Detect browser location origins for mobile-linking features
    if (typeof window !== 'undefined') {
      const origin = window.location.href;
      setAppUrl(origin);
    }

    // Check pre-registered persistent user
    const cachedUser = localStorage.getItem('kb_current_user');
    if (cachedUser) {
      setCurrentUser(JSON.parse(cachedUser));
    }

    return () => {
      unsubMenu();
      unsubTxs();
      unsubExps();
    };
  }, []);

  const handleLogin = (user: User) => {
    setCurrentUser(user);
    localStorage.setItem('kb_current_user', JSON.stringify(user));
    setAlertState({
      title: "Autentikasi Berhasil",
      desc: `Selamat datang kembali, ${user.username}! Memuat database...`,
      type: "success"
    });
  };

  const handleLogout = () => {
    setCurrentUser(null);
    localStorage.removeItem('kb_current_user');
    setActiveTab('dashboard');
  };

  const triggerShowAlert = (title: string, desc: string, type: 'success' | 'warn') => {
    setAlertState({ title, desc, type });
  };

  // ----------------------------------------------------
  // MUTATIONAL LEDGER JURNAL ACTIONS (CLOUDFIRESTORE EXECUTIONS)
  // ----------------------------------------------------
  const handleAddTransaction = async (newTx: Transaction) => {
    try {
      await setDoc(doc(db, 'transactions', newTx.id), newTx);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `transactions/${newTx.id}`);
    }
  };

  const handleEditTransaction = async (editedTx: Transaction) => {
    try {
      await setDoc(doc(db, 'transactions', editedTx.id), editedTx);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `transactions/${editedTx.id}`);
    }
  };

  const handleDeleteTransaction = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'transactions', id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `transactions/${id}`);
    }
  };

  const handleAddExpense = async (newExp: Expense) => {
    try {
      await setDoc(doc(db, 'expenses', newExp.id), newExp);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `expenses/${newExp.id}`);
    }
  };

  const handleEditExpense = async (editedExp: Expense) => {
    try {
      await setDoc(doc(db, 'expenses', editedExp.id), editedExp);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `expenses/${editedExp.id}`);
    }
  };

  const handleDeleteExpense = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'expenses', id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `expenses/${id}`);
    }
  };

  const handleImportMenu = async (items: MenuItem[], overwrite: boolean) => {
    try {
      for (const item of items) {
        await setDoc(doc(db, 'menu', item.id), item);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'menu/import');
    }
  };

  const handleImportTransactions = async (items: Transaction[], overwrite: boolean) => {
    try {
      for (const item of items) {
        await setDoc(doc(db, 'transactions', item.id), item);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'transactions/import');
    }
  };

  const handleImportExpenses = async (items: Expense[], overwrite: boolean) => {
    try {
      for (const item of items) {
        await setDoc(doc(db, 'expenses', item.id), item);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'expenses/import');
    }
  };

  const handleAddMenuItem = async (item: MenuItem) => {
    try {
      await setDoc(doc(db, 'menu', item.id), item);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `menu/${item.id}`);
    }
  };

  const handleEditMenuItem = async (item: MenuItem) => {
    try {
      await setDoc(doc(db, 'menu', item.id), item);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `menu/${item.id}`);
    }
  };

  const handleDeleteMenuItem = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'menu', id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `menu/${id}`);
    }
  };

  const handleClearAllMenu = async () => {
    try {
      const querySnapshot = await getDocs(collection(db, 'menu'));
      for (const docSnap of querySnapshot.docs) {
        await deleteDoc(doc(db, 'menu', docSnap.id));
      }
      setMenu([]);
      localStorage.setItem('kb_menu', '[]');
      localStorage.setItem('kb_menu_safety_backup', '[]');
      triggerShowAlert("Database Dikosongkan", "Semua data menu berhasil dibersihkan dari cloud!", "success");
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, 'menu/clear-all');
    }
  };

  const handleDownloadBackupJSON = () => {
    const payload = {
      menu: menu || [],
      transactions: transactions || [],
      expenses: expenses || [],
      exportedAt: new Date().toISOString(),
      appName: "Kahawa Bui"
    };

    const dataBlob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(dataBlob);
    const downloadAnchor = document.createElement("a");
    downloadAnchor.setAttribute("href", url);
    downloadAnchor.setAttribute("download", `Kahawa_Bui_Backup_Sistem_${new Date().toISOString().split('T')[0]}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    document.body.removeChild(downloadAnchor);

    triggerShowAlert(
      "Backup Berhasil",
      "File backup database utama (.json) berhasil diunduh!",
      "success"
    );
  };

  // Wait for auth loader
  if (!currentUser) {
    return <Login onLogin={handleLogin} />;
  }

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-neutral-950 font-sans text-neutral-100 antialiased select-none">
      {/* Visual notification Slide-in alert toast */}
      {alertState && (
        <div className="fixed top-5 right-5 z-[99999] max-w-sm rounded-2xl border border-neutral-800 bg-neutral-900/95 p-4 shadow-2xl backdrop-blur-md transition-all">
          <div className="flex gap-3">
            {alertState.type === 'success' ? (
              <CheckCircle className="h-5 w-5 text-emerald-500 flex-shrink-0 mt-0.5" />
            ) : (
              <ShieldAlert className="h-5 w-5 text-amber-500 flex-shrink-0 mt-0.5" />
            )}
            <div>
              <h4 className="text-xs font-bold text-neutral-200 uppercase tracking-tight">{alertState.title}</h4>
              <p className="mt-1 text-xs text-neutral-450 text-neutral-400 leading-relaxed font-medium">{alertState.desc}</p>
              <button 
                onClick={() => setAlertState(null)}
                className="mt-3.5 block text-[10px] font-bold text-amber-500 hover:text-amber-400 cursor-pointer uppercase"
              >
                Tutup Notifikasi
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MOBILE HEADER BAR */}
      <div className="fixed top-0 left-0 right-0 z-40 flex h-16 items-center justify-between border-b border-neutral-900 bg-neutral-950/80 px-5 backdrop-blur-md lg:hidden">
        <div className="flex items-center gap-2.5">
          <KahawaBuiLogo className="h-5.5 w-5.5 text-amber-500 animate-pulse" />
          <span className="font-display font-black tracking-widest text-neutral-100 text-xs uppercase">
            KAHAWA BUI
          </span>
        </div>
        <div className="flex items-center gap-2">
          {/* QR Code trigger for owners/cashiers */}
          <button 
            onClick={() => setQrModalOpen(true)}
            className="flex items-center gap-1.5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-1.5 text-[10px] font-black text-amber-500 hover:bg-amber-500 hover:text-neutral-950 transition cursor-pointer active:scale-[0.93]"
            title="Buka Kasir di Smartphone"
          >
            <Smartphone className="h-3.5 w-3.5" />
            Buka di HP
          </button>
          
          <button 
            onClick={() => setSidebarOpen(true)}
            className="rounded-xl border border-neutral-800 p-2 hover:bg-neutral-900 text-neutral-400 cursor-pointer transition active:scale-[0.93]"
          >
            <MenuIcon className="h-4.5 w-4.5" />
          </button>
        </div>
      </div>

      {/* SIDEBAR NAVIGATION DRAWER (DESKTOP AND MOBILE SLIDER) */}
      <div className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col h-screen lg:h-full max-h-screen border-r border-neutral-900 bg-neutral-900/95 p-5 shadow-2xl backdrop-blur-xl transition-transform duration-300 lg:static lg:translate-x-0 shrink-0 ${
        sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
      }`}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-xl bg-amber-500/10 flex items-center justify-center text-amber-500 shadow-[0_0_12px_rgba(232,160,69,0.15)]">
              <KahawaBuiLogo className="h-5 w-5 text-amber-500" />
            </span>
            <span className="font-display font-black tracking-widest text-neutral-100 text-xs uppercase">
              KAHAWA BUI
            </span>
          </div>
          <button 
            onClick={() => setSidebarOpen(false)}
            className="rounded-xl p-2 hover:bg-neutral-800 text-neutral-500 hover:text-neutral-300 lg:hidden cursor-pointer transition active:scale-[0.93]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* User Identity profile */}
        <div className="mt-4 rounded-2xl border border-neutral-850 bg-neutral-950/50 p-4 space-y-2">
          <span className="block text-[8px] font-mono uppercase tracking-[0.15em] text-neutral-500 font-bold">
            KASIR YANG BERTUGAS
          </span>
          <div className="font-display text-xs font-bold text-neutral-200">
            @{currentUser.username}
          </div>
          <div className="flex gap-1.5 flex-wrap items-center mt-1">
            <span className="inline-block rounded-lg bg-amber-500/10 px-2 py-0.5 text-[9px] font-mono font-bold text-amber-500 uppercase tracking-widest border border-amber-500/20 shadow-[0_0_8px_rgba(232,160,69,0.06)]">
              🛡️ {currentUser.role}
            </span>
            {isCloudConnected ? (
              <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/10 px-2 py-0.5 text-[8px] font-mono font-bold text-emerald-400 uppercase tracking-wider border border-emerald-500/20 shadow-[0_0_8px_rgba(16,185,129,0.06)]">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" /> Cloud Live
              </span>
            ) : isCloudSyncing ? (
              <span className="inline-flex items-center gap-1 rounded-lg bg-cyan-500/10 px-2 py-0.5 text-[8px] font-mono font-bold text-cyan-400 uppercase tracking-wider border border-cyan-500/20 shadow-[0_0_8px_rgba(6,182,212,0.06)] animate-pulse">
                Syncing...
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-lg bg-red-500/10 px-2 py-0.5 text-[8px] font-mono font-bold text-red-400 uppercase tracking-wider border border-red-500/20 shadow-[0_0_8px_rgba(239,68,68,0.06)]">
                Offline
              </span>
            )}
          </div>
        </div>

        {/* Middle Area: Scrollable Navigation & Linking Widgets */}
        <div className="flex-1 overflow-y-auto pr-1 my-4 space-y-4 min-h-0 select-none scrollbar-thin scrollbar-thumb-neutral-800">
          {/* Mobile phone linking widget */}
          <div className="rounded-2xl border border-amber-500/10 bg-amber-500/5 p-4 space-y-3 shadow-[0_0_12px_rgba(232,160,69,0.03)]">
            <div className="flex items-center gap-2 text-[10px] font-mono font-bold text-amber-500 uppercase tracking-wider">
              <Smartphone className="h-4 w-4 animate-bounce" />
              <span>Koneksi HP Kasir</span>
            </div>
            <p className="text-[10px] text-neutral-400 leading-relaxed font-semibold">
              Scan QR Code ini untuk mengaktifkan register kasir live di smartphone Anda.
            </p>
            <button
              onClick={() => setQrModalOpen(true)}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 py-2.5 text-[10px] font-black text-neutral-950 transition cursor-pointer uppercase shadow-[0_0_10px_rgba(232,160,69,0.1)] hover:scale-[1.02] active:scale-[0.98]"
            >
              <QrCode className="h-3.5 w-3.5" />
              TAMPILKAN QR
            </button>
          </div>

          {/* Main Navigation tabs */}
          <nav className="space-y-1.5">
            <button
              onClick={() => { setActiveTab('dashboard'); setSidebarOpen(false); }}
              className={`flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-xs font-bold cursor-pointer transition-all duration-300 ${
                activeTab === 'dashboard' 
                  ? 'bg-amber-500 text-neutral-950 font-black shadow-[0_0_15px_rgba(232,160,69,0.2)]' 
                  : 'text-neutral-400 hover:bg-neutral-850/40 hover:text-neutral-200'
              }`}
            >
              <TrendingUp className="h-4 w-4" />
              Dashboard BI
            </button>

            <button
              onClick={() => { setActiveTab('pos'); setSidebarOpen(false); }}
              className={`flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-xs font-bold cursor-pointer transition-all duration-300 ${
                activeTab === 'pos' 
                  ? 'bg-amber-500 text-neutral-950 font-black shadow-[0_0_15px_rgba(232,160,69,0.2)]' 
                  : 'text-neutral-400 hover:bg-neutral-850/40 hover:text-neutral-200'
              }`}
            >
              <ShoppingCart className="h-4 w-4" />
              Kasir (POS)
            </button>

            <button
              onClick={() => { setActiveTab('menu'); setSidebarOpen(false); }}
              className={`flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-xs font-bold cursor-pointer transition-all duration-300 ${
                activeTab === 'menu' 
                  ? 'bg-amber-500 text-neutral-950 font-black shadow-[0_0_15px_rgba(232,160,69,0.2)]' 
                  : 'text-neutral-400 hover:bg-neutral-850/40 hover:text-neutral-200'
              }`}
            >
              <Coffee className="h-4 w-4" />
              Kelola Menu Cafe
            </button>

            <button
              onClick={() => { setActiveTab('pay-debt'); setSidebarOpen(false); }}
              className={`flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-xs font-bold cursor-pointer transition-all duration-300 ${
                activeTab === 'pay-debt' 
                  ? 'bg-amber-500 text-neutral-950 font-black shadow-[0_0_15px_rgba(232,160,69,0.2)]' 
                  : 'text-neutral-400 hover:bg-neutral-850/40 hover:text-neutral-200'
              }`}
            >
              <BookOpen className="h-4 w-4" />
              Buku Piutang
            </button>

            <button
              onClick={() => { setActiveTab('expenses'); setSidebarOpen(false); }}
              className={`flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-xs font-bold cursor-pointer transition-all duration-300 ${
                activeTab === 'expenses' 
                  ? 'bg-amber-500 text-neutral-950 font-black shadow-[0_0_15px_rgba(232,160,69,0.2)]' 
                  : 'text-neutral-400 hover:bg-neutral-850/40 hover:text-neutral-200'
              }`}
            >
              <Receipt className="h-4 w-4" />
              Pengeluaran
            </button>

            <button
              onClick={() => { setActiveTab('reports'); setSidebarOpen(false); }}
              className={`flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-xs font-bold cursor-pointer transition-all duration-300 ${
                activeTab === 'reports' 
                  ? 'bg-amber-500 text-neutral-950 font-black shadow-[0_0_15px_rgba(232,160,69,0.2)]' 
                  : 'text-neutral-400 hover:bg-neutral-850/40 hover:text-neutral-200'
              }`}
            >
              <Calendar className="h-4 w-4" />
              Pusat Laporan
            </button>
          </nav>
        </div>

        {/* Bottom utility: Signout & Backup buttons */}
        <div className="border-t border-neutral-850 pt-4 space-y-2">
          <button
            onClick={handleDownloadBackupJSON}
            className="flex w-full items-center gap-3 rounded-2xl px-4 py-2.5 text-xs font-bold text-emerald-400 hover:bg-emerald-500/10 hover:text-emerald-300 transition border border-emerald-500/20 bg-emerald-500/5 shadow-[0_0_12px_rgba(16,185,129,0.02)] cursor-pointer select-none active:scale-[98%]"
          >
            <Download className="h-4 w-4 text-emerald-500 animate-pulse" />
            Backup Database (.json)
          </button>
          <button
            onClick={handleLogout}
            className="flex w-full items-center gap-3 rounded-2xl px-4 py-2.5 text-xs font-bold text-rose-500 hover:bg-rose-500/10 hover:text-rose-400 transition cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
            Logout Kasir
          </button>
        </div>
      </div>

      {/* CORE DISPLAY WINDOW - PAGES SWITCHER VIEW (scrollable) */}
      <main className="flex-1 overflow-y-auto pt-20 pb-28 lg:py-8 lg:px-8 select-text">
        <div className="mx-auto w-full max-w-7xl">
          {activeTab === 'dashboard' && (
            <Dashboard 
              transactions={transactions}
              expenses={expenses}
              role={currentUser.role}
              onEditTransaction={handleEditTransaction}
              onDeleteTransaction={handleDeleteTransaction}
              onEditExpense={handleEditExpense}
              onDeleteExpense={handleDeleteExpense}
              onShowAlert={triggerShowAlert}
            />
          )}

          {activeTab === 'pos' && (
            <POS 
              menu={menu}
              transactions={transactions}
              expenses={expenses}
              onCheckout={handleAddTransaction}
              onShowAlert={triggerShowAlert}
              cashier={currentUser.username}
            />
          )}

          {activeTab === 'menu' && (
            <MenuManager 
              menu={menu}
              onAddMenuItem={handleAddMenuItem}
              onEditMenuItem={handleEditMenuItem}
              onDeleteMenuItem={handleDeleteMenuItem}
              onClearAllMenu={handleClearAllMenu}
              onShowAlert={triggerShowAlert}
              role={currentUser.role}
            />
          )}

          {activeTab === 'pay-debt' && (
            <DebtBook 
              transactions={transactions}
              onAddTransaction={handleAddTransaction}
              onShowAlert={triggerShowAlert}
              cashier={currentUser.username}
            />
          )}

          {activeTab === 'expenses' && (
            <Expenses 
              expenses={expenses}
              onAddExpense={handleAddExpense}
              onDeleteExpense={handleDeleteExpense}
              role={currentUser.role}
              onShowAlert={triggerShowAlert}
            />
          )}

          {activeTab === 'reports' && (
            <Reports 
              transactions={transactions}
              expenses={expenses}
              menu={menu}
              onImportMenu={handleImportMenu}
              onImportTransactions={handleImportTransactions}
              onImportExpenses={handleImportExpenses}
            />
          )}
        </div>
      </main>

      {/* ERGONOMIC MOBILE STICKY BOTTOM DOCK (For cashier speed and comfort) */}
      <div className="fixed bottom-0 left-0 right-0 z-40 h-20 border-t border-neutral-900 bg-neutral-950/95 px-4 pb-safe backdrop-blur-md lg:hidden flex items-center justify-around">
        {[
          { tabId: 'dashboard' as const, label: 'Dashboard', icon: TrendingUp },
          { tabId: 'pos' as const, label: 'Kasir POS', icon: ShoppingCart },
          { tabId: 'menu' as const, label: 'Edit Menu', icon: Coffee },
          { tabId: 'pay-debt' as const, label: 'Piutang', icon: BookOpen },
          { tabId: 'expenses' as const, label: 'Operasional', icon: Receipt },
          { tabId: 'reports' as const, label: 'Laporan', icon: Calendar },
        ].map((item) => {
          const IconComp = item.icon;
          const isActive = activeTab === item.tabId;
          return (
            <button
              key={item.tabId}
              onClick={() => setActiveTab(item.tabId)}
              className={`flex flex-col items-center justify-center gap-1 flex-1 py-1 px-1 transition-all duration-300 relative ${
                isActive ? 'text-amber-500 scale-105 font-black' : 'text-neutral-500 hover:text-neutral-350 font-bold'
              }`}
            >
              <span className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all ${
                isActive ? 'bg-amber-500/15 text-amber-500 shadow-[0_0_12px_rgba(232,160,69,0.12)]' : ''
              }`}>
                <IconComp className="h-4.5 w-4.5" />
              </span>
              <span className="text-[8px] uppercase tracking-wider font-semibold scale-90">{item.label}</span>
              {isActive && (
                <span className="absolute bottom-0.5 w-1 h-1 rounded-full bg-amber-500 shadow-[0_0_8px_rgba(232,160,69,0.5)]" />
              )}
            </button>
          );
        })}
      </div>

      {/* ==================================================== */}
      {/* CONNECT TO MOBILE DEVICE SYSTEM ASSISTANT DIALOG */}
      {/* ==================================================== */}
      {qrModalOpen && (
        <div className="fixed inset-0 z-[99999] flex items-center justify-center bg-neutral-950/85 p-4 backdrop-blur-md">
          <div className="w-full max-w-sm rounded-3xl border border-neutral-850 bg-neutral-900/98 p-6 shadow-2xl relative">
            <button 
              onClick={() => setQrModalOpen(false)}
              className="absolute top-4 right-4 text-neutral-400 hover:text-white rounded-xl h-8 w-8 border border-neutral-800 flex items-center justify-center cursor-pointer transition active:scale-[0.93]"
            >
              ✕
            </button>

            <div className="text-center space-y-4">
              <div className="mx-auto w-12 h-12 rounded-2xl bg-amber-500/10 flex items-center justify-center text-amber-500 shadow-[0_0_15px_rgba(232,160,69,0.12)]">
                <Smartphone className="h-6 w-6 animate-pulse" />
              </div>

              <div>
                <h3 className="font-display text-sm font-bold text-white uppercase tracking-wider">Sambungkan HP Kasir</h3>
                <p className="text-[10px] text-neutral-500 font-mono uppercase tracking-[0.15em] mt-1">Akses Kasir Live Internet</p>
              </div>

              {/* Dynamic QR Code link generator */}
              <div className="py-2 select-none">
                <div className="mx-auto w-44 h-44 rounded-2xl overflow-hidden bg-white p-3 shadow-xl border border-neutral-800 flex items-center justify-center">
                  <img 
                    src={`https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(appUrl)}`} 
                    className="w-full h-full object-contain" 
                    alt="QR Link" 
                    referrerPolicy="no-referrer"
                  />
                </div>
              </div>

              <div className="bg-neutral-950/50 rounded-2xl p-3 border border-neutral-850 text-[11px] text-neutral-400 leading-relaxed text-left space-y-1 select-text">
                <span className="font-mono text-[9px] uppercase tracking-wider font-bold text-amber-500">Cara Membuka di HP:</span>
                <p>1. Buka Camera smartphone atau QR Reader.</p>
                <p>2. Arahkan smartphone ke QR Code di atas.</p>
                <p>3. Ketuk tautan web yang muncul untuk langsung membuka kasir.</p>
              </div>

              <div className="flex gap-2.5 pt-1">
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(appUrl);
                    triggerShowAlert("Link Disalin!", "Tautan kasir berhasil disalin. Kirim lewat WA untuk membuka.", "success");
                  }}
                  className="flex-1 rounded-2xl border border-neutral-800 hover:bg-neutral-850 text-neutral-300 hover:text-white py-3 text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer active:scale-[0.95]"
                >
                  <Copy className="h-3.5 w-3.5" />
                  Salin Link
                </button>
                <a
                  href={appUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="flex-1 rounded-2xl bg-amber-500 hover:bg-amber-400 text-neutral-950 py-3 text-xs font-black transition flex items-center justify-center gap-1.5 cursor-pointer active:scale-[0.95] text-center"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Buka Tab Baru
                </a>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
