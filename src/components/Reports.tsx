import React, { useState, useMemo } from 'react';
import { 
  FileSpreadsheet, ClipboardList, Calendar, RefreshCw, 
  ArrowUpRight, ArrowDownRight, Printer, FileText,
  Download, Upload, Database, AlertTriangle,
  Send, Smartphone, MessageSquare, Coins,
  Wrench, Trash2, FileCode, CheckCircle, AlertCircle
} from 'lucide-react';
import { Transaction, Expense, MenuItem } from '../types';
import { 
  getSafetyBackupTransactions, 
  getSafetyBackupExpenses, 
  getSafetyBackupMenu 
} from '../data';

interface ReportsProps {
  transactions: Transaction[];
  expenses: Expense[];
  menu: MenuItem[];
  onImportMenu?: (items: MenuItem[], overwrite: boolean) => void;
  onImportTransactions?: (items: Transaction[], overwrite: boolean) => void;
  onImportExpenses?: (items: Expense[], overwrite: boolean) => void;
}

export default function Reports({ 
  transactions, 
  expenses,
  menu,
  onImportMenu,
  onImportTransactions,
  onImportExpenses
}: ReportsProps) {
  const [reportStart, setReportStart] = useState(''); // Default empty for All Time
  const [reportEnd, setReportEnd] = useState('');     // Default empty for All Time

  // WhatsApp Tutup Shift configurations
  const [ownerPhone, setOwnerPhone] = useState(() => {
    return localStorage.getItem('kb_owner_phone') || '';
  });
  const [operatorName, setOperatorName] = useState(() => {
    const cachedUser = localStorage.getItem('kb_current_user');
    if (cachedUser) {
      try {
        const u = JSON.parse(cachedUser);
        return u.username || 'Kasir';
      } catch (e) {
        return 'Kasir';
      }
    }
    return 'Kasir';
  });
  const [closingNote, setClosingNote] = useState('');
  const [handoverMethod, setHandoverMethod] = useState('Tinggalkan di Laci');
  const [actualCashInput, setActualCashInput] = useState('');

  // Google Sheets / Excel Migration State
  const [migrationType, setMigrationType] = useState<'transactions' | 'expenses'>('transactions');
  const [migrationRawText, setMigrationRawText] = useState('');
  const [targetDefaultDate, setTargetDefaultDate] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  });
  const [defaultPaymentMethod] = useState<'Penjualan' | 'Penjualan TF/QRIS'>('Penjualan');
  const [defaultCashier] = useState('@operator');
  const [defaultExpenseCategory] = useState<'Bahan Baku' | 'Operasional'>('Bahan Baku');
  const [defaultExpenseSource] = useState<'Laci Kasir' | 'Kantong Owner'>('Laci Kasir');
  
  const [parsedMigrationData, setParsedMigrationData] = useState<any[]>([]);
  const [parseError, setParseError] = useState<string | null>(null);
  const [isMigrating, setIsMigrating] = useState(false);
  const [migrationSuccessCount, setMigrationSuccessCount] = useState<number | null>(null);

  const handleAnalyzeMigration = () => {
    setParseError(null);
    setMigrationSuccessCount(null);
    
    if (!migrationRawText.trim()) {
      setParseError("Harap masukkan atau tempel baris data dari Google Sheets / Excel terlebih dahulu.");
      setParsedMigrationData([]);
      return;
    }

    const lines = migrationRawText.split(/\r?\n/).map(l => l.trim()).filter(l => l.length > 0);
    const parsedList: any[] = [];

    const parseFlexibleDate = (val: string): Date => {
      if (!val) {
        const parts = targetDefaultDate.split('-');
        return new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10), 12, 0);
      }
      const clean = val.trim();
      const isoPattern = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/;
      const dmyPattern = /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/;

      let year = new Date().getFullYear();
      let month = new Date().getMonth();
      let date = new Date().getDate();
      let hour = 12;
      let min = 0;

      const timeMatch = clean.match(/(\d{1,2}):(\d{1,2})/);
      if (timeMatch) {
         hour = parseInt(timeMatch[1], 10);
         min = parseInt(timeMatch[2], 10);
      }

      if (isoPattern.test(clean)) {
        const matches = clean.match(isoPattern);
        if (matches) {
          year = parseInt(matches[1], 10);
          month = parseInt(matches[2], 10) - 1;
          date = parseInt(matches[3], 10);
        }
      } else if (dmyPattern.test(clean)) {
        const matches = clean.match(dmyPattern);
        if (matches) {
          date = parseInt(matches[1], 10);
          month = parseInt(matches[2], 10) - 1;
          year = parseInt(matches[3], 10);
        }
      } else {
        const parts = targetDefaultDate.split('-');
        if (parts.length === 3) {
          year = parseInt(parts[0], 10);
          month = parseInt(parts[1], 10) - 1;
          date = parseInt(parts[2], 10);
        }
      }

      if (isNaN(year) || isNaN(month) || isNaN(date)) {
        const parts = targetDefaultDate.split('-');
        return new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10), hour, min);
      }
      return new Date(year, month, date, hour, min);
    };

    const parseRupiahStr = (valueStr: string): number => {
      if (!valueStr) return 0;
      const digitsOnly = valueStr.replace(/[^\d]/g, '');
      const num = parseInt(digitsOnly, 10);
      return isNaN(num) ? 0 : num;
    };

    lines.forEach((line, index) => {
      let cells: string[] = [];
      if (line.includes('\t')) {
        cells = line.split('\t').map(c => c.trim());
      } else if (line.includes(';')) {
        cells = line.split(';').map(c => c.trim());
      } else {
        cells = line.split(',').map(c => c.trim());
      }

      if (migrationType === 'transactions') {
        let colDate = '';
        let colCustomer = '';
        let colItems = 'Migrasi Sheets';
        let colMethod = defaultPaymentMethod;
        let colTotal = 0;
        let colDebt = 0;
        let colReceived = 0;
        let colCashier = defaultCashier;

        if (cells.length === 1) {
          colTotal = parseRupiahStr(cells[0]);
          colReceived = colTotal;
          colCustomer = 'Pelanggan Migrasi';
        } else if (cells.length === 2) {
          colCustomer = cells[0];
          colTotal = parseRupiahStr(cells[1]);
          colReceived = colTotal;
        } else if (cells.length === 3) {
          colDate = cells[0];
          colCustomer = cells[1];
          colTotal = parseRupiahStr(cells[2]);
          colReceived = colTotal;
        } else {
          colDate = cells[0] || '';
          colCustomer = cells[1] || 'Pelanggan Migrasi';
          colItems = cells[2] || 'Migrasi Sheets';
          
          const rawMethod = cells[3] ? cells[3].toLowerCase() : '';
          if (rawMethod.includes('tf') || rawMethod.includes('qris') || rawMethod.includes('bank') || rawMethod.includes('transfer')) {
            colMethod = 'Penjualan TF/QRIS';
          } else if (rawMethod.includes('hutang') || rawMethod.includes('bon')) {
            colMethod = 'Pembayaran Hutang';
          } else {
            colMethod = defaultPaymentMethod;
          }

          colTotal = parseRupiahStr(cells[4]);
          
          if (cells[5] !== undefined) {
            colDebt = parseRupiahStr(cells[5]);
          }
          if (cells[6] !== undefined) {
            colReceived = parseRupiahStr(cells[6]);
          } else {
            colReceived = colTotal - colDebt;
          }

          colCashier = cells[7] || defaultCashier;
        }

        if (!colCustomer || colCustomer === '') {
          colCustomer = 'Pelanggan Migrasi';
        }

        const parsedDate = parseFlexibleDate(colDate);
        const itemId = `KB-MIG-${parsedDate.getTime().toString().slice(-4)}-${index}-${Math.floor(Math.random() * 100)}`;

        parsedList.push({
          id: itemId,
          timestamp: parsedDate.toISOString(),
          customerName: colCustomer,
          totalBill: colTotal,
          paymentReceived: colReceived,
          debt: colDebt,
          paymentMethod: colMethod,
          items: colItems,
          cashier: colCashier
        });

      } else {
        let colDate = '';
        let colCat = defaultExpenseCategory;
        let colDesc = '';
        let colSource = defaultExpenseSource;
        let colAmount = 0;

        if (cells.length === 1) {
          colAmount = parseRupiahStr(cells[0]);
          colDesc = 'Beban Migrasi';
        } else if (cells.length === 2) {
          colDesc = cells[0];
          colAmount = parseRupiahStr(cells[1]);
        } else if (cells.length === 3) {
          colDate = cells[0];
          colDesc = cells[1];
          colAmount = parseRupiahStr(cells[2]);
        } else {
          colDate = cells[0] || '';
          
          const rawCat = cells[1] ? cells[1].toLowerCase() : '';
          if (rawCat.includes('bahan') || rawCat.includes('baku') || rawCat.includes('kopi')) {
            colCat = 'Bahan Baku';
          } else {
            colCat = 'Operasional';
          }

          colDesc = cells[2] || 'Beban Migrasi';

          const rawSource = cells[3] ? cells[3].toLowerCase() : '';
          if (rawSource.includes('laci') || rawSource.includes('kasir')) {
            colSource = 'Laci Kasir';
          } else {
            colSource = 'Kantong Owner';
          }

          colAmount = parseRupiahStr(cells[4]);
        }

        const parsedDate = parseFlexibleDate(colDate);
        const itemId = `EXP-MIG-${parsedDate.getTime().toString().slice(-4)}-${index}-${Math.floor(Math.random() * 105)}`;

        parsedList.push({
          id: itemId,
          timestamp: parsedDate.toISOString(),
          description: colDesc,
          amount: colAmount,
          category: colCat,
          paymentSource: colSource
        });
      }
    });

    if (parsedList.length === 0) {
      setParseError("Tidak ada baris data yang berhasil diurai. Periksa format data Anda.");
    }
    setParsedMigrationData(parsedList);
  };

  const handleExecuteMigration = async () => {
    if (parsedMigrationData.length === 0) return;
    setIsMigrating(true);
    try {
      if (migrationType === 'transactions') {
        if (onImportTransactions) {
          await onImportTransactions(parsedMigrationData, false);
        }
      } else {
        if (onImportExpenses) {
          await onImportExpenses(parsedMigrationData, false);
        }
      }
      setMigrationSuccessCount(parsedMigrationData.length);
      setMigrationRawText('');
      setParsedMigrationData([]);
      alert(`Migrasi Berhasil! Berhasil menyimpan ${parsedMigrationData.length} baris data ke database live.`);
    } catch (e: any) {
      console.error(e);
      alert("Gagal melakukan migrasi data: " + e.message);
    } finally {
      setIsMigrating(false);
    }
  };

  // DB DIAGNOSTIC COMPONENT LOGIC
  const [showDiagnostics, setShowDiagnostics] = useState(false);
  const [cloudTxs, setCloudTxs] = useState<Transaction[]>([]);
  const [cloudExps, setCloudExps] = useState<Expense[]>([]);
  const [loadingDb, setLoadingDb] = useState(false);
  const [diagnosticMsg, setDiagnosticMsg] = useState<string | null>(null);

  const fetchDbDiagnostics = async () => {
    try {
      setLoadingDb(true);
      setDiagnosticMsg("Menghubungi Cloud Firestore...");
      
      const { collection, getDocs } = await import('firebase/firestore');
      const { db } = await import('../firebase');
      
      const txsSnap = await getDocs(collection(db, 'transactions'));
      const expsSnap = await getDocs(collection(db, 'expenses'));
      
      const txList: Transaction[] = [];
      txsSnap.forEach(d => {
        txList.push(d.data() as Transaction);
      });
      
      const expList: Expense[] = [];
      expsSnap.forEach(d => {
        expList.push(d.data() as Expense);
      });

      setCloudTxs(txList);
      setCloudExps(expList);
      setDiagnosticMsg(`Selesai memuat! Terdeteksi ${txList.length} transaksi dan ${expList.length} pengeluaran di database online.`);
    } catch (e: any) {
      console.error(e);
      setDiagnosticMsg("Gagal memuat database online: " + e.message);
    } finally {
      setLoadingDb(false);
    }
  };

  const localKeysInfo = useMemo(() => {
    if (typeof window === 'undefined') return [];
    const keys = ['kb_menu', 'kb_transactions', 'kb_expenses', 'kb_menu_safety_backup', 'kb_transactions_safety_backup', 'kb_expenses_safety_backup'];
    return keys.map(k => {
      const val = localStorage.getItem(k);
      let count = 0;
      let sizeBytes = 0;
      if (val) {
        sizeBytes = val.length;
        try {
          const parsed = JSON.parse(val);
          if (Array.isArray(parsed)) {
            count = parsed.length;
          }
        } catch(e){}
      }
      return { key: k, exists: !!val, count, sizeBytes };
    });
  }, [showDiagnostics, transactions, expenses]);

  const handleDeleteDummyData = async () => {
    const confirmDelete = window.confirm(
      "Apakah Anda yakin ingin menghapus semua data dummy/simulatif bawaan (seperti transaksi Pak Budi, Mbak Rini, dll) dari database online dan lokal?\n\nPENTING: Tindakan ini aman dan HANYA menghapus data contoh bawaan sistem. Data penjualan asli buatan Anda TIDAK akan dihapus."
    );
    if (!confirmDelete) return;

    try {
      setLoadingDb(true);
      setDiagnosticMsg("Menghapus dokumen dummy dari cloud...");
      const { doc, deleteDoc } = await import('firebase/firestore');
      const { db } = await import('../firebase');

      const dummyTxIds = [
        'KB-81012', 'KB-81013', 'KB-81014', 'KB-81015', 'KB-81016', 
        'KB-81017', 'KB-81018', 'KB-81019', 'KB-81020', 'KB-PAY-101'
      ];
      const dummyExpIds = [
        'EXP-10021', 'EXP-10022', 'EXP-10023', 'EXP-10024', 'EXP-10025', 'EXP-10026'
      ];

      let deletedTxs = 0;
      let deletedExps = 0;

      for (const id of dummyTxIds) {
        try {
          await deleteDoc(doc(db, 'transactions', id));
          deletedTxs++;
        } catch (e) {}
      }

      for (const id of dummyExpIds) {
        try {
          await deleteDoc(doc(db, 'expenses', id));
          deletedExps++;
        } catch (e) {}
      }

      // Also clean up local-storage
      const currentLocalTxs = transactions.filter(t => !dummyTxIds.includes(t.id));
      const currentLocalExps = expenses.filter(e => !dummyExpIds.includes(e.id));
      
      localStorage.setItem('kb_transactions', JSON.stringify(currentLocalTxs));
      localStorage.setItem('kb_expenses', JSON.stringify(currentLocalExps));

      // Trigger state updates
      if (onImportTransactions) onImportTransactions(currentLocalTxs, true);
      if (onImportExpenses) onImportExpenses(currentLocalExps, true);

      setDiagnosticMsg(`Pembersihan Sukses! Berhasil menyingkirkan ${deletedTxs} transaksi contoh dan ${deletedExps} pengeluaran contoh dari database.`);
      alert("Pembersihan Sukses! Seluruh data contoh telah berhasil dibersihkan.");
      fetchDbDiagnostics();
    } catch (e: any) {
      console.error(e);
      setDiagnosticMsg("Gagal melakukan pembersihan: " + e.message);
    } finally {
      setLoadingDb(false);
    }
  };

  const handleExportRawKey = (keyName: string) => {
    const data = localStorage.getItem(keyName);
    if (!data) {
      alert(`Kunci ${keyName} tidak berisi data apa pun.`);
      return;
    }
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const downloadAnchor = document.createElement("a");
    downloadAnchor.setAttribute("href", url);
    downloadAnchor.setAttribute("download", `Raw_Backup_${keyName}_${new Date().toISOString().split('T')[0]}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    document.body.removeChild(downloadAnchor);
  };

  const handleRestoreFromRawKey = (keyName: string) => {
    const raw = localStorage.getItem(keyName);
    if (!raw) return;
    try {
      const parsed = JSON.parse(raw);
      if (keyName.includes('menu') && onImportMenu) {
        onImportMenu(parsed, true);
        alert(`Berhasil memulihkan daftar Menu dari kunci browser: ${keyName}`);
      } else if (keyName.includes('transactions') && onImportTransactions) {
        onImportTransactions(parsed, true);
        alert(`Berhasil memulihkan daftar Transaksi dari kunci browser: ${keyName}`);
      } else if (keyName.includes('expenses') && onImportExpenses) {
        onImportExpenses(parsed, true);
        alert(`Berhasil memulihkan daftar Pengeluaran dari kunci browser: ${keyName}`);
      }
    } catch (e) {
      alert("Format data tidak valid pada kunci tersebut.");
    }
  };

  const [activeReportRange, setActiveReportRange] = useState<'today' | 'week' | 'month' | 'all'>('all');

  const setAlternativeRange = (type: 'today' | 'week' | 'month' | 'all') => {
    const today = new Date();
    const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    setActiveReportRange(type);

    if (type === 'all') {
      setReportStart('');
      setReportEnd('');
    } else if (type === 'today') {
      setReportStart(todayStr);
      setReportEnd(todayStr);
    } else if (type === 'week') {
      const monday = new Date(today);
      const day = today.getDay();
      const diff = monday.getDate() - day + (day === 0 ? -6 : 1);
      monday.setDate(diff);
      
      const mYear = monday.getFullYear();
      const mMonth = String(monday.getMonth() + 1).padStart(2, '0');
      const mDate = String(monday.getDate()).padStart(2, '0');
      
      setReportStart(`${mYear}-${mMonth}-${mDate}`);
      setReportEnd(todayStr);
    } else if (type === 'month') {
      const year = today.getFullYear();
      const month = today.getMonth();
      const firstDay = new Date(year, month, 1);
      const lastDay = new Date(year, month + 1, 0);
      
      const fYear = firstDay.getFullYear();
      const fMonth = String(firstDay.getMonth() + 1).padStart(2, '0');
      const fDate = String(firstDay.getDate()).padStart(2, '0');
      
      const lYear = lastDay.getFullYear();
      const lMonth = String(lastDay.getMonth() + 1).padStart(2, '0');
      const lDate = String(lastDay.getDate()).padStart(2, '0');
      
      setReportStart(`${fYear}-${fMonth}-${fDate}`);
      setReportEnd(`${lYear}-${lMonth}-${lDate}`);
    }
  };

  // Robust date parsing utility
  const parseSafeDate = (timestamp: any): Date => {
    try {
      if (!timestamp) return new Date(NaN);
      if (timestamp instanceof Date) return timestamp;
      if (typeof timestamp === 'number') return new Date(timestamp);
      if (typeof timestamp === 'object') {
        if (typeof timestamp.seconds === 'number') {
          return new Date(timestamp.seconds * 1000);
        }
        if (typeof timestamp._seconds === 'number') {
          return new Date(timestamp._seconds * 1000);
        }
        if (typeof timestamp.toDate === 'function') {
          return timestamp.toDate();
        }
      }
      if (typeof timestamp === 'string') {
        if (/^\d+$/.test(timestamp)) {
          return new Date(parseInt(timestamp, 10));
        }
      }
      return new Date(timestamp);
    } catch {
      return new Date(NaN);
    }
  };

  // Convert dates
  const rStart = reportStart ? parseSafeDate(reportStart + "T00:00:00") : null;
  const rEnd = reportEnd ? parseSafeDate(reportEnd + "T23:59:59") : null;

  // ----------------------------------------------------
  // COMPUTE DETAILED STATEMENT OF CASHFLOWS
  // ----------------------------------------------------
  const reportCalculations = useMemo(() => {
    let cashSalesTotal = 0;
    let bankSalesTotal = 0;
    let cashDebtInTotal = 0;
    let bankDebtInTotal = 0;

    let expensesLaciTotal = 0;
    let expensesOwnerTotal = 0;

    const itemQuantitiesMap: Record<string, number> = {};
    const costCentersMap: Record<string, number> = { 'Bahan Baku': 0, 'Operasional': 0 };
    const activeDebtorsMap: Record<string, { totalDebt: number; oldestBill: string | null; lastBillRef: string }> = {};

    // 1. Process Core transactions
    transactions.forEach(t => {
      const d = parseSafeDate(t.timestamp);
      const isSales = t.paymentMethod.startsWith('Penjualan');
      const isSettlement = t.paymentMethod.startsWith('Pembayaran Hutang');
      const keyName = t.customerName;

      // Track running debtors profiles independently of filter range
      if (keyName && keyName !== 'Umum') {
        if (!activeDebtorsMap[keyName]) {
          activeDebtorsMap[keyName] = { totalDebt: 0, oldestBill: null, lastBillRef: '' };
        }
        if (isSales) {
          activeDebtorsMap[keyName].totalDebt += t.debt;
          if (t.debt > 0) {
            if (!activeDebtorsMap[keyName].oldestBill) activeDebtorsMap[keyName].oldestBill = t.timestamp;
            activeDebtorsMap[keyName].lastBillRef = t.id;
          }
        } else if (isSettlement) {
          activeDebtorsMap[keyName].totalDebt -= t.paymentReceived;
        }
      }

      // Check date constraints for reporting
      if (rStart && d < rStart) return;
      if (rEnd && d > rEnd) return;

      const received = t.paymentReceived || 0;

      if (isSales) {
        if (t.paymentMethod.includes('TF') || t.paymentMethod.includes('QRIS')) {
          bankSalesTotal += received;
        } else {
          // Tambahkan semua uang cash yang diterima dari penjualan
          cashSalesTotal += received;
        }

        // Quantize items
        if (t.items) {
          t.items.split(',').forEach(itemStr => {
            const parts = itemStr.trim().split(' x');
            if (parts.length === 2) {
              const name = parts[0].trim();
              const qty = parseInt(parts[1]) || 0;
              itemQuantitiesMap[name] = (itemQuantitiesMap[name] || 0) + qty;
            }
          });
        }
      } else if (isSettlement) {
        if (t.paymentMethod.includes('TF') || t.paymentMethod.includes('QRIS')) {
          bankDebtInTotal += received;
        } else {
          cashDebtInTotal += received;
        }
      }
    });

    // 2. Process expenses
    expenses.forEach(e => {
      const d = parseSafeDate(e.timestamp);
      if (rStart && d < rStart) return;
      if (rEnd && d > rEnd) return;

      const amt = e.amount || 0;
      if (e.paymentSource === 'Laci Kasir') {
        expensesLaciTotal += amt;
      } else {
        expensesOwnerTotal += amt;
      }

      costCentersMap[e.category] = (costCentersMap[e.category] || 0) + amt;
    });

    // Net cash required in the drawer tonight
    const totalCashMasuk = cashSalesTotal + cashDebtInTotal;
    const laciClosingSetoranMandatory = totalCashMasuk - expensesLaciTotal;

    const topSellingDishes = Object.entries(itemQuantitiesMap)
      .sort((a, b) => b[1] - a[1])
      .map(([name, qty]) => ({ name, qty }));

    const activeCreditors = Object.entries(activeDebtorsMap)
      .map(([name, data]) => ({
        name,
        balance: data.totalDebt,
        oldestTicket: data.oldestBill,
        lastRef: data.lastBillRef
      }))
      .filter(item => item.balance > 0);

    return {
      cashSalesTotal,
      bankSalesTotal,
      cashDebtInTotal,
      bankDebtInTotal,
      expensesLaciTotal,
      expensesOwnerTotal,
      totalCashMasuk,
      laciClosingSetoranMandatory,
      topSellingDishes,
      costCentersMap,
      activeCreditors
    };
  }, [transactions, expenses, rStart, rEnd]);

  const generateWhatsAppMessage = () => {
    const todayStr = new Date().toLocaleString('id-ID', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });

    const periodStr = reportStart === reportEnd 
      ? new Date(reportStart + "T00:00:00").toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })
      : `${new Date(reportStart + "T00:00:00").toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })} s/d ${new Date(reportEnd + "T00:00:00").toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}`;

    const tunaiMasukTotal = reportCalculations.cashSalesTotal + reportCalculations.cashDebtInTotal;
    const nonTunaiTotal = reportCalculations.bankSalesTotal + reportCalculations.bankDebtInTotal;
    
    let topDishesText = '';
    if (reportCalculations.topSellingDishes.length > 0) {
      topDishesText = reportCalculations.topSellingDishes.slice(0, 5).map((dish, idx) => {
        return `${idx + 1}. *${dish.name}* (${dish.qty} pcs)`;
      }).join('\n');
    } else {
      topDishesText = '_Tidak ada menu terjual_';
    }

    const selisihUang = actualCashInput 
      ? (Number(actualCashInput) - reportCalculations.laciClosingSetoranMandatory) 
      : 0;
    
    let selisihText = '';
    if (actualCashInput !== '') {
      if (selisihUang === 0) {
        selisihText = '• Status Selisih   : *PAS / SESUAI* (Rp 0)';
      } else if (selisihUang > 0) {
        selisihText = `• Status Selisih   : *SURPLUS/LEBIH (+ Rp ${selisihUang.toLocaleString('id-ID')})*`;
      } else {
        selisihText = `• Status Selisih   : *MINUS/KURANG (- Rp ${Math.abs(selisihUang).toLocaleString('id-ID')})*`;
      }
    }

    return `===============================
