import { useState, useMemo } from 'react';
import { 
  BookOpen, Search, Eye, Check, Calendar, AlertTriangle, 
  ChevronLeft, ChevronRight, UserMinus, ShieldAlert 
} from 'lucide-react';
import { Transaction, UserRole } from '../types';

interface DebtBookProps {
  transactions: Transaction[];
  onAddTransaction: (tx: Transaction) => void;
  onShowAlert: (title: string, desc: string, type: 'success' | 'warn') => void;
  cashier: string;
}

export default function DebtBook({
  transactions,
  onAddTransaction,
  onShowAlert,
  cashier
}: DebtBookProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [pageSize, setPageSize] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);

  // Installment settlement inputs
  const [selectedCustomer, setSelectedCustomer] = useState<{ name: string; balance: number } | null>(null);
  const [paymentInput, setPaymentInput] = useState('');
  const [debtPayMethod, setDebtPayMethod] = useState<'Pembayaran Hutang' | 'Pembayaran Hutang TF/QRIS'>('Pembayaran Hutang');

  // Debtor account history modal
  const [activeHistoryDebtor, setActiveHistoryDebtor] = useState<string | null>(null);

  // ----------------------------------------------------
  // GENERATE ACTIVE DEBTORS LEDGER SUMMARIES & AGING LOGS
  // ----------------------------------------------------
  const debtorsLedger = useMemo(() => {
    const ledger: Record<string, { totalOutstanding: number; oldestTimestamp: string | null; lastTimestamp: string | null }> = {};

    transactions.forEach(t => {
      const name = t.customerName;
      if (!name || name === 'Umum') return; // strictly track customized profiles

      if (!ledger[name]) {
        ledger[name] = { totalOutstanding: 0, oldestTimestamp: null, lastTimestamp: null };
      }

      const isSales = t.paymentMethod.startsWith('Penjualan');
      const isSettlement = t.paymentMethod.startsWith('Pembayaran Hutang');

      if (isSales) {
        const bon = t.debt || 0;
        ledger[name].totalOutstanding += bon;
        if (bon > 0) {
          if (!ledger[name].oldestTimestamp) ledger[name].oldestTimestamp = t.timestamp;
          ledger[name].lastTimestamp = t.timestamp;
        }
      } else if (isSettlement) {
        ledger[name].totalOutstanding -= t.paymentReceived;
      }
    });

    // Convert to searchable list filtering blank or zero-ledgers
    return Object.entries(ledger)
      .map(([name, metrics]) => ({
        name,
        balance: metrics.totalOutstanding,
        oldestDateStr: metrics.oldestTimestamp,
        lastDateStr: metrics.lastTimestamp
      }))
      .filter(entry => entry.balance > 0)
      .filter(entry => entry.name.toLowerCase().includes(searchQuery.toLowerCase()));
  }, [transactions, searchQuery]);

  // Paginated ledgers list
  const totalPages = Math.ceil(debtorsLedger.length / pageSize) || 1;
  const paginatedDebtors = useMemo(() => {
    let safePage = currentPage;
    if (safePage > totalPages) safePage = totalPages;
    const startIdx = (safePage - 1) * pageSize;
    return debtorsLedger.slice(startIdx, startIdx + pageSize);
  }, [debtorsLedger, currentPage, pageSize, totalPages]);

  // Calculations of specific client history cards
  const debtorDetailedHistory = useMemo(() => {
    if (!activeHistoryDebtor) return [];
    return transactions.filter(t => t.customerName.toLowerCase() === activeHistoryDebtor.toLowerCase());
  }, [transactions, activeHistoryDebtor]);

  const handleSelectDebtor = (name: string, balance: number) => {
    setSelectedCustomer({ name, balance });
    setPaymentInput(balance.toString()); // default exact settlement
  };

  const handleProcessSettlement = () => {
    if (!selectedCustomer) return;
    const payAmt = Number(paymentInput) || 0;
    if (payAmt <= 0) {
      onShowAlert("Gagal Simpan", "Nominal cicilan tidak valid!", "warn");
      return;
    }

    if (payAmt > selectedCustomer.balance) {
      onShowAlert("Overpay Terdeteksi", "Uang cicilan melebihi jumlah sisa bon tagihan!", "warn");
      return;
    }

    const payTx: Transaction = {
      id: 'KB-PAY-' + Date.now().toString().slice(-4),
      timestamp: new Date().toISOString(),
      customerName: selectedCustomer.name,
      totalBill: payAmt,
      paymentReceived: payAmt,
      debt: 0,
      paymentMethod: debtPayMethod,
      items: 'Pembayaran Cicilan Angsuran Hutang',
      cashier
    };

    onAddTransaction(payTx);
    setSelectedCustomer(null);
    setPaymentInput('');
    onShowAlert("Settlement Berhasil", `Pelunasan piutang ${selectedCustomer.name} berhasil dicatat.`, "success");
  };

  return (
    <div className="space-y-6">
      {/* Visual Header Controls */}
      <div className="flex flex-col gap-4 rounded-3xl border border-neutral-800 bg-neutral-900/40 p-5 sm:flex-row sm:items-center sm:justify-between backdrop-blur-md shadow-lg">
        <div className="flex items-center gap-3">
          <span className="w-9 h-9 rounded-xl bg-amber-500/10 flex items-center justify-center text-amber-500 shadow-[0_0_15px_rgba(232,160,69,0.15)]">
            <BookOpen className="h-5 w-5" />
          </span>
          <span className="font-display font-black tracking-wider text-neutral-100 uppercase text-xs">
            Buku Hitam Piutang Pelanggan
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="absolute top-3 left-3.5 h-3.5 w-3.5 text-neutral-500" />
            <input
              type="text"
              placeholder="Cari Agen Debitur..."
              value={searchQuery}
              onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }}
              className="rounded-2xl border border-neutral-800 bg-neutral-950 px-4 py-2.5 pl-10 text-xs text-neutral-300 outline-none focus:border-amber-500/50"
            />
          </div>

          <select
            value={pageSize}
            onChange={(e) => { setPageSize(Number(e.target.value)); setCurrentPage(1); }}
            className="rounded-2xl border border-neutral-800 bg-neutral-950 px-4 py-2.5 text-xs font-bold text-neutral-400 focus:border-amber-500/50 outline-none cursor-pointer"
          >
            <option value={10}>10 Debitur</option>
            <option value={20}>20 Debitur</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Ledger Table lists (8 Cols) */}
        <div className="lg:col-span-8 overflow-hidden rounded-3xl border border-neutral-800 bg-neutral-900/45 shadow-xl h-fit">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-neutral-100">
              <thead className="bg-[#15151a]/85 font-mono text-[10px] uppercase tracking-widest text-neutral-400 border-b border-neutral-850">
                <tr>
                  <th className="py-4 px-6">Nama Debitur</th>
                  <th className="py-4 px-6">Outstanding Balance</th>
                  <th className="py-4 px-6">Status Kerawanan</th>
                  <th className="py-4 px-6 text-right">Aksi Jurnal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-850/60 font-sans text-xs">
                {paginatedDebtors.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-14 text-center text-neutral-500 font-mono uppercase tracking-widest leading-loose">
                      Buku piutang bersih.<br/>Tidak ada nasabah menunggak.
                    </td>
                  </tr>
                ) : (
                  paginatedDebtors.map((debtor) => {
                    // Compute aging details
                    let daysCount = 0;
                    if (debtor.oldestDateStr) {
                      const diffTime = Math.abs(new Date().getTime() - new Date(debtor.oldestDateStr).getTime());
                      daysCount = Math.floor(diffTime / (1000 * 60 * 60 * 24));
                    }

                    let flagColor = 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20';
                    let flagLabel = '🟢 Aman';
                    if (daysCount > 7 && daysCount <= 30) {
                      flagColor = 'bg-amber-500/10 text-amber-500 border border-amber-500/20';
                      flagLabel = `🟡 Waspada (${daysCount} Hari)`;
                    } else if (daysCount > 30) {
                      flagColor = 'bg-rose-500/10 text-rose-400 border border-rose-500/20';
                      flagLabel = `🔴 Bahaya (${daysCount} Hari!)`;
                    }

                    return (
                      <tr key={debtor.name} className="hover:bg-neutral-900/40 transition-colors duration-250">
                        <td className="py-4.5 px-6 font-bold text-neutral-200">{debtor.name}</td>
                        <td className="py-4.5 px-6 font-mono font-black text-rose-400 text-sm">
                          Rp {debtor.balance.toLocaleString('id-ID')}
                        </td>
                        <td className="py-4.5 px-6">
                          <span className={`inline-block py-1 px-2.5 rounded-xl text-[9px] font-black tracking-wider uppercase ${flagColor}`}>
                            {flagLabel}
                          </span>
                        </td>
                        <td className="py-4.5 px-6 text-right">
                          <div className="flex justify-end gap-2">
                            <button
                              onClick={() => setActiveHistoryDebtor(debtor.name)}
                              className="rounded-xl border border-neutral-800 py-1.5 px-3.5 text-xs font-bold text-neutral-450 hover:text-white hover:border-neutral-700 transition cursor-pointer flex items-center gap-1.5 active:scale-[0.95]"
                            >
                              <Eye className="h-3.5 w-3.5" />
                              Histori
                            </button>
                            <button
                              onClick={() => handleSelectDebtor(debtor.name, debtor.balance)}
                              className="rounded-xl bg-amber-500 hover:bg-amber-400 py-1.5 px-4 text-xs font-black text-neutral-950 transition cursor-pointer flex items-center gap-1.5 active:scale-[0.95] shadow-[0_0_12px_rgba(232,160,69,0.15)]"
                            >
                              Pilih
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <div className="flex flex-col gap-4 border-t border-neutral-850/80 bg-[#15151a]/40 p-4.5 sm:flex-row sm:items-center sm:justify-between text-xs">
            <p className="text-neutral-500 uppercase tracking-widest font-mono text-[9px] font-bold">
              Kontrol {currentPage} Dari {totalPages} ({debtorsLedger.length} Rekening)
            </p>

            <div className="flex gap-2.5">
              <button
                onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                disabled={currentPage === 1}
                className="flex items-center gap-2 rounded-2xl border border-neutral-800 bg-neutral-950 px-4 py-2.5 text-xs font-bold text-neutral-400 hover:text-neutral-200 disabled:opacity-30 disabled:pointer-events-none transition cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
                Sebelumnya
              </button>
              <button
                onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                disabled={currentPage === totalPages}
                className="flex items-center gap-2 rounded-2xl border border-neutral-800 bg-neutral-950 px-4 py-2.5 text-xs font-bold text-neutral-400 hover:text-neutral-200 disabled:opacity-30 disabled:pointer-events-none transition cursor-pointer"
              >
                Berikutnya
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Settlement/Angsuran Form controls (4 Cols) */}
        <div className="rounded-3xl border border-neutral-800 bg-neutral-900/40 p-6 lg:col-span-4 h-fit space-y-5 shadow-xl backdrop-blur-md">
          <div className="border-b border-neutral-850 pb-4">
            <h3 className="font-display text-sm font-bold text-neutral-100 flex items-center gap-2.5 uppercase tracking-wider">
              <span className="w-8 h-8 rounded-xl bg-amber-500/10 flex items-center justify-center text-amber-500 shadow-[0_0_12px_rgba(232,160,69,0.12)]">
                <UserMinus className="h-4 w-4" />
              </span>
              Pelunasan Angsuran
            </h3>
          </div>

          {!selectedCustomer ? (
            <div className="py-14 text-center bg-neutral-950/40 border border-dashed border-neutral-850 rounded-2xl p-5">
              <ShieldAlert className="h-7 w-7 text-neutral-600 mx-auto animate-pulse" />
              <p className="mt-4 font-mono text-[10px] text-neutral-500 leading-relaxed uppercase tracking-wider">
                Pilih salah satu nasabah debitur di tabel untuk memulai settlement angsuran.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <label className="text-[10px] font-mono font-bold uppercase tracking-widest text-neutral-400">Nama Debitur Terkunci</label>
                <input 
                  type="text" 
                  disabled
                  value={selectedCustomer.name}
                  className="mt-2 w-full rounded-2xl border border-neutral-850 bg-neutral-950/65 p-3.5 text-xs text-neutral-400 font-bold outline-none"
                />
              </div>

              <div>
                <label className="text-[10px] font-mono font-bold uppercase tracking-widest text-neutral-400">Sisa Tunggakan</label>
                <input 
                  type="text" 
                  disabled
                  value={`Rp ${selectedCustomer.balance.toLocaleString('id-ID')}`}
                  className="mt-2 w-full rounded-2xl border border-neutral-850 bg-neutral-950/65 p-3.5 text-xs text-rose-500 font-mono font-black outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-1.5 bg-neutral-950 p-1 rounded-2xl border border-neutral-850">
                <button
                  type="button"
                  onClick={() => setDebtPayMethod('Pembayaran Hutang')}
                  className={`rounded-xl py-2 text-[10px] uppercase font-bold tracking-widest cursor-pointer transition-all duration-300 ${
                    debtPayMethod === 'Pembayaran Hutang' ? 'bg-amber-500 text-neutral-950 shadow-[0_0_10px_rgba(232,160,69,0.15)]' : 'text-neutral-500 hover:text-neutral-400'
                  }`}
                >
                  Bayar Cash
                </button>
                <button
                  type="button"
                  onClick={() => setDebtPayMethod('Pembayaran Hutang/TF-QRIS' as any)} // maintain map compatibility
                  className={`rounded-xl py-2 text-[10px] uppercase font-bold tracking-widest cursor-pointer transition-all duration-300 ${
                    debtPayMethod.includes('TF') ? 'bg-amber-500 text-neutral-950 shadow-[0_0_10px_rgba(232,160,69,0.15)]' : 'text-neutral-500 hover:text-neutral-400'
                  }`}
                >
                  Bayar QRIS
                </button>
              </div>

              <div>
                <label className="text-[10px] font-mono font-bold uppercase tracking-widest text-neutral-400">Jumlah Setoran Angsuran (Rp)</label>
                <input 
                  type="number" 
                  value={paymentInput}
                  onChange={(e) => setPaymentInput(e.target.value)}
                  className="mt-2 w-full rounded-2xl border border-neutral-800 bg-neutral-950 p-3.5 text-xs font-mono text-neutral-300 focus:border-amber-500/50 outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedCustomer(null)}
                  className="rounded-2xl border border-neutral-800 bg-neutral-950 py-3.5 text-xs font-bold text-neutral-400 hover:text-neutral-250 hover:border-neutral-700 transition cursor-pointer text-center"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleProcessSettlement}
                  className="rounded-2xl bg-amber-500 py-3.5 text-xs font-black text-neutral-950 hover:bg-amber-400 transition cursor-pointer text-center shadow-[0_0_15px_rgba(232,160,69,0.15)]"
                >
                  Simpan
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* MODAL OVERLAY: PERSONAL HISTORICAL LEDGERS DRAWER */}
      {activeHistoryDebtor && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-neutral-950/80 p-4 backdrop-blur-md">
          <div className="w-full max-w-2xl rounded-3xl border border-neutral-800 bg-neutral-900/95 p-7 shadow-2xl backdrop-blur-xl">
            <div className="flex justify-between items-center border-b border-neutral-850 pb-4">
              <h3 className="font-display text-base font-bold text-neutral-100 uppercase tracking-tight flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-xl bg-amber-500/10 flex items-center justify-center text-amber-500 shadow-[0_0_12px_rgba(232,160,69,0.12)]">
                  <Calendar className="h-4 w-4" />
                </span>
                Ledger Ringkasan Piutang
              </h3>
              <button 
                onClick={() => setActiveHistoryDebtor(null)}
                className="rounded-xl h-8 w-8 border border-neutral-800 flex items-center justify-center text-neutral-500 hover:text-neutral-300 cursor-pointer hover:border-neutral-700 transition"
              >
                ✕
              </button>
            </div>
            
            <p className="mt-3 text-xs text-neutral-400 leading-relaxed font-sans">
              Menampilkan total mutasi Jurnal Kasir atas nama: <strong className="text-amber-500 text-sm font-bold block mt-1">@{activeHistoryDebtor}</strong>
            </p>

            <div className="mt-5 max-h-72 overflow-y-auto border border-neutral-850 rounded-2xl">
              <table className="w-full text-left text-neutral-150 text-xs">
                <thead className="bg-[#15151a]/90 font-mono text-[9px] uppercase tracking-wider text-neutral-500 border-b border-neutral-850">
                  <tr>
                    <th className="py-3 px-5">Nota / ID</th>
                    <th className="py-3 px-5">Waktu</th>
                    <th className="py-3 px-5">Rincian / Order</th>
                    <th className="py-3 px-5 text-rose-500 font-bold">Bon Masuk</th>
                    <th className="py-3 px-5 text-emerald-500 font-bold">Settle/Angsuran</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-850/60 font-sans">
                  {debtorDetailedHistory.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-neutral-600 font-mono uppercase tracking-widest text-[9px]">Tidak ada aktivitas</td>
                    </tr>
                  ) : (
                    debtorDetailedHistory.map(tx => {
                      const isSales = tx.paymentMethod.startsWith('Penjualan');
                      const isSettlement = tx.paymentMethod.startsWith('Pembayaran Hutang') || tx.paymentMethod.includes('TF-QRIS') || tx.paymentMethod.includes('Hutang');
                      return (
                        <tr key={tx.id} className="hover:bg-neutral-950/30">
                          <td className="py-3 px-5 font-mono text-[10px] text-neutral-500">#{tx.id}</td>
                          <td className="py-3 px-5 whitespace-nowrap text-neutral-300">
                            {new Date(tx.timestamp).toLocaleDateString('id-ID', { day: '2-digit', month: '2-digit', year: '2-digit' })}
                          </td>
                          <td className="py-3 px-5 max-w-[130px] truncate text-neutral-300 font-medium" title={tx.items}>{tx.items}</td>
                          <td className="py-3 px-5 font-mono font-bold text-rose-400">
                            {isSales && tx.debt > 0 ? `Rp ${tx.debt.toLocaleString('id-ID')}` : '-'}
                          </td>
                          <td className="py-3 px-5 font-mono font-bold text-emerald-400">
                            {isSettlement ? `Rp ${tx.paymentReceived.toLocaleString('id-ID')}` : '-'}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            <div className="mt-7 flex justify-end font-semibold">
              <button 
                onClick={() => setActiveHistoryDebtor(null)}
                className="rounded-2xl border border-neutral-800 bg-neutral-950 py-3 px-5 text-xs text-neutral-400 hover:text-neutral-250 hover:border-neutral-700 transition cursor-pointer"
              >
                Kembali
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
