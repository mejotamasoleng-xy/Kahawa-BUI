import { useState, useMemo } from 'react';
import { ShoppingCart, User, Plus, Minus, CreditCard, Banknote, Coffee, Trash2, Send, FileText, CheckCircle, Copy, ExternalLink, Smartphone } from 'lucide-react';
import { MenuItem, CartItem, Transaction, Expense } from '../types';

interface POSProps {
  menu: MenuItem[];
  transactions: Transaction[];
  expenses?: Expense[];
  onCheckout: (tx: Transaction) => void;
  onShowAlert: (title: string, desc: string, type: 'success' | 'warn') => void;
  cashier: string;
}

export default function POS({
  menu,
  transactions,
  expenses = [],
  onCheckout,
  onShowAlert,
  cashier
}: POSProps) {
  const [selectedCategory, setSelectedCategory] = useState<'Semua' | 'Makanan' | 'Minuman'>('Semua');
  const [searchQuery, setSearchQuery] = useState('');
  const [customerType, setCustomerType] = useState<'Umum' | 'Karyawan'>('Umum');
  const [customerName, setCustomerName] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<'Penjualan' | 'Penjualan TF/QRIS'>('Penjualan');
  const [cashReceived, setCashReceived] = useState('');

  // Shift report states
  const [showShiftModal, setShowShiftModal] = useState(false);
  const [openingCash, setOpeningCash] = useState('250000');
  const [actualDrawerCash, setActualDrawerCash] = useState('');
  const [shiftNotes, setShiftNotes] = useState('');
  const [ownerPhone, setOwnerPhone] = useState(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('kb_owner_wa_phone') || '';
    }
    return '';
  });

  const [waMode, setWaMode] = useState<'manual' | 'callmebot' | 'rapidapi'>(() => {
    if (typeof window !== 'undefined') {
      return (localStorage.getItem('kb_wa_send_mode') as 'manual' | 'callmebot' | 'rapidapi') || 'manual';
    }
    return 'manual';
  });

  const [callmebotApikey, setCallmebotApikey] = useState(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('kb_callmebot_apikey') || '';
    }
    return '';
  });

  const [rapidapiUrl, setRapidapiUrl] = useState(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('kb_rapidapi_url') || '';
    }
    return '';
  });

  const [rapidapiKey, setRapidapiKey] = useState(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('kb_rapidapi_key') || '';
    }
    return '';
  });

  const [rapidapiHost, setRapidapiHost] = useState(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('kb_rapidapi_host') || '';
    }
    return '';
  });

  const [rapidapiMethod, setRapidapiMethod] = useState<'POST' | 'GET'>(() => {
    if (typeof window !== 'undefined') {
      return (localStorage.getItem('kb_rapidapi_method') as 'POST' | 'GET') || 'POST';
    }
    return 'POST';
  });

  const [rapidapiPhoneKey, setRapidapiPhoneKey] = useState(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('kb_rapidapi_phone_key') || 'phone';
    }
    return 'phone';
  });

  const [rapidapiMsgKey, setRapidapiMsgKey] = useState(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('kb_rapidapi_msg_key') || 'message';
    }
    return 'message';
  });

  const [isWaSending, setIsWaSending] = useState(false);
  const [waSendError, setWaSendError] = useState<string | null>(null);

  const cleanPhone = (phone: string) => {
    let cleaned = phone.replace(/\D/g, ''); // strip non-digits
    if (cleaned.startsWith('0')) {
      cleaned = '62' + cleaned.substring(1);
    }
    return cleaned;
  };

  const handleAutoSendWhatsApp = async () => {
    if (!ownerPhone.trim()) {
      onShowAlert("No HP Kosong", "Silakan masukkan nomor WhatsApp penerima/owner terlebih dahulu.", "warn");
      return;
    }
    if (waMode === 'callmebot' && !callmebotApikey.trim()) {
      onShowAlert("API Key Kosong", "Silakan masukkan API Key CallMeBot Anda.", "warn");
      return;
    }
    if (waMode === 'rapidapi') {
      if (!rapidapiUrl.trim()) {
        onShowAlert("Endpoint URL Kosong", "Silakan masukkan RapidAPI Endpoint URL Anda.", "warn");
        return;
      }
      if (!rapidapiKey.trim()) {
        onShowAlert("API Key Kosong", "Silakan masukkan RapidAPI Key Anda.", "warn");
        return;
      }
    }

    setIsWaSending(true);
    setWaSendError(null);

    try {
      const cleaned = cleanPhone(ownerPhone);
      const text = generateWAWhatsAppReport();

      if (waMode === 'callmebot') {
        const apikey = callmebotApikey.trim();
        // Encode space and characters properly for CallMeBot query
        const apiUrl = `https://api.callmebot.com/whatsapp.php?phone=${cleaned}&text=${encodeURIComponent(text)}&apikey=${apikey}`;

        // CallMeBot is sometimes restricted by CORS in standard mode, so fetch with "no-cors" triggers it properly
        await fetch(apiUrl, {
          method: 'GET',
          mode: 'no-cors'
        });

        onShowAlert("Terkirim!", "Laporan shift sedang dikirim otomatis ke WhatsApp Owner via CallMeBot!", "success");
        setShowShiftModal(false);
      } else if (waMode === 'rapidapi') {
        const headers: Record<string, string> = {
          'X-RapidAPI-Key': rapidapiKey.trim(),
          'Content-Type': 'application/json'
        };
        if (rapidapiHost.trim()) {
          headers['X-RapidAPI-Host'] = rapidapiHost.trim();
        }

        let response;
        if (rapidapiMethod === 'POST') {
          const body: Record<string, any> = {};
          body[rapidapiPhoneKey.trim() || 'phone'] = cleaned;
          body[rapidapiMsgKey.trim() || 'message'] = text;

          response = await fetch(rapidapiUrl.trim(), {
            method: 'POST',
            headers,
            body: JSON.stringify(body)
          });
        } else {
          const urlObj = new URL(rapidapiUrl.trim());
          urlObj.searchParams.set(rapidapiPhoneKey.trim() || 'phone', cleaned);
          urlObj.searchParams.set(rapidapiMsgKey.trim() || 'message', text);

          response = await fetch(urlObj.toString(), {
            method: 'GET',
            headers
          });
        }

        if (!response.ok) {
          const errText = await response.text();
          throw new Error(`RapidAPI error (Status ${response.status}): ${errText || 'Unknown response'}`);
        }

        onShowAlert("Terkirim!", "Laporan shift berhasil dikirim otomatis melalui RapidAPI!", "success");
        setShowShiftModal(false);
      }
    } catch (err: any) {
      console.error("WhatsApp Auto Send Error", err);
      setWaSendError(err.message || "Gagal menghubungi server pengirim WhatsApp");
      onShowAlert("Gagal Kirim", `Pengiriman otomatis gagal: ${err.message || "Gagal menghubungi server API"}`, "warn");
    } finally {
      setIsWaSending(false);
    }
  };

  // Today's shift summary calculation
  const shiftSummary = useMemo(() => {
    const localNow = new Date();
    const targetYMD = `${localNow.getFullYear()}-${String(localNow.getMonth() + 1).padStart(2, '0')}-${String(localNow.getDate()).padStart(2, '0')}`;

    const todayTxs = (transactions || []).filter(t => {
      if (!t.timestamp) return false;
      return t.timestamp.startsWith(targetYMD);
    });

    const todayExps = (expenses || []).filter(e => {
      if (!e.timestamp) return false;
      return e.timestamp.startsWith(targetYMD);
    });

    let totalSalesCash = 0;
    let totalSalesTF = 0;
    let totalDebtPaymentsCash = 0;
    let totalDebtPaymentsTF = 0;
    let totalNewDebts = 0;

    todayTxs.forEach(t => {
      const pm = t.paymentMethod ? t.paymentMethod.toLowerCase() : '';
      const received = t.paymentReceived || 0;
      const total = t.totalBill || 0;
      const outstanding = t.debt || 0;

      if (pm.includes('hutang') || pm.includes('bon')) {
        if (pm.includes('tf') || pm.includes('qris')) {
          totalDebtPaymentsTF += received;
        } else {
          totalDebtPaymentsCash += received;
        }
      } else {
        if (pm.includes('tf') || pm.includes('qris')) {
          totalSalesTF += (total - outstanding);
        } else {
          // Tambahkan semua uang cash yang diterima dari penjualan
          totalSalesCash += received;
        }
        totalNewDebts += outstanding;
      }
    });

    let totalExpensesDrawer = 0;
    todayExps.forEach(e => {
      if (e.paymentSource === 'Laci Kasir') {
        totalExpensesDrawer += e.amount || 0;
      }
    });

    return {
      todayTxsCount: todayTxs.length,
      todayExpsCount: todayExps.length,
      totalSalesCash,
      totalSalesTF,
      totalDebtPaymentsCash,
      totalDebtPaymentsTF,
      totalNewDebts,
      totalExpensesDrawer
    };
  }, [transactions, expenses]);

  const shiftCalculation = useMemo(() => {
    const openingNum = Number(openingCash) || 0;
    const actualNum = Number(actualDrawerCash) || 0;
    
    // Uang yang wajib disetor kasir = Penjualan (Cash) + Pembayaran hutang (Cash) - Pengeluaran (Laci)
    const requiredDepositCash = shiftSummary.totalSalesCash + shiftSummary.totalDebtPaymentsCash - shiftSummary.totalExpensesDrawer;
    
    // Estimasi kas di laci = modal kas awal + wajib disetor
    const expectedDrawerCash = openingNum + requiredDepositCash;
    
    // Selisih = Uang Fisik Di Laci - Estimasi kas di laci
    const variance = actualNum - expectedDrawerCash;

    return {
      requiredDepositCash,
      expectedDrawerCash,
      variance
    };
  }, [openingCash, actualDrawerCash, shiftSummary]);

  const generateWAWhatsAppReport = () => {
    const localNow = new Date();
    const dateStr = localNow.toLocaleDateString('id-ID', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
    const { requiredDepositCash, expectedDrawerCash, variance } = shiftCalculation;
    const varianceSymbol = variance === 0 ? "PAS" : variance > 0 ? "LEBIH 🟢" : "KURANG 🔴";
    
    return `*LAPORAN SHIFT KAHAWA BUI* ☕☠️
-----------------------------------
📅 Tanggal : ${dateStr}
👤 Kasir   : @${cashier}
⏱️ Waktu   : ${localNow.toLocaleTimeString('id-ID')}

💰 *RINGKASAN OMSET & TRANSAKSI*
• Total Transaksi : ${shiftSummary.todayTxsCount} Nota Pelanggan
• Tunai Tanpa Bon (Cash)  : Rp ${shiftSummary.totalSalesCash.toLocaleString('id-ID')}
• Omset Non-Tunai (QRIS)  : Rp ${shiftSummary.totalSalesTF.toLocaleString('id-ID')}
• Bon Baru Terbit (Piutang): Rp ${shiftSummary.totalNewDebts.toLocaleString('id-ID')}

💸 *JURNAL ALIRAN DANA KASIR*
• Kas Awal Laci           : Rp ${(Number(openingCash) || 0).toLocaleString('id-ID')}
• Pelunasan Bon (Tunai)   : Rp ${shiftSummary.totalDebtPaymentsCash.toLocaleString('id-ID')}
• Pelunasan Bon (QRIS)    : Rp ${shiftSummary.totalDebtPaymentsTF.toLocaleString('id-ID')}
• Pengeluaran Drawer Laci : Rp ${shiftSummary.totalExpensesDrawer.toLocaleString('id-ID')}

📊 *REKONSILIASI KAS LACI*
• Uang Wajib Setor Tunai : Rp ${requiredDepositCash.toLocaleString('id-ID')}
• Estimasi Kas Akhir Laci: Rp ${expectedDrawerCash.toLocaleString('id-ID')}
• Uang Fisik Di Laci     : Rp ${(Number(actualDrawerCash) || 0).toLocaleString('id-ID')}
• *STATUS SELISIH LACI*  : Rp ${variance.toLocaleString('id-ID')} (${varianceSymbol})

📝 *CATATAN / HANDOVER OPERATOR:*
"${shiftNotes.trim() || 'Semua aman terkendali.'}"

-----------------------------------
_Laporan Shift digenerate otomatis lewat Aplikasi POS Kahawa Bui Live_`;
  };

  // Extract unique customer names from transaction history (excluding 'Umum'), newest first
  const existingNames = useMemo(() => {
    if (!transactions) return [];
    
    const namesSet = new Set<string>();
    const orderedNames: string[] = [];
    
    // Process from most recent transaction to oldest
    const reversedTxs = [...transactions].reverse();
    reversedTxs.forEach(t => {
      const name = t.customerName?.trim();
      if (name && name.toLowerCase() !== 'umum') {
        const lowerName = name.toLowerCase();
        if (!namesSet.has(lowerName)) {
          namesSet.add(lowerName);
          orderedNames.push(name); // preserve the casing of the latest transaction
        }
      }
    });
    
    return orderedNames;
  }, [transactions]);

  // Suggestions based on customer input search
  const suggestions = useMemo(() => {
    const query = customerName.trim().toLowerCase();
    
    if (!query) {
      // Suggest up to 5 recently transacted unique customers
      return existingNames.slice(0, 5);
    }
    
    // Search filter
    return existingNames
      .filter(name => name.toLowerCase().includes(query))
      .slice(0, 5);
  }, [customerName, existingNames]);

  // Cart Local state
  const [cart, setCart] = useState<CartItem[]>([]);

  // Filtering products
  const filteredProducts = useMemo(() => {
    return menu.filter(item => {
      const matchCat = selectedCategory === 'Semua' || item.category === selectedCategory;
      const matchSearch = item.name.toLowerCase().includes(searchQuery.toLowerCase());
      return matchCat && matchSearch;
    });
  }, [menu, selectedCategory, searchQuery]);

  // Compute Cart Prices
  const cartCalculation = useMemo(() => {
    let totalBill = 0;
    cart.forEach(item => {
      const activeUnitCost = customerType === 'Karyawan' ? item.priceKaryawan : item.priceUmum;
      totalBill += activeUnitCost * item.qty;
    });

    // Nominal 0 / kosong berarti HUTANG (bon sepenuhnya)
    const receivedNum = Number(cashReceived) || 0;
    const change = Math.max(0, receivedNum - totalBill);
    const calculatedDebt = Math.max(0, totalBill - receivedNum);

    return { totalBill, change, calculatedDebt };
  }, [cart, customerType, cashReceived]);

  const addToCart = (product: MenuItem) => {
    setCart(prev => {
      const existing = prev.find(item => item.menuItemId === product.id);
      if (existing) {
        return prev.map(item => 
          item.menuItemId === product.id ? { ...item, qty: item.qty + 1 } : item
        );
      } else {
        return [
          ...prev,
          {
            menuItemId: product.id,
            name: product.name,
            priceUmum: product.priceUmum,
            priceKaryawan: product.priceKaryawan,
            qty: 1
          }
        ];
      }
    });
  };

  const updateQty = (id: string, dir: number) => {
    setCart(prev => {
      return prev.map(item => {
        if (item.menuItemId === id) {
          const newQty = item.qty + dir;
          return newQty <= 0 ? null : { ...item, qty: newQty };
        }
        return item;
      }).filter((x): x is CartItem => x !== null);
    });
  };

  const handleCheckout = () => {
    if (cart.length === 0) {
      onShowAlert("Gagal Simpan", "Keranjang belanja kosong!", "warn");
      return;
    }

    const { totalBill, calculatedDebt } = cartCalculation;
    const clientNameClean = customerName.trim();

    // Check if debtor accounts has unpaid portion but client name missing
    if (calculatedDebt > 0 && !clientNameClean) {
      onShowAlert(
        "Verifikasi Gagal", 
        "Nama Pelanggan wajib dicantumkan jika ada sisa Bon/Piutang!", 
        "warn"
      );
      return;
    }

    const compiledItemsString = cart
      .map(item => `${item.name} x${item.qty}`)
      .join(', ');

    const receivedNum = Number(cashReceived) || 0;
    const newTx: Transaction = {
      id: 'KB-' + Date.now().toString().slice(-6),
      timestamp: new Date().toISOString(),
      customerName: clientNameClean || 'Umum',
      totalBill,
      paymentReceived: receivedNum,
      debt: calculatedDebt,
      paymentMethod,
      items: compiledItemsString,
      cashier
    };

    onCheckout(newTx);
    setCart([]);
    setCustomerName('');
    setCashReceived('');
    onShowAlert("Transaksi Berhasil", "Invoice kasir dicatat dan jurnal direkonsiliasi.", "success");
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Products list Area (8 Cols) */}
      <div className="lg:col-span-8 space-y-5">
        {/* Sorting and Search tools */}
        <div className="flex flex-col gap-4 rounded-3xl border border-neutral-800 bg-neutral-900/40 p-5 sm:flex-row sm:items-center sm:justify-between backdrop-blur-md shadow-lg">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex gap-1 bg-neutral-950 p-1 rounded-2xl border border-neutral-850">
              {(['Semua', 'Makanan', 'Minuman'] as const).map(cat => (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`rounded-xl px-4 py-2 text-xs font-bold cursor-pointer transition-all duration-300 ${
                    selectedCategory === cat 
                      ? 'bg-amber-500 text-neutral-950 shadow-[0_0_15px_rgba(232,160,69,0.2)]' 
                      : 'text-neutral-400 hover:text-neutral-200'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setShowShiftModal(true)}
              className="flex items-center gap-2 rounded-2xl border border-emerald-500/20 bg-emerald-500/10 px-4 py-2.5 text-xs font-black text-emerald-400 hover:bg-emerald-500/15 cursor-pointer shadow-md transition active:scale-[97%]"
            >
              <Send className="h-3.5 w-3.5" />
              <span>LAPORAN SHIFT (WA)</span>
            </button>
          </div>

          <input
            type="text"
            placeholder="Cari Menu Makanan/Minuman..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full sm:w-64 rounded-2xl border border-neutral-800 bg-neutral-950 px-4 py-2.5 text-xs text-neutral-300 outline-none focus:border-amber-500/50"
          />
        </div>

        {/* Dynamic products Grid */}
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 select-none">
          {filteredProducts.map(product => {
            const displayCost = customerType === 'Karyawan' ? product.priceKaryawan : product.priceUmum;
            return (
              <div
                key={product.id}
                onClick={() => addToCart(product)}
                className="group flex flex-col justify-between rounded-3xl border border-neutral-800 bg-neutral-900/40 p-5 hover:border-amber-500/50 hover:bg-neutral-900/60 hover:shadow-[0_0_20px_rgba(232,160,69,0.06)] cursor-pointer active:scale-[0.97] transition-all duration-300 min-h-[160px]"
              >
                <div>
                  <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-neutral-950 text-amber-500 group-hover:bg-amber-500 group-hover:text-neutral-950 group-hover:shadow-[0_0_12px_rgba(232,160,69,0.2)] transition-all duration-300">
                    <Coffee className="h-4.5 w-4.5" />
                  </div>
                  <h3 className="mt-4 text-xs font-bold text-neutral-200 leading-snug group-hover:text-white transition">
                    {product.name}
                  </h3>
                </div>

                <div className="mt-4 pt-3 border-t border-neutral-850/60">
                  <div className="font-mono text-xs font-black text-amber-500">
                    Rp {displayCost.toLocaleString('id-ID')}
                  </div>
                  <span className="font-mono text-[8px] text-neutral-500 tracking-[0.1em] font-bold uppercase block mt-1">
                    Harga {customerType}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Shopping register Cart Area (4 Cols) */}
      <div className="rounded-3xl border border-neutral-800 bg-neutral-900/40 p-6 lg:col-span-4 h-fit space-y-6 shadow-xl backdrop-blur-md">
        <div className="flex items-center justify-between border-b border-neutral-850 pb-4">
          <h3 className="font-display text-sm font-bold text-neutral-100 flex items-center gap-2.5 uppercase tracking-wider">
            <span className="w-8 h-8 rounded-xl bg-amber-500/10 flex items-center justify-center text-amber-500 shadow-[0_0_12px_rgba(232,160,69,0.12)]">
              <ShoppingCart className="h-4 w-4" />
            </span>
            Keranjang POS
          </h3>
          <button 
            onClick={() => setCart([])}
            className="flex h-8 w-8 items-center justify-center rounded-xl border border-neutral-800 hover:border-red-500/50 text-neutral-500 hover:text-red-500 transition cursor-pointer"
            title="Kosongkan Keranjang"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>

        {/* Pricing Category Select */}
        <div className="grid grid-cols-2 gap-1.5 bg-neutral-950 p-1 rounded-2xl border border-neutral-850">
          <button
            onClick={() => setCustomerType('Umum')}
            className={`rounded-xl py-2 text-[10px] uppercase font-bold tracking-widest cursor-pointer transition-all duration-300 ${
              customerType === 'Umum' ? 'bg-amber-500 text-neutral-950 shadow-[0_0_12px_rgba(232,160,69,0.15)]' : 'text-neutral-500 hover:text-neutral-400'
            }`}
          >
            Pelanggan Umum
          </button>
          <button
            onClick={() => setCustomerType('Karyawan')}
            className={`rounded-xl py-2 text-[10px] uppercase font-bold tracking-widest cursor-pointer transition-all duration-300 ${
              customerType === 'Karyawan' ? 'bg-amber-500 text-neutral-950 shadow-[0_0_12px_rgba(232,160,69,0.15)]' : 'text-neutral-500 hover:text-neutral-400'
            }`}
          >
            Karyawan Cafe
          </button>
        </div>

        {/* Customer Input with Auto Suggestion */}
        <div className="relative">
          <label className="text-[10px] font-mono font-bold uppercase tracking-widest text-neutral-400 flex items-center gap-1.5 leading-none">
            <User className="h-3 w-3 text-neutral-500" />
            Nama Pelanggan / Debitur
          </label>
          <div className="relative mt-2.5">
            <input
              type="text"
              placeholder="Cari atau ketik nama (Opsional)"
              value={customerName}
              onChange={(e) => {
                setCustomerName(e.target.value);
                setShowSuggestions(true);
              }}
              onFocus={() => setShowSuggestions(true)}
              onBlur={() => {
                // Dimatikan setelah delay kecil agar click pada item dropdown sempat terdaftar
                setTimeout(() => setShowSuggestions(false), 200);
              }}
              className="w-full rounded-2xl border border-neutral-800 bg-neutral-950 p-3.5 pr-10 text-xs text-neutral-300 outline-none focus:border-amber-500/50"
            />
            {customerName && (
              <button
                type="button"
                onClick={() => setCustomerName('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center justify-center rounded-lg h-6 w-6 text-neutral-500 hover:text-white hover:bg-neutral-900 transition cursor-pointer"
                title="Hapus Nama"
              >
                ✕
              </button>
            )}
          </div>

          {/* Autocomplete Dropdown */}
          {showSuggestions && suggestions.length > 0 && (
            <div className="absolute left-0 right-0 z-50 mt-1.5 max-h-48 overflow-y-auto rounded-2xl border border-neutral-850 bg-neutral-950 p-1.5 shadow-2xl space-y-0.5 select-none animate-in fade-in slide-in-from-top-1 duration-150">
              <div className="px-2.5 py-1.5 text-[8px] font-mono font-bold text-neutral-500 uppercase tracking-widest border-b border-neutral-900/50 mb-1">
                {customerName ? 'Hasil Pencarian Pelanggan' : 'Pelanggan Terakhir (Pilih)'}
              </div>
              {suggestions.map((name, index) => (
                <button
                  key={index}
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault(); // Mencegah keyboard memicu blur sebelum klik didaftarkan
                    setCustomerName(name);
                    setShowSuggestions(false);
                  }}
                  className="flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-xs font-bold text-neutral-300 hover:bg-amber-500/10 hover:text-amber-400 transition"
                >
                  <span className="truncate pr-2">{name}</span>
                  <span className="text-[9px] font-mono font-semibold text-neutral-500 flex-shrink-0">
                    Pilih
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Cart Listing Items */}
        <div className="max-h-48 overflow-y-auto space-y-3 pr-1">
          {cart.length === 0 ? (
            <div className="text-center py-8 font-mono text-xs text-neutral-600 uppercase tracking-widest">Keranjang masih kosong</div>
          ) : (
            cart.map(item => {
              const activePrice = customerType === 'Karyawan' ? item.priceKaryawan : item.priceUmum;
              return (
                <div key={item.menuItemId} className="flex items-center justify-between rounded-2xl bg-neutral-950/40 p-3.5 border border-neutral-850/60">
                  <div>
                    <h4 className="text-xs font-bold text-neutral-200">{item.name}</h4>
                    <span className="font-mono text-[9px] text-neutral-500 mt-1 block">
                      Harga Unit: Rp {activePrice.toLocaleString('id-ID')}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button 
                      onClick={() => updateQty(item.menuItemId, -1)}
                      className="rounded-lg bg-neutral-800 p-1.5 hover:bg-neutral-700 text-neutral-300 cursor-pointer"
                    >
                      <Minus className="h-2.5 w-2.5" />
                    </button>
                    <span className="font-mono text-xs text-neutral-250 font-bold w-4 text-center">{item.qty}</span>
                    <button 
                      onClick={() => updateQty(item.menuItemId, 1)}
                      className="rounded-lg bg-neutral-800 p-1.5 hover:bg-neutral-700 text-neutral-300 cursor-pointer"
                    >
                      <Plus className="h-2.5 w-2.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Settlement Payment Form details */}
        <div className="border-t border-neutral-850 pt-5 space-y-4">
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-neutral-400">
            <span>Subtotal Tagihan</span>
            <span className="font-mono text-sm font-black text-amber-500">Rp {cartCalculation.totalBill.toLocaleString('id-ID')}</span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => setPaymentMethod('Penjualan')}
              className={`flex items-center justify-center gap-1.5 rounded-2xl border py-3 text-xs font-bold cursor-pointer transition-all duration-300 ${
                paymentMethod === 'Penjualan' 
                  ? 'border-amber-500 bg-amber-500/10 text-amber-500 shadow-[0_0_12px_rgba(232,160,69,0.1)]' 
                  : 'border-neutral-800 text-neutral-450 hover:text-white'
              }`}
            >
              <Banknote className="h-4 w-4" />
              Tunai
            </button>
            <button
              onClick={() => setPaymentMethod('Penjualan/TF-QRIS' as any)} // TF QRIS method mapping
              className={`flex items-center justify-center gap-1.5 rounded-2xl border py-3 text-xs font-bold cursor-pointer transition-all duration-300 ${
                (paymentMethod as any) === 'Penjualan/TF-QRIS' 
                  ? 'border-amber-500 bg-amber-500/10 text-amber-500 shadow-[0_0_12px_rgba(232,160,69,0.1)]' 
                  : 'border-neutral-800 text-neutral-450 hover:text-white'
              }`}
            >
              <CreditCard className="h-4 w-4" />
              QRIS / Bank
            </button>
          </div>

          <div>
            <div className="flex justify-between items-center">
              <label className="text-[10px] font-mono font-bold uppercase tracking-widest text-neutral-400">Nominal Uang Cash Diterima</label>
              {cartCalculation.totalBill > 0 && (
                <button
                  type="button"
                  onClick={() => setCashReceived(cartCalculation.totalBill.toString())}
                  className="text-[10px] font-mono bg-amber-500/10 hover:bg-amber-500/20 text-amber-500 px-3 py-1 rounded-xl border border-amber-500/20 transition cursor-pointer select-none font-bold"
                >
                  💵 Uang Pas (Rp {cartCalculation.totalBill.toLocaleString('id-ID')})
                </button>
              )}
            </div>
            <input
              type="number"
              placeholder="0 atau Kosong = HUTANG (BON)"
              value={cashReceived}
              onChange={(e) => setCashReceived(e.target.value)}
              className="mt-2.5 w-full rounded-2xl border border-neutral-800 bg-neutral-950 p-3.5 text-xs text-neutral-350 outline-none focus:border-amber-500/50 font-mono"
            />
          </div>

          {/* Change & Outstanding limits reports */}
          <div className="rounded-2xl bg-neutral-950/40 p-4 border border-neutral-850 space-y-2.5">
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="text-neutral-500 uppercase font-mono text-[9px] tracking-wider">Uang Kembalian</span>
              <span className="font-mono text-emerald-500 font-black">Rp {cartCalculation.change.toLocaleString('id-ID')}</span>
            </div>
            
            {cartCalculation.calculatedDebt > 0 && (
              <div className="flex items-center justify-between text-xs font-bold border-t border-neutral-850 pt-2.5">
                <span className="text-rose-500 uppercase font-mono text-[9px] tracking-widest">Unpaid Bon Otomatis</span>
                <span className="font-mono text-rose-500 font-extrabold pb-0.5">Rp {cartCalculation.calculatedDebt.toLocaleString('id-ID')}</span>
              </div>
            )}
          </div>

          <button
            onClick={handleCheckout}
            disabled={cart.length === 0}
            className="w-full rounded-2xl bg-amber-500 py-4 text-xs font-bold text-neutral-950 hover:bg-amber-400 disabled:opacity-30 disabled:pointer-events-none transition cursor-pointer text-center uppercase tracking-wider font-display shadow-[0_0_20px_rgba(232,160,69,0.15)] hover:shadow-[0_0_20px_rgba(232,160,69,0.3)] duration-300"
          >
            CETAK STRUK &amp; SIMPAN
          </button>
        </div>
      </div>

      {/* POPUP MODAL: KIRIM LAPORAN SHIFT */}
      {showShiftModal && (
        <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-neutral-950/90 p-4 backdrop-blur-md overflow-y-auto">
          <div className="w-full max-w-2xl rounded-3xl border border-neutral-800 bg-neutral-900 p-6 md:p-8 shadow-2xl space-y-6 max-h-[90vh] overflow-y-auto relative animate-fadeIn select-text">
            <button
              onClick={() => setShowShiftModal(false)}
              className="absolute top-5 right-5 text-neutral-400 hover:text-white rounded-xl h-9 w-9 border border-neutral-800 flex items-center justify-center cursor-pointer transition active:scale-[0.93]"
            >
              ✕
            </button>

            {/* Header */}
            <div className="flex items-center gap-3 border-b border-neutral-850 pb-4">
              <span className="w-10 h-10 rounded-xl bg-emerald-500/15 flex items-center justify-center text-emerald-400 shadow-[0_0_12px_rgba(16,185,129,0.12)] shrink-0">
                <FileText className="h-5 w-5" />
              </span>
              <div>
                <h3 className="font-display text-sm font-black uppercase tracking-wider text-neutral-100">
                  📋 Log &amp; Rekonsiliasi Laporan Shift
                </h3>
                <p className="text-[10px] text-neutral-500 font-medium">
                  Rangkum kas harian, cek selisih laci kasir, dan format otomatis pesan untuk dikirim via WhatsApp.
                </p>
              </div>
            </div>

            {/* Form Inputs & Auto Calculations */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pb-2">
              <div className="space-y-4">
                <div>
                  <label className="block text-[10px] uppercase font-bold tracking-wider text-neutral-400 mb-2">
                    1. Modal Kas Awal Laci (Rp)
                  </label>
                  <input
                    type="number"
                    value={openingCash}
                    onChange={(e) => setOpeningCash(e.target.value)}
                    placeholder="250000"
                    className="w-full rounded-2xl bg-neutral-950 border border-neutral-800 px-4 py-3 text-xs text-white font-mono focus:border-emerald-500/30 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[10px] uppercase font-bold tracking-wider text-neutral-400 mb-2">
                    2. Hitungan Uang Fisik Di Laci (Rp)
                  </label>
                  <input
                    type="number"
                    value={actualDrawerCash}
                    onChange={(e) => setActualDrawerCash(e.target.value)}
                    placeholder="Berapa uang tunai di laci sekarang?"
                    className="w-full rounded-2xl bg-neutral-950 border border-neutral-800 px-4 py-3 text-xs text-white font-mono focus:border-emerald-500/30 outline-none"
                    required
                  />
                </div>

                <div>
                  <label className="block text-[10px] uppercase font-bold tracking-wider text-neutral-400 mb-2">
                    3. Catatan / Handover Kasir
                  </label>
                  <textarea
                    rows={3}
                    value={shiftNotes}
                    onChange={(e) => setShiftNotes(e.target.value)}
                    placeholder="misal: Gas tabung sisa 1, uang kembalian receh sisa dikit..."
                    className="w-full rounded-2xl bg-neutral-950 border border-neutral-800 p-4 text-xs text-neutral-300 focus:border-emerald-500/30 outline-none resize-none leading-relaxed"
                  />
                </div>

                <div>
                  <label className="block text-[10px] uppercase font-bold tracking-wider text-neutral-400 mb-2">
                    4. No WhatsApp Penerima / Owner
                  </label>
                  <input
                    type="text"
                    value={ownerPhone}
                    onChange={(e) => {
                      const val = e.target.value;
                      setOwnerPhone(val);
                      localStorage.setItem('kb_owner_wa_phone', val);
                    }}
                    placeholder="Contoh: 08123456789 atau 628123456789"
                    className="w-full rounded-2xl bg-neutral-950 border border-neutral-800 px-4 py-3 text-xs text-white focus:border-emerald-500/30 outline-none font-mono"
                  />
                  <p className="text-[9px] text-neutral-500 mt-1 select-none leading-relaxed">
                    💡 Simpan sekali, nomor ini akan diingat oleh aplikasi untuk pengiriman cepat.
                  </p>
                </div>

                <div>
                  <label className="block text-[10px] uppercase font-bold tracking-wider text-neutral-400 mb-2">
                    5. Metode Pengiriman Laporan
                  </label>
                  <div className="grid grid-cols-3 gap-1.5 mt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setWaMode('manual');
                        localStorage.setItem('kb_wa_send_mode', 'manual');
                      }}
                      className={`rounded-2xl py-2.5 px-2 text-[10px] font-bold transition flex flex-col items-center justify-center gap-1 border cursor-pointer select-none ${
                        waMode === 'manual'
                          ? 'bg-amber-500/10 border-amber-500 text-amber-500 font-extrabold'
                          : 'bg-neutral-950 border-neutral-800 text-neutral-400 hover:text-neutral-200'
                      }`}
                    >
                      <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                      <span>Manual (WA)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setWaMode('rapidapi');
                        localStorage.setItem('kb_wa_send_mode', 'rapidapi');
                      }}
                      className={`rounded-2xl py-2.5 px-2 text-[10px] font-bold transition flex flex-col items-center justify-center gap-1 border cursor-pointer select-none ${
                        waMode === 'rapidapi'
                          ? 'bg-emerald-500/10 border-emerald-500 text-emerald-400 font-extrabold'
                          : 'bg-neutral-950 border-neutral-800 text-neutral-400 hover:text-neutral-200'
                      }`}
                    >
                      <Smartphone className="h-3.5 w-3.5 shrink-0" />
                      <span>RapidAPI.com</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setWaMode('callmebot');
                        localStorage.setItem('kb_wa_send_mode', 'callmebot');
                      }}
                      className={`rounded-2xl py-2.5 px-2 text-[10px] font-bold transition flex flex-col items-center justify-center gap-1 border cursor-pointer select-none ${
                        waMode === 'callmebot'
                          ? 'bg-blue-500/10 border-blue-500 text-blue-400 font-semibold'
                          : 'bg-neutral-950 border-neutral-800 text-neutral-400 hover:text-neutral-200'
                      }`}
                    >
                      <Smartphone className="h-3.5 w-3.5 shrink-0" />
                      <span>CallMeBot</span>
                    </button>
                  </div>
                </div>

                {waMode === 'rapidapi' && (
                  <div className="rounded-2xl border border-emerald-500/15 bg-emerald-500/5 p-4 space-y-3 animate-fadeIn">
                    <span className="font-mono text-[9px] uppercase tracking-wider font-extrabold text-emerald-400 block border-b border-emerald-500/10 pb-1.5">
                      ⚙️ KONFIGURASI INTEGRASI RAPIDAPI WA SENDER:
                    </span>

                    <div className="space-y-2.5">
                      <div>
                        <label className="block text-[9px] uppercase font-bold tracking-wider text-neutral-400 mb-1">
                          RapidAPI Endpoint URL *
                        </label>
                        <input
                          type="text"
                          value={rapidapiUrl}
                          onChange={(e) => {
                            const val = e.target.value;
                            setRapidapiUrl(val);
                            localStorage.setItem('kb_rapidapi_url', val);
                          }}
                          placeholder="e.g. https://whatsapp-sender1.p.rapidapi.com/send"
                          className="w-full rounded-xl bg-neutral-950 border border-neutral-800 px-3 py-2 text-xs text-white focus:border-emerald-500/30 outline-none"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[9px] uppercase font-bold tracking-wider text-neutral-400 mb-1">
                            X-RapidAPI-Key *
                          </label>
                          <input
                            type="password"
                            value={rapidapiKey}
                            onChange={(e) => {
                              const val = e.target.value;
                              setRapidapiKey(val);
                              localStorage.setItem('kb_rapidapi_key', val);
                            }}
                            placeholder="X-RapidAPI-Key Anda"
                            className="w-full rounded-xl bg-neutral-950 border border-neutral-800 px-3 py-2 text-xs text-white focus:border-emerald-500/30 outline-none font-mono"
                          />
                        </div>
                        <div>
                          <label className="block text-[9px] uppercase font-bold tracking-wider text-neutral-400 mb-1">
                            X-RapidAPI-Host
                          </label>
                          <input
                            type="text"
                            value={rapidapiHost}
                            onChange={(e) => {
                              const val = e.target.value;
                              setRapidapiHost(val);
                              localStorage.setItem('kb_rapidapi_host', val);
                            }}
                            placeholder="e.g. whatsapp-sender1.p.rapidapi.com"
                            className="w-full rounded-xl bg-neutral-950 border border-neutral-800 px-3 py-2 text-xs text-white focus:border-emerald-500/30 outline-none font-mono"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-2 border-t border-neutral-800/50 pt-2">
                        <div>
                          <label className="block text-[8px] uppercase font-bold tracking-wider text-neutral-400 mb-1">
                            Method
                          </label>
                          <select
                            value={rapidapiMethod}
                            onChange={(e) => {
                              const val = e.target.value as 'POST' | 'GET';
                              setRapidapiMethod(val);
                              localStorage.setItem('kb_rapidapi_method', val);
                            }}
                            className="w-full rounded-xl bg-neutral-950 border border-neutral-800 px-2 py-1.5 text-xs text-white focus:border-emerald-500/30 outline-none"
                          >
                            <option value="POST">POST</option>
                            <option value="GET">GET</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-[8px] uppercase font-bold tracking-wider text-neutral-400 mb-1">
                            Phone Key
                          </label>
                          <input
                            type="text"
                            value={rapidapiPhoneKey}
                            onChange={(e) => {
                              const val = e.target.value;
                              setRapidapiPhoneKey(val);
                              localStorage.setItem('kb_rapidapi_phone_key', val);
                            }}
                            placeholder="phone / to"
                            className="w-full rounded-xl bg-neutral-950 border border-neutral-800 px-2.5 py-1.5 text-xs text-white focus:border-emerald-500/30 outline-none font-mono"
                          />
                        </div>
                        <div>
                          <label className="block text-[8px] uppercase font-bold tracking-wider text-neutral-400 mb-1">
                            Msg Key
                          </label>
                          <input
                            type="text"
                            value={rapidapiMsgKey}
                            onChange={(e) => {
                              const val = e.target.value;
                              setRapidapiMsgKey(val);
                              localStorage.setItem('kb_rapidapi_msg_key', val);
                            }}
                            placeholder="message"
                            className="w-full rounded-xl bg-neutral-950 border border-neutral-800 px-2.5 py-1.5 text-xs text-white focus:border-emerald-500/30 outline-none font-mono"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="text-[9.5px] text-neutral-400 space-y-1 bg-neutral-950/60 p-2.5 rounded-xl border border-neutral-800/40 leading-relaxed">
                      <p className="font-bold text-neutral-300">💡 Cara Menggunakan RapidAPI WA Sender:</p>
                      <p>1. Buka <a href="https://rapidapi.com" target="_blank" rel="noopener noreferrer" className="text-emerald-400 hover:underline inline-flex items-center gap-0.5">RapidAPI.com <ExternalLink className="h-2.5 w-2.5" /></a> dan cari keyword <span className="text-emerald-400 font-mono">"WhatsApp Sender"</span>.</p>
                      <p>2. Daftarkan diri Anda secara gratis di RapidAPI untuk mengaktifkan Free Tier.</p>
                      <p>3. Salin/isi kolom di atas sesuai instruksi dari provider RapidAPI pilihan Anda!</p>
                    </div>
                  </div>
                )}

                {waMode === 'callmebot' && (
                  <div className="rounded-2xl border border-blue-500/15 bg-blue-500/5 p-4 space-y-3 animate-fadeIn">
                    <div>
                      <div className="flex justify-between items-center mb-1.5">
                        <label className="block text-[10px] uppercase font-black tracking-wider text-blue-400">
                          API Key CallMeBot Anda
                        </label>
                        <span className="text-[8px] bg-blue-500/15 text-blue-400 font-mono px-1.5 py-0.5 rounded uppercase font-bold select-none border border-blue-500/20">
                          GRATIS / FREE
                        </span>
                      </div>
                      <input
                        type="password"
                        value={callmebotApikey}
                        onChange={(e) => {
                          const val = e.target.value;
                          setCallmebotApikey(val);
                          localStorage.setItem('kb_callmebot_apikey', val);
                        }}
                        placeholder="Masukkan API Key CallMeBot Anda"
                        className="w-full rounded-2xl bg-neutral-950 border border-neutral-800 px-3.5 py-2.5 text-xs text-white font-mono focus:border-blue-500/40 outline-none"
                      />
                    </div>

                    <div className="text-[10px] text-neutral-400 space-y-1 bg-neutral-950/60 p-3 rounded-xl border border-neutral-800/40 select-text leading-relaxed">
                      <span className="font-bold text-neutral-200 block mb-1">
                        🔑 Cara Dapat API Key Gratis (Hanya 1 Kali):
                      </span>
                      <p>
                        1. Klik / buka obrolan WhatsApp Bot berikut:{" "}
                        <a
                          href="https://api.whatsapp.com/send?phone=34644655972&text=I%20allow%20callmebot%20to%20send%20me%20messages"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-blue-400 hover:underline font-extrabold inline-flex items-center gap-0.5"
                        >
                          +34 644 65 59 72 <ExternalLink className="h-3 w-3" />
                        </a>
                      </p>
                      <p>
                        2. Kirim pesan chat ke bot tersebut: <br />
                        <code className="bg-neutral-900 border border-neutral-800 px-1 py-0.5 rounded text-blue-400 text-[9.5px]">
                          I allow callmebot to send me messages
                        </code>
                      </p>
                      <p>
                        3. Bot akan membalas berisi <span className="font-bold text-white">"Your APIKEY is: [Angka]"</span>. Salin angkanya dan tempel di atas!
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {/* Live Calculations Panel */}
              <div className="rounded-2xl bg-neutral-950/50 p-5 border border-neutral-850/80 space-y-4.5 flex flex-col justify-between">
                <div>
                  <span className="font-mono text-[9px] uppercase tracking-wider font-bold text-emerald-500 block mb-3">
                    📈 KALKULATOR PENJURNALAN OTOMATIS:
                  </span>
                  
                  <div className="space-y-3.5 text-xs">
                    <div className="flex justify-between items-center text-neutral-400 font-medium">
                      <span>Total Nota Kasir:</span>
                      <span className="font-mono font-bold text-neutral-200">{shiftSummary.todayTxsCount} Kali</span>
                    </div>

                    <div className="flex justify-between items-center text-neutral-400 font-medium">
                      <span>Uang Tunai Masuk:</span>
                      <span className="font-mono font-bold text-emerald-400">Rp {(shiftSummary.totalSalesCash + shiftSummary.totalDebtPaymentsCash).toLocaleString('id-ID')}</span>
                    </div>

                    <div className="flex justify-between items-center text-neutral-400 font-medium">
                      <span>Uang Non-Tunai (QRIS):</span>
                      <span className="font-mono font-bold text-cyan-400">Rp {(shiftSummary.totalSalesTF + shiftSummary.totalDebtPaymentsTF).toLocaleString('id-ID')}</span>
                    </div>

                    <div className="flex justify-between items-center text-neutral-400 font-medium select-text">
                      <span>Biaya Laci Keluar:</span>
                      <span className="font-mono font-bold text-rose-400">- Rp {shiftSummary.totalExpensesDrawer.toLocaleString('id-ID')}</span>
                    </div>

                    <div className="border-t border-neutral-900 pt-3 flex justify-between items-center text-neutral-400 font-medium">
                      <span>Wajib Setor Tunai:</span>
                      <span className="font-mono font-black text-emerald-400 text-sm">Rp {shiftCalculation.requiredDepositCash.toLocaleString('id-ID')}</span>
                    </div>

                    <div className="flex justify-between items-center text-neutral-400 font-medium">
                      <span>Kas Awal Laci:</span>
                      <span className="font-mono font-bold text-neutral-400">Rp {(Number(openingCash) || 0).toLocaleString('id-ID')}</span>
                    </div>

                    <div className="flex justify-between items-center text-neutral-400 font-medium border-t border-neutral-900/60 pt-2 pb-1">
                      <span>Estimasi Kas Akhir Laci:</span>
                      <span className="font-mono font-black text-white text-md">Rp {shiftCalculation.expectedDrawerCash.toLocaleString('id-ID')}</span>
                    </div>

                    <div className="flex justify-between items-center border-t border-dashed border-neutral-900 pt-3">
                      <span className="text-[10px] font-bold text-neutral-400 uppercase font-mono">Selisih Laci Kas:</span>
                      <span className={`font-mono text-sm font-black px-2.5 py-1 rounded-xl border ${
                        shiftCalculation.variance === 0 
                          ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/25'
                          : shiftCalculation.variance > 0
                            ? 'bg-cyan-500/10 text-cyan-400 border-cyan-500/25'
                            : 'bg-rose-500/10 text-rose-400 border-rose-500/25 animate-pulse'
                      }`}>
                        Rp {shiftCalculation.variance.toLocaleString('id-ID')}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="text-[9.5px] text-neutral-500 font-semibold leading-relaxed">
                  💡 Selisih dihitung berdasarkan formula: Uang Fisik - Estimasi Kas Akhir Laci. Di mana Wajib Setor = Tunai Masuk - Biaya Laci Keluar.
                </div>
              </div>
            </div>

            {/* WA Text Preview container */}
            <div className="space-y-2">
              <label className="block text-[10px] uppercase font-bold tracking-wider text-neutral-400">
                Tempel Hasil Form untuk WA Preview:
              </label>
              <div className="w-full rounded-2xl bg-neutral-950 border border-neutral-850 p-4 font-mono text-[11px] leading-relaxed text-neutral-300 overflow-x-auto whitespace-pre max-h-48 border-dashed shadow-inner">
                {generateWAWhatsAppReport()}
              </div>
            </div>

            {/* Actions */}
            <div className="flex flex-col sm:flex-row justify-end gap-3 pt-3 border-t border-neutral-850">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(generateWAWhatsAppReport());
                  onShowAlert("Disalin ke Clipboard!", "Data laporan shift siap ditempelkan di mana saja.", "success");
                }}
                className="px-5 py-3.5 rounded-2xl bg-neutral-850 hover:bg-neutral-800 text-neutral-300 font-bold text-xs transition flex items-center justify-center gap-2 cursor-pointer active:scale-[97%]"
              >
                <Copy className="h-4 w-4" />
                <span>Salin Teks Laporan</span>
              </button>

              {waMode === 'rapidapi' || waMode === 'callmebot' ? (
                <button
                  type="button"
                  disabled={isWaSending}
                  onClick={handleAutoSendWhatsApp}
                  className="px-6 py-3.5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 disabled:bg-neutral-800 disabled:text-neutral-500 text-neutral-950 font-black text-xs transition flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-emerald-500/10 active:scale-[97%]"
                >
                  <Send className={`h-4 w-4 shrink-0 ${isWaSending ? 'animate-spin' : ''}`} />
                  <span>
                    {isWaSending 
                      ? 'Mengirim otomatis...' 
                      : waMode === 'rapidapi' 
                        ? 'Kirim Otomatis (RapidAPI)' 
                        : 'Kirim Otomatis (CallMeBot)'}
                  </span>
                </button>
              ) : (
                <a
                  href={
                    ownerPhone.trim()
                      ? `https://api.whatsapp.com/send?phone=${cleanPhone(ownerPhone)}&text=${encodeURIComponent(generateWAWhatsAppReport())}`
                      : `https://api.whatsapp.com/send?text=${encodeURIComponent(generateWAWhatsAppReport())}`
                  }
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => {
                    onShowAlert("Membuka WhatsApp", "Elemen dialer WhatsApp siap dikirimkan.", "success");
                    setShowShiftModal(false);
                  }}
                  className="px-6 py-3.5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-black text-xs transition flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-emerald-500/10 active:scale-[97%]"
                >
                  <Send className="h-4 w-4 shrink-0" />
                  <span>Kirim ke WhatsApp Owner</span>
                </a>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
