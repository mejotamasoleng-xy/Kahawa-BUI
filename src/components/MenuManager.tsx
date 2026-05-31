import { useState, useMemo, FormEvent } from 'react';
import { 
  Coffee, Plus, Search, Trash2, Edit2, Save, X, Utensils, AlertTriangle, RefreshCw
} from 'lucide-react';
import { MenuItem } from '../types';

interface MenuProps {
  menu: MenuItem[];
  onAddMenuItem: (item: MenuItem) => void;
  onEditMenuItem: (item: MenuItem) => void;
  onDeleteMenuItem: (id: string) => void;
  onClearAllMenu: () => void;
  onShowAlert: (title: string, desc: string, type: 'success' | 'warn') => void;
  role: string;
}

export default function MenuManager({
  menu,
  onAddMenuItem,
  onEditMenuItem,
  onDeleteMenuItem,
  onClearAllMenu,
  onShowAlert,
  role
}: MenuProps) {
  // Input form state
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);
  const [name, setName] = useState('');
  const [category, setCategory] = useState<'Makanan' | 'Minuman'>('Minuman');
  const [priceUmum, setPriceUmum] = useState('');
  const [priceKaryawan, setPriceKaryawan] = useState('');

  // Search
  const [searchQuery, setSearchQuery] = useState('');
  const [confirmWipe, setConfirmWipe] = useState(false);

  const filteredMenu = useMemo(() => {
    return menu.filter(item => {
      const matchSearch = item.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          item.category.toLowerCase().includes(searchQuery.toLowerCase());
      return matchSearch;
    });
  }, [menu, searchQuery]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const pUmum = Number(priceUmum);
    const pKaryawan = Number(priceKaryawan);

    if (!name.trim() || pUmum <= 0 || pKaryawan <= 0) {
      onShowAlert("Gagal Simpan", "Lengkapi nama menu dan atur tarif harga yang valid!", "warn");
      return;
    }

    if (editingItem) {
      const updated: MenuItem = {
        ...editingItem,
        name: name.trim(),
        category,
        priceUmum: pUmum,
        priceKaryawan: pKaryawan
      };
      onEditMenuItem(updated);
      setEditingItem(null);
      onShowAlert("Menu Diperbarui", `Daftar rasa/porsi "${updated.name}" berhasil direvisi.`, "success");
    } else {
      const newItem: MenuItem = {
        id: 'M-' + Date.now().toString().slice(-5),
        name: name.trim(),
        category,
        priceUmum: pUmum,
        priceKaryawan: pKaryawan
      };
      onAddMenuItem(newItem);
      onShowAlert("Menu Ditambahkan", `Menu baru "${newItem.name}" terdaftar dalam database.`, "success");
    }

    // Reset Form
    setName('');
    setCategory('Minuman');
    setPriceUmum('');
    setPriceKaryawan('');
  };

  const handleStartEdit = (item: MenuItem) => {
    setEditingItem(item);
    setName(item.name);
    setCategory(item.category);
    setPriceUmum(String(item.priceUmum));
    setPriceKaryawan(String(item.priceKaryawan));
  };

  const handleCancelEdit = () => {
    setEditingItem(null);
    setName('');
    setCategory('Minuman');
    setPriceUmum('');
    setPriceKaryawan('');
  };

  const handleWipeDatabase = () => {
    if (confirmWipe) {
      onClearAllMenu();
      setConfirmWipe(false);
    } else {
      setConfirmWipe(true);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
      {/* Add / Edit Form (4 Cols on xl, stacks below xl) */}
      <div className="rounded-2xl border border-neutral-800 bg-neutral-900/60 p-5 xl:col-span-4 h-fit space-y-4 shadow-xl">
        <div className="border-b border-neutral-850 pb-3 flex items-center justify-between">
          <h3 className="font-display text-sm font-bold text-neutral-100 flex items-center gap-2 uppercase tracking-wide">
            {editingItem ? <Edit2 className="h-4.5 w-4.5 text-amber-500" /> : <Plus className="h-4.5 w-4.5 text-amber-500" />}
            {editingItem ? 'Revisi Menu Cafe' : 'Tambah Menu Baru'}
          </h3>
          {editingItem && (
            <button 
              onClick={handleCancelEdit}
              className="px-2.5 py-1 text-[10px] uppercase font-bold text-neutral-400 hover:text-white bg-neutral-850 hover:bg-neutral-800 rounded-lg transition"
            >
              Batal
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="text-[10px] font-mono uppercase tracking-wider text-neutral-500">
              Nama Menu Makanan / Minuman
            </label>
            <input
              type="text"
              placeholder="misal: Cafe Latte Hot, Banana Split"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-2 w-full rounded-xl border border-neutral-800 bg-neutral-950 p-3 text-xs text-neutral-300 outline-none focus:border-amber-500/50"
              required
            />
          </div>

          <div>
            <label className="text-[10px] font-mono uppercase tracking-wider text-neutral-500">
              Kategori Menu
            </label>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {(['Minuman', 'Makanan'] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`rounded-xl py-2.5 text-xs font-bold transition flex items-center justify-center gap-1.5 border cursor-pointer select-none ${
                    category === cat
                      ? 'bg-amber-500/10 border-amber-500 text-amber-500'
                      : 'bg-neutral-950 border-neutral-800 text-neutral-400 hover:text-neutral-200'
                  }`}
                >
                  {cat === 'Makanan' ? <Utensils className="h-3.5 w-3.5" /> : <Coffee className="h-3.5 w-3.5" />}
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-[10px] font-mono uppercase tracking-wider text-neutral-500">Harga Umum (Rp)</label>
              <input
                type="number"
                placeholder="0"
                value={priceUmum}
                onChange={(e) => setPriceUmum(e.target.value)}
                className="mt-2 w-full rounded-xl border border-neutral-800 bg-neutral-950 p-3 text-xs font-mono text-neutral-300 focus:border-amber-500/50 outline-none"
                required
              />
            </div>

            <div>
              <label className="text-[10px] font-mono uppercase tracking-wider text-neutral-500">Harga Karyawan (Rp)</label>
              <input
                type="number"
                placeholder="0"
                value={priceKaryawan}
                onChange={(e) => setPriceKaryawan(e.target.value)}
                className="mt-2 w-full rounded-xl border border-neutral-800 bg-neutral-950 p-3 text-xs font-mono text-neutral-300 focus:border-amber-500/50 outline-none"
                required
              />
            </div>
          </div>

          <div className="rounded-xl bg-neutral-950/65 border border-neutral-850 p-3.5 space-y-1.5 text-[11px] text-neutral-500 leading-relaxed">
            <span className="font-mono text-[9px] uppercase tracking-wider font-bold text-amber-500 flex items-center gap-1">
              💡 Aturan Pilihan Harga:
            </span>
            <p>
              Sistem kasir POS secara otomatis memilih harga berdasarkan tipe pelanggan (<b>Pelanggan Umum</b> maupun <b>Karyawan</b>) yang melayani di register.
            </p>
          </div>

          <button
            type="submit"
            className="w-full rounded-xl bg-amber-500 py-3.5 text-xs font-bold text-neutral-950 hover:bg-amber-400 font-black transition cursor-pointer text-center uppercase shadow-lg shadow-amber-500/10 active:scale-[98%]"
          >
            {editingItem ? 'SIMPAN REVISI MENU' : 'TAMBAH KE DATABASE'}
          </button>
        </form>

        {/* Danger Area to empty menus */}
        <div className="pt-4 border-t border-neutral-850 space-y-3">
          <div className="rounded-2xl border border-red-500/20 bg-red-500/5 p-4 space-y-3">
            <div className="flex items-center gap-2 text-[10px] font-mono font-bold text-red-500 uppercase tracking-widest leading-none">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>Zona Bahaya</span>
            </div>
            <p className="text-[10.5px] text-neutral-400 leading-relaxed font-semibold">
              Menghapus semua data menu dari database online. Anda bisa menggunakan ini untuk mengosongkan seluruh menu bawaan dan menginput ulang dari awal!
            </p>
            <button
              type="button"
              onClick={handleWipeDatabase}
              className={`w-full py-2.5 rounded-xl text-xs font-black transition duration-200 cursor-pointer ${
                confirmWipe 
                  ? 'bg-red-600 hover:bg-red-500 text-white animate-pulse'
                  : 'bg-red-550/10 hover:bg-red-500/15 text-red-400 border border-red-500/25'
              }`}
            >
              {confirmWipe ? '⚠️ KONFIRMASI: HAPUS SEMUA MENU SEKARANG' : 'KOSONGKAN DATA SEMUA MENU'}
            </button>
            {confirmWipe && (
              <button
                type="button"
                onClick={() => setConfirmWipe(false)}
                className="w-full text-center text-[10px] text-neutral-500 hover:text-neutral-300 font-bold uppercase transition block"
              >
                Batal Hapus
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Menu List Table / Grid (8 Cols) */}
      <div className="lg:col-span-8 overflow-hidden rounded-2xl border border-neutral-800 bg-neutral-900/60 shadow-xl h-fit">
        <div className="flex flex-col gap-4 border-b border-neutral-800 bg-neutral-900/40 p-5 sm:flex-row sm:items-center sm:justify-between">
          <h3 className="font-display text-sm font-bold text-neutral-100 uppercase flex items-center gap-2">
            <Coffee className="h-4.5 w-4.5 text-amber-500" />
            Daftar Menu Aktif Cafe ({filteredMenu.length} Item)
          </h3>
          <div className="relative">
            <input
              type="text"
              placeholder="Cari Menu..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full sm:w-56 rounded-xl border border-neutral-800 bg-neutral-950 py-2 pl-9 pr-4 text-xs text-neutral-300 outline-none focus:border-amber-500/40 font-semibold"
            />
            <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-500" />
          </div>
        </div>

        {filteredMenu.length === 0 ? (
          <div className="py-20 text-center text-neutral-500 space-y-2">
            <Coffee className="h-8 w-8 mx-auto text-neutral-700 stroke-1 animate-pulse" />
            <p className="text-xs font-mono uppercase tracking-widest font-bold">Menu Kosong / Tidak Ditemukan</p>
            <p className="text-[10px] text-neutral-600 font-semibold">Gunakan form di samping kiri untuk menginput menu baru ke sistem.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[11px] border-collapse">
              <thead>
                <tr className="border-b border-neutral-850 bg-neutral-950 font-mono text-[9px] uppercase tracking-wider text-neutral-500">
                  <th className="px-5 py-3">ID</th>
                  <th className="px-5 py-3">Kategori</th>
                  <th className="px-5 py-3">Nama Menu</th>
                  <th className="px-5 py-3 text-right">Harga Umum</th>
                  <th className="px-5 py-3 text-right">Harga Karyawan</th>
                  <th className="px-5 py-3 text-center">Tindakan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-900 font-sans">
                {filteredMenu.map((item) => (
                  <tr key={item.id} className="hover:bg-neutral-850/20 transition-all font-semibold">
                    <td className="px-5 py-3.5 font-mono text-neutral-500 text-[10px]">{item.id}</td>
                    <td className="px-5 py-3.5">
                      <span className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[9px] font-bold border ${
                        item.category === 'Minuman'
                          ? 'bg-blue-500/10 text-blue-400 border-blue-500/20'
                          : 'bg-amber-500/10 text-amber-500 border-amber-500/20'
                      }`}>
                        {item.category === 'Minuman' ? <Coffee className="h-3 w-3" /> : <Utensils className="h-3 w-3" />}
                        {item.category}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 font-bold text-neutral-200 text-xs">{item.name}</td>
                    <td className="px-5 py-3.5 text-right font-mono text-emerald-400">
                      Rp {item.priceUmum.toLocaleString('id-ID')}
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono text-cyan-400">
                      Rp {item.priceKaryawan.toLocaleString('id-ID')}
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center justify-center gap-2">
                        <button
                          onClick={() => handleStartEdit(item)}
                          className="rounded-lg border border-neutral-800 hover:border-amber-500/40 p-1.5 hover:bg-neutral-800 text-neutral-400 hover:text-amber-400 cursor-pointer transition"
                          title="Edit Menu"
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => {
                            if (confirm(`Apakah Anda yakin ingin menghapus menu "${item.name}"?`)) {
                              onDeleteMenuItem(item.id);
                            }
                          }}
                          className="rounded-lg border border-neutral-800 hover:border-red-500/40 p-1.5 hover:bg-neutral-800 text-neutral-400 hover:text-red-400 cursor-pointer transition"
                          title="Hapus Menu"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
