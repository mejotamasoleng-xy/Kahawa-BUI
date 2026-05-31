export type UserRole = 'Superadmin' | 'Operator';

export interface User {
  username: string;
  role: UserRole;
}

export interface MenuItem {
  id: string;
  name: string;
  category: 'Makanan' | 'Minuman';
  priceUmum: number;
  priceKaryawan: number;
}

export interface Transaction {
  id: string; // KB-XXXXXX or KB-PAY-XXXX
  timestamp: string; // ISO date
  customerName: string;
  totalBill: number;
  paymentReceived: number;
  debt: number; // outstanding amount
  paymentMethod: 'Penjualan' | 'Penjualan TF/QRIS' | 'Pembayaran Hutang' | 'Pembayaran Hutang TF/QRIS';
  items: string; // item summary text e.g. "Espresso x2, Croissant x1"
  cashier: string;
}

export interface Expense {
  id: string; // EXP-XXXXX
  timestamp: string; // ISO date
  description: string;
  amount: number;
  category: 'Bahan Baku' | 'Operasional';
  paymentSource: 'Laci Kasir' | 'Kantong Owner';
}

export interface CartItem {
  menuItemId: string;
  name: string;
  priceUmum: number;
  priceKaryawan: number;
  qty: number;
}

export interface InitialData {
  menu: MenuItem[];
  transactions: Transaction[];
  expenses: Expense[];
  users: User[];
}
