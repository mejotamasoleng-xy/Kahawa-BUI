import { useState, useMemo, FormEvent } from 'react';
import { 
  Receipt, Plus, Search, ChevronLeft, ChevronRight, 
  Trash2, Landmark, HelpCircle, ShieldCheck 
} from 'lucide-react';
import { Expense, UserRole } from '../types';

interface ExpensesProps {
  expenses: Expense[];
  onAddExpense: (exp: Expense) => void;
  onDeleteExpense: (id: string) => void;
  role: UserRole;
  onShowAlert: (title: string, desc: string, type: 'success' | 'warn') => void;
}

export default function Expenses({
  expenses,
  onAddExpense,
  onDeleteExpense,
  role,
  onShowAlert
}: ExpensesProps) {
  // Input form state
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<'Bahan Baku' | 'Operasional'>('Bahan Baku');
  const [paymentSource, setPaymentSource] = useState<'Laci Kasir' | 'Kantong Owner'>('Laci Kasir');

  // Search & Navigation
  const [searchQuery, setSearchQuery] = useState('');
  const [pageSize, setPageSize] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);

  const filteredExpenses = useMemo(() => {
    return expenses.filter(e => {
      const matchSearch = e.description.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          e.category.toLowerCase().includes(searchQuery.toLowerCase());
      return matchSearch;
    });
  }, [expenses, searchQuery]);

  const totalPages = Math.ceil(filteredExpenses.length / pageSize) || 1;
  const paginatedExpenses = useMemo(() => {
    let safePage = currentPage;
    if (safePage > totalPages) safePage = totalPages;
    const startIdx = (safePage - 1) * pageSize;
    return filteredExpenses.slice(startIdx, startIdx + pageSize);
  }, [filteredExpenses, currentPage, pageSize, totalPages]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const amtNum = Number(amount);
    if (!description.trim() || amtNum <= 0) {
      onShowAlert("Gagal Simpan", "Lengkapi deskripsi dan nominal biaya!", "warn");
      return;
    }

    const newExp: Expense = {
      id: 'EXP-' + Date.now().toString().slice(-5),
      timestamp: new Date().toISOString(),
      description: description.trim(),
      amount: amtNum,
      category,
      paymentSource
    };

    onAddExpense(newExp);
    setDescription('');
    setAmount('');
    onShowAlert("Beban Dicatat", "Pengeluaran kas berhasil diamankan ke sistem harian.", "success");
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Add expense Card (4 Cols) */}
      <div className="rounded-2xl border border-neutral-800 bg-neutral-900/60 p-5 lg:col-span-4 h-fit space-y-4 shadow-xl">
        <div className="border-b border-neutral-800 pb-3">
          <h3 className="font-display text-sm font-bold text-neutral-100 flex items-center gap-2 uppercase tracking-wide">
            <Receipt className="h-4.5 w-4.5 text-amber-500" />
            Pencatatan Beban Biaya
          </h3>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="text-[10px] font-mono uppercase tracking-wider text-neutral-500">
              Deskripsi Keperluan / Jurnal
            </label>
            <input
              type="text"
              placeholder="misal: Beli Es Balok harian, Sedotan Kertas"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="mt-2 w-full rounded-xl border border-neutral-800 bg-neutral-950 p-3 text-xs text-neutral-350 outline-none focus:border-amber-500/50"
              required
            />
          </div>

          <div>
            <label className="text-[10px] font-mono uppercase tracking-wider text-neutral-500">
              Nominal Pengeluaran Cost (Rp)
            </label>
            <input
              type="number"
              placeholder="0"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="mt-2 w-full rounded-xl border border-neutral-800 bg-neutral-950 p-3 text-xs font-mono text-neutral-300 focus:border-amber-500/50 outline-none"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-[10px] font-mono uppercase tracking-wider text-neutral-500">Pos Kategori</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as any)}
                className="mt-2 w-full rounded-xl border border-neutral-800 bg-neutral-950 p-3 text-xs text-neutral-400 outline-none focus:border-amber-500"
              >
                <option value="Bahan Baku">Bahan Baku</option>
                <option value="Operasional">Operasional</option>
              </select>
            </div>

            <div>
              <label className="text-[10px] font-mono uppercase tracking-wider text-neutral-500">Sumber Dana</label>
              <select
                value={paymentSource}
                onChange={(e) => setPaymentSource(e.target.value as any)}
                className="mt-2 w-full rounded-xl border border-neutral-800 bg-neutral-950 p-3 text-xs text-neutral-400 outline-none focus:border-amber-500"
              >
                <option value="Laci Kasir">Laci Kasir</option>
                <option value="Kantong Owner">Kantong Owner</option>
              </select>
            </div>
          </div>

          <div className="rounded-xl bg-neutral-950/65 border border-neutral-850 p-3.5 space-y-1.5 text-[11px] text-neutral-500 leading-relaxed">
            <span className="font-mono text-[9px] uppercase tracking-wider font-bold text-neutral-450 text-amber-500 flex items-center gap-1">
              <Landmark className="h-3 w-3" /> Info Akuntansi:
            </span>
            <p>
              Penjurnal dengan sumber <b>Laci Kasir</b> otomatis memotong kuota uang Wajib Setor kasir di malam hari. Sumber <b>Kantong Owner</b> tidak memotong setoran kasir.
            </p>
          </div>

          <button
            type="submit"
            className="w-full rounded-xl bg-amber-500 py-3.5 text-xs font-bold text-neutral-950 hover:bg-amber-400 transition cursor-pointer text-center uppercase"
          >
            SIMPAN PENGELUARAN
          </button>
        </form>
      </div>

      {/* Expenses Ledgers listing Table (8 Cols) */}
      <div className="lg:col-span-8 overflow-hidden rounded-2xl border border-neutral-800 bg-neutral-900/60 shadow-xl h-fit">
        <div className="flex flex-col gap-4 border-b border-neutral-800 bg-neutral-900/40 p-5 sm:flex-row sm:items-center sm:justify-between">
          <h3 className="font-display text-sm font-bold text-neutral-100 uppercase flex items-center gap-2">
            Riwayat Slip Jurnal Operasional
          </h3>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search className="absolute top-2.5 left-3 h-4 w-4 text-neutral-500" />
              <input
                type="text"
                placeholder="Cari Slip Biaya..."
                value={searchQuery}
                onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }}
                className="w-48 rounded-xl border border-neutral-800 bg-neutral-950 py-2 pr-4 pl-9 text-xs text-neutral-350 outline-none focus:border-amber-500/50"
              />
            </div>

            <select
              value={pageSize}
              onChange={(e) => { setPageSize(Number(e.target.value)); setCurrentPage(1); }}
              className="rounded-xl border border-neutral-800 bg-neutral-950 px-3 py-2 text-xs font-semibold text-neutral-400"
            >
              <option value={10}>10 Data</option>
              <option value={20}>20 Data</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-neutral-100">
            <thead className="bg-[#15151a] font-mono text-xs uppercase tracking-wider text-neutral-400 border-b border-neutral-800">
              <tr>
                <th className="py-3 px-5">ID Ref</th>
                <th className="py-3 px-5">Hari Jurnal</th>
                <th className="py-3 px-5">Deskripsi Keperluan</th>
                <th className="py-3 px-5">Kategori</th>
                <th className="py-3 px-5">Sumber Dana</th>
                <th className="py-3 px-5 text-right">Biaya Nominal</th>
                {role === 'Superadmin' && <th className="py-3 px-5 text-center">Hapus</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-800/60 font-sans text-xs">
              {paginatedExpenses.length === 0 ? (
                <tr>
                  <td colSpan={role === 'Superadmin' ? 7 : 6} className="py-10 text-center text-neutral-550 font-mono text-neutral-550">
                    Belum ada pengeluaran dicatatkan untuk range pencarian ini.
                  </td>
                </tr>
              ) : (
                paginatedExpenses.map((exp) => (
                  <tr key={exp.id} className="hover:bg-neutral-900/40 transition">
                    <td className="py-3.5 px-5 font-mono text-[10px] text-neutral-450">{exp.id}</td>
                    <td className="py-3.5 px-5 whitespace-nowrap">
                      {new Date(exp.timestamp).toLocaleDateString('id-ID', {
                        day: '2-digit', month: '2-digit', year: 'numeric'
                      })}
                    </td>
                    <td className="py-3.5 px-5 font-medium">{exp.description}</td>
                    <td className="py-3.5 px-5">
                      <span className="rounded-md bg-neutral-800 px-2.5 py-1 text-[9px] font-medium text-neutral-300">
                        {exp.category}
                      </span>
                    </td>
                    <td className="py-3.5 px-5">
                      <span className={`inline-block py-0.5 rounded text-[10px] ${
                        exp.paymentSource === 'Laci Kasir' ? 'text-amber-500' : 'text-neutral-505 text-neutral-400'
                      }`}>
                        {exp.paymentSource}
                      </span>
                    </td>
                    <td className="py-3.5 px-5 text-right font-mono font-bold text-rose-500">
                      Rp {exp.amount.toLocaleString('id-ID')}
                    </td>
                    {role === 'Superadmin' && (
                      <td className="py-3.5 px-5 text-center">
                        <button
                          onClick={() => {
                            if (confirm("Apakah anda yakin ingin membatalkan/menghapus record operasional ini?")) {
                              onDeleteExpense(exp.id);
                              onShowAlert("Catatan Riwayat Dihapus", "Sistem berhasil merekonsiliasi jurnal.", "success");
                            }
                          }}
                          className="rounded-lg border border-neutral-800 p-1 hover:border-red-500 hover:bg-neutral-950 text-neutral-400 hover:text-red-500 transition cursor-pointer"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="flex flex-col gap-4 border-t border-[#1a1a24] bg-neutral-900/40 p-4 sm:flex-row sm:items-center sm:justify-between text-xs">
          <p className="text-neutral-500 uppercase tracking-widest font-mono text-[10px]">
            Halaman {currentPage} Dari {totalPages} ({filteredExpenses.length} Records)
          </p>

          <div className="flex gap-2.5">
            <button
              onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
              disabled={currentPage === 1}
              className="flex items-center gap-2 rounded-xl border border-neutral-800 bg-neutral-950 px-3.5 py-2 text-xs font-semibold text-neutral-400 hover:text-neutral-200 disabled:opacity-30 disabled:pointer-events-none transition cursor-pointer"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              Sebelumnya
            </button>
            <button
              onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
              disabled={currentPage === totalPages}
              className="flex items-center gap-2 rounded-xl border border-neutral-800 bg-neutral-950 px-3.5 py-2 text-xs font-semibold text-neutral-400 hover:text-neutral-200 disabled:opacity-30 disabled:pointer-events-none transition cursor-pointer"
            >
              Berikutnya
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
