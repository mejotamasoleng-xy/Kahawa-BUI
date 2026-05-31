import React, { useState, useMemo, useEffect } from 'react';
import { 
  TrendingUp, Wallet, Receipt, DollarSign, BookOpen, AlertCircle, 
  ChevronLeft, ChevronRight, Edit3, Trash2, Search, Info,
  Sparkles, CloudSun, Zap, ArrowRight, TrendingDown,
  Sun, Cloud, CloudRain, CloudLightning, Wind, Droplets, MapPin, RefreshCw
} from 'lucide-react';
import { Transaction, Expense, UserRole } from '../types';

interface DashboardProps {
  transactions: Transaction[];
  expenses: Expense[];
  role: UserRole;
  onEditTransaction: (tx: Transaction) => void;
  onDeleteTransaction: (id: string) => void;
  onEditExpense: (exp: Expense) => void;
  onDeleteExpense: (id: string) => void;
  onShowAlert: (title: string, desc: string, type: 'success' | 'warn') => void;
}

export default function Dashboard({
  transactions,
  expenses,
  role,
  onEditTransaction,
  onDeleteTransaction,
  onEditExpense,
  onDeleteExpense,
  onShowAlert
}: DashboardProps) {
  // Filters & State
  const [startDate, setStartDate] = useState(''); // Default empty for All Time
  const [endDate, setEndDate] = useState('');     // Default empty for All Time

  const [activeContext, setActiveContext] = useState<'bruto' | 'expenses' | 'setoran' | 'outstanding'>('bruto');
  const [searchQuery, setSearchQuery] = useState('');
  const [pageSize, setPageSize] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);

  // Business Intelligence Analyst Controls
  const [biAnalystMode, setBiAnalystMode] = useState<'cashflow' | 'menu_volume' | 'debt_ratio' | 'sources'>('cashflow');
  const [selectedDayDetail, setSelectedDayDetail] = useState<number | null>(null);
  const [selectedHistoricalDay, setSelectedHistoricalDay] = useState<number | null>(null);

  // Edit overlay state helpers
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [editingExp, setEditingExp] = useState<Expense | null>(null);

  // Scenario Simulation states for AI Forecast helper (Weather & Events)
  const [weatherMultiplier, setWeatherMultiplier] = useState<number>(1.0); // 1.15 Cerah, 1.0 Normal, 0.85 Gerimis, 0.70 Hujan Lebat
  const [promoMultiplier, setPromoMultiplier] = useState<number>(1.0);  // 1.0 Normal, 1.25 Gajian, 1.30 Holiday, 0.90 Weekend Sepi

  // Google Weather Integration states
  const [citySearch, setCitySearch] = useState('Palu'); // Default to Palu (tropical coffee hub!)
  const [activeCity, setActiveCity] = useState('Palu, Sulawesi Tengah');
  const [latitude, setLatitude] = useState(-0.9006); // Palu coordinates as default
  const [longitude, setLongitude] = useState(119.8707);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [weatherError, setWeatherError] = useState<string | null>(null);
  const [weatherData, setWeatherData] = useState<{
    currentTemp: number;
    feelsLike: number;
    humidity: number;
    windSpeed: number;
    precipitation: number;
    weatherCode: number;
    isDay: number;
    dailyForecasts: Array<{
      date: string;
      dayName: string;
      code: number;
      tempMax: number;
      tempMin: number;
    }>;
  } | null>(null);

  // Helper mapping weather codes
  const getWeatherDetail = (code: number) => {
    if (code === 0) return { label: 'Cerah', mult: 1.15, icon: 'Sun', desc: 'Cerah / Terang Benderang', color: 'text-amber-400' };
    if (code >= 1 && code <= 3) return { label: 'Normal', mult: 1.0, icon: 'CloudSun', desc: 'Cerah Berawan', color: 'text-neutral-300' };
    if (code === 45 || code === 48) return { label: 'Normal', mult: 1.0, icon: 'Cloud', desc: 'Berkabut Tebal', color: 'text-neutral-400' };
    if (code >= 51 && code <= 57) return { label: 'Gerimis', mult: 0.85, icon: 'CloudRain', desc: 'Gerimis Basah', color: 'text-blue-400' };
    if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) {
      return { label: 'Hujan', mult: 0.70, icon: 'CloudRain', desc: code >= 65 || code === 82 ? 'Hujan Lebat & Deras' : 'Hujan Basah', color: 'text-blue-500' };
    }
    if (code >= 95) return { label: 'Hujan', mult: 0.70, icon: 'CloudLightning', desc: 'Hujan Badai Petir', color: 'text-rose-500' };
    return { label: 'Normal', mult: 1.0, icon: 'Cloud', desc: 'Berawan / Normal', color: 'text-neutral-300' };
  };

  // Weather fetch side-effect
  useEffect(() => {
    let active = true;
    const fetchWeather = async () => {
      setWeatherLoading(true);
      setWeatherError(null);
      try {
        const url = `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=auto`;
        const res = await fetch(url);
        if (!res.ok) throw new Error('Gagal mengambil data cuaca Google Live');
        const json = await res.json();
        
        if (!active) return;
        
        const current = json.current;
        const daily = json.daily;
        
        const forecasts = [];
        if (daily && daily.time) {
          const daysOfWeek = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
          for (let i = 0; i < Math.min(5, daily.time.length); i++) {
            const dateObj = new Date(daily.time[i]);
            const dayName = daysOfWeek[dateObj.getDay()];
            forecasts.push({
              date: daily.time[i],
              dayName: i === 0 ? 'Hari Ini' : i === 1 ? 'Besok' : dayName,
              code: daily.weather_code[i],
              tempMax: daily.temperature_2m_max[i],
              tempMin: daily.temperature_2m_min[i]
            });
          }
        }
        
        setWeatherData({
          currentTemp: current.temperature_2m,
          feelsLike: current.apparent_temperature,
          humidity: current.relative_humidity_2m,
          windSpeed: current.wind_speed_10m,
          precipitation: current.precipitation,
          weatherCode: current.weather_code,
          isDay: current.is_day,
          dailyForecasts: forecasts
        });
      } catch (err: any) {
        if (active) {
          setWeatherError(err.message || 'Error koneksi API cuaca');
        }
      } finally {
        if (active) {
          setWeatherLoading(false);
        }
      }
    };
    
    fetchWeather();
    return () => {
      active = false;
    };
  }, [latitude, longitude]);

  // Geocoding city search handler
  const handleCitySearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!citySearch.trim()) return;
    
    setWeatherLoading(true);
    setWeatherError(null);
    try {
      const gUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(citySearch)}&count=1&language=id&format=json`;
      const res = await fetch(gUrl);
      if (!res.ok) throw new Error('Kota tidak ditemukan');
      const json = await res.json();
      
      if (!json.results || json.results.length === 0) {
        throw new Error(`Kota "${citySearch}" tidak terdaftar di Google Cuaca.`);
      }
      
      const match = json.results[0];
      const nameDetailed = [match.name, match.admin1, match.country].filter(Boolean).join(', ');
      
      setActiveCity(nameDetailed);
      setLatitude(match.latitude);
      setLongitude(match.longitude);
    } catch (err: any) {
      setWeatherError(err.message || 'Gagal mencari koordinat kota');
    } finally {
      setWeatherLoading(false);
    }
  };

  // Quick date selector helpers
  const setQuickDate = (type: 'today' | 'month' | 'week' | 'all') => {
    const today = new Date();
    const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    
    if (type === 'all') {
      setStartDate('');
      setEndDate('');
    } else if (type === 'today') {
      setStartDate(todayStr);
      setEndDate(todayStr);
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
      
      setStartDate(`${fYear}-${fMonth}-${fDate}`);
      setEndDate(`${lYear}-${lMonth}-${lDate}`);
    } else if (type === 'week') {
      const monday = new Date(today);
      const day = today.getDay();
      const diff = monday.getDate() - day + (day === 0 ? -6 : 1); // Monday
      monday.setDate(diff);
      
      const mYear = monday.getFullYear();
      const mMonth = String(monday.getMonth() + 1).padStart(2, '0');
      const mDate = String(monday.getDate()).padStart(2, '0');
      
      setStartDate(`${mYear}-${mMonth}-${mDate}`);
      setEndDate(todayStr);
    }
    setCurrentPage(1);
  };

  // Convert dates seamlessly for boundaries (fully robust to strings, epochs, or Firestore timestamp objects)
  const getLocalDateString = (timestamp: any) => {
    try {
      if (!timestamp) return '';
      let parsed: Date;

      if (timestamp instanceof Date) {
        parsed = timestamp;
      } else if (typeof timestamp === 'number') {
        parsed = new Date(timestamp);
      } else if (typeof timestamp === 'object') {
        if (typeof timestamp.seconds === 'number') {
          parsed = new Date(timestamp.seconds * 1000);
        } else if (typeof timestamp._seconds === 'number') {
          parsed = new Date(timestamp._seconds * 1000);
        } else if (typeof timestamp.toDate === 'function') {
          parsed = timestamp.toDate();
        } else {
          parsed = new Date(timestamp);
        }
      } else if (typeof timestamp === 'string') {
        if (/^\d+$/.test(timestamp)) {
          parsed = new Date(parseInt(timestamp, 10));
        } else {
          parsed = new Date(timestamp);
        }
      } else {
        parsed = new Date(timestamp);
      }

      if (isNaN(parsed.getTime())) {
        return '';
      }

      const year = parsed.getFullYear();
      const month = String(parsed.getMonth() + 1).padStart(2, '0');
      const date = String(parsed.getDate()).padStart(2, '0');
      return `${year}-${month}-${date}`;
    } catch {
      return '';
    }
  };

  const formatTimestampDisplay = (timestamp: any, part: 'date' | 'time' = 'date') => {
    try {
      if (!timestamp) return '-';
      let parsed: Date;

      if (timestamp instanceof Date) {
        parsed = timestamp;
      } else if (typeof timestamp === 'number') {
        parsed = new Date(timestamp);
      } else if (typeof timestamp === 'object') {
        if (typeof timestamp.seconds === 'number') {
          parsed = new Date(timestamp.seconds * 1000);
        } else if (typeof timestamp._seconds === 'number') {
          parsed = new Date(timestamp._seconds * 1000);
        } else if (typeof timestamp.toDate === 'function') {
          parsed = timestamp.toDate();
        } else {
          parsed = new Date(timestamp);
        }
      } else if (typeof timestamp === 'string') {
        if (/^\d+$/.test(timestamp)) {
          parsed = new Date(parseInt(timestamp, 10));
        } else {
          parsed = new Date(timestamp);
        }
      } else {
        parsed = new Date(timestamp);
      }

      if (isNaN(parsed.getTime())) {
        return '-';
      }

      if (part === 'time') {
        return parsed.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
      }
      return parsed.toLocaleDateString('id-ID', { day: '2-digit', month: '2-digit', year: 'numeric' });
    } catch {
      return '-';
    }
  };

  const sDate = startDate ? new Date(startDate + "T00:00:00") : null;
  const eDate = endDate ? new Date(endDate + "T23:59:59") : null;

  // ----------------------------------------------------
  // COMPUTED BUSINESS INTELLIGENCE METRICS
  // ----------------------------------------------------
  const biData = useMemo(() => {
    let brutoTotal = 0;
    let salesTotal = 0;
    let debtCollected = 0;

    let totalExpenses = 0;
    let expLaci = 0;
    let expOwner = 0;

    let cashSalesReceived = 0;
    let cashDebtPayments = 0;
    let bankPayments = 0;

    let debtCreatedNew = 0;
    let debtNetMovement = 0;

    const itemPopularityMap: Record<string, number> = {};

    // 1. Process Transactions within Filter Boundary
    transactions.forEach(t => {
      const recordDateStr = getLocalDateString(t.timestamp);
      if (startDate && recordDateStr < startDate) return;
      if (endDate && recordDateStr > endDate) return;

      const val = t.totalBill || 0;
      const paid = t.paymentReceived || 0;
      const debtVal = t.debt || 0;
      const isSales = t.paymentMethod.startsWith('Penjualan');
      const isSettlement = t.paymentMethod.startsWith('Pembayaran Hutang');

      if (isSales) {
        // Hutang (bon) tidak masuk ke omset bruto / kotor
        brutoTotal += paid;
        salesTotal += paid;
        debtCreatedNew += debtVal;
        debtNetMovement += debtVal;

        if (t.paymentMethod.includes('TF') || t.paymentMethod.includes('QRIS')) {
          bankPayments += paid;
        } else {
          // Tambahkan semua uang cash yang diterima dari penjualan
          cashSalesReceived += paid;
        }

        // Tally items
        if (t.items) {
          t.items.split(',').forEach(itemStr => {
            const parts = itemStr.trim().split(' x');
            if (parts.length === 2) {
              const name = parts[0].trim();
              const qty = parseInt(parts[1]) || 0;
              itemPopularityMap[name] = (itemPopularityMap[name] || 0) + qty;
            }
          });
        }
      } else if (isSettlement) {
        // Pelunasan bon dihitung sebagai omset ketika uangnya diterima
        brutoTotal += paid;
        debtCollected += paid;
        debtNetMovement -= val;

        if (t.paymentMethod.includes('TF') || t.paymentMethod.includes('QRIS')) {
          bankPayments += paid;
        } else {
          cashDebtPayments += paid;
        }
      }
    });

    // 2. Process Expenses within Filter Boundary
    expenses.forEach(e => {
      const recordDateStr = getLocalDateString(e.timestamp);
      if (startDate && recordDateStr < startDate) return;
      if (endDate && recordDateStr > endDate) return;

      const amt = e.amount || 0;
      totalExpenses += amt;
      if (e.paymentSource === 'Laci Kasir') {
        expLaci += amt;
      } else {
        expOwner += amt;
      }
    });

    // Wajib Setor Kasir: (Cash Sales + Cash Loans Payments) - Expenses paid from the actual cash drawer
    const totalCashCollected = cashSalesReceived + cashDebtPayments;
    const requiredDrawerSetoran = totalCashCollected - expLaci;

    // Top Selling Items
    const topSellers = Object.entries(itemPopularityMap)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([name, qty]) => ({ name, qty }));

    // Efficiency ratio (expenses compare to gross income)
    const efficiencyRatio = brutoTotal > 0 ? Math.round((totalExpenses / brutoTotal) * 100) : 0;

    return {
      brutoTotal,
      salesTotal,
      debtCollected,
      totalExpenses,
      expLaci,
      expOwner,
      requiredDrawerSetoran,
      totalCashCollected,
      bankPayments,
      debtCreatedNew,
      debtNetMovement,
      topSellers,
      efficiencyRatio
    };
  }, [transactions, expenses, sDate, eDate]);

  // ----------------------------------------------------
  // GENERATE COMPREHENSIVE DAILY COMPARATIVE CHART DATA
  // ----------------------------------------------------
  const chartDays = useMemo(() => {
    // Collect unique dates from transactions + expenses within range
    const datesMap: Record<string, { dateLabel: string, dateObj: Date, bruto: number, expense: number }> = {};
    
    // Fallback seed days if range filters are too narrow, to ensure gorgeous graphs
    const keys = new Set<string>();

    const getDayKey = (isoStr: string) => {
      const d = new Date(isoStr);
      return d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short' });
    };

    transactions.forEach(t => {
      const recordDateStr = getLocalDateString(t.timestamp);
      if (startDate && recordDateStr < startDate) return;
      if (endDate && recordDateStr > endDate) return;
      const d = new Date(t.timestamp);
      const key = getDayKey(t.timestamp);
      keys.add(key);
      if (!datesMap[key]) {
        datesMap[key] = { dateLabel: key, dateObj: d, bruto: 0, expense: 0 };
      }
      datesMap[key].bruto += t.paymentReceived || 0;
    });

    expenses.forEach(e => {
      const recordDateStr = getLocalDateString(e.timestamp);
      if (startDate && recordDateStr < startDate) return;
      if (endDate && recordDateStr > endDate) return;
      const d = new Date(e.timestamp);
      const key = getDayKey(e.timestamp);
      keys.add(key);
      if (!datesMap[key]) {
        datesMap[key] = { dateLabel: key, dateObj: d, bruto: 0, expense: 0 };
      }
      datesMap[key].expense += e.amount;
    });

    // Short sort dates
    const sortedDays = Object.values(datesMap).sort((a, b) => a.dateObj.getTime() - b.dateObj.getTime());
    if (sortedDays.length > 15) {
      return sortedDays.slice(sortedDays.length - 15);
    }
    return sortedDays;
  }, [transactions, expenses, sDate, eDate]);

  // Handle graph metrics visualization max limits
  const { maxVal } = useMemo(() => {
    let currentMax = 100000;
    chartDays.forEach(day => {
      if (day.bruto > currentMax) currentMax = day.bruto;
      if (day.expense > currentMax) currentMax = day.expense;
    });
    return { maxVal: currentMax * 1.15 }; // Add 15% head padding padding
  }, [chartDays]);

  // 1. Dynamic complete food and beverage portion menu popularity analysis
  const allOrderedItems = useMemo(() => {
    const map: Record<string, number> = {};
    const salesTransactions = transactions.filter(t => t.paymentMethod.startsWith('Penjualan'));
    
    salesTransactions.forEach(t => {
      const recordDateStr = getLocalDateString(t.timestamp);
      if (startDate && recordDateStr < startDate) return;
      if (endDate && recordDateStr > endDate) return;
      if (t.items) {
        t.items.split(',').forEach(itemStr => {
          const parts = itemStr.trim().split(' x');
          if (parts.length === 2) {
            const name = parts[0].trim();
            const qty = parseInt(parts[1], 10) || 0;
            map[name] = (map[name] || 0) + qty;
          }
        });
      }
    });

    const sorted = Object.entries(map).sort((a, b) => b[1] - a[1]);
    const totalPortions = sorted.reduce((sum, item) => sum + item[1], 0);
    return { sorted, totalPortions };
  }, [transactions, startDate, endDate]);

  // 2. High fidelity daily debt map (New Debt Issued vs Old Debt Recovered)
  const dailyDebtMap = useMemo(() => {
    const map: Record<string, { newDebt: number, paidDebt: number }> = {};
    
    chartDays.forEach(day => {
      map[day.dateLabel] = { newDebt: 0, paidDebt: 0 };
    });

    const getDayKey = (isoStr: string) => {
      return new Date(isoStr).toLocaleDateString('id-ID', { day: '2-digit', month: 'short' });
    };

    transactions.forEach(t => {
      const recordDateStr = getLocalDateString(t.timestamp);
      if (startDate && recordDateStr < startDate) return;
      if (endDate && recordDateStr > endDate) return;

      const key = getDayKey(t.timestamp);
      if (key in map) {
        const isSales = t.paymentMethod.startsWith('Penjualan');
        const isSettlement = t.paymentMethod.startsWith('Pembayaran Hutang');
        if (isSales) {
          map[key].newDebt += t.debt || 0;
        } else if (isSettlement) {
          map[key].paidDebt += t.paymentReceived || 0;
        }
      }
    });
    return map;
  }, [transactions, chartDays, startDate, endDate]);

  // 3. High-End Daily Expenses Allocation breakdown: Laci vs Owner private cards (out-of-pocket)
  const dailyExpensesBreakdown = useMemo(() => {
    const map: Record<string, { laci: number, owner: number }> = {};
    
    chartDays.forEach(day => {
      map[day.dateLabel] = { laci: 0, owner: 0 };
    });

    const getDayKey = (isoStr: string) => {
      return new Date(isoStr).toLocaleDateString('id-ID', { day: '2-digit', month: 'short' });
    };

    expenses.forEach(e => {
      const recordDateStr = getLocalDateString(e.timestamp);
      if (startDate && recordDateStr < startDate) return;
      if (endDate && recordDateStr > endDate) return;

      const key = getDayKey(e.timestamp);
      if (key in map) {
        if (e.paymentSource === 'Laci Kasir') {
          map[key].laci += e.amount || 0;
        } else {
          map[key].owner += e.amount || 0;
        }
      }
    });
    return map;
  }, [expenses, chartDays, startDate, endDate]);

  // ----------------------------------------------------
  // AI-DRIVEN PREDICTION: TOMORROW'S REVENUE FORECASTER
  // ----------------------------------------------------
  const forecastData = useMemo(() => {
    if (transactions.length === 0) {
      return {
        salesArray: [],
        baselineForecast: 0,
        growthFactor: 1.0,
        confidenceScore: 0,
        tomorrowDayName: 'Besok',
        todayAnchorStr: new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }),
        hasData: false
      };
    }

    // Find the latest transaction's timestamp as our timeline anchor to ensure we always have data to demo/report!
    let latestTxTime = new Date().getTime();
    const salesTransactions = transactions.filter(t => t.paymentMethod.startsWith('Penjualan'));
    
    if (salesTransactions.length > 0) {
      const dates = salesTransactions.map(t => new Date(t.timestamp).getTime());
      const maxDate = Math.max(...dates);
      // If the latest transaction is in the past, anchor to that date so historical calculations are populated
      if (maxDate < latestTxTime) {
        latestTxTime = maxDate;
      }
    }

    const todayAnchor = new Date(latestTxTime);
    todayAnchor.setHours(23, 59, 59, 999);

    // Define the 7 days prior to todayAnchor
    const pastDays: string[] = [];
    for (let i = 1; i <= 7; i++) {
      const d = new Date(todayAnchor.getTime() - i * 24 * 60 * 60 * 1000);
      pastDays.push(d.toISOString().split('T')[0]);
    }
    pastDays.reverse(); // oldest to newest (Day -7 to Day -1)

    // Calculate sales per day in this 7-day window
    const dailySums: Record<string, number> = {};
    pastDays.forEach(dateStr => {
      dailySums[dateStr] = 0;
    });

    salesTransactions.forEach(t => {
      const dateStr = getLocalDateString(t.timestamp);
      if (dateStr in dailySums) {
        dailySums[dateStr] += t.totalBill || 0;
      }
    });

    const rawSalesArray = pastDays.map(dateStr => {
      const d = new Date(dateStr);
      return {
        dateStr,
        dayName: d.toLocaleDateString('id-ID', { weekday: 'short' }),
        dayNameFull: d.toLocaleDateString('id-ID', { weekday: 'long' }),
        dayIndex: d.getDay(), // 0 = Sunday, 1 = Monday, etc.
        amount: dailySums[dateStr] || 0
      };
    });

    // Base calculation logic:
    // 1. Simple Moving Average (SMA)
    const totalSales = rawSalesArray.reduce((acc, curr) => acc + curr.amount, 0);
    const sma = totalSales / 7;

    const peakThreshold = sma * 1.25;
    const stableThresholdLow = sma * 0.75;
    const peakAmount = Math.max(...rawSalesArray.map(s => s.amount));
    const lowAmount = Math.min(...rawSalesArray.map(s => s.amount).filter(a => a > 0)) || 0; // lowest non-zero sale

    const salesArray = rawSalesArray.map((day, idx) => {
      // Calculate growth difference vs previous day
      let pctChangeFromPrev = 0;
      if (idx > 0) {
        const prevAmount = rawSalesArray[idx - 1].amount;
        if (prevAmount > 0) {
          pctChangeFromPrev = ((day.amount - prevAmount) / prevAmount) * 100;
        } else if (day.amount > 0) {
          pctChangeFromPrev = 100;
        }
      }

      // Determine label & color for category
      let statusLabel = 'STABIL';
      let statusColor = 'hover:border-emerald-500/30 border-neutral-850 bg-neutral-950/20';
      let statusBadgeColor = 'border-emerald-500/20 text-emerald-400 bg-emerald-500/10';
      let detailDesc = 'Performa stabil sesuai rata-rata standar harian.';

      if (day.amount === 0) {
        statusLabel = 'NIHIL';
        statusColor = 'opacity-60 border-neutral-850 bg-neutral-950/40';
        statusBadgeColor = 'border-neutral-800 text-neutral-500 bg-neutral-950';
        detailDesc = 'Hari operasional sepi tanpa transaksi tercatat.';
      } else if (day.amount >= peakThreshold || day.amount === peakAmount) {
        statusLabel = '🔥 PUNCAK';
        statusColor = 'hover:border-amber-500/30 border-amber-500/10 bg-amber-500/5';
        statusBadgeColor = 'border-amber-500/30 text-amber-400 bg-amber-500/10';
        detailDesc = 'Lonjakan transaksi tinggi! Momentum penjualan kuat.';
      } else if (day.amount <= stableThresholdLow || day.amount === lowAmount) {
        statusLabel = '⚠️ RENDAH';
        statusColor = 'hover:border-rose-500/30 border-rose-500/10 bg-rose-500/5';
        statusBadgeColor = 'border-rose-500/25 text-rose-400 bg-rose-500/10';
        detailDesc = 'Volume transaksi di bawah ambang batas standar.';
      }

      return {
        ...day,
        pctChangeFromPrev,
        statusLabel,
        statusColor,
        statusBadgeColor,
        detailDesc
      };
    });

    // 2. Weighted Moving Average (WMA): Give higher weights to recent days (weights: 1 to 7)
    let sumWeights = 0;
    let weightedSum = 0;
    salesArray.forEach((day, index) => {
      const weight = index + 1; // 1 for Day -7, 7 for Day -1
      weightedSum += day.amount * weight;
      sumWeights += weight;
    });
    const wma = weightedSum / sumWeights;

    // 3. Day of week premium (Historical seasonal factor):
    // Find the day of week of "tomorrow"
    const tomorrow = new Date(todayAnchor.getTime() + 24 * 60 * 60 * 1000);
    const tomorrowDayIndex = tomorrow.getDay(); // index for tomorrow

    // Check historical sales on this index. In a real DB we'd scan months, but with 7 days we look if Day -7 has the same day of week.
    let dayOfWeekTotal = 0;
    let dayOfWeekCount = 0;
    salesTransactions.forEach(t => {
      const d = new Date(t.timestamp);
      if (d.getDay() === tomorrowDayIndex && d.getTime() <= todayAnchor.getTime()) {
        dayOfWeekTotal += t.totalBill || 0;
        dayOfWeekCount++;
      }
    });
    
    const dayOfWeekAverage = dayOfWeekCount > 0 ? (dayOfWeekTotal / dayOfWeekCount) : sma;

    // AI blended baseline prediction: 50% WMA (recent trend), 30% day-of-week average (seasonality), 20% SMA (global average)
    let baseline = (wma * 0.5) + (dayOfWeekAverage * 0.3) + (sma * 0.2);
    
    // Growth/momentum check: Is the second half of the week better than the first half?
    const firstHalfAvg = (salesArray[0].amount + salesArray[1].amount + salesArray[2].amount) / 3;
    const secondHalfAvg = (salesArray[4].amount + salesArray[5].amount + salesArray[6].amount) / 3;
    let growthFactor = 1.0;
    if (firstHalfAvg > 0) {
      growthFactor = Math.min(1.3, Math.max(0.7, secondHalfAvg / firstHalfAvg));
    }

    // Boost base forecast by growth trend slightly (moderate weight)
    baseline = baseline * (1 + (growthFactor - 1) * 0.4);

    // Confidence interval factor: if standard deviation is high, confidence is low
    const mean = totalSales / 7;
    const variance = salesArray.reduce((acc, curr) => acc + Math.pow(curr.amount - mean, 2), 0) / 7;
    const stdDev = Math.sqrt(variance);
    // Confidence Score: more consistent sales = higher confidence %
    let confidenceScore = 95;
    if (mean > 0) {
      const coeffOfVariation = stdDev / mean;
      confidenceScore = Math.max(45, Math.min(98, Math.round(100 - (coeffOfVariation * 35))));
    }
    if (totalSales === 0) confidenceScore = 15;

    return {
      salesArray,
      baselineForecast: Math.round(baseline),
      growthFactor,
      confidenceScore,
      tomorrowDayName: tomorrow.toLocaleDateString('id-ID', { weekday: 'long' }),
      todayAnchorStr: todayAnchor.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }),
      hasData: totalSales > 0
    };
  }, [transactions]);

  const tomorrowAdjustedForecast = useMemo(() => {
    return Math.round(forecastData.baselineForecast * weatherMultiplier * promoMultiplier);
  }, [forecastData.baselineForecast, weatherMultiplier, promoMultiplier]);

  // ----------------------------------------------------
  // CONTEXTUAL PAGINATED RECORD LOG
  // ----------------------------------------------------
  const searchLower = searchQuery.toLowerCase();

  const currentRecordsFiltered = useMemo(() => {
    if (activeContext === 'expenses') {
      // Return Expenses List
      return expenses.filter(e => {
        const recordDateStr = getLocalDateString(e.timestamp);
        if (startDate && recordDateStr < startDate) return false;
        if (endDate && recordDateStr > endDate) return false;
        
        if (searchQuery) {
          const m1 = e.description.toLowerCase().includes(searchLower);
          const m2 = e.category.toLowerCase().includes(searchLower);
          const m3 = e.paymentSource.toLowerCase().includes(searchLower);
          return m1 || m2 || m3;
        }
        return true;
      });
    } else {
      // Return Transactions List with custom criteria matching the BI Active Context selection
      return transactions.filter(t => {
        const recordDateStr = getLocalDateString(t.timestamp);
        if (startDate && recordDateStr < startDate) return false;
        if (endDate && recordDateStr > endDate) return false;

        // Context dynamic constraints
        if (activeContext === 'outstanding' && t.debt === 0 && !t.paymentMethod.startsWith('Pembayaran Hutang')) return false;
        if (activeContext === 'setoran' && t.paymentMethod.includes('TF/QRIS')) return false; // cashiers laci setoran strictly cash receipts

        if (searchQuery) {
          const nm = t.customerName.toLowerCase().includes(searchLower);
          const nt = t.id.toLowerCase().includes(searchLower);
          const mt = t.paymentMethod.toLowerCase().includes(searchLower);
          const itm = t.items.toLowerCase().includes(searchLower);
          return nm || nt || mt || itm;
        }
        return true;
      });
    }
  }, [activeContext, transactions, expenses, startDate, endDate, searchLower, searchQuery]);

  const totalPages = Math.ceil(currentRecordsFiltered.length / pageSize) || 1;
  const paginatedLogs = useMemo(() => {
    let safePage = currentPage;
    if (safePage > totalPages) safePage = totalPages;
    const startIdx = (safePage - 1) * pageSize;
    return currentRecordsFiltered.slice(startIdx, startIdx + pageSize);
  }, [currentRecordsFiltered, currentPage, pageSize, totalPages]);

  return (
    <div className="space-y-6">
      {/* 1. Header BI Filter Controls */}
      <div className="flex flex-col gap-4 rounded-3xl border border-neutral-800 bg-neutral-900/40 p-5 sm:flex-row sm:items-center sm:justify-between backdrop-blur-md">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-amber-500/10 rounded-xl flex items-center justify-center font-bold text-amber-500 shadow-[0_0_15px_rgba(232,160,69,0.1)]">BI</div>
          <div>
            <h2 className="text-sm font-bold tracking-tight text-white uppercase font-display">KONTROL ANALITIK BISNIS</h2>
            <p className="text-[10px] text-neutral-500 font-mono tracking-wider uppercase">Kahawa Bui Control Desk</p>
          </div>
        </div>
        
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 bg-neutral-950 rounded-2xl p-1 border border-neutral-850">
            <input 
              type="date"
              value={startDate}
              onChange={(e) => { setStartDate(e.target.value); setCurrentPage(1); }}
              className="rounded-xl border border-transparent bg-neutral-900 px-3 py-1.5 text-xs font-mono text-neutral-300 outline-none focus:border-amber-500/50" 
            />
            <span className="text-neutral-600 text-xs font-mono">s/d</span>
            <input 
              type="date"
              value={endDate}
              onChange={(e) => { setEndDate(e.target.value); setCurrentPage(1); }}
              className="rounded-xl border border-transparent bg-neutral-900 px-3 py-1.5 text-xs font-mono text-neutral-300 outline-none focus:border-amber-500/50" 
            />
          </div>

          <div className="flex bg-neutral-950 rounded-2xl p-1 border border-neutral-850">
            <button 
              onClick={() => setQuickDate('all')}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                !startDate && !endDate ? 'bg-amber-500 text-neutral-950 font-bold shadow-[0_0_10px_rgba(245,158,11,0.2)]' : 'text-neutral-400 hover:text-white'
              }`}
            >
              Semua
            </button>
            <button 
              onClick={() => setQuickDate('today')}
              className="rounded-xl px-3 py-1.5 text-xs font-semibold text-neutral-400 hover:text-white transition cursor-pointer"
            >
              Hari Ini
            </button>
            <button 
              onClick={() => setQuickDate('month')}
              className="rounded-xl px-3 py-1.5 text-xs font-semibold text-neutral-400 hover:text-white transition cursor-pointer"
            >
              Bulan Ini
            </button>
          </div>
        </div>
      </div>

      {/* DUMMY DATA PURGE WARNING ACTION BANNER */}
      {(() => {
        const dummyTxIds = [
          'KB-81012', 'KB-81013', 'KB-81014', 'KB-81015', 'KB-81016', 
          'KB-81017', 'KB-81018', 'KB-81019', 'KB-81020', 'KB-PAY-101'
        ];
        const dummyExpIds = [
          'EXP-10021', 'EXP-10022', 'EXP-10023', 'EXP-10024', 'EXP-10025', 'EXP-10026'
        ];

        const hasDummy = transactions.some(t => dummyTxIds.includes(t.id)) || expenses.some(e => dummyExpIds.includes(e.id));
        if (!hasDummy) return null;

        return (
          <div className="rounded-3xl border border-dashed border-amber-500/30 bg-amber-500/5 p-5 shadow-[0_0_20px_rgba(245,158,11,0.02)] backdrop-blur-md flex flex-col md:flex-row items-start md:items-center justify-between gap-4 animate-fadeIn">
            <div className="space-y-1">
              <h4 className="font-display font-black tracking-wider text-amber-500 text-xs sm:text-sm uppercase flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500 animate-[ping_2s_infinite]" />
                ⚠️ DATA CONTOH (DUMMY DATA) AKTIF DI SISTEM
              </h4>
              <p className="text-neutral-300 text-[11px] sm:text-xs leading-relaxed max-w-2xl font-semibold">
                Sistem saat ini menampilkan data contoh bawaan (seperti transaksi Pak Budi, Mbak Rini, dll). Klik tombol ini untuk membersihkan seluruh data contoh bawaan agar layar hanya menampilkan jualan riil/asli Anda!
              </p>
            </div>
            <button
              type="button"
              onClick={async () => {
                const confirmPurge = window.confirm(
                  "Apakah Anda yakin ingin menghapus seluruh data contoh/dummy (transaksi bawaan) secara permanen dari database?\n\nTindakan ini HANYA menghapus contoh data simulasi dan tidak akan menyentuh data transaksi riil yang Anda buat."
                );
                if (!confirmPurge) return;
                
                onShowAlert("Memproses Pembersihan", "Menghapus data contoh...", "success");
                
                try {
                  const { doc, deleteDoc } = await import('firebase/firestore');
                  const { db } = await import('../firebase');
                  
                  let delTxCount = 0;
                  let delExpCount = 0;
                  
                  for (const id of dummyTxIds) {
                    if (transactions.some(t => t.id === id)) {
                      await deleteDoc(doc(db, 'transactions', id)).catch(() => {});
                      onDeleteTransaction(id);
                      delTxCount++;
                    }
                  }
                  
                  for (const id of dummyExpIds) {
                    if (expenses.some(e => e.id === id)) {
                      await deleteDoc(doc(db, 'expenses', id)).catch(() => {});
                      onDeleteExpense(id);
                      delExpCount++;
                    }
                  }
                  
                  onShowAlert("Pembersihan Sukses", `Berhasil membersihkan ${delTxCount} transaksi bawaan dan ${delExpCount} pengeluaran contoh.`, "success");
                } catch (e) {
                  console.error(e);
                  // fallback delete locally via parent hooks
                  dummyTxIds.forEach(id => onDeleteTransaction(id));
                  dummyExpIds.forEach(id => onDeleteExpense(id));
                  onShowAlert("Selesai Lokal", "Berhasil membersihkan data contoh di browser Anda.", "success");
                }
              }}
              className="w-full md:w-auto px-4 py-2 bg-amber-500 hover:bg-amber-400 text-neutral-950 font-black text-xs cursor-pointer shadow-lg rounded-xl transition flex items-center justify-center gap-1.5 shrink-0 select-none uppercase tracking-wider"
            >
              <span>🧹 Bersihkan Data Contoh</span>
            </button>
          </div>
        );
      })()}

      {/* FILTER ALIGNMENT REMINDER BANNER */}
      {(() => {
        const outsideTxs = transactions.filter(t => {
          const recordDateStr = getLocalDateString(t.timestamp);
          return (startDate && recordDateStr < startDate) || (endDate && recordDateStr > endDate);
        }).length;
        const outsideExps = expenses.filter(e => {
          const recordDateStr = getLocalDateString(e.timestamp);
          return (startDate && recordDateStr < startDate) || (endDate && recordDateStr > endDate);
        }).length;

        if (outsideTxs > 0 || outsideExps > 0) {
          return (
            <div className="rounded-2xl border border-amber-500/20 bg-amber-500/5 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-amber-300 font-semibold shadow-[0_0_15px_rgba(245,158,11,0.03)] animate-fadeIn">
              <div className="flex items-center gap-2.5">
                <AlertCircle className="h-4 w-4 text-amber-500 shrink-0" />
                <span>
                  Ada <b className="text-white bg-amber-500/20 px-1.5 py-0.5 rounded font-mono font-black">{outsideTxs} Transaksi</b> dan <b className="text-white bg-amber-500/20 px-1.5 py-0.5 rounded font-mono font-black">{outsideExps} Pengeluaran</b> di luar range filter tanggal ini ({startDate === endDate ? `hari ini ${new Date(startDate).toLocaleDateString('id-ID', {day: 'numeric', month: 'long', year: 'numeric'})}` : `${startDate} s/d ${endDate}`}).
                </span>
              </div>
              <button 
                onClick={() => setQuickDate('month')}
                className="self-start sm:self-auto px-4 py-2 bg-amber-500 hover:bg-amber-400 text-neutral-950 rounded-xl font-black text-[10.5px] cursor-pointer transition select-none flex items-center gap-1 shrink-0"
              >
                <span>Tampilkan Laporan Bulan Ini</span>
                <ChevronRight className="h-3 w-3 font-bold" />
              </button>
            </div>
          );
        }
        return null;
      })()}

      {/* 2. Interactive KPI Bento Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* Card 1: Omset Bruto */}
        <div 
          onClick={() => { setActiveContext('bruto'); setCurrentPage(1); }}
          className={`group relative overflow-hidden rounded-3xl border p-6 cursor-pointer transition-all duration-500 backdrop-blur-md ${
            activeContext === 'bruto'
              ? 'border-amber-500/70 bg-neutral-900/60 shadow-[0_0_25px_rgba(232,160,69,0.12)]'
              : 'border-neutral-800 bg-neutral-900/40 hover:border-neutral-700/80'
          }`}
        >
          {/* Awesome tooltip */}
          <div className="pointer-events-none absolute right-5 top-5 text-neutral-500 opacity-20 transition-opacity group-hover:opacity-100 flex items-center gap-1.5">
            <span className="text-[9px] font-mono select-none tracking-widest uppercase">Detail</span>
            <Info className="h-3.5 w-3.5" />
          </div>
          
          <div className="flex items-center gap-2 text-[10px] font-mono font-bold text-neutral-400 uppercase tracking-widest">
            <Wallet className={`h-4 w-4 ${activeContext === 'bruto' ? 'text-amber-500' : 'text-neutral-500'}`} />
            <span>Omset Bruto</span>
          </div>
          
          <div className="mt-4 font-display text-2xl font-black text-white tracking-tight">
            Rp {(biData.brutoTotal).toLocaleString('id-ID')}
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3 border-t border-neutral-800/60 pt-4">
            <div>
              <span className="block text-[9px] font-mono text-neutral-500 uppercase tracking-wider">POS Sales</span>
              <span className="font-mono text-xs font-bold text-neutral-300">Rp {biData.salesTotal.toLocaleString('id-ID')}</span>
            </div>
            <div>
              <span className="block text-[9px] font-mono text-neutral-500 uppercase tracking-wider">Debt Paid</span>
              <span className="font-mono text-xs font-bold text-amber-500">Rp {biData.debtCollected.toLocaleString('id-ID')}</span>
            </div>
          </div>
        </div>

        {/* Card 2: Pengeluaran */}
        <div 
          onClick={() => { setActiveContext('expenses'); setCurrentPage(1); }}
          className={`group relative overflow-hidden rounded-3xl border p-6 cursor-pointer transition-all duration-500 backdrop-blur-md ${
            activeContext === 'expenses'
              ? 'border-rose-500/70 bg-neutral-900/60 shadow-[0_0_25px_rgba(244,63,94,0.12)]'
              : 'border-neutral-800 bg-neutral-900/40 hover:border-neutral-700/80'
          }`}
        >
          <div className="pointer-events-none absolute right-5 top-5 text-neutral-500 opacity-20 transition-opacity group-hover:opacity-100 flex items-center gap-1.5">
            <span className="text-[9px] font-mono select-none tracking-widest uppercase">Detail</span>
            <Info className="h-3.5 w-3.5" />
          </div>

          <div className="flex items-center gap-2 text-[10px] font-mono font-bold text-neutral-400 uppercase tracking-widest">
            <Receipt className={`h-4 w-4 ${activeContext === 'expenses' ? 'text-rose-500' : 'text-neutral-500'}`} />
            <span>Beban Ongkos</span>
          </div>

          <div className="mt-4 font-display text-2xl font-black text-rose-500 tracking-tight">
            Rp {biData.totalExpenses.toLocaleString('id-ID')}
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3 border-t border-neutral-800/60 pt-4">
            <div>
              <span className="block text-[9px] font-mono text-neutral-500 uppercase tracking-wider">Potong Laci</span>
              <span className="font-mono text-xs font-bold text-neutral-300">Rp {biData.expLaci.toLocaleString('id-ID')}</span>
            </div>
            <div>
              <span className="block text-[9px] font-mono text-neutral-500 uppercase tracking-wider">Owner Out</span>
              <span className="font-mono text-xs font-bold text-neutral-500">Rp {biData.expOwner.toLocaleString('id-ID')}</span>
            </div>
          </div>
        </div>

        {/* Card 3: Uang Drawer Setoran */}
        <div 
          onClick={() => { setActiveContext('setoran'); setCurrentPage(1); }}
          className={`group relative overflow-hidden rounded-3xl border p-6 cursor-pointer transition-all duration-500 backdrop-blur-md ${
            activeContext === 'setoran'
              ? 'border-emerald-500/70 bg-neutral-900/60 shadow-[0_0_25px_rgba(16,185,129,0.12)]'
              : 'border-neutral-800 bg-neutral-900/40 hover:border-neutral-700/80'
          }`}
        >
          <div className="pointer-events-none absolute right-5 top-5 text-neutral-500 opacity-20 transition-opacity group-hover:opacity-100 flex items-center gap-1.5">
            <span className="text-[9px] font-mono select-none tracking-widest uppercase">Detail</span>
            <Info className="h-3.5 w-3.5" />
          </div>

          <div className="flex items-center gap-2 text-[10px] font-mono font-bold text-neutral-400 uppercase tracking-widest">
            <DollarSign className={`h-4 w-4 ${activeContext === 'setoran' ? 'text-emerald-500' : 'text-neutral-500'}`} />
            <span>Wajib Setor Kasir</span>
          </div>

          <div className="mt-4 font-display text-2xl font-black text-emerald-500 tracking-tight">
            Rp {biData.requiredDrawerSetoran.toLocaleString('id-ID')}
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3 border-t border-neutral-800/60 pt-4">
            <div>
              <span className="block text-[9px] font-mono text-neutral-500 uppercase tracking-wider">Cash Lapangan</span>
              <span className="font-mono text-xs font-bold text-neutral-300">Rp {biData.totalCashCollected.toLocaleString('id-ID')}</span>
            </div>
            <div>
              <span className="block text-[9px] font-mono text-neutral-500 uppercase tracking-wider">Bank QRIS/Trf</span>
              <span className="font-mono text-xs font-bold text-emerald-600">Rp {biData.bankPayments.toLocaleString('id-ID')}</span>
            </div>
          </div>
        </div>

        {/* Card 4: Piutang Berjalan */}
        <div 
          onClick={() => { setActiveContext('outstanding'); setCurrentPage(1); }}
          className={`group relative overflow-hidden rounded-3xl border p-6 cursor-pointer transition-all duration-500 backdrop-blur-md ${
            activeContext === 'outstanding'
              ? 'border-sky-500/70 bg-neutral-900/60 shadow-[0_0_25px_rgba(56,189,248,0.12)]'
              : 'border-neutral-800 bg-neutral-900/40 hover:border-neutral-700/80'
          }`}
        >
          <div className="pointer-events-none absolute right-5 top-5 text-neutral-500 opacity-20 transition-opacity group-hover:opacity-100 flex items-center gap-1.5">
            <span className="text-[9px] font-mono select-none tracking-widest uppercase">Detail</span>
            <Info className="h-3.5 w-3.5" />
          </div>

          <div className="flex items-center gap-2 text-[10px] font-mono font-bold text-neutral-400 uppercase tracking-widest">
            <BookOpen className={`h-4 w-4 ${activeContext === 'outstanding' ? 'text-sky-500' : 'text-neutral-500'}`} />
            <span>Piutang Net</span>
          </div>

          <div className="mt-4 font-display text-2xl font-black text-sky-400 tracking-tight">
            Rp {biData.debtNetMovement.toLocaleString('id-ID')}
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3 border-t border-neutral-800/60 pt-4">
            <div>
              <span className="block text-[9px] font-mono text-neutral-500 uppercase tracking-wider">Bon Baru</span>
              <span className="font-mono text-xs font-bold text-neutral-300">Rp {biData.debtCreatedNew.toLocaleString('id-ID')}</span>
            </div>
            <div>
              <span className="block text-[9px] font-mono text-neutral-500 uppercase tracking-wider">Siklus Flow</span>
              <span className="font-mono text-xs font-bold text-sky-500">
                {biData.debtNetMovement >= 0 ? '+' : ''}{biData.debtNetMovement.toLocaleString('id-ID')}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* GOOGLE WEATHER LIVE FORECAST DECK */}
      <div className="rounded-3xl border border-neutral-800 bg-neutral-900/40 p-6 backdrop-blur-md relative overflow-hidden">
        {/* Decorative Grid Light Pattern */}
        <div className="absolute inset-0 bg-[linear-gradient(rgba(56,189,248,0.015)_1px,transparent_1px),linear-gradient(90deg,rgba(56,189,248,0.015)_1px,transparent_1px)] bg-[size:16px_16px] pointer-events-none" />
        
        {/* Header with Title and Search */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-neutral-800/80 pb-5 relative z-10">
          <div>
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-blue-500/15 flex items-center justify-center text-blue-400 font-bold shadow-[0_0_15px_rgba(56,189,248,0.15)] animate-pulse">
                <CloudSun className="h-4.5 w-4.5" />
              </div>
              <h3 className="font-display text-sm font-black tracking-tight text-white uppercase flex items-center gap-2">
                GOOGLE WEATHER LIVE FORECAST
                <span className="text-[8px] bg-blue-500/25 text-blue-400 px-1.5 py-0.5 rounded font-mono font-bold">LIVE API</span>
              </h3>
            </div>
            <p className="mt-0.5 text-[9px] text-neutral-500 font-mono tracking-wider uppercase">
              DEPARTEMEN METEOROLOGI OPERASIONAL &amp; ANALISIS SITUASIONAL KAHAWA BUi™
            </p>
          </div>

          {/* Interactive Search Tool */}
          <form onSubmit={(e) => handleCitySearch(e)} className="flex items-center gap-2 bg-neutral-950 p-1.5 rounded-2xl border border-neutral-850 w-full md:w-80 shadow-inner">
            <div className="flex items-center gap-1.5 px-3 flex-1">
              <MapPin className="h-4 w-4 text-blue-400 animate-bounce" />
              <input 
                type="text" 
                value={citySearch} 
                onChange={(e) => setCitySearch(e.target.value)}
                placeholder="Cari Kota... (cth: Palu, Jakarta)" 
                className="bg-transparent text-xs text-white font-mono placeholder-neutral-600 outline-none w-full"
              />
            </div>
            <button 
              type="submit" 
              disabled={weatherLoading}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-[10px] font-bold font-mono transition cursor-pointer flex items-center gap-1 shrink-0 disabled:opacity-50 shadow-md"
            >
              {weatherLoading ? (
                <span className="h-3 w-3 border-2 border-white/20 border-t-white rounded-full animate-spin" />
              ) : (
                <span>CARI</span>
              )}
            </button>
          </form>
        </div>

        {/* Error Notification */}
        {weatherError && (
          <div className="mt-5 p-4 rounded-2xl bg-rose-500/10 border border-dashed border-rose-500/20 text-center animate-fadeIn relative z-10">
            <AlertCircle className="h-5 w-5 text-rose-500 mx-auto mb-2" />
            <p className="text-xs text-rose-400 font-mono font-bold uppercase">{weatherError}</p>
            <button 
              type="button" 
              onClick={() => { setCitySearch('Palu'); setLatitude(-0.9006); setLongitude(119.8707); }}
              className="mt-2 text-[10px] font-mono text-neutral-400 hover:text-white underline cursor-pointer"
            >
              Kembali ke Default (Palu, Sulawesi Tengah)
            </button>
          </div>
        )}

        {/* Content Section */}
        {!weatherError && weatherData && (
          <div className="mt-5 grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch relative z-10">
            {/* Left Block: Current Weather Details */}
            <div className="lg:col-span-5 bg-neutral-950/60 border border-neutral-850/60 rounded-2xl p-5 flex flex-col justify-between relative overflow-hidden shadow-lg">
              <div className="absolute top-0 right-0 w-44 h-44 bg-blue-500/5 rounded-full blur-3xl pointer-events-none -mr-10 -mt-10" />
              
              <div>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-[9px] font-mono font-bold text-blue-400 bg-blue-500/10 border border-blue-500/20 rounded-lg px-2 py-0.5 uppercase tracking-wider">
                    <span className="inline-block h-1.5 w-1.5 rounded-full bg-blue-400 animate-pulse" />
                    LIVE - {activeCity.split(',')[0]}
                  </span>
                  <span className="text-[9px] text-neutral-500 font-mono font-medium">Suhu Udara Seketika</span>
                </div>

                <div className="flex items-center gap-5 mt-4">
                  {/* High Contrast Display Temp */}
                  <div className="font-display font-black text-4xl text-white tracking-tighter flex items-start">
                    <span>{Math.round(weatherData.currentTemp)}</span>
                    <span className="text-xl text-blue-400 mt-1">°C</span>
                  </div>

                  {/* Weather Icon Matcher */}
                  <div className="p-3 bg-neutral-900 rounded-2xl border border-neutral-850/80 shadow-md">
                    {(() => {
                      const info = getWeatherDetail(weatherData.weatherCode);
                      if (info.icon === 'Sun') return <Sun className="h-8 w-8 text-amber-500 animate-[spin_10s_linear_infinite]" />;
                      if (info.icon === 'CloudSun') return <CloudSun className="h-8 w-8 text-amber-400" />;
                      if (info.icon === 'CloudRain') return <CloudRain className="h-8 w-8 text-blue-400" />;
                      if (info.icon === 'CloudLightning') return <CloudLightning className="h-8 w-8 text-rose-500 animate-pulse" />;
                      return <Cloud className="h-8 w-8 text-neutral-300" />;
                    })()}
                  </div>

                  <div>
                    <span className="block text-[12px] font-mono font-black text-neutral-200 uppercase tracking-tight">{getWeatherDetail(weatherData.weatherCode).desc}</span>
                    <span className="block text-[9px] text-neutral-500 font-mono mt-0.5 uppercase">Terasa Seperti: {Math.round(weatherData.feelsLike)}°C</span>
                  </div>
                </div>
              </div>

              {/* Weather parameters bar */}
              <div className="grid grid-cols-3 gap-2 mt-5 pt-4 border-t border-neutral-850/60 font-sans">
                <div className="bg-neutral-900/30 p-2.5 rounded-xl border border-neutral-850/45 text-center">
                  <Droplets className="h-4 w-4 text-sky-400 mx-auto mb-1" />
                  <span className="text-[8px] font-mono text-neutral-500 block uppercase font-bold">KELEMBABAN</span>
                  <span className="text-[10px] font-mono font-bold text-neutral-300 mt-0.5 block">{weatherData.humidity}%</span>
                </div>
                <div className="bg-neutral-900/30 p-2.5 rounded-xl border border-neutral-850/45 text-center">
                  <Wind className="h-4 w-4 text-emerald-400 mx-auto mb-2" />
                  <span className="text-[8px] font-mono text-neutral-500 block uppercase font-bold">LAJU ANGIN</span>
                  <span className="text-[10px] font-mono font-bold text-neutral-300 mt-0.5 block">{weatherData.windSpeed} km/h</span>
                </div>
                <div className="bg-neutral-900/30 p-2.5 rounded-xl border border-neutral-850/45 text-center">
                  <CloudRain className="h-4 w-4 text-blue-400 mx-auto mb-1" />
                  <span className="text-[8px] font-mono text-neutral-500 block uppercase font-bold">PRESIPITASI</span>
                  <span className="text-[10px] font-mono font-bold text-neutral-300 mt-0.5 block">{weatherData.precipitation} mm</span>
                </div>
              </div>
            </div>

            {/* Right Block: 5-Day Forecast Grid & Automation Panel */}
            <div className="lg:col-span-7 flex flex-col justify-between gap-4">
              {/* Forecast Row */}
              <div className="bg-neutral-950/45 border border-neutral-850/50 p-4.5 rounded-2xl flex-1 flex flex-col justify-between shadow-lg">
                <span className="text-[9px] font-mono text-neutral-500 uppercase tracking-widest block font-bold">PROYEKSI CUACA 5 HARI DEPAN</span>
                
                <div className="grid grid-cols-5 gap-2 mt-3 flex-1 items-stretch">
                  {weatherData.dailyForecasts.map((f, idx) => {
                    const details = getWeatherDetail(f.code);
                    return (
                      <div key={idx} className="bg-neutral-900/40 border border-neutral-850/40 rounded-xl p-2.5 flex flex-col justify-between items-center text-center transition-all duration-300 hover:border-neutral-800">
                        <span className="text-[8px] font-mono uppercase font-black text-neutral-500 tracking-wider block">{f.dayName}</span>
                        
                        {/* Forecast Icon */}
                        <div className="my-1.5">
                          {details.icon === 'Sun' && <Sun className="h-5 w-5 text-amber-500 animate-pulse" />}
                          {details.icon === 'CloudSun' && <CloudSun className="h-5 w-5 text-amber-400" />}
                          {details.icon === 'CloudRain' && <CloudRain className="h-5 w-5 text-blue-400" />}
                          {details.icon === 'CloudLightning' && <CloudLightning className="h-5 w-5 text-rose-500" />}
                          {details.icon === 'Cloud' && <Cloud className="h-5 w-5 text-neutral-300" />}
                        </div>

                        <span className="text-[8.5px] font-mono font-bold text-neutral-300 uppercase leading-none block line-clamp-1 mb-1">{details.label}</span>

                        <div className="font-mono text-[9px]">
                          <span className="text-white font-black">{Math.round(f.tempMax)}°</span>
                          <span className="text-neutral-550 font-semibold"> / {Math.round(f.tempMin)}°</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Automation Correlation Block */}
              {(() => {
                const tomorrowForecast = weatherData.dailyForecasts[1];
                if (!tomorrowForecast) return null;
                
                const tDetails = getWeatherDetail(tomorrowForecast.code);
                const needsCalibration = weatherMultiplier !== tDetails.mult;

                return (
                  <div className="bg-blue-950/20 border border-blue-500/20 rounded-2xl p-4 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-sm relative overflow-hidden">
                    {/* Inner glowing element */}
                    <div className="absolute left-0 top-0 bottom-0 w-1 bg-gradient-to-b from-blue-500 to-sky-500" />

                    <div className="space-y-1 text-center sm:text-left font-sans">
                      <span className="text-[8.5px] font-mono font-black text-blue-400 uppercase tracking-widest block">💡 KALIBRASI CORRELATION ENGINE™</span>
                      <p className="text-[11px] text-neutral-350 font-medium leading-relaxed max-w-lg">
                        Cuaca nyata besok di <span className="text-white font-bold">{activeCity.split(',')[0]}</span> diproyeksikan <span className="text-blue-400 font-bold uppercase">{tDetails.desc}</span>.
                        Rekomendasi model pengali AI Forecast: <b className="text-white font-mono bg-blue-500/20 border border-blue-500/20 px-1.5 py-0.5 rounded text-[10px]">{tDetails.mult}x</b>.
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setWeatherMultiplier(tDetails.mult);
                        onShowAlert("Kalibrasi Cuaca Sukses", `Pengali K-Forecast berhasil dikalibrasi ke ${tDetails.label} (${tDetails.mult}x)`, "success");
                      }}
                      className={`w-full sm:w-auto px-4 py-2.5 rounded-xl text-[10px] font-mono font-black tracking-wider transition cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap ${
                        needsCalibration
                          ? 'bg-blue-600 hover:bg-blue-500 text-white shadow-[0_0_15px_rgba(59,130,246,0.35)] hover:scale-[1.01]'
                          : 'bg-neutral-900 border border-neutral-850 text-neutral-600 cursor-default'
                      }`}
                    >
                      {needsCalibration ? (
                        <>
                          <RefreshCw className="h-3.5 w-3.5 animate-[spin_3s_linear_infinite]" />
                          <span>TERAPKAN PENGALI CUACA BESOK</span>
                        </>
                      ) : (
                        <span>TELAH TERINTEGRASI (AKTIF)</span>
                      )}
                    </button>
                  </div>
                );
              })()}
            </div>
          </div>
        )}

        {/* Loading Overlay */}
        {weatherLoading && !weatherData && (
          <div className="flex flex-col items-center justify-center py-12 animate-fadeIn relative z-10">
            <RefreshCw className="h-8 w-8 text-blue-500 animate-spin mb-3" />
            <p className="text-xs font-mono text-neutral-500 uppercase tracking-widest">Tengah Menghubungkan ke Google Live Weather...</p>
          </div>
        )}
      </div>

      {/* 2.5 AI-Driven expected revenue forecaster */}
      <div className="rounded-3xl border border-neutral-800 bg-neutral-900/40 p-6 backdrop-blur-md relative overflow-hidden">
        {/* Glow Background Gradient */}
        <div className="absolute top-0 right-0 w-80 h-80 bg-amber-500/5 rounded-full blur-3xl pointer-events-none -mr-20 -mt-20" />
        
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between relative z-10">
          {/* Left panel: Info & Primary forecast */}
          <div className="space-y-4 flex-1">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-amber-500/10 flex items-center justify-center text-amber-500 shadow-[0_0_12px_rgba(232,160,69,0.1)]">
                <Sparkles className="h-4 w-4 animate-pulse" />
              </div>
              <div>
                <h3 className="font-display text-sm font-bold tracking-tight text-white uppercase flex items-center gap-1.5">
                  PREDIKSI OMSET BESOK (K-FORECAST™)
                  <span className="text-[8px] bg-amber-500/20 text-amber-500 px-1.5 py-0.5 rounded font-mono font-bold animate-pulse">INTELLIGENT</span>
                </h3>
                <p className="text-[10px] text-neutral-500 font-mono tracking-wider uppercase">
                  Estimasi revenue hari {forecastData.tomorrowDayName} berdasarkan tren 7 hari terakhir
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-end gap-6 pt-2">
              <div className="space-y-1">
                <span className="block text-[10px] font-mono text-neutral-500 uppercase tracking-widest font-semibold">Estimasi Pendapatan Kotor</span>
                <div className="flex items-baseline gap-2">
                  <span className="font-display text-3xl font-black text-white tracking-tight">
                    Rp {tomorrowAdjustedForecast.toLocaleString('id-ID')}
                  </span>
                  {weatherMultiplier * promoMultiplier !== 1.0 && (
                    <span className="text-xs font-mono font-semibold text-neutral-505 text-neutral-400">
                      (Base: Rp {forecastData.baselineForecast.toLocaleString('id-ID')})
                    </span>
                  )}
                </div>
              </div>

              {/* Confidence badge */}
              <div className="flex items-center gap-2 bg-neutral-950/50 border border-neutral-850 px-3.5 py-2 rounded-2xl">
                <div className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                </div>
                <div>
                  <span className="block text-[8px] font-mono text-neutral-500 uppercase tracking-widest leading-none">Kepercayaan AI</span>
                  <span className="font-mono text-xs font-bold text-emerald-400 leading-normal">{forecastData.confidenceScore}% (Akurat)</span>
                </div>
              </div>
            </div>

            {/* Explanation box */}
            <div className="bg-neutral-950/30 rounded-2xl p-3 border border-neutral-850/60 text-[11px] text-neutral-450 text-neutral-450 leading-relaxed font-normal shadow-inner max-w-2xl">
              <span className="font-mono text-[9px] uppercase tracking-wider font-bold text-amber-500/80 flex items-center gap-1.5">
                <Info className="h-3 w-3 text-amber-500" />
                Matriks Pembentuk Prediksi:
              </span>
              <p className="mt-1">
                Algoritma menggabungkan <b>Weighted Moving Average</b> (stabilitas tren jangka pendek - 50%), <b>Hari-Siklikal</b> (perulangan pola hari {forecastData.tomorrowDayName} - 30%), dan <b>Momentum Akselerasi</b> (perkembangan tren mingguan - 20%).
              </p>
            </div>
          </div>

          {/* Right panel: Live Scenario Adjustment simulation */}
          <div className="w-full lg:w-96 rounded-2xl border border-neutral-800 bg-neutral-950/40 p-4 space-y-4">
            <h4 className="font-mono text-[9px] font-bold uppercase tracking-widest text-neutral-400 flex items-center gap-1.5 border-b border-rose-500/10 border-neutral-850 pb-2">
              <Zap className="h-3 w-3 text-amber-500 animate-bounce" />
              Skenario Simulasi Besok
            </h4>

            {/* Weather adjustment */}
            <div className="space-y-1.5">
              <label className="text-[10px] text-neutral-400 font-bold uppercase tracking-wider block">🌦️ Prakiraan Cuaca</label>
              <div className="grid grid-cols-4 gap-1.5">
                {[
                  { label: 'Cerah', mult: 1.15, text: 'Cerah (+15%)' },
                  { label: 'Normal', mult: 1.0, text: 'Normal (0%)' },
                  { label: 'Gerimis', mult: 0.85, text: 'Gerimis (-15%)' },
                  { label: 'Hujan', mult: 0.70, text: 'Hujan (-30%)' }
                ].map((item) => (
                  <button
                    key={item.label}
                    onClick={() => {
                      setWeatherMultiplier(item.mult);
                    }}
                    className={`rounded-xl py-2 text-[9px] font-mono font-bold border transition cursor-pointer ${
                      weatherMultiplier === item.mult
                        ? 'bg-amber-500 text-neutral-950 border-amber-500 font-extrabold shadow-sm'
                        : 'bg-neutral-950 text-neutral-400 border-neutral-850 hover:border-neutral-700 hover:text-white'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Event/Promo multiplier */}
            <div className="space-y-1.5">
              <label className="text-[10px] text-neutral-400 font-bold uppercase tracking-wider block">🎉 Event / Promos</label>
              <div className="grid grid-cols-4 gap-1.5">
                {[
                  { label: 'Normal', mult: 1.0 },
                  { label: 'Gajian', mult: 1.25 },
                  { label: 'Liburan', mult: 1.30 },
                  { label: 'Weekend', mult: 0.90 }
                ].map((item) => (
                  <button
                    key={item.label}
                    onClick={() => {
                      setPromoMultiplier(item.mult);
                    }}
                    className={`rounded-xl py-2 text-[9px] font-mono font-bold border transition cursor-pointer ${
                      promoMultiplier === item.mult
                        ? 'bg-amber-500 text-neutral-950 border-amber-500 font-extrabold shadow-sm'
                        : 'bg-neutral-950 text-neutral-400 border-neutral-850 hover:border-neutral-700 hover:text-white'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* NEW ADVANCED AI TREND ANALYSIS SUITE (Opsi 1) */}
        <div className="mt-6 border-t border-neutral-800/60 pt-5 space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <span className="text-[10px] font-mono text-amber-400 uppercase tracking-wider font-black flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5 text-amber-500 animate-pulse" />
                ADVANCED AI TREND VELOCITY ENGINE (OPSI 1)
              </span>
              <p className="text-[9px] text-neutral-500 font-mono mt-0.5 uppercase">
                ALGORITMA DIAGNOSTIK HISTORIS S/D {forecastData.todayAnchorStr} • KLIK KARTU HARI UNTUK DETIL
              </p>
            </div>
            
            {/* Trend Summary Indicators */}
            <div className="flex items-center gap-2">
              <div className="bg-neutral-950 px-3 py-1.5 rounded-xl border border-neutral-850 flex items-center gap-2 text-[9px] font-mono">
                <span className="text-neutral-550 text-neutral-500 uppercase">Rata-Rata:</span>
                <span className="text-white font-black">
                  Rp {Math.round(forecastData.salesArray.reduce((acc: number, c: any) => acc + c.amount, 0) / 7).toLocaleString('id-ID')}
                </span>
              </div>
              <div className="bg-neutral-950 px-3 py-1.5 rounded-xl border border-neutral-850 flex items-center gap-2 text-[9px] font-mono">
                <span className="text-neutral-550 text-neutral-500 uppercase">Momentum:</span>
                {forecastData.growthFactor >= 1.05 ? (
                  <span className="text-emerald-400 font-black flex items-center gap-0.5">
                    <TrendingUp className="h-3.5 w-3.5" />
                    AKSELERASI
                  </span>
                ) : forecastData.growthFactor <= 0.95 ? (
                  <span className="text-rose-400 font-black flex items-center gap-0.5">
                    <TrendingDown className="h-3.5 w-3.5" />
                    DESELERASI
                  </span>
                ) : (
                  <span className="text-blue-400 font-black flex items-center gap-0.5">
                    STABIL KONSISTEN
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Interactive grid of 7 days */}
          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2">
            {forecastData.salesArray.map((day: any, idx: number) => {
              const isSelected = selectedHistoricalDay === idx;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setSelectedHistoricalDay(isSelected ? null : idx)}
                  className={`border p-3 rounded-2xl flex flex-col justify-between text-left transition-all duration-300 relative overflow-hidden group h-24 cursor-pointer outline-none ${day.statusColor} ${
                    isSelected ? 'ring-2 ring-amber-500 border-amber-500 scale-[1.01] bg-neutral-900' : 'hover:scale-[1.01]'
                  }`}
                >
                  {/* Subtle Background bar representing height */}
                  {day.amount > 0 && (
                    <div 
                      style={{ height: `${Math.max(10, Math.min(100, (day.amount / (Math.max(...forecastData.salesArray.map((s: any) => s.amount)) || 1)) * 100))}%` }} 
                      className="absolute bottom-0 left-0 right-0 bg-amber-500/5 group-hover:bg-amber-500/10 transition-all pointer-events-none rounded-b-xl"
                    />
                  )}

                  <div className="flex items-center justify-between w-full z-10 relative">
                    <span className="text-[9px] font-mono font-black uppercase text-neutral-400">{day.dayName}</span>
                    <span className={`text-[7px] px-1.5 py-0.5 rounded font-mono font-bold uppercase tracking-wider ${day.statusBadgeColor}`}>
                      {day.statusLabel.replace('🔥 ', '').replace('⚠️ ', '').replace('💤 ', '')}
                    </span>
                  </div>

                  <div className="mt-1.5 z-10 relative">
                    <span className="block text-[11px] font-mono font-extrabold text-white">
                      Rp {day.amount.toLocaleString('id-ID')}
                    </span>
                    {/* Day-to-Day Growth Velocity */}
                    {idx > 0 ? (
                      <span className={`text-[8.5px] font-mono flex items-center gap-0.5 font-bold mt-0.5 ${
                        day.pctChangeFromPrev > 0 ? 'text-emerald-400' : day.pctChangeFromPrev < 0 ? 'text-rose-400' : 'text-neutral-500'
                      }`}>
                        {day.pctChangeFromPrev > 0 ? '+' : ''}
                        {day.pctChangeFromPrev.toFixed(1)}%
                      </span>
                    ) : (
                      <span className="text-[8px] font-mono text-neutral-600 mt-0.5 block font-bold">Awal Baris</span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Expanded AI Diagnostic Breakdown Desk */}
          {selectedHistoricalDay !== null && (() => {
            const day = forecastData.salesArray[selectedHistoricalDay];
            const sum7Days = forecastData.salesArray.reduce((acc: number, c: any) => acc + c.amount, 0);
            const avg7Days = Math.round(sum7Days / 7);
            if (!day) return null;
            return (
              <div className="bg-neutral-950/90 border border-neutral-800 rounded-2xl p-4.5 animate-fadeIn space-y-3 relative overflow-hidden backdrop-blur-md">
                <div className="absolute inset-0 bg-[linear-gradient(rgba(56,189,248,0.015)_1px,transparent_1px),linear-gradient(90deg,rgba(56,189,248,0.015)_1px,transparent_1px)] bg-[size:16px_16px] pointer-events-none" />
                <div className="absolute top-0 right-0 w-32 h-32 bg-amber-500/5 rounded-full blur-2xl pointer-events-none" />
                <div className="absolute left-0 top-0 bottom-0 w-1 bg-amber-500" />
                
                <div className="flex items-center justify-between border-b border-neutral-850 pb-2.5 relative z-10">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-mono font-black text-amber-405 bg-amber-500/10 border border-amber-500/25 px-2 py-0.5 rounded-lg text-amber-400 uppercase">
                      AI DEEP-DIVE STRATEGIST
                    </span>
                    <span className="text-[10px] font-mono text-neutral-400 font-bold uppercase">
                      • ANALISIS DETIL HARI {day.dayNameFull} ({day.dateStr})
                    </span>
                  </div>
                  <button 
                    type="button" 
                    onClick={() => setSelectedHistoricalDay(null)}
                    className="text-[9px] font-mono font-bold text-neutral-500 hover:text-white uppercase transition cursor-pointer"
                  >
                    TUTUP DETIL [X]
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-12 gap-4 relative z-10 font-sans">
                  {/* Performance stats */}
                  <div className="md:col-span-4 space-y-1 bg-neutral-900/60 border border-neutral-850 p-3.5 rounded-xl">
                    <span className="text-[8px] font-mono text-neutral-500 uppercase tracking-widest font-black block">METRIK AKTIVITAS KAS</span>
                    <div className="font-mono text-lg text-white font-black">Rp {day.amount.toLocaleString('id-ID')}</div>
                    
                    <div className="pt-2 text-[10px] font-mono space-y-1.5 text-neutral-400">
                      <div className="flex items-center justify-between">
                        <span>Selisih Rata-Rata:</span>
                        <span className={day.amount >= avg7Days ? 'text-emerald-400 font-bold' : 'text-rose-400 font-bold'}>
                          {avg7Days > 0 ? (((day.amount - avg7Days) / avg7Days) * 100).toFixed(1) : '0.0'}%
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span>Klasifikasi AI:</span>
                        <span className="font-extrabold uppercase text-neutral-200">{day.statusLabel}</span>
                      </div>
                    </div>
                  </div>

                  {/* AI Interpretations and Strategic Actions */}
                  <div className="md:col-span-8 flex flex-col justify-between space-y-2 bg-neutral-900/60 border border-neutral-850 p-3.5 rounded-xl">
                    <div>
                      <span className="text-[8px] font-mono text-neutral-500 uppercase tracking-widest font-black block">REKOMENDASI DAN AUTOMASI OPERASIONAL</span>
                      <p className="text-[11px] text-neutral-300 mt-1 leading-relaxed font-normal">
                        {day.detailDesc} {day.amount > 0 ? (
                          <>
                            Aktivitas penjualan tercatat senilai <span className="font-mono font-black text-white">Rp {day.amount.toLocaleString('id-ID')}</span>. 
                            {day.pctChangeFromPrev > 0 ? (
                              <span> Angka ini mewakili lonjakan percepatan penjualan sebesar <span className="text-emerald-400 font-mono font-bold">+{day.pctChangeFromPrev.toFixed(1)}%</span> dari hari sebelumnya. Selama hari-hari berdaya beli tinggi seperti ini, rekomendasikan staff kasir untuk selalu melakukan upselling paket camilan pelengkap serta memastikan kesiapan bahan baku kopi.</span>
                            ) : day.pctChangeFromPrev < 0 ? (
                              <span> Grafik mendeteksi penurunan omset harian sebesar <span className="text-rose-400 font-mono font-bold">{day.pctChangeFromPrev.toFixed(1)}%</span> dibandingkan periode sebelumnya. Gunakan masa-masa senggang ini untuk melakukan retraining staff, merapikan operasional laci, serta membersihkan peralatan penuang espresso.</span>
                            ) : (
                              <span> Kecepatan omset terpantau bergerak datar. Hal ini menunjukkan suplai dan demand pelanggan Kahawa berada pada titik keseimbangan yang stabil.</span>
                            )}
                          </>
                        ) : (
                          <span>Status harian nihil mengindikasikan libur operasional atau keterlambatan menutup laporan shift dari team kasir lapangan. Harap pastikan kebenaran data pada database.</span>
                        )}
                      </p>
                    </div>
                    {day.amount > 0 && (
                      <div className="pt-2 border-t border-neutral-850/60 flex items-center gap-2">
                        <span className="inline-block h-1.5 w-1.5 rounded-full bg-amber-500 animate-ping" />
                        <span className="text-[9.5px] font-mono text-amber-400">
                          PRO-TIP: Buat kupon kopi diskon khusus sore hari guna mempercepat konsumsi susu segar agar stok berputar seimbang!
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })()}
        </div>
      </div>

      {/* 3. Sub-Widgets & Daily Comparative Chart Layout */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* NEW BI ANALYST SUITE COMPONENT (8 Cols) */}
        <div className="rounded-3xl border border-neutral-800 bg-neutral-900/60 p-6 lg:col-span-8 backdrop-blur-md relative flex flex-col justify-between overflow-hidden shadow-2xl">
          {/* Subtle tech grid background */}
          <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.01)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.01)_1px,transparent_1px)] bg-[size:16px_16px] [mask-image:radial-gradient(ellipse_at_top,transparent_20%,black_70%)] pointer-events-none" />

          {/* Heading with dynamic diagnostic indicators */}
          <div className="relative z-10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-neutral-800/60 font-sans">
            <div>
              <div className="flex items-center gap-2">
                <span className="flex h-5 w-5 items-center justify-center rounded-lg bg-amber-500/10 font-mono text-[9px] font-bold text-amber-500 shadow-[0_0_10px_rgba(232,160,69,0.15)] animate-pulse">BI</span>
                <h3 className="font-display text-sm font-black tracking-tight text-white uppercase">
                  KAHAWA BUi™ BI ANALYST SUITE
                </h3>
              </div>
              <p className="mt-0.5 text-[10px] text-neutral-500 font-mono tracking-wider uppercase">MODUL INTELIJEN BISNIS &amp; DIAGNOSTIK KEUANGAN</p>
            </div>

            {/* Mode selector buttons */}
            <div className="flex flex-wrap gap-1 bg-neutral-950/60 p-1 rounded-xl border border-neutral-850">
              {[
                { id: 'cashflow', label: 'Cash Flow', desc: 'Arus Kas' },
                { id: 'menu_volume', label: 'Produk', desc: 'Porsi Menu' },
                { id: 'debt_ratio', label: 'Kredit', desc: 'Rasio Utama' },
                { id: 'sources', label: 'Sumber Beban', desc: 'Laci vs Owner' }
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => {
                    setBiAnalystMode(tab.id as any);
                    setSelectedDayDetail(null);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-[9px] font-bold uppercase tracking-wider cursor-pointer transition-all duration-300 whitespace-nowrap ${
                    biAnalystMode === tab.id
                      ? 'bg-amber-500 text-neutral-950 font-black shadow-[0_0_12px_rgba(232,160,69,0.2)]'
                      : 'text-neutral-450 hover:text-neutral-250 hover:bg-neutral-900'
                  }`}
                  title={tab.desc}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Contextual description and key insight row */}
          <div className="relative z-10 mt-4 flex flex-col md:flex-row items-start justify-between gap-4 bg-neutral-950/45 p-4 rounded-2xl border border-neutral-850/50">
            <div className="max-w-md">
              <span className="text-[8px] font-mono font-bold text-amber-500 uppercase tracking-widest block">Sudut Pandang Analisis Aktif:</span>
              <p className="text-[11px] text-neutral-350 mt-1 leading-relaxed">
                {biAnalystMode === 'cashflow' && 'Melacak dinamika harian uang rill yang masuk ke kasir (Penjualan Tunai + Angsuran Bon) dibandingkan dengan beban pengeluaran operasional.'}
                {biAnalystMode === 'menu_volume' && 'Distribusi volume porsi makanan dan minuman yang paling sering dipesan pelanggan Kahawa Bui dalam batas waktu filter saat ini.'}
                {biAnalystMode === 'debt_ratio' && 'Monitoring siklus kredit pelanggan. Membandingkan penerbitan Bon Baru (Piutang) vs Pelunasan Hutang yang terkumpul.'}
                {biAnalystMode === 'sources' && 'Menganalisis penghematan kasir dengan meninjau pengeluaran mana yang dipotong dari Laci vs dibayarkan langsung secara pribadi oleh Owner.'}
              </p>
            </div>

            {/* Quick Micro-Insight metrics on current mode */}
            <div className="w-full md:w-auto shrink-0 md:text-right border-t md:border-t-0 border-neutral-850 pt-2.5 md:pt-0 font-sans">
              {biAnalystMode === 'cashflow' && (
                <div>
                  <span className="text-[8px] font-mono text-neutral-500 uppercase tracking-wider block">Efisiensi Profitabilitas</span>
                  <span className="text-sm font-mono font-bold text-emerald-400 font-sans">
                    {biData.brutoTotal > 0 ? `${Math.max(0, 100 - biData.efficiencyRatio)}% Surplus` : '0%'}
                  </span>
                  <span className="block text-[8px] text-neutral-500 mt-0.5 uppercase tracking-wide">dari uang rill masuk</span>
                </div>
              )}
              {biAnalystMode === 'menu_volume' && (
                <div>
                  <span className="text-[8px] font-mono text-neutral-500 uppercase tracking-wider block">Total Volume Terjual</span>
                  <span className="text-sm font-mono font-bold text-amber-500">{allOrderedItems.totalPortions} Porsi</span>
                  <span className="block text-[8px] text-neutral-500 mt-0.5 uppercase tracking-wide">dalam range terpilih</span>
                </div>
              )}
              {biAnalystMode === 'debt_ratio' && (
                <div>
                  <span className="text-[8px] font-mono text-neutral-500 uppercase tracking-wider block">Kesehatan Likuiditas</span>
                  {biData.debtCreatedNew === 0 ? (
                    <span className="text-sm font-mono font-bold text-emerald-400">100% Aman</span>
                  ) : (
                    <span className={`text-sm font-mono font-bold ${
                      biData.debtCollected >= biData.debtCreatedNew ? 'text-emerald-400' : 'text-neutral-400'
                    }`}>
                      {Math.round((biData.debtCollected / biData.debtCreatedNew) * 105)}% Debt Recovery
                    </span>
                  )}
                  <span className="block text-[8px] text-neutral-500 mt-0.5 uppercase tracking-wide">Lunas vs Bon Baru</span>
                </div>
              )}
              {biAnalystMode === 'sources' && (
                <div>
                  <span className="text-[8px] font-mono text-neutral-500 uppercase tracking-wider block">Beban Talangan Kas</span>
                  <span className="text-sm font-mono font-bold text-neutral-200">
                    {biData.totalExpenses > 0 ? `${Math.round((biData.expLaci / biData.totalExpenses) * 100)}% Laci` : '0% Laci'}
                  </span>
                  <span className="block text-[8px] text-neutral-500 mt-0.5 uppercase tracking-wide">per Anggaran Belanja</span>
                </div>
              )}
            </div>
          </div>

          {/* Interactive Chart Display Area */}
          <div className="relative mt-5 min-h-[220px] w-full z-10">
            {chartDays.length === 0 ? (
              <div className="flex h-48 w-full items-center justify-center rounded-2xl bg-neutral-950/30 border border-dashed border-neutral-800">
                <p className="font-mono text-xs text-neutral-500 uppercase tracking-widest text-center px-4">
                  Pilih tanggal filter di atas untuk menampilkan bagan analisis
                </p>
              </div>
            ) : biAnalystMode === 'menu_volume' ? (
              /* TAB 2: MENU VOLUME DISTRIBUTION - Gorgeous horizontal ranking bars */
              <div className="space-y-4 max-h-[240px] overflow-y-auto pr-2 custom-scrollbar py-1">
                {allOrderedItems.sorted.length === 0 ? (
                  <div className="text-center py-8 font-mono text-xs text-neutral-500 uppercase tracking-widest">Tidak ada porsi terjual pada rentang ini</div>
                ) : (
                  allOrderedItems.sorted.map(([name, qty], index) => {
                    const topQty = allOrderedItems.sorted[0][1] || 1;
                    const percentOfTop = Math.round((qty / topQty) * 100);
                    const percentOfTotal = allOrderedItems.totalPortions > 0 
                      ? Math.round((qty / allOrderedItems.totalPortions) * 100) 
                      : 0;

                    return (
                      <div key={name} className="bg-neutral-950/45 p-3 rounded-2xl border border-neutral-850/60 hover:border-neutral-800 transition-all duration-300">
                        <div className="flex items-center justify-between mb-1.5 text-xs font-bold text-neutral-200">
                          <div className="flex items-center gap-2.5">
                            <span className="flex h-5 w-5 items-center justify-center rounded-lg bg-amber-500/15 text-[10px] text-amber-500 shadow-md font-mono">
                              {index + 1}
                            </span>
                            <span>{name}</span>
                          </div>
                          <div className="font-mono flex items-baseline gap-1">
                            <span className="text-neutral-105 text-neutral-250">{qty} Porsi</span>
                            <span className="text-[10px] text-neutral-500">({percentOfTotal}%)</span>
                          </div>
                        </div>
                        {/* Glowing progress slider track */}
                        <div className="h-2 w-full bg-neutral-900 rounded-full overflow-hidden border border-neutral-850/40">
                          <div 
                            style={{ width: `${percentOfTop}%` }} 
                            className={`h-full rounded-full transition-all duration-1000 ${
                              index === 0 
                                ? 'bg-gradient-to-r from-amber-500 to-amber-400 shadow-[0_0_8px_rgba(232,160,69,0.3)]' 
                                : index === 1 
                                ? 'bg-gradient-to-r from-amber-600 to-amber-500' 
                                : 'bg-gradient-to-r from-neutral-600 to-neutral-500'
                            }`}
                          />
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            ) : (
              /* TAB 1, 3, 4: Pure Responsive custom-interactive SVG graphs */
              <div className="w-full">
                <svg className="w-full h-44 overflow-visible" viewBox="0 0 500 160" preserveAspectRatio="none">
                  {/* Grid Lines for Y Axis */}
                  {[0, 0.25, 0.5, 0.75, 1].map((r, idx) => {
                    const yVal = 130 - r * 110;
                    return (
                      <line 
                        key={idx} 
                        x1="25" 
                        y1={yVal} 
                        x2="485" 
                        y2={yVal} 
                        stroke="rgba(255,255,255,0.03)" 
                        strokeDasharray="4 4"
                        strokeWidth="1" 
                      />
                    );
                  })}

                  {/* Draw Daily Pillars and Interactive node groupings */}
                  {chartDays.map((day, dIdx) => {
                    const barCount = chartDays.length;
                    const xGridSpacing = 440 / Math.max(1, barCount - 1);
                    const xPos = 35 + dIdx * xGridSpacing;

                    // Compute height scales dynamically
                    let line1Height = 0;
                    let line2Height = 0;
                    let color1Name = 'amber';
                    let color2Name = 'rose';

                    if (biAnalystMode === 'cashflow') {
                      line1Height = (day.bruto / maxVal) * 110;
                      line2Height = (day.expense / maxVal) * 110;
                      color1Name = 'emerald'; // Cash inflow
                      color2Name = 'rose';    // Expense
                    } else if (biAnalystMode === 'debt_ratio') {
                      const debtMetrics = dailyDebtMap[day.dateLabel] || { newDebt: 0, paidDebt: 0 };
                      const highestVal = Math.max(
                        10000,
                        ...Object.values(dailyDebtMap).map(m => {
                          const typed = m as { newDebt: number; paidDebt: number };
                          return Math.max(typed.newDebt, typed.paidDebt);
                        })
                      ) || 1;
                      line1Height = (debtMetrics.paidDebt / highestVal) * 110; // Pelunasan
                      line2Height = (debtMetrics.newDebt / highestVal) * 110;  // Bon Baru
                      color1Name = 'purple'; // Pelunasan is Violet
                      color2Name = 'sky';    // Bon Baru is Sky blue
                    } else if (biAnalystMode === 'sources') {
                      const sourceMetrics = dailyExpensesBreakdown[day.dateLabel] || { laci: 0, owner: 0 };
                      const highestVal = Math.max(
                        10000,
                        ...Object.values(dailyExpensesBreakdown).map(m => {
                          const typed = m as { laci: number; owner: number };
                          return Math.max(typed.laci, typed.owner);
                        })
                      ) || 1;
                      line1Height = (sourceMetrics.laci / highestVal) * 110;
                      line2Height = (sourceMetrics.owner / highestVal) * 110;
                      color1Name = 'amber'; // Laci kasir
                      color2Name = 'indigo'; // Owner
                    }

                    const isCurrentSelection = selectedDayDetail === dIdx;

                    return (
                      <g 
                        key={dIdx} 
                        className="cursor-pointer group"
                        onClick={() => setSelectedDayDetail(dIdx === selectedDayDetail ? null : dIdx)}
                      >
                        {/* Selected day node highlight bar backdrop */}
                        {isCurrentSelection && (
                          <rect
                            x={xPos - 12}
                            y="10"
                            width="24"
                            height="136"
                            fill="rgba(255,191,0,0.04)"
                            stroke="rgba(245,158,11,0.15)"
                            strokeWidth="1"
                            rx="6"
                          />
                        )}

                        {/* Line 1 Bar column */}
                        <rect
                          x={xPos - (biAnalystMode === 'sources' ? 5 : 4)}
                          y={130 - line1Height}
                          width={biAnalystMode === 'sources' ? "4" : "3"}
                          height={Math.max(1, line1Height)}
                          fill={
                            color1Name.includes('emerald') ? 'url(#emeraldG)' : 
                            color1Name.includes('purple') ? 'url(#purpleG)' : 
                            'url(#amberG)'
                          }
                          rx="1.5"
                          className="transition-all duration-500 group-hover:brightness-110"
                        />

                        {/* Line 2 Bar column */}
                        <rect
                          x={xPos + (biAnalystMode === 'sources' ? 1 : 1)}
                          y={130 - line2Height}
                          width={biAnalystMode === 'sources' ? "4" : "3"}
                          height={Math.max(1, line2Height)}
                          fill={
                            color2Name.includes('rose') ? 'url(#roseG)' : 
                            color2Name.includes('indigo') ? 'url(#indigoG)' : 
                            'url(#skyG)'
                          }
                          rx="1.5"
                          className="transition-all duration-500 group-hover:brightness-110"
                        />

                        {/* Dynamic Interactive circle points for selected days */}
                        {isCurrentSelection && (
                          <>
                            <circle cx={xPos - 2.5} cy={130 - line1Height} r="3" fill="#ffffff" stroke="#22c55e" strokeWidth="1" className="shadow" />
                            <circle cx={xPos + 2.5} cy={130 - line2Height} r="3" fill="#ffffff" stroke="#f43f5e" strokeWidth="1" className="shadow" />
                          </>
                        )}

                        {/* Date axis label tick */}
                        <text
                          x={xPos}
                          y="148"
                          fill={isCurrentSelection ? "#e8a045" : "rgba(255,255,255,0.25)"}
                          fontSize="7.5"
                          textAnchor="middle"
                          fontFamily="monospace"
                          className={`transition-all duration-300 ${isCurrentSelection ? 'font-black scale-110' : 'font-semibold'}`}
                        >
                          {day.dateLabel}
                        </text>
                      </g>
                    );
                  })}

                  {/* Definitions for gorgeous futuristic color fills */}
                  <defs>
                    <linearGradient id="amberG" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#e8a045" />
                      <stop offset="100%" stopColor="#e8a045" stopOpacity="0.05" />
                    </linearGradient>
                    <linearGradient id="emeraldG" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#10b981" />
                      <stop offset="100%" stopColor="#10b981" stopOpacity="0.05" />
                    </linearGradient>
                    <linearGradient id="roseG" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#f43f5e" />
                      <stop offset="100%" stopColor="#f43f5e" stopOpacity="0.05" />
                    </linearGradient>
                    <linearGradient id="skyG" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#0ea5e9" />
                      <stop offset="100%" stopColor="#0ea5e9" stopOpacity="0.05" />
                    </linearGradient>
                    <linearGradient id="purpleG" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#8b5cf6" />
                      <stop offset="100%" stopColor="#8b5cf6" stopOpacity="0.05" />
                    </linearGradient>
                    <linearGradient id="indigoG" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#6366f1" />
                      <stop offset="100%" stopColor="#6366f1" stopOpacity="0.05" />
                    </linearGradient>
                  </defs>
                </svg>

                {/* Inline helpful micro tip */}
                <div className="flex justify-between items-center mt-2.5 px-1 pb-1">
                  <div className="flex items-center gap-3">
                    {biAnalystMode === 'cashflow' && (
                      <>
                        <div className="flex items-center gap-1.5"><span className="h-2 w-2 rounded bg-emerald-500" /><span className="text-[8px] font-mono font-bold text-neutral-400 uppercase">Tunai Rill Masuk</span></div>
                        <div className="flex items-center gap-1.5"><span className="h-2 w-2 rounded bg-rose-500" /><span className="text-[8px] font-mono font-bold text-neutral-400 uppercase">Total Kas Keluar</span></div>
                      </>
                    )}
                    {biAnalystMode === 'debt_ratio' && (
                      <>
                        <div className="flex items-center gap-1.5"><span className="h-2 w-2 rounded bg-purple-500" /><span className="text-[8px] font-mono font-bold text-neutral-400 uppercase">Uang Angsuran Masuk</span></div>
                        <div className="flex items-center gap-1.5"><span className="h-2 w-2 rounded bg-sky-500" /><span className="text-[8px] font-mono font-bold text-neutral-400 uppercase">Bon Baru Terbit</span></div>
                      </>
                    )}
                    {biAnalystMode === 'sources' && (
                      <>
                        <div className="flex items-center gap-1.5"><span className="h-2 w-2 rounded bg-amber-500" /><span className="text-[8px] font-mono font-bold text-neutral-400 uppercase">Potongan Laci Kasir</span></div>
                        <div className="flex items-center gap-1.5"><span className="h-2 w-2 rounded bg-indigo-500" /><span className="text-[8px] font-mono font-bold text-neutral-400 uppercase">Dompet Owner</span></div>
                      </>
                    )}
                  </div>
                  <span className="text-[8px] font-mono text-amber-500 tracking-wider uppercase animate-pulse">👉 Klik salah satu hari untuk rincian mendalam</span>
                </div>
              </div>
            )}
          </div>

          {/* Drill-Down Analysis Panel (Simulating a true AI business advisor) */}
          <div className="relative mt-4 z-10 p-4 rounded-2xl border bg-neutral-950/70 border-neutral-850/60 transition-all duration-500">
            {selectedDayDetail !== null && chartDays[selectedDayDetail] ? (() => {
              const dIdx = selectedDayDetail;
              const day = chartDays[dIdx];
              
              // Extract specialized metrics based on mode
              let interpretationBrief = '';
              let metricsTitle = '';
              let line1Label = '';
              let line2Label = '';
              let line1NumVal = 0;
              let line2NumVal = 0;

              if (biAnalystMode === 'cashflow') {
                metricsTitle = `ARUS KAS HARIAN (${day.dateLabel})`;
                line1Label = 'Uang Tunai Masuk';
                line2Label = 'Beban Pengeluaran';
                line1NumVal = day.bruto;
                line2NumVal = day.expense;
                
                const surplusVal = day.bruto - day.expense;
                if (surplusVal > 300000) {
                  interpretationBrief = `Likuiditas sangat prima! Hasil bersih harian mengalami surplus besar Rp ${surplusVal.toLocaleString('id-ID')}. Sangat aman untuk alokasi restock supply Kahawa.`;
                } else if (surplusVal > 0) {
                  interpretationBrief = `Operasional berjalan seimbang dengan surplus harian tipis Rp ${surplusVal.toLocaleString('id-ID')}. Usahakan optimasi omset dari menu minuman margin tinggi seperti Kopi Susu.`;
                } else if (surplusVal < 0) {
                  interpretationBrief = `Beban belanja laci Rp ${day.expense.toLocaleString('id-ID')} melampaui pemasukan kas Rp ${day.bruto.toLocaleString('id-ID')}. Perketat pencairan piutang di atas meja kasir!`;
                } else {
                  interpretationBrief = 'Nihil aktivitas cashflow rill yang tercatat pada rentang hari ini.';
                }
              } else if (biAnalystMode === 'debt_ratio') {
                const debtMetrics = dailyDebtMap[day.dateLabel] || { newDebt: 0, paidDebt: 0 };
                metricsTitle = `ANALISIS SIKLUS PIUTANG (${day.dateLabel})`;
                line1Label = 'Angsuran Disetor';
                line2Label = 'Bon Baru Terbayar Tempel';
                line1NumVal = debtMetrics.paidDebt;
                line2NumVal = debtMetrics.newDebt;

                const debtNet = debtMetrics.newDebt - debtMetrics.paidDebt;
                if (debtNet > 100000) {
                  interpretationBrief = `Pemberian bon baru berisiko tinggi! Pelanggan berhutang baru Rp ${debtMetrics.newDebt.toLocaleString('id-ID')} jauh melebihi setoran pelunasan yang cuma Rp ${debtMetrics.paidDebt.toLocaleString('id-ID')}. Kurangi tempo kredit!`;
                } else if (debtMetrics.paidDebt > debtMetrics.newDebt) {
                  interpretationBrief = `Kolektibilitas sangat sehat! Penarikan dana piutang lama Rp ${debtMetrics.paidDebt.toLocaleString('id-ID')} berhasil melunasi sirkulasi modal terhambat. Pertahankan!`;
                } else if (debtMetrics.newDebt === 0 && debtMetrics.paidDebt === 0) {
                  interpretationBrief = 'Tidak ada penambahan bon maupun pelunasan piutang lama pada hari ini.';
                } else {
                  interpretationBrief = `Mutasi piutang net relatif seimbang sebesar Rp ${debtNet.toLocaleString('id-ID')}. Likuiditas harian terjaga stabil.`;
                }
              } else if (biAnalystMode === 'sources') {
                const sourceMetrics = dailyExpensesBreakdown[day.dateLabel] || { laci: 0, owner: 0 };
                metricsTitle = `ALOKASI ANGGARAN BELANJA (${day.dateLabel})`;
                line1Label = 'Dipotong dari Laci Kasir';
                line2Label = 'Ditalangi Dompet Owner';
                line1NumVal = sourceMetrics.laci;
                line2NumVal = sourceMetrics.owner;

                if (sourceMetrics.laci > sourceMetrics.owner && sourceMetrics.laci > 150000) {
                  interpretationBrief = `Laci kasir mengalami drainase tinggi Rp ${sourceMetrics.laci.toLocaleString('id-ID')} akibat kebutuhan dilarikan langsung. Pastikan sisa kas muat untuk kembalian transaksi tunai.`;
                } else if (sourceMetrics.owner > sourceMetrics.laci) {
                  interpretationBrief = `Arus kas laci aman terkendali karena sebagian besar belanja dibayarkan mandiri oleh Owner sebesar Rp ${sourceMetrics.owner.toLocaleString('id-ID')}.`;
                } else if (sourceMetrics.laci === 0 && sourceMetrics.owner === 0) {
                  interpretationBrief = 'Tidak ada laporan belanja bahan baku atau beban token operasional yang tercatat hari ini.';
                } else {
                  interpretationBrief = 'Distribusi pengeluaran seimbang antara kas laci kasir lapangan dan modal dana cadangan dari Owner.';
                }
              } else {
                metricsTitle = `METRIK DETAIL (${day.dateLabel})`;
                interpretationBrief = `Data summary index day #${dIdx}`;
              }

              return (
                <div className="animate-fadeIn">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-neutral-850/50 pb-2 mb-3 gap-2">
                    <span className="text-[10px] uppercase font-mono font-black text-amber-500 tracking-widest flex items-center gap-1.5">
                      <span className="h-1.5 w-1.5 rounded-full bg-amber-500 animate-ping" />
                      {metricsTitle}
                    </span>
                    <button 
                      onClick={() => setSelectedDayDetail(null)}
                      className="text-[9px] uppercase font-mono font-bold text-neutral-500 hover:text-neutral-300 transition-all cursor-pointer"
                    >
                      Tutup [X]
                    </button>
                  </div>
                  
                  <div className="grid grid-cols-2 gap-4 mb-3 font-sans">
                    <div className="bg-neutral-900/40 p-2.5 rounded-xl border border-neutral-850/40">
                      <span className="text-[8px] font-mono text-neutral-550 block">{line1Label}</span>
                      <span className="text-xs font-mono font-bold text-neutral-100 mt-1">Rp {line1NumVal.toLocaleString('id-ID')}</span>
                    </div>
                    <div className="bg-neutral-900/40 p-2.5 rounded-xl border border-neutral-850/40">
                      <span className="text-[8px] font-mono text-neutral-550 block">{line2Label}</span>
                      <span className="text-xs font-mono font-bold text-neutral-300 mt-1">Rp {line2NumVal.toLocaleString('id-ID')}</span>
                    </div>
                  </div>

                  <p className="text-[11px] font-mono text-neutral-350 leading-relaxed bg-[#1b1b22]/40 rounded-xl p-3 border border-neutral-800">
                    💡 <b className="text-neutral-200">Rekomendasi Analis:</b> {interpretationBrief}
                  </p>
                </div>
              );
            })() : (
              <div className="flex flex-col items-center justify-center py-2 text-center font-sans">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-amber-500 animate-pulse" />
                  <span className="text-[10px] font-mono uppercase font-black tracking-widest text-neutral-400">PILIHAN DRILL-DOWN AKTIF</span>
                </div>
                <p className="mt-1 text-xs text-neutral-500 font-mono tracking-wider max-w-sm">
                  {biAnalystMode === 'menu_volume' 
                    ? 'Menampilkan visualisasi porsi perbandingan pangsa pasar seluruh kategori di atas.' 
                    : 'Pilih grafik di atas untuk memanggil modul diagnosa rekomendasi aksi dari AI Analyst.'
                  }
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Dynamic widgets (4 Cols) */}
        <div className="grid grid-cols-1 gap-4 lg:col-span-4 sm:grid-cols-2 lg:grid-cols-1">
          {/* Menu Terlaris */}
          <div className="rounded-3xl border border-neutral-800 bg-neutral-900/40 p-6 backdrop-blur-md">
            <h4 className="font-display text-xs font-bold uppercase tracking-wider text-neutral-400">
              🏆 MENU PALING LARIS
            </h4>
            <div className="mt-4 space-y-3.5">
              {biData.topSellers.length === 0 ? (
                <div className="text-center py-4 text-xs font-mono text-neutral-600 uppercase">Nihil data penjualan</div>
              ) : (
                biData.topSellers.map((item, index) => (
                  <div key={index} className="flex items-center justify-between bg-neutral-950/40 border border-neutral-850/50 rounded-2xl p-2.5">
                    <div className="flex items-center gap-3">
                      <span className="flex h-5 w-5 items-center justify-center rounded-xl bg-amber-500/10 font-mono text-[10px] font-bold text-amber-500 shadow-[0_0_10px_rgba(232,160,69,0.1)]">
                        {index + 1}
                      </span>
                      <span className="text-xs font-bold text-neutral-200">{item.name}</span>
                    </div>
                    <span className="font-mono text-xs font-semibold text-neutral-450 text-neutral-400">{item.qty} Porsi</span>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Efficiency Operational metrics card */}
          <div className="rounded-3xl border border-neutral-800 bg-neutral-900/40 p-6 backdrop-blur-md">
            <h4 className="font-display text-xs font-bold uppercase tracking-wider text-neutral-400">
              📊 EFISIENSI OPERASIONAL
            </h4>
            <div className="mt-4">
              <div className="flex items-baseline gap-2">
                <span className={`font-display text-4xl font-black tracking-tight ${
                  biData.efficiencyRatio > 40 ? 'text-rose-500' : 'text-emerald-500'
                }`}>
                  {biData.efficiencyRatio}%
                </span>
                <span className="text-[10px] text-neutral-500 font-mono uppercase tracking-widest font-bold">Cost Ratio</span>
              </div>
              <p className="mt-2 text-xs text-neutral-450 leading-relaxed font-medium">
                Persentase ongkos belanja laci dibanding omset kotor harian. Batas aman rasio adalah <b>maksimal 40%</b>.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* 4. Contextual Log Records Table */}
      <div className="overflow-hidden rounded-3xl border border-neutral-800 bg-neutral-900/40 shadow-2xl backdrop-blur-md">
        <div className="flex flex-col gap-4 border-b border-neutral-800/80 bg-neutral-900/20 p-6 sm:flex-row sm:items-center sm:justify-between">
          <h3 className="font-display text-sm font-bold text-neutral-100 flex items-center gap-2.5 uppercase tracking-wider">
            <span className="h-2 w-2 rounded-full bg-amber-500 animate-pulse" />
            {activeContext === 'expenses' ? 'Jurnal Jasa & Pengeluaran laci' : 'Log Jurnal Transaksi Kasir'}
          </h3>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search className="absolute top-2.5 left-3 h-4 w-4 text-neutral-500" />
              <input
                type="text"
                placeholder="Cari transaksi..."
                value={searchQuery}
                onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }}
                className="w-48 rounded-2xl border border-neutral-800 bg-neutral-950 py-2.5 pr-4 pl-9 text-xs text-neutral-200 outline-none focus:border-amber-500/50"
              />
            </div>

            <select
              value={pageSize}
              onChange={(e) => { setPageSize(Number(e.target.value)); setCurrentPage(1); }}
              className="rounded-2xl border border-neutral-800 bg-neutral-950 px-3.5 py-2.5 text-xs font-bold text-neutral-400 outline-none"
            >
              <option value={10}>10 Baris</option>
              <option value={20}>20 Baris</option>
              <option value={50}>50 Baris</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          {activeContext === 'expenses' ? (
            <table className="w-full text-left text-neutral-100">
              <thead className="bg-[#15151a] font-mono text-xs uppercase tracking-wider text-neutral-400 border-b border-neutral-800">
                <tr>
                  <th className="py-3 px-5">ID</th>
                  <th className="py-3 px-5">Tanggal</th>
                  <th className="py-3 px-5">Deskripsi Keperluan</th>
                  <th className="py-3 px-5">Kategori</th>
                  <th className="py-3 px-5">Sumber Dana</th>
                  <th className="py-3 px-5 text-right">Nominal</th>
                  {role === 'Superadmin' && <th className="py-3 px-5 text-center">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-800/60 font-sans text-xs">
                {paginatedLogs.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-neutral-550 text-neutral-500 font-mono">
                      Tidak ada catatan pengeluaran
                    </td>
                  </tr>
                ) : (
                  (paginatedLogs as Expense[]).map((exp) => (
                    <tr key={exp.id} className="hover:bg-neutral-900/40 transition">
                      <td className="py-3 px-5 font-mono text-[10px] text-neutral-400">{exp.id}</td>
                      <td className="py-3 px-5 whitespace-nowrap">
                        {formatTimestampDisplay(exp.timestamp, 'date')}
                      </td>
                      <td className="py-3 px-5 font-medium">{exp.description}</td>
                      <td className="py-3 px-5">
                        <span className="rounded-md bg-neutral-800 px-2.5 py-1 text-[10px] font-medium text-neutral-300">
                          {exp.category}
                        </span>
                      </td>
                      <td className="py-3 px-5">
                        <span className={`inline-block py-0.5 rounded text-[10px] ${
                          exp.paymentSource === 'Laci Kasir' ? 'text-amber-500' : 'text-neutral-500'
                        }`}>
                          {exp.paymentSource}
                        </span>
                      </td>
                      <td className="py-3 px-5 text-right font-mono font-medium text-rose-500">
                        Rp {exp.amount.toLocaleString('id-ID')}
                      </td>
                      {role === 'Superadmin' && (
                        <td className="py-3 px-5 text-center">
                          <div className="flex justify-center gap-1.5">
                            <button 
                              onClick={() => setEditingExp(exp)}
                              className="rounded-md border border-neutral-800 p-1 hover:border-amber-500/50 hover:bg-neutral-950 text-neutral-400 hover:text-amber-500 transition"
                            >
                              <Edit3 className="h-3 w-3" />
                            </button>
                            <button 
                              onClick={() => {
                                if (confirm("Apakah anda yakin ingin menghapus data pengeluaran ini secara permanen?")) {
                                  onDeleteExpense(exp.id);
                                  onShowAlert("Catatan Pengeluaran Dihapus", "Operasi data berhasil merekonsiliasi jurnal.", "success");
                                }
                              }}
                              className="rounded-md border border-neutral-800 p-1 hover:border-red-500/50 hover:bg-neutral-950 text-neutral-400 hover:text-red-500 transition"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          ) : (
            <table className="w-full text-left text-neutral-100">
              <thead className="bg-[#15151a] font-mono text-xs uppercase tracking-wider text-neutral-400 border-b border-neutral-800">
                <tr>
                  <th className="py-3 px-5">ID Jurnal</th>
                  <th className="py-3 px-5">Waktu Shift</th>
                  <th className="py-3 px-5">Nama Debitur/Umum</th>
                  <th className="py-3 px-5">Rincian Belanja</th>
                  <th className="py-3 px-5">Jumlah Tagihan</th>
                  <th className="py-3 px-5">Uang Masuk</th>
                  <th className="py-3 px-5">Sisa Bon</th>
                  <th className="py-3 px-5 text-right">Metode</th>
                  {role === 'Superadmin' && <th className="py-3 px-5 text-center">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-800/60 font-sans text-xs">
                {paginatedLogs.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-8 text-center text-neutral-500 font-mono">
                      Tidak ada catatan transaksi
                    </td>
                  </tr>
                ) : (
                  (paginatedLogs as Transaction[]).map((tx) => (
                    <tr key={tx.id} className="hover:bg-neutral-900/40 transition">
                      <td className="py-3 px-5 font-mono text-[10px] text-neutral-400">{tx.id}</td>
                      <td className="py-3 px-5 whitespace-nowrap">
                        {formatTimestampDisplay(tx.timestamp, 'date')}&nbsp;
                        <span className="font-mono text-[9px] text-neutral-500">
                          {formatTimestampDisplay(tx.timestamp, 'time')}
                        </span>
                      </td>
                      <td className="py-3 px-5 font-medium">{tx.customerName}</td>
                      <td className="py-3 px-5 max-w-[150px] truncate" title={tx.items}>
                        {tx.items || '--'}
                      </td>
                      <td className="py-3 px-5 font-mono text-neutral-300">Rp {tx.totalBill.toLocaleString('id-ID')}</td>
                      <td className="py-3 px-5 font-mono text-emerald-500 font-medium">Rp {tx.paymentReceived.toLocaleString('id-ID')}</td>
                      <td className={`py-3 px-5 font-mono font-medium ${tx.debt > 0 ? 'text-rose-500' : 'text-neutral-500'}`}>
                        Rp {tx.debt.toLocaleString('id-ID')}
                      </td>
                      <td className="py-3 px-5 text-right whitespace-nowrap">
                        <span className="rounded-md bg-neutral-800 px-2.5 py-1 text-[10px] font-medium text-neutral-300">
                          {tx.paymentMethod}
                        </span>
                      </td>
                      {role === 'Superadmin' && (
                        <td className="py-3 px-5 text-center">
                          <div className="flex justify-center gap-1.5">
                            <button 
                              onClick={() => setEditingTx(tx)}
                              className="rounded-md border border-neutral-800 p-1 hover:border-amber-500/50 hover:bg-neutral-950 text-neutral-400 hover:text-amber-500 transition"
                            >
                              <Edit3 className="h-3 w-3" />
                            </button>
                            <button 
                              onClick={() => {
                                if (confirm("Apakah anda yakin ingin menghapus transaksi ini?")) {
                                  onDeleteTransaction(tx.id);
                                  onShowAlert("Jurnal Transaksi Dihapus", "Operasi data berhasil merekonsiliasi jurnal.", "success");
                                }
                              }}
                              className="rounded-md border border-neutral-800 p-1 hover:border-red-500/50 hover:bg-neutral-950 text-neutral-400 hover:text-red-500 transition"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}
        </div>

        {/* Dynamic Pagination Controls */}
        <div className="flex flex-col gap-4 border-t border-neutral-800 bg-neutral-900/40 p-4 sm:flex-row sm:items-center sm:justify-between text-xs">
          <p className="text-neutral-500 uppercase tracking-widest font-mono text-[10px]">
            Halaman {currentPage} Dari {totalPages} ({currentRecordsFiltered.length} Jurnal)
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

      {/* ==================================================== */}
      {/* 5. MODAL OVERLAY EDIT TRANSACTION FORM */}
      {/* ==================================================== */}
      {editingTx && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-neutral-950/80 p-4 backdrop-blur-md">
          <div className="w-full max-w-lg rounded-3xl border border-neutral-800 bg-neutral-900/95 p-7 shadow-2xl backdrop-blur-xl">
            <h3 className="font-display text-base font-bold text-neutral-100 uppercase tracking-tight flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-xl bg-amber-500/10 flex items-center justify-center text-amber-500 shadow-[0_0_15px_rgba(232,160,69,0.15)]">
                <Edit3 className="h-4 w-4" />
              </span>
              Koreksi Jurnal POS
            </h3>
            <p className="mt-2 font-mono text-[9px] text-neutral-500 uppercase tracking-wider font-bold">
              ID Jurnal: {editingTx.id} | Cashier: {editingTx.cashier}
            </p>

            <div className="mt-5 space-y-4">
              <div>
                <label className="text-[10px] font-mono font-bold uppercase tracking-widest text-neutral-400">Nama Pelanggan / Debitur</label>
                <input 
                  type="text" 
                  value={editingTx.customerName}
                  onChange={(e) => setEditingTx({ ...editingTx, customerName: e.target.value })}
                  className="mt-2 w-full rounded-2xl border border-neutral-800 bg-neutral-950 p-3.5 text-xs text-neutral-100 outline-none focus:border-amber-500/50"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-[10px] font-mono font-bold uppercase tracking-widest text-neutral-400">Total Tagihan (Rp)</label>
                  <input 
                    type="number" 
                    value={editingTx.totalBill}
                    onChange={(e) => {
                      const b = Number(e.target.value);
                      const d = Math.max(0, b - editingTx.paymentReceived);
                      setEditingTx({ ...editingTx, totalBill: b, debt: d });
                    }}
                    className="mt-2 w-full rounded-2xl border border-neutral-800 bg-neutral-950 p-3.5 text-xs text-neutral-100 outline-none focus:border-amber-500/50 font-mono"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-mono font-bold uppercase tracking-widest text-neutral-400">Tunai Diterima (Rp)</label>
                  <input 
                    type="number" 
                    value={editingTx.paymentReceived}
                    onChange={(e) => {
                      const p = Number(e.target.value);
                      const d = Math.max(0, editingTx.totalBill - p);
                      setEditingTx({ ...editingTx, paymentReceived: p, debt: d });
                    }}
                    className="mt-2 w-full rounded-2xl border border-neutral-800 bg-neutral-950 p-3.5 text-xs text-neutral-100 outline-none focus:border-amber-500/50 font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-[10px] font-mono font-bold uppercase tracking-widest text-neutral-400">Tunggakan Bon (Rp)</label>
                  <input 
                    type="number" 
                    disabled
                    value={editingTx.debt}
                    className="mt-2 w-full rounded-2xl border border-neutral-800 bg-neutral-950/65 p-3.5 text-xs text-neutral-500 outline-none font-mono"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-mono font-bold uppercase tracking-widest text-neutral-400">Metode Bayar</label>
                  <select 
                    value={editingTx.paymentMethod}
                    onChange={(e) => setEditingTx({ ...editingTx, paymentMethod: e.target.value as any })}
                    className="mt-2 w-full rounded-2xl border border-neutral-800 bg-neutral-950 p-3.5 text-xs text-neutral-300 outline-none focus:border-amber-500/50"
                  >
                    <option value="Penjualan">Penjualan Tunai</option>
                    <option value="Penjualan TF/QRIS">Penjualan Bank (QRIS)</option>
                    <option value="Pembayaran Hutang">Pelunasan Tunai</option>
                    <option value="Pembayaran Hutang TF/QRIS">Pelunasan QRIS</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="mt-7 flex justify-end gap-3 font-semibold">
              <button 
                onClick={() => setEditingTx(null)}
                className="rounded-2xl border border-neutral-800 bg-neutral-950 py-3 px-5 text-xs text-neutral-400 hover:text-neutral-250 hover:border-neutral-700 transition cursor-pointer"
              >
                Batal
              </button>
              <button 
                onClick={() => {
                  onEditTransaction(editingTx);
                  setEditingTx(null);
                  onShowAlert("Jurnal POS Diperbaharui", "Sinkronisasi buku kas otomatis dirubah.", "success");
                }}
                className="rounded-2xl bg-amber-500 py-3 px-5 text-xs text-neutral-950 hover:bg-amber-400 hover:shadow-[0_0_15px_rgba(232,160,69,0.25)] transition cursor-pointer"
              >
                Simpan Koreksi
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================================================== */}
      {/* 6. MODAL OVERLAY EDIT EXPENSE FORM */}
      {/* ==================================================== */}
      {editingExp && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-neutral-950/80 p-4 backdrop-blur-md">
          <div className="w-full max-w-lg rounded-3xl border border-neutral-800 bg-neutral-900/95 p-7 shadow-2xl backdrop-blur-xl">
            <h3 className="font-display text-base font-bold text-neutral-100 uppercase tracking-tight flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-xl bg-amber-500/10 flex items-center justify-center text-amber-500 shadow-[0_0_15px_rgba(232,160,69,0.15)]">
                <Edit3 className="h-4 w-4" />
              </span>
              Koreksi Riwayat Biaya
            </h3>
            <p className="mt-2 font-mono text-[9px] text-neutral-500 uppercase tracking-wider font-bold">
              ID Biaya: {editingExp.id}
            </p>

            <div className="mt-5 space-y-4">
              <div>
                <label className="text-[10px] font-mono font-bold uppercase tracking-widest text-neutral-400">Keperluan / Deskripsi</label>
                <input 
                  type="text" 
                  value={editingExp.description}
                  onChange={(e) => setEditingExp({ ...editingExp, description: e.target.value })}
                  className="mt-2 w-full rounded-2xl border border-neutral-800 bg-neutral-950 p-3.5 text-xs text-neutral-100 outline-none focus:border-amber-500/50"
                />
              </div>

              <div>
                <label className="text-[10px] font-mono font-bold uppercase tracking-widest text-neutral-400">Biaya Operasional (Rp)</label>
                <input 
                  type="number" 
                  value={editingExp.amount}
                  onChange={(e) => setEditingExp({ ...editingExp, amount: Number(e.target.value) })}
                  className="mt-2 w-full rounded-2xl border border-neutral-800 bg-neutral-950 p-3.5 text-xs text-neutral-100 outline-none focus:border-amber-500/50 font-mono"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-[10px] font-mono font-bold uppercase tracking-widest text-neutral-400">Kategori Biaya</label>
                  <select 
                    value={editingExp.category}
                    onChange={(e) => setEditingExp({ ...editingExp, category: e.target.value as any })}
                    className="mt-2 w-full rounded-2xl border border-neutral-800 bg-neutral-950 p-3.5 text-xs text-neutral-300 outline-none focus:border-amber-500/50"
                  >
                    <option value="Bahan Baku">Bahan Baku</option>
                    <option value="Operasional">Operasional</option>
                  </select>
                </div>

                <div>
                  <label className="text-[10px] font-mono font-bold uppercase tracking-widest text-neutral-400">Sumber Dana</label>
                  <select 
                    value={editingExp.paymentSource}
                    onChange={(e) => setEditingExp({ ...editingExp, paymentSource: e.target.value as any })}
                    className="mt-2 w-full rounded-2xl border border-neutral-800 bg-neutral-950 p-3.5 text-xs text-neutral-300 outline-none focus:border-amber-500/50"
                  >
                    <option value="Laci Kasir">Laci Kasir (Potong Setoran)</option>
                    <option value="Kantong Owner">Kantong Owner</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="mt-7 flex justify-end gap-3 font-semibold">
              <button 
                onClick={() => setEditingExp(null)}
                className="rounded-2xl border border-neutral-800 bg-neutral-950 py-3 px-5 text-xs text-neutral-400 hover:text-neutral-250 hover:border-neutral-700 transition cursor-pointer"
              >
                Batal
              </button>
              <button 
                onClick={() => {
                  onEditExpense(editingExp);
                  setEditingExp(null);
                  onShowAlert("Catatan Riwayat Diubah", "Sinkronisasi buku kas otomatis dirubah.", "success");
                }}
                className="rounded-2xl bg-amber-500 py-3 px-5 text-xs text-neutral-950 hover:bg-amber-400 hover:shadow-[0_0_15px_rgba(232,160,69,0.25)] transition cursor-pointer"
              >
                Simpan Koreksi
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