☕️ *KAHAWA BUI - LAPORAN TUTUP SHIFT*
===============================
📅 *Tanggal Tutup* : ${todayStr}
👤 *Operator Kasir* : *${operatorName}*
📅 *Periode Jurnal* : ${periodStr}
🔑 *Status Shift*   :  🔴 CLOSED / SELESAI

--- 💵 *1. RINCIAN TUNAI MASUK (CASH)* ---
• Tunai Tanpa Bon   : Rp ${reportCalculations.cashSalesTotal.toLocaleString('id-ID')}
• Pelunasan Bon (C): Rp ${reportCalculations.cashDebtInTotal.toLocaleString('id-ID')}
👉 *TOTAL TUNAI MASUK*   : *Rp ${tunaiMasukTotal.toLocaleString('id-ID')}*

--- 💳 *2. RINCIAN NON-TUNAI MASUK* ---
• Penjualan QRIS/TF : Rp ${reportCalculations.bankSalesTotal.toLocaleString('id-ID')}
• Pelunasan Bon Bank: Rp ${reportCalculations.bankDebtInTotal.toLocaleString('id-ID')}
👉 *TOTAL NON-TUNAI*      : *Rp ${nonTunaiTotal.toLocaleString('id-ID')}*

--- 💸 *3. OUTFLOW PENGELUARAN LACI* ---
• Uang keluar laci  : Rp ${reportCalculations.expensesLaciTotal.toLocaleString('id-ID')}

--- 📋 *4. REKONSILIASI KAS OPERASIONAL* ---
• Total Tunai Masuk       : Rp ${tunaiMasukTotal.toLocaleString('id-ID')}
• Uang Keluar Laci        : Rp ${reportCalculations.expensesLaciTotal.toLocaleString('id-ID')}
👉 *SETORAN TUNAI WAJIB*   : *Rp ${reportCalculations.laciClosingSetoranMandatory.toLocaleString('id-ID')}*
${actualCashInput !== '' ? `• *UANG FISIK DI LACI*    : *Rp ${Number(actualCashInput).toLocaleString('id-ID')}*\n${selisihText}\n` : ''}• Metode Penyerahan       : ${handoverMethod}

--- 🍳 *5. ARSIP MENU TERLARIS* ---
${topDishesText}

📝 *Catatan Shift Kasir:*
"${closingNote || 'Semua stock aman dan operasional kondusif.'}"

===============================
_Sent with ❤️ from Kahawa Bui POS Engine_`;
  };

  const handleSendWhatsApp = () => {
    if (!ownerPhone) {
      alert("Harap masukkan nomor WhatsApp Tujuan (Owner)!");
      return;
    }

    localStorage.setItem('kb_owner_phone', ownerPhone);

    const message = generateWhatsAppMessage();
    const encodedMessage = encodeURIComponent(message);
    
    // Format to universal 628... layout
    let cleanedPhone = ownerPhone.replace(/[^0-9]/g, '');
    if (cleanedPhone.startsWith('0')) {
      cleanedPhone = '62' + cleanedPhone.slice(1);
    } else if (cleanedPhone.startsWith('8')) {
      cleanedPhone = '62' + cleanedPhone;
    } else if (cleanedPhone.startsWith('+62')) {
      cleanedPhone = cleanedPhone.replace('+', '');
    }

    const waUrl = `https://api.whatsapp.com/send?phone=${cleanedPhone}&text=${encodedMessage}`;
    window.open(waUrl, '_blank');
  };

  // Export executive records to raw downloadable CSV sheet representation
  const handleExportCSV = () => {
    let csvContent = "data:text/csv;charset=utf-8,";
    csvContent += `LAPORAN EKSEKUTIF FINANSIAL KAHAWA BUI\n`;
    csvContent += `Periode Audit: ${reportStart} s.d. ${reportEnd}\n\n`;
    
    csvContent += `--- RINGKASAN MUTASI ARUS KAS ---\n`;
    csvContent += `Deskripsi Aliran Kas,Status,Nominal\n`;
    csvContent += `Pemasukan Cash Lapangan,DEBIT,Rp ${reportCalculations.cashSalesTotal}\n`;
    csvContent += `Pemasukan QRIS / Transfer Bank,DEBIT,Rp ${reportCalculations.bankSalesTotal}\n`;
    csvContent += `Penerimaan Pelunasan Bon Cash,DEBIT,Rp ${reportCalculations.cashDebtInTotal}\n`;
    csvContent += `Penerimaan Pelunasan QRIS / Bank,DEBIT,Rp ${reportCalculations.bankDebtInTotal}\n`;
    csvContent += `Komisi Pengeluar laci kasir,KREDIT,Rp ${reportCalculations.expensesLaciTotal}\n`;
    csvContent += `Komisi Pengeluar modal owner,KREDIT,Rp ${reportCalculations.expensesOwnerTotal}\n`;
    csvContent += `WAJIB SETOR FISIK LACI KASIR,DEBIT NET,Rp ${reportCalculations.laciClosingSetoranMandatory}\n\n`;

    csvContent += `--- PERFORMA PENJUALAN MENU ---\n`;
    csvContent += `Nama Menu,Kuantitas Terjual\n`;
    reportCalculations.topSellingDishes.forEach(dish => {
      csvContent += `"${dish.name}",${dish.qty} pcs\n`;
    });
    
    const encodedUri = encodeURI(csvContent);
    const downloadAnchor = document.createElement("a");
    downloadAnchor.setAttribute("href", encodedUri);
    downloadAnchor.setAttribute("download", `Jurnal_Laporan_Finansial_${reportStart}_to_${reportEnd}.csv`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    document.body.removeChild(downloadAnchor);
  };

  const [restoreStatus, setRestoreStatus] = useState<string | null>(null);

  const safetyBackupAvailable = useMemo(() => {
    const backupTx = getSafetyBackupTransactions();
    const backupExp = getSafetyBackupExpenses();
    return !!((backupTx && backupTx.length > 0) || (backupExp && backupExp.length > 0));
  }, [restoreStatus]);

  const handleRestoreFromEmergencyBackup = () => {
    const backupTx = getSafetyBackupTransactions();
    const backupExp = getSafetyBackupExpenses();
    const backupMenu = getSafetyBackupMenu();

    if (!backupTx && !backupExp && !backupMenu) {
      alert("Maaf, tidak ditemukan data cadangan darurat di browser ini.");
      return;
    }

    const confirmRestore = window.confirm(
      "Apakah Anda yakin ingin memulihkan seluruh data dari Cadangan Darurat lokal di browser ini?\n\nSistem akan mengambil data kasir Anda sebelum transisi online dan mengunggahnya kembali ke Cloud."
    );
    if (!confirmRestore) return;

    if (backupMenu && onImportMenu) {
      onImportMenu(backupMenu, true);
    }
    if (backupTx && onImportTransactions) {
      onImportTransactions(backupTx, true);
    }
    if (backupExp && onImportExpenses) {
      onImportExpenses(backupExp, true);
    }

    setRestoreStatus("Berhasil Memulihkan dari Cadangan Darurat!");
    setTimeout(() => setRestoreStatus(null), 5000);
    alert("Berhasil memulihkan data dari cadangan lokal ke database sistem!");
  };

  const handleExportTransactionsExcelCSV = () => {
    let csvContent = "\ufeff"; // BOM for Excel UTF-8
    csvContent += "ID,Tanggal & Waktu,Nama Pelanggan,Deskripsi Pesanan,Metode Pembayaran,Total Tagihan,Sisa Hutang Bon,Pembayaran Masuk,Nama Kasir\n";
    
    transactions.forEach(t => {
      const id = t.id;
      const date = parseSafeDate(t.timestamp).toLocaleString('id-ID');
      const customer = `"${t.customerName?.replace(/"/g, '""') || 'Umum'}"`;
      const desc = `"${t.items?.replace(/"/g, '""') || ''}"`;
      const payMethod = `"${t.paymentMethod}"`;
      const total = t.totalBill || 0;
      const debt = t.debt || 0;
      const received = t.paymentReceived || 0;
      const cashier = `"${t.cashier || 'Kasir'}"`;

      csvContent += `${id},${date},${customer},${desc},${payMethod},${total},${debt},${received},${cashier}\n`;
    });

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `Kahawa_Bui_Backup_Transaksi_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleExportExpensesExcelCSV = () => {
    let csvContent = "\ufeff"; // BOM for Excel
    csvContent += "ID,Tanggal & Waktu,Kategori Pengeluaran,Deskripsi / Kebutuhan,Sumber Pembayaran,Nominal\n";

    expenses.forEach(e => {
      const id = e.id;
      const date = parseSafeDate(e.timestamp).toLocaleString('id-ID');
      const cat = `"${e.category}"`;
      const desc = `"${e.description?.replace(/"/g, '""') || ''}"`;
      const source = `"${e.paymentSource}"`;
      const amt = e.amount || 0;

      csvContent += `${id},${date},${cat},${desc},${source},${amt}\n`;
    });

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `Kahawa_Bui_Backup_Pengeluaran_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleExportAllJSON = () => {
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
  };

  const handleFileImport = (event: React.ChangeEvent<HTMLInputElement>) => {
    const fileReader = new FileReader();
    const file = event.target.files?.[0];
    if (!file) return;

    fileReader.onload = (e) => {
      try {
        const parsed = JSON.parse(e.target?.result as string);
        if (parsed && (parsed.transactions || parsed.expenses || parsed.menu)) {
          let confirmed = window.confirm("Apakah Anda yakin ingin mengganti data Anda saat ini dengan data dari file backup ini?");
          if (!confirmed) return;

          if (parsed.menu && onImportMenu) {
            onImportMenu(parsed.menu, true);
          }
          if (parsed.transactions && onImportTransactions) {
            onImportTransactions(parsed.transactions, true);
          }
          if (parsed.expenses && onImportExpenses) {
            onImportExpenses(parsed.expenses, true);
          }
          setRestoreStatus("Database Berhasil Dipulihkan!");
          setTimeout(() => setRestoreStatus(null), 4000);
          alert("Selamat! Seluruh database Kahawa Bui berhasil diimpor dan dipulihkan!");
        } else {
          alert("Format file JSON tidak dikenal. Harap unggah file database (.json) yang sah hasil ekspor Kahawa Bui.");
        }
      } catch (err) {
        alert("Gagal membaca file backup. Pastikan file JSON valid.");
      }
    };
    fileReader.readAsText(file);
  };

  return (
    <div className="space-y-6">
      {/* Dynamic report triggers */}
      <div className="flex flex-col gap-4 rounded-3xl border border-neutral-800 bg-neutral-900/40 p-5 sm:flex-row sm:items-center sm:justify-between backdrop-blur-md shadow-lg">
        <div className="flex items-center gap-3">
          <span className="w-9 h-9 rounded-xl bg-amber-500/10 flex items-center justify-center text-amber-500 shadow-[0_0_15px_rgba(232,160,69,0.15)]">
            <Calendar className="h-5 w-5" />
          </span>
          <span className="font-display font-black tracking-wider text-neutral-100 uppercase text-xs">
            Rentang Rekonsiliasi Jurnal
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <input 
              type="date"
              value={reportStart}
              onChange={(e) => setReportStart(e.target.value)}
              className="rounded-2xl border border-neutral-800 bg-neutral-950 px-4 py-2 text-xs font-mono text-neutral-300 outline-none focus:border-amber-500/50" 
            />
            <span className="text-neutral-600 text-xs font-bold font-mono">S/D</span>
            <input 
              type="date"
              value={reportEnd}
              onChange={(e) => setReportEnd(e.target.value)}
              className="rounded-2xl border border-neutral-800 bg-neutral-950 px-4 py-2 text-xs font-mono text-neutral-300 outline-none focus:border-amber-500/50" 
            />
          </div>

          <div className="flex gap-1 bg-neutral-950 p-1 rounded-2xl border border-neutral-850">
            {(['all', 'today', 'week', 'month'] as const).map((range) => {
              const labelsMap = { all: 'Semua', today: 'Hari Ini', week: 'Minggu Ini', month: 'Bulan Ini' };
              return (
                <button 
                  key={range}
                  onClick={() => setAlternativeRange(range)}
                  className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition-all duration-300 cursor-pointer ${
                    activeReportRange === range 
                      ? 'bg-amber-500 text-neutral-950 shadow-[0_0_12px_rgba(232,160,69,0.15)]' 
                      : 'text-neutral-400 hover:text-neutral-200'
                  }`}
                >
                  {labelsMap[range]}
                </button>
              );
            })}
          </div>

          <button 
            onClick={handleExportCSV}
            className="rounded-2xl bg-emerald-500 hover:bg-emerald-400 px-4 py-2.5 text-xs font-black text-neutral-950 transition cursor-pointer flex items-center gap-1.5 shadow-[0_0_15px_rgba(16,185,129,0.12)] hover:shadow-[0_0_15px_rgba(16,185,129,0.3)] duration-300"
          >
            <FileSpreadsheet className="h-4 w-4" />
            EXPORT CSV
          </button>
        </div>
      </div>

      {/* Main reporting view container */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Ledger Statement on Statement of Cashflows (5 Cols) */}
        <div className="rounded-3xl border border-neutral-800 bg-neutral-900/40 p-6 lg:col-span-5 h-fit space-y-4 shadow-xl backdrop-blur-md">
          <div className="border-b border-neutral-850 pb-4">
            <h4 className="font-display text-xs font-black uppercase tracking-wider text-neutral-400">
              💵 RINGKASAN AKTIVITAS ALIRAN KAS
            </h4>
          </div>

          <div className="space-y-3 font-sans text-xs">
            {/* Sales Cash flows */}
            <div className="flex items-center justify-between py-3 border-b border-neutral-850/60 hover:bg-neutral-950/20 px-1 rounded-lg transition-colors">
              <span className="text-neutral-405 text-neutral-400">Penjualan Cash Masuk</span>
              <span className="font-mono text-emerald-400 font-extrabold flex items-center gap-1">
                + Rp {reportCalculations.cashSalesTotal.toLocaleString('id-ID')}
                <ArrowUpRight className="h-3.5 w-3.5" />
              </span>
            </div>

            <div className="flex items-center justify-between py-3 border-b border-neutral-850/60 hover:bg-neutral-950/20 px-1 rounded-lg transition-colors">
              <span className="text-neutral-405 text-neutral-400">Penjualan via QRIS / Bank</span>
              <span className="font-mono text-emerald-400 font-extrabold flex items-center gap-1">
                + Rp {reportCalculations.bankSalesTotal.toLocaleString('id-ID')}
                <ArrowUpRight className="h-3.5 w-3.5" />
              </span>
            </div>

            {/* Arrears cash flows */}
            <div className="flex items-center justify-between py-3 border-b border-neutral-850/60 hover:bg-neutral-950/20 px-1 rounded-lg transition-colors">
              <span className="text-neutral-405 text-neutral-400">Pelunasan Bon Pelanggan (Cash)</span>
              <span className="font-mono text-emerald-400 font-extrabold flex items-center gap-1">
                + Rp {reportCalculations.cashDebtInTotal.toLocaleString('id-ID')}
                <ArrowUpRight className="h-3.5 w-3.5" />
              </span>
            </div>

            <div className="flex items-center justify-between py-3 border-b border-neutral-850/60 hover:bg-neutral-950/20 px-1 rounded-lg transition-colors">
              <span className="text-neutral-405 text-neutral-400">Pelunasan Bon via QRIS / Bank</span>
              <span className="font-mono text-emerald-400 font-extrabold flex items-center gap-1">
                + Rp {reportCalculations.bankDebtInTotal.toLocaleString('id-ID')}
                <ArrowUpRight className="h-3.5 w-3.5" />
              </span>
            </div>

            {/* Expenses flows */}
            <div className="flex items-center justify-between py-3 border-b border-neutral-850/60 hover:bg-neutral-950/20 px-1 rounded-lg transition-colors">
              <span className="text-neutral-405 text-neutral-400">Ongkos Keluar (Potong Laci Kasir)</span>
              <span className="font-mono text-rose-400 font-extrabold flex items-center gap-1">
                - Rp {reportCalculations.expensesLaciTotal.toLocaleString('id-ID')}
                <ArrowDownRight className="h-3.5 w-3.5" />
              </span>
            </div>

            <div className="flex items-center justify-between py-3 border-b border-neutral-850/60 hover:bg-neutral-950/20 px-1 rounded-lg transition-colors">
              <span className="text-neutral-405 text-neutral-400">Investasi Operasional (Modal Owner)</span>
              <span className="font-mono text-rose-400 font-extrabold flex items-center gap-1">
                - Rp {reportCalculations.expensesOwnerTotal.toLocaleString('id-ID')}
                <ArrowDownRight className="h-3.5 w-3.5" />
              </span>
            </div>

            {/* REQUIRED CLOSING SETORAN FISIK */}
            <div className="rounded-2xl bg-amber-500/5 border border-amber-500/20 p-4.5 mt-6 space-y-1.5 shadow-[0_0_15px_rgba(232,160,69,0.03)] hover:border-amber-500/30 transition-all duration-300">
              <div className="flex items-center justify-between font-display text-xs font-black text-amber-500">
                <span className="uppercase tracking-wider">SALDO FISIK OPERASIONAL LACI</span>
                <span className="font-mono text-sm font-black">Rp {reportCalculations.laciClosingSetoranMandatory.toLocaleString('id-ID')}</span>
              </div>
              <p className="text-[10px] text-neutral-500 font-medium leading-relaxed pt-1 select-text">
                Jumlah real saldo uang fisik tunai yang <b>wajib diserahkan kasir</b> saat pergantian shift / closing malam ini.
              </p>
            </div>
          </div>
        </div>

        {/* Popular items & split expenses cost centers (7 Cols) */}
        <div className="lg:col-span-7 space-y-6">
          {/*🟢 TUTUP SHIFT & KIRIM WA OWNER */}
          <div className="rounded-3xl border border-neutral-800 bg-neutral-900/40 p-6 shadow-xl backdrop-blur-md space-y-5">
            <div className="flex items-center gap-3 border-b border-neutral-850 pb-4">
              <span className="w-9 h-9 rounded-xl bg-amber-500/10 flex items-center justify-center text-amber-500 shadow-[0_0_15px_rgba(232,160,69,0.15)] animate-[pulse_4s_infinite]">
                <Send className="h-4.5 w-4.5 animate-[bounce_3s_infinite]" />
              </span>
              <div>
                <h4 className="font-display text-xs font-black uppercase tracking-wider text-neutral-100">
                  🔴 TUTUP SHIFT / KIRIM REPORT WA OWNER
                </h4>
                <p className="text-[10px] text-neutral-500 font-medium">
                  Kirim laporan rekapitulasi penutupan shift kasir langsung ke WhatsApp Owner secara instan.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Form Input Shift */}
              <div className="space-y-3.5">
                <div>
                  <label className="block text-[10px] font-mono font-bold uppercase tracking-widest text-neutral-400 mb-1.5">
                    Nomor WhatsApp Owner *
                  </label>
                  <div className="relative">
                    <span className="absolute left-3.5 top-2.5 text-xs font-mono text-neutral-500 font-bold">+</span>
                    <input 
                      type="text" 
                      placeholder="628123456789"
                      value={ownerPhone}
                      onChange={(e) => setOwnerPhone(e.target.value)}
                      className="w-full rounded-2xl border border-neutral-850 bg-neutral-950 pl-7 pr-4 py-2.5 text-xs font-mono text-neutral-200 outline-none focus:border-amber-500/50"
                    />
                  </div>
                  <span className="text-[9px] text-neutral-500 mt-1 block">Saran format: 628xxxxxxxx (Kode negara di depan)</span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] font-mono font-bold uppercase tracking-widest text-neutral-400 mb-1.5">
                      Nama Kasir
                    </label>
                    <input 
                      type="text" 
                      placeholder="Nama Kasir"
                      value={operatorName}
                      onChange={(e) => setOperatorName(e.target.value)}
                      className="w-full rounded-2xl border border-neutral-850 bg-neutral-950 px-4 py-2.5 text-xs font-bold text-neutral-200 outline-none focus:border-amber-500/50"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-mono font-bold uppercase tracking-widest text-neutral-400 mb-1.5">
                      Uang Fisik di Laci (Rp)
                    </label>
                    <input 
                      type="number" 
                      placeholder="Input nominal..."
                      value={actualCashInput}
                      onChange={(e) => setActualCashInput(e.target.value)}
                      className="w-full rounded-2xl border border-neutral-850 bg-neutral-950 px-4 py-2.5 text-xs font-mono text-neutral-200 outline-none focus:border-amber-500/50"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-mono font-bold uppercase tracking-widest text-neutral-400 mb-1.5">
                    Metode Serah Terima Kas
                  </label>
                  <select
                    value={handoverMethod}
                    onChange={(e) => setHandoverMethod(e.target.value)}
                    className="w-full rounded-2xl border border-neutral-850 bg-neutral-950 px-4 py-2.5 text-xs font-bold text-neutral-200 outline-none focus:border-amber-500/50 appearance-none cursor-pointer"
                  >
                    <option value="Tinggalkan di Laci">Tinggalkan di Laci (Keluarkan Pengeluaran)</option>
                    <option value="Serahkan Langsung ke Owner">Serahkan Uang Fisik ke Owner</option>
                    <option value="Transfer Bank ke Owner">Transfer Rekening ke Owner</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-mono font-bold uppercase tracking-widest text-neutral-400 mb-1.5">
                    Catatan Shift Kasir (Opsional)
                  </label>
                  <textarea 
                    rows={2}
                    placeholder="Contoh: Stok es batu sisa 1 kantong, token listrik aman."
                    value={closingNote}
                    onChange={(e) => setClosingNote(e.target.value)}
                    className="w-full rounded-2xl border border-neutral-850 bg-neutral-950 px-4 py-2 text-xs text-neutral-200 outline-none focus:border-amber-500/50 resize-none font-medium text-[11px]"
                  />
                </div>
              </div>

              {/* Preview Resi Pesan WA */}
              <div className="flex flex-col bg-neutral-950 rounded-2xl border border-neutral-850 overflow-hidden">
                <div className="bg-neutral-900 border-b border-neutral-850 px-4 py-2 flex items-center justify-between">
                  <span className="text-[9px] font-mono font-black text-neutral-400 tracking-wider">PRATINJAU FORMAT KELUARAN WA</span>
                  <div className="flex gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-red-500/60" />
                    <span className="w-1.5 h-1.5 rounded-full bg-yellow-500/60" />
                    <span className="w-1.5 h-1.5 rounded-full bg-green-500/60" />
                  </div>
                </div>
                <div className="p-4 flex-1 text-[9px] font-mono text-neutral-300 overflow-y-auto max-h-[220px] whitespace-pre-wrap select-text leading-relaxed bg-[#0c0c10]">
                  {generateWhatsAppMessage()}
                </div>
              </div>
            </div>

            <button
              onClick={handleSendWhatsApp}
              className="w-full rounded-2xl bg-gradient-to-r from-amber-500 to-amber-650 hover:from-amber-400 hover:to-amber-500 font-display text-xs font-black text-neutral-950 py-3.5 transition-all duration-305 shadow-[0_0_20px_rgba(232,160,69,0.12)] hover:shadow-[0_0_22px_rgba(232,160,69,0.25)] flex items-center justify-center gap-2 cursor-pointer uppercase tracking-wider"
            >
              <Send className="h-4.5 w-4.5" />
              KIRIM LAPORAN TUTUP SHIFT KE WHATSAPP
            </button>
          </div>

          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
            {/* Top dishes quantities listings */}
            <div className="rounded-3xl border border-neutral-800 bg-neutral-900/40 p-5 shadow-xl backdrop-blur-md">
              <h4 className="font-display text-xs font-black uppercase tracking-wider text-neutral-400 border-b border-neutral-850 pb-3.5">
                🍳 QUANTITY MENU TERJUAL
              </h4>
              <div className="mt-4 space-y-3.5 max-h-48 overflow-y-auto pr-1">
                {reportCalculations.topSellingDishes.length === 0 ? (
                  <p className="text-center py-10 font-mono text-xs text-neutral-600 uppercase tracking-widest">Nihil data penjualan</p>
                ) : (
                  reportCalculations.topSellingDishes.map((dish) => (
                    <div key={dish.name} className="flex justify-between text-xs items-center py-0.5 border-b border-neutral-850/30 last:border-0">
                      <span className="font-medium text-neutral-300">{dish.name}</span>
                      <span className="font-mono font-black text-amber-500 rounded bg-amber-500/5 px-2 py-0.5 text-[11px]">{dish.qty} Pcs</span>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Split Cost center operations */}
            <div className="rounded-3xl border border-neutral-800 bg-neutral-900/40 p-5 shadow-xl backdrop-blur-md">
              <h4 className="font-display text-xs font-black uppercase tracking-wider text-neutral-400 border-b border-neutral-850 pb-3.5">
                💸 RINCIAN POS EXPENSE
              </h4>
              <div className="mt-4 space-y-5 font-sans">
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs items-center">
                    <span className="text-neutral-400 text-xs font-bold">Bahan Baku &amp; Kopi</span>
                    <span className="font-mono font-bold text-neutral-200">
                      Rp {reportCalculations.costCentersMap['Bahan Baku'].toLocaleString('id-ID')}
                    </span>
                  </div>
                  <div className="h-2 w-full bg-neutral-950 rounded-full overflow-hidden p-0.5 border border-neutral-850">
                    <div 
                      className="h-full bg-amber-500 rounded-full transition-all duration-500" 
                      style={{ 
                        width: `${
                          (reportCalculations.costCentersMap['Bahan Baku'] + reportCalculations.costCentersMap['Operasional']) > 0
                            ? (reportCalculations.costCentersMap['Bahan Baku'] / (reportCalculations.costCentersMap['Bahan Baku'] + reportCalculations.costCentersMap['Operasional'])) * 100
                            : 0
                        }%` 
                      }} 
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs items-center">
                    <span className="text-neutral-400 text-xs font-bold">Biaya Umum &amp; Operasional</span>
                    <span className="font-mono font-bold text-neutral-200">
                      Rp {reportCalculations.costCentersMap['Operasional'].toLocaleString('id-ID')}
                    </span>
                  </div>
                  <div className="h-2 w-full bg-neutral-950 rounded-full overflow-hidden p-0.5 border border-neutral-850">
                    <div 
                      className="h-full bg-rose-500 rounded-full transition-all duration-500" 
                      style={{ 
                        width: `${
                          (reportCalculations.costCentersMap['Bahan Baku'] + reportCalculations.costCentersMap['Operasional']) > 0
                            ? (reportCalculations.costCentersMap['Operasional'] / (reportCalculations.costCentersMap['Bahan Baku'] + reportCalculations.costCentersMap['Operasional'])) * 100
                            : 0
                        }%` 
                      }} 
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Unpaid Creditors accounts aging logs */}
          <div className="rounded-3xl border border-neutral-800 bg-neutral-900/40 p-6 shadow-xl backdrop-blur-md">
            <h4 className="font-display text-xs font-black uppercase tracking-wider text-neutral-400 border-b border-neutral-850 pb-3.5">
              ⚠️ MONITOR KERAWANAN BUKU HITAM PIUTANG
            </h4>

            <div className="mt-4 overflow-x-auto max-h-48 overflow-y-auto pr-1">
              <table className="w-full text-left text-neutral-100 text-xs">
                <thead className="bg-[#15151a]/85 font-mono text-[9px] uppercase tracking-widest text-neutral-500 border-b border-neutral-850">
                  <tr>
                    <th className="py-3 px-4">Nama Debitur</th>
                    <th className="py-3 px-4">Tunggakan Aktif</th>
                    <th className="py-3 px-4">Nota Sangkutan</th>
                    <th className="py-3 px-4 text-right">Lama Menunggak</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-850/60">
                  {reportCalculations.activeCreditors.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-8 text-center text-neutral-600 font-mono uppercase tracking-widest text-[9px]">Sangat Aman / Buku bersih</td>
                    </tr>
                  ) : (
                    reportCalculations.activeCreditors.map((debtor) => {
                      let daysCount = 0;
                      if (debtor.oldestTicket) {
                        const diffTime = Math.abs(new Date().getTime() - new Date(debtor.oldestTicket).getTime());
                        daysCount = Math.floor(diffTime / (1000 * 60 * 60 * 24));
                      }
                      return (
                        <tr key={debtor.name} className="hover:bg-neutral-950/25 transition-colors">
                          <td className="py-3.5 px-4 font-bold text-neutral-200">@{debtor.name}</td>
                          <td className="py-3.5 px-4 font-mono font-black text-rose-400">Rp {debtor.balance.toLocaleString('id-ID')}</td>
                          <td className="py-3.5 px-4 font-mono text-[10px] text-neutral-500">#{debtor.lastRef}</td>
                          <td className={`py-3.5 px-4 text-right font-mono font-black ${daysCount > 7 ? 'text-amber-500' : 'text-neutral-500'}`}>
                            {daysCount} HARI
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* BANNER MIGRASI GOOGLE SHEETS */}
          <div className="rounded-3xl border border-neutral-800 bg-neutral-900/40 p-6 shadow-xl backdrop-blur-md space-y-5">
            <div className="flex items-center gap-3 border-b border-neutral-850 pb-3.5">
              <span className="w-8 h-8 rounded-xl bg-amber-500/10 flex items-center justify-center text-amber-500 shadow-[0_0_12px_rgba(232,160,69,0.15)]">
                <FileSpreadsheet className="h-4 w-4 text-emerald-500" />
              </span>
              <div>
                <h4 className="font-display text-xs font-black uppercase tracking-wider text-neutral-100">
                  📊 Migrasi Data Historis dari Google Sheets &amp; Excel
                </h4>
                <p className="text-[10px] text-neutral-500 font-medium">
                  Salin/tempel baris rekaman transaksi atau pengeluaran dari lembar spreadsheet untuk diunggah langsung ke Cloud.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Controls Column */}
              <div className="space-y-4">
                <div className="flex gap-2 bg-neutral-950 p-1.5 rounded-2xl border border-neutral-850">
                  <button
                    type="button"
                    onClick={() => { setMigrationType('transactions'); setParsedMigrationData([]); }}
                    className={`flex-1 px-4 py-2 rounded-xl text-xs font-black transition cursor-pointer text-center select-none ${
                      migrationType === 'transactions'
                        ? 'bg-amber-500 text-neutral-950 shadow-[0_0_10px_rgba(232,160,69,0.15)]'
                        : 'text-neutral-400 hover:text-neutral-200'
                    }`}
                  >
                    Transaksi (Penjualan)
                  </button>
                  <button
                    type="button"
                    onClick={() => { setMigrationType('expenses'); setParsedMigrationData([]); }}
                    className={`flex-1 px-4 py-2 rounded-xl text-xs font-black transition cursor-pointer text-center select-none ${
                      migrationType === 'expenses'
                        ? 'bg-amber-500 text-neutral-950 shadow-[0_0_10px_rgba(232,160,69,0.15)]'
                        : 'text-neutral-400 hover:text-neutral-200'
                    }`}
                  >
                    Pengeluaran (Beban)
                  </button>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-[10px] uppercase tracking-wider font-bold text-neutral-400">
                    Tanggal Pengaman Target Hari Sebelumnya
                  </label>
                  <p className="text-[9px] text-neutral-500 leading-normal mb-1 font-medium">
                    Jika baris data Anda tidak memuat kolom tanggal, sistem otomatis menggunakannya tanggal default berikut untuk data ini:
                  </p>
                  <input
                    type="date"
                    value={targetDefaultDate}
                    onChange={(e) => setTargetDefaultDate(e.target.value)}
                    className="w-full rounded-2xl bg-neutral-950 border border-neutral-850 px-4 py-3 text-xs text-white font-mono focus:border-amber-500/30 focus:outline-none focus:ring-1 focus:ring-amber-500/10"
                  />
                </div>

                {/* Expected Columns Guideline Banner */}
                <div className="rounded-2xl bg-neutral-950/60 p-4 border border-neutral-850 space-y-2 text-[10.5px]">
                  <span className="font-bold text-neutral-200 block uppercase font-mono text-[9px] tracking-wider text-amber-500">
                    💡 URUTAN KOLOM YANG DIHARAPKAN:
                  </span>
                  {migrationType === 'transactions' ? (
                    <ol className="list-decimal list-inside text-neutral-400 space-y-1.5 leading-normal font-medium">
                      <li>Kolom 1: <code className="text-emerald-400 font-mono text-[10px]">Tanggal &amp; Waktu</code> <span className="text-neutral-500 font-normal">(dd/mm/yyyy atau yyyy-mm-dd, opsional)</span></li>
                      <li>Kolom 2: <code className="text-emerald-400 font-mono text-[10px]">Nama Pelanggan</code></li>
                      <li>Kolom 3: <code className="text-emerald-400 font-mono text-[10px]">Pesanan Detail</code> <span className="text-neutral-500 font-normal">(opsional)</span></li>
                      <li>Kolom 4: <code className="text-emerald-400 font-mono text-[10px]">Metode Pembayaran</code> <span className="text-neutral-500 font-normal">(Cash / Transfer QRIS)</span></li>
                      <li>Kolom 5: <code className="text-emerald-400 font-mono text-[10px]">Total Belanja</code> <span className="text-red-400 font-bold">* wajib</span></li>
                    </ol>
                  ) : (
                    <ol className="list-decimal list-inside text-neutral-400 space-y-1.5 leading-normal font-medium">
                      <li>Kolom 1: <code className="text-rose-400 font-mono text-[10px]">Tanggal &amp; Waktu</code> <span className="text-neutral-500 font-normal">(opsional)</span></li>
                      <li>Kolom 2: <code className="text-rose-400 font-mono text-[10px]">Kategori Beban</code> <span className="text-neutral-500 font-normal">(Bahan Baku / Operasional)</span></li>
                      <li>Kolom 3: <code className="text-rose-400 font-mono text-[10px]">Kebutuhan / Detail</code></li>
                      <li>Kolom 4: <code className="text-rose-400 font-mono text-[10px]">Sumber Dana</code> <span className="text-neutral-500 font-normal">(Laci Kasir / Kantong Owner)</span></li>
                      <li>Kolom 5: <code className="text-rose-400 font-mono text-[10px]">Nominal Rupiah</code> <span className="text-red-400 font-bold">* wajib</span></li>
                    </ol>
                  )}
                  <p className="text-[9.5px] text-neutral-500 font-semibold leading-relaxed pt-1 border-t border-neutral-900">
                    💡 Petunjuk: Anda cukup memblok baris-baris data dari Google Sheets / Microsoft Excel, tekan <kbd className="font-mono text-[9px] bg-neutral-900 border border-neutral-800 text-neutral-300 px-1 py-0.5 rounded">Ctrl+C</kbd> lalu paste langsung pada textbox di samping kanan!
                  </p>
                </div>
              </div>

              {/* Input Area Column */}
              <div className="space-y-4.5 flex flex-col justify-between">
                <div className="space-y-2 flex-1 flex flex-col">
                  <label className="block text-[10px] uppercase tracking-wider font-bold text-neutral-400">
                    Tempel Data Tabular (Pasted Sheets Rows)
                  </label>
                  <textarea
                    rows={8}
                    value={migrationRawText}
                    onChange={(e) => setMigrationRawText(e.target.value)}
                    placeholder={
                      migrationType === 'transactions'
                        ? "27/05/2026\tMbak Siska\tEspresso x3\tQRIS\tRp 45.000\n27/05/2026\tAndi Hartono\tAmericano x1\tCash\t15000\n\n(Pisahkan antar kolom menggunakan tombol Tab / Excel cells)"
                        : "27/05/2026\tBahan Baku\tBelanja kopi espresso ceria\tLaci Kasir\t300000\n"
                    }
                    className="w-full flex-1 min-h-[170px] rounded-2xl bg-neutral-950 border border-neutral-850 p-4 text-xs text-neutral-200 font-mono focus:border-amber-500/30 focus:outline-none focus:ring-1 focus:ring-amber-500/10 leading-relaxed placeholder-neutral-800"
                  />
                </div>

                <button
                  type="button"
                  onClick={handleAnalyzeMigration}
                  className="w-full py-3.5 rounded-2xl bg-neutral-950 hover:bg-neutral-900 text-neutral-200 border border-neutral-800 font-bold text-xs cursor-pointer select-none transition active:scale-[0.98] flex items-center justify-center gap-1.5 shadow-md"
                >
                  <RefreshCw className="h-4 w-4 text-emerald-400" />
                  <span>PREVIEW &amp; ANALISIS BARIS DATA</span>
                </button>
              </div>
            </div>

            {/* ERROR DISPLAY */}
            {parseError && (
              <div className="rounded-2xl border border-rose-500/20 bg-rose-500/5 p-4 text-xs font-semibold text-rose-400">
                ⚠️ {parseError}
              </div>
            )}

            {/* PREVIEW CONTAINER */}
            {parsedMigrationData.length > 0 && (
              <div className="space-y-4 border-t border-neutral-850 pt-5 animate-fadeIn">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-neutral-950/40 p-4 rounded-2xl border border-neutral-850">
                  <div>
                    <h5 className="text-[11px] font-black text-white uppercase tracking-wider flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                      KONFIRMASI EKSTRAKSI DATA ({parsedMigrationData.length} BARIS LOLOS)
                    </h5>
                    <p className="text-[9.5px] text-neutral-400 font-medium mt-1">
                      Periksa ketepatan konversi kolom di bawah ini sebelum disimpan selamanya ke Cloud.
                    </p>
                  </div>
                  <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/10 px-4.5 py-2.5 text-right shrink-0">
                    <span className="block text-[8px] uppercase tracking-wider text-neutral-500 font-mono">Total Akumulasi Nominal</span>
                    <span className="text-base font-black text-emerald-400 font-mono">
                      Rp {parsedMigrationData.reduce((acc, cur) => acc + (migrationType === 'transactions' ? cur.totalBill : cur.amount), 0).toLocaleString('id-ID')}
                    </span>
                  </div>
                </div>

                {/* Table preview */}
                <div className="overflow-x-auto rounded-2xl border border-neutral-850 bg-neutral-950/80 max-h-[250px] shadow-inner">
                  <table className="w-full text-left border-collapse text-[11px] font-sans">
                    <thead className="bg-neutral-950 text-neutral-400 font-mono text-[9px] uppercase sticky top-0 border-b border-neutral-850">
                      <tr>
                        <th className="px-4 py-3">Rekomendasi ID</th>
                        <th className="px-4 py-3">Format Waktu</th>
                        {migrationType === 'transactions' ? (
                          <>
                            <th className="px-4 py-3">Nama Pelanggan</th>
                            <th className="px-4 py-3">Pesanan Detail</th>
                            <th className="px-4 py-3">Metode Bayar</th>
                            <th className="px-4 py-3 text-right">Total Tagihan</th>
                          </>
                        ) : (
                          <>
                            <th className="px-4 py-3">Kategori</th>
                            <th className="px-4 py-3">Detail Kebutuhan</th>
                            <th className="px-4 py-3">Sumber Dana</th>
                            <th className="px-4 py-3 text-right">Nominal Pengeluaran</th>
                          </>
                        )}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-900">
                      {parsedMigrationData.map((row, idx) => (
                        <tr key={idx} className="hover:bg-neutral-900/40 transition-all font-medium">
                          <td className="px-4 py-3 font-mono text-neutral-500 text-[10px]">{row.id}</td>
                          <td className="px-4 py-3 font-mono text-neutral-300">
                            {new Date(row.timestamp).toLocaleString('id-ID', { dateStyle: 'short', timeStyle: 'short' })}
                          </td>
                          {migrationType === 'transactions' ? (
                            <>
                              <td className="px-4 py-3 font-black text-neutral-200">@{row.customerName}</td>
                              <td className="px-4 py-3 text-neutral-400">{row.items}</td>
                              <td className="px-4 py-3">
                                <span className={`px-2 py-0.5 rounded-lg text-[9px] font-bold border ${
                                  row.paymentMethod.includes('TF') || row.paymentMethod.includes('QRIS')
                                    ? 'bg-cyan-500/10 text-cyan-400 border-cyan-500/20'
                                    : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                                }`}>
                                  {row.paymentMethod}
                                </span>
                              </td>
                              <td className="px-4 py-3 text-right font-mono font-black text-emerald-400">
                                Rp {row.totalBill.toLocaleString('id-ID')}
                              </td>
                            </>
                          ) : (
                            <>
                              <td className="px-4 py-3">
                                <span className="px-2 py-0.5 rounded-lg text-[9px] font-bold bg-neutral-800 text-neutral-300 border border-neutral-700">
                                  {row.category}
                                </span>
                              </td>
                              <td className="px-4 py-3 font-black text-neutral-200">{row.description}</td>
                              <td className="px-4 py-3">
                                <span className={`px-2 py-0.5 rounded-lg text-[9px] font-bold border ${
                                  row.paymentSource.includes('Laci')
                                    ? 'bg-amber-500/10 text-amber-500 border-amber-500/25'
                                    : 'bg-indigo-500/10 text-indigo-400 border-indigo-500/25'
                                }`}>
                                  {row.paymentSource}
                                </span>
                              </td>
                              <td className="px-4 py-3 text-right font-mono font-black text-rose-400">
                                Rp {row.amount.toLocaleString('id-ID')}
                              </td>
                            </>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="flex justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setParsedMigrationData([])}
                    className="px-5 py-3 rounded-2xl bg-neutral-850 hover:bg-neutral-800 text-neutral-400 text-xs font-bold cursor-pointer transition select-none active:scale-[98%]"
                  >
                    Kosongkan Preview
                  </button>
                  <button
                    type="button"
                    onClick={handleExecuteMigration}
                    disabled={isMigrating}
                    className="px-6 py-3 rounded-2xl bg-amber-500 hover:bg-amber-400 text-neutral-950 text-xs font-black cursor-pointer select-none transition flex items-center gap-2 active:scale-[98%] disabled:opacity-55 shadow-lg shadow-amber-500/10"
                  >
                    {isMigrating ? (
                      <span className="w-4 h-4 rounded-full border-2 border-dashed border-neutral-950 animate-spin shrink-0" />
                    ) : (
                      <CheckCircle className="h-4 w-4 shrink-0" />
                    )}
                    <span>Simpan &amp; Migrasikan ke Cloud DB</span>
                  </button>
                </div>
              </div>
            )}

            {migrationSuccessCount !== null && (
              <div className="rounded-2xl border border-emerald-500/20 bg-emerald-500/10 p-5 text-center space-y-2 flex flex-col items-center justify-center animate-fadeIn">
                <CheckCircle className="h-8 w-8 text-emerald-400 animate-pulse" />
                <h6 className="text-[12px] font-black text-emerald-400 uppercase tracking-widest">Migrasi Sukses Secara Sempurna!</h6>
                <p className="text-[10.5px] text-neutral-300 font-medium leading-relaxed max-w-md">
                  Sebanyak <strong>{migrationSuccessCount} baris data historis</strong> dari Google Sheets / Excel telah berhasil diekstrak dan disuntikkan secara aman ke database live online Anda.
                </p>
              </div>
            )}
          </div>

          {/* Pusat Backup & Recovery Data */}
          <div className="rounded-3xl border border-neutral-800 bg-neutral-900/40 p-6 shadow-xl backdrop-blur-md space-y-4">
            <div className="flex items-center gap-3 border-b border-neutral-850 pb-3.5">
              <span className="w-8 h-8 rounded-xl bg-amber-500/10 flex items-center justify-center text-amber-500 shadow-[0_0_12px_rgba(232,160,69,0.15)]">
                <Database className="h-4 w-4" />
              </span>
              <div>
                <h4 className="font-display text-xs font-black uppercase tracking-wider text-neutral-100">
                  💾 Pusat Backup &amp; Pemulihan Data Offline
                </h4>
                <p className="text-[10px] text-neutral-500 font-medium">
                  Unduh data Anda ke Excel/JSON sebagai cadangan atau pindahkan ke perangkat lain secara mandiri.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Export Panel */}
              <div className="space-y-3">
                <h5 className="text-[10px] font-mono font-bold uppercase tracking-widest text-neutral-400">Unduh Data (Backup)</h5>
                
                <div className="space-y-2">
                  <button
                    onClick={handleExportTransactionsExcelCSV}
                    className="flex w-full items-center justify-between rounded-2xl border border-neutral-850 bg-neutral-950 px-4 py-3.5 text-xs font-bold text-neutral-300 hover:border-amber-500/30 transition cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5">
                      <FileSpreadsheet className="h-4 w-4 text-emerald-500" />
                      <span>Data Transaksi &amp; Hutang</span>
                    </div>
                    <span className="text-[10px] font-mono pr-1 text-emerald-500">.CSV Excel</span>
                  </button>

                  <button
                    onClick={handleExportExpensesExcelCSV}
                    className="flex w-full items-center justify-between rounded-2xl border border-neutral-850 bg-neutral-950 px-4 py-3.5 text-xs font-bold text-neutral-300 hover:border-amber-500/30 transition cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5">
                      <FileSpreadsheet className="h-4 w-4 text-rose-500" />
                      <span>Data Pengeluaran Harian</span>
                    </div>
                    <span className="text-[10px] font-mono pr-1 text-rose-500">.CSV Excel</span>
                  </button>

                  <button
                    onClick={handleExportAllJSON}
                    className="flex w-full items-center justify-between rounded-2xl border border-neutral-850 bg-neutral-950 px-4 py-3.5 text-xs font-bold text-neutral-300 hover:border-amber-500/30 transition cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5">
                      <Download className="h-4 w-4 text-amber-500" />
                      <span className="text-left font-bold">Backup Sistem Full (Recovery)</span>
                    </div>
                    <span className="text-[10px] font-mono pr-1 text-amber-500">.JSON</span>
                  </button>
                </div>
              </div>

              {/* Import Panel */}
              <div className="space-y-3 gap-y-3">
                <h5 className="text-[10px] font-mono font-bold uppercase tracking-widest text-neutral-400">Pulihkan Data (Restore)</h5>
                
                <div className="rounded-2xl border border-dashed border-neutral-800 bg-neutral-950/40 p-4.5 text-center flex flex-col items-center justify-center space-y-2.5 relative hover:border-amber-500/20 transition-all duration-300 min-h-[140px] cursor-pointer">
                  <Upload className="h-6 w-6 text-neutral-500" />
                  <div>
                    <span className="block text-[11px] font-bold text-neutral-300">Unggah File Backup (.json)</span>
                    <span className="block text-[9px] text-neutral-500 mt-1">Sistem akan memulihkan data transaksi, daftar menu, dan seluruh pengeluaran Anda.</span>
                  </div>
                  <input
                    type="file"
                    accept=".json"
                    onChange={handleFileImport}
                    className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                    title="Pilih file backup JSON untuk dipulihkan"
                  />
                </div>
                {safetyBackupAvailable && (
                  <button
                    onClick={handleRestoreFromEmergencyBackup}
                    className="flex w-full items-center justify-center gap-2 rounded-2xl border border-emerald-500/20 bg-emerald-500/5 px-4 py-3.5 text-xs font-black text-emerald-400 hover:bg-emerald-500/10 hover:border-emerald-500/30 transition cursor-pointer"
                  >
                    <RefreshCw className="h-4 w-4 text-emerald-400" />
                    <span>✓ PULIHKAN DARI CADANGAN DARURAT LOKAL</span>
                  </button>
                )}
                {restoreStatus && (
                  <p className="text-[10.5px] font-bold font-mono text-emerald-400 mt-1.5 text-center animate-pulse">
                    ✓ {restoreStatus}
                  </p>
                )}
              </div>
            </div>

            {/* Warning Info */}
            <div className="rounded-2xl bg-amber-500/5 border border-amber-500/20 p-5 space-y-4">
              <div className="flex gap-2.5 items-start">
                <AlertTriangle className="h-5 w-5 text-amber-500 flex-shrink-0 mt-0.5" />
                <div>
                  <h4 className="text-xs font-black text-amber-500 uppercase tracking-wider mb-2">
                    📢 PANDUAN PENTING: MIGRASI DATABASE ONLINE & KEAMANAN DATA
                  </h4>
                  <ul className="text-[11px] text-neutral-300 space-y-2.5 leading-relaxed font-medium">
                    <li>
                      <b className="text-amber-400">1. Database Kahawa Bui Sudah Online (Real-time Cloud):</b> sekarang aplikasi kasir Anda telah sepenuhnya ditingkatkan menggunakan <span className="text-emerald-400">Google Firebase Firestore DB</span>. Data Anda tidak lagi terisolasi di masing-masing HP/komputer! Apa pun yang Anda input di komputer akan langsung muncul di HP secara live tanpa perlu transfer file manual.
                    </li>
                    <li>
                      <b className="text-amber-400">2. Mengapa Tadi Sempat Kosong / Tertutup?</b> Pada saat transisi database online pertama kali dijalankan, sistem melakukan pembacaan database awan yang masih kosong. Di versi sebelumnya, real-time listener dari database langsung membersihkan data lokal (race condition). Kami telah <span className="text-emerald-400">memperbaiki sistem sinkronisasi ini (Union Cloud Merge)</span>. Sekarang sistem akan secara otomatis mendeteksi dan menggabungkan data lokal Anda ke awan, mencegah penghapusan sepihak!
                    </li>
                    <li>
                      <b className="text-amber-400">3. Solusi Penyelamatan & Pemulihan Data:</b> Jika Anda masih membuka tab kasir di laptop/komputer lama Anda (yang berisi input hari ini), <span className="text-red-400 font-bold underline">SEGERA klik tombol "Backup Sistem Full (.json)"</span> di atas untuk mengunduh cadangannya sebelum halaman tersebut direfresh! File tersebut dapat langsung diunggah di HP Anda melalui menu "Unggah File Backup (.json)" di atas untuk memulihkan seluruh laporan hari ini secara instan ke dalam database online.
                    </li>
                  </ul>
                </div>
              </div>
            </div>

            {/* DB Diagnostik Section */}
            <div className="border-t border-neutral-850 pt-4 mt-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Wrench className="h-4 w-4 text-emerald-500 animate-pulse" />
                  <span className="font-display text-xs font-black uppercase tracking-wider text-neutral-300">
                    🔧 ALAT DIAGNOSTIK DATABASE & PEMULIHAN MANUAL
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const next = !showDiagnostics;
                    setShowDiagnostics(next);
                    if (next) {
                      fetchDbDiagnostics();
                    }
                  }}
                  className="px-4 py-2 bg-neutral-800 hover:bg-neutral-700 text-neutral-200 rounded-xl text-xs font-bold cursor-pointer transition flex items-center gap-2 select-none"
                >
                  <span>{showDiagnostics ? "Sembunyikan Kabinet" : "Buka Kabinet Diagnostik"}</span>
                </button>
              </div>

              {showDiagnostics && (
                <div className="mt-4 space-y-4 rounded-2xl border border-neutral-800 bg-neutral-950 p-5 animate-fadeIn">
                  <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 pb-3 border-b border-neutral-850">
                    <div>
                      <h4 className="text-xs font-black text-white uppercase tracking-wider">
                        ☁️ Live Sync Inspector (Firestore Cloud)
                      </h4>
                      <p className="text-[10px] text-neutral-400 mt-1">
                        Sistem ini membaca isi database online Anda secara real-time tanpa filter tanggal.
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={fetchDbDiagnostics}
                        className="px-3 py-1.5 bg-neutral-850 hover:bg-neutral-800 text-neutral-300 rounded-lg text-[10px] font-bold cursor-pointer transition flex items-center gap-1.5"
                      >
                        <RefreshCw className="h-3 w-3" />
                        <span>Segarkan Cloud</span>
                      </button>
                      <button
                        onClick={handleDeleteDummyData}
                        className="px-3 py-1.5 bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20 rounded-lg text-[10px] font-black cursor-pointer transition flex items-center gap-1.5"
                      >
                        <Trash2 className="h-3 w-3" />
                        <span>Pembersihan Data Contoh (Dummy)</span>
                      </button>
                    </div>
                  </div>

                  {diagnosticMsg && (
                    <div className="rounded-xl bg-neutral-900 border border-neutral-800 p-3 text-xs font-mono text-neutral-300 flex items-start gap-2">
                      <span className="w-2 h-2 rounded-full bg-emerald-500 mt-1.5 animate-pulse shrink-0" />
                      <div>{diagnosticMsg}</div>
                    </div>
                  )}

                  {/* Summary grid of Cloud vs Local */}
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs font-sans">
                    <div className="rounded-xl bg-neutral-900/40 p-3 border border-neutral-850">
                      <div className="text-neutral-500 text-[9px] uppercase font-mono tracking-wider">Total Txs Firestore</div>
                      <div className="text-lg font-black text-white mt-1 font-mono">{cloudTxs.length}</div>
                    </div>
                    <div className="rounded-xl bg-neutral-900/40 p-3 border border-neutral-850">
                      <div className="text-neutral-500 text-[9px] uppercase font-mono tracking-wider">Dunia Nyata (User Txs)</div>
                      <div className="text-lg font-black text-emerald-400 mt-1 font-mono">
                        {cloudTxs.filter(t => !['KB-81012', 'KB-81013', 'KB-81014', 'KB-81015', 'KB-81016', 'KB-81017', 'KB-81018', 'KB-81019', 'KB-81020', 'KB-PAY-101'].includes(t.id)).length}
                      </div>
                    </div>
                    <div className="rounded-xl bg-neutral-900/40 p-3 border border-neutral-850">
                      <div className="text-neutral-500 text-[9px] uppercase font-mono tracking-wider">Total Exps Firestore</div>
                      <div className="text-lg font-black text-white mt-1 font-mono">{cloudExps.length}</div>
                    </div>
                    <div className="rounded-xl bg-neutral-900/40 p-3 border border-neutral-850">
                      <div className="text-neutral-500 text-[9px] uppercase font-mono tracking-wider">Bahan Baku & Ops Asli</div>
                      <div className="text-lg font-black text-emerald-400 mt-1 font-mono">
                        {cloudExps.filter(e => !['EXP-10021', 'EXP-10022', 'EXP-10023', 'EXP-10024', 'EXP-10025', 'EXP-10026'].includes(e.id)).length}
                      </div>
                    </div>
                  </div>

                  {/* Local browser storage keys diagnostic */}
                  <div className="space-y-2 border-t border-neutral-850 pt-4">
                    <h5 className="text-[10px] font-mono font-bold uppercase tracking-widest text-neutral-400 block pb-1">
                      🗄️ Deteksi Penyimpanan Browser Komputer Ini (Live LocalStorage)
                    </h5>
                    <p className="text-[10px] text-neutral-500 leading-relaxed font-semibold">
                      Berikut adalah seluruh kunci data transaksi yang tersimpan di dalam memori internal browser Google Chrome / Safari komputer ini. Jika Anda mendeteksi kunci yang memiliki record, Anda bisa mengekspornya ke JSON atau memaksa sistem memulihkannya ke layar!
                    </p>

                    <div className="overflow-x-auto rounded-xl border border-neutral-850 bg-neutral-900/20">
                      <table className="w-full text-left border-collapse text-[11px] font-sans">
                        <thead className="bg-neutral-950 text-neutral-400 font-mono text-[9px] uppercase">
                          <tr>
                            <th className="px-3 py-2">NAMA KUNCI (KEY)</th>
                            <th className="px-3 py-2 text-center">STATUS</th>
                            <th className="px-3 py-2 text-center">RECORD COUNT</th>
                            <th className="px-3 py-2 text-center">UKURAN DATA</th>
                            <th className="px-3 py-2 text-right">AKSI SWELL</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-neutral-850">
                          {localKeysInfo.map(info => (
                            <tr key={info.key} className="hover:bg-neutral-900/30">
                              <td className="px-3 py-2.5 font-mono font-bold text-neutral-300">{info.key}</td>
                              <td className="px-3 py-2.5 text-center">
                                {info.exists ? (
                                  <span className="px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 text-[9px] font-bold">Terisi</span>
                                ) : (
                                  <span className="px-2 py-0.5 rounded-full bg-neutral-800 text-neutral-500 text-[9px]">Kosong</span>
                                )}
                              </td>
                              <td className="px-3 py-2.5 text-center font-mono font-bold text-white">
                                {info.count > 0 ? `${info.count} data` : "-"}
                              </td>
                              <td className="px-3 py-2.5 text-center font-mono text-neutral-400">
                                {info.sizeBytes > 0 ? `${(info.sizeBytes / 1024).toFixed(2)} KB` : "-"}
                              </td>
                              <td className="px-3 py-2.5 text-right space-x-1 shrink-0">
                                {info.exists && (
                                  <div className="flex justify-end gap-1">
                                    <button
                                      onClick={() => handleExportRawKey(info.key)}
                                      className="px-2.5 py-1 bg-neutral-800 hover:bg-neutral-700 text-neutral-300 text-[10px] rounded font-bold cursor-pointer transition select-none inline-flex items-center gap-1"
                                      title="Unduh raw data kunci ini"
                                    >
                                      <Download className="h-3 w-3" />
                                      <span>Raw Download</span>
                                    </button>
                                    <button
                                      onClick={() => handleRestoreFromRawKey(info.key)}
                                      className="px-2.5 py-1 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/20 text-[10px] rounded font-black cursor-pointer transition select-none inline-flex items-center gap-1"
                                      title="Ganti live data dengan data kunci ini"
                                    >
                                      <RefreshCw className="h-3 w-3" />
                                      <span>Pasang Data</span>
                                    </button>
                                  </div>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Database raw record list */}
                  <div className="space-y-2 border-t border-neutral-850 pt-4">
                    <h5 className="text-[10px] font-mono font-bold uppercase tracking-widest text-neutral-400 block pb-1">
                      📋 Preview Live Record Transaksi di Firestore Cloud
                    </h5>
                    <div className="overflow-x-auto rounded-xl border border-neutral-850 bg-neutral-900/20 max-h-[250px] overflow-y-auto">
                      <table className="w-full text-left border-collapse text-[11px] font-sans">
                        <thead className="bg-neutral-950 text-neutral-400 font-mono text-[9px] uppercase sticky top-0">
                          <tr>
                            <th className="px-3 py-2">ID</th>
                            <th className="px-3 py-2">TANGGAL KOORDINASI</th>
                            <th className="px-3 py-2">NAMA PELANGGAN</th>
                            <th className="px-3 py-2">PENGELUARAN / ITEMS</th>
                            <th className="px-3 py-2 text-right">METODE PAIL</th>
                            <th className="px-3 py-2 text-right">TOTAL BIL</th>
                            <th className="px-3 py-2 text-center">KLASIFIKASI DATA</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-neutral-850">
                          {cloudTxs.length === 0 ? (
                            <tr>
                              <td colSpan={7} className="text-center py-6 text-neutral-500 font-medium font-mono text-xs">
                                {loadingDb ? "Menghubungi server cloud..." : "Buka Kabinet & ketuk 'Segarkan Cloud' untuk memuat detail rekaman."}
                              </td>
                            </tr>
                          ) : (
                            cloudTxs.map(t => {
                              const isDummy = ['KB-81012', 'KB-81013', 'KB-81014', 'KB-81015', 'KB-81016', 'KB-81017', 'KB-81018', 'KB-81019', 'KB-81020', 'KB-PAY-101'].includes(t.id);
                              return (
                                <tr key={t.id} className={`hover:bg-neutral-900/30 ${isDummy ? 'text-neutral-500' : 'text-neutral-200'}`}>
                                  <td className="px-3 py-2 font-mono font-bold">{t.id}</td>
                                  <td className="px-3 py-2 font-mono">{parseSafeDate(t.timestamp).toLocaleString('id-ID')}</td>
                                  <td className="px-3 py-2 font-semibold">{t.customerName}</td>
                                  <td className="px-3 py-2 max-w-xs truncate" title={t.items}>{t.items}</td>
                                  <td className="px-3 py-2 text-right font-mono text-[10px]">{t.paymentMethod}</td>
                                  <td className="px-3 py-2 text-right font-mono font-black text-white">Rp {t.totalBill.toLocaleString('id-ID')}</td>
                                  <td className="px-3 py-2 text-center">
                                    {isDummy ? (
                                      <span className="px-2 py-0.5 rounded-full bg-neutral-800 text-neutral-500 text-[9px] font-mono font-semibold">DUMMY TEST</span>
                                    ) : (
                                      <span className="px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 text-[9px] font-mono font-bold uppercase animate-pulse">✓ JUALAN ASLI</span>
                                    )}
                                  </td>
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
