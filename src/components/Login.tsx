import { useState, FormEvent } from 'react';
import { KeyRound, User as UserIcon, ShieldAlert } from 'lucide-react';
import { User } from '../types';
import { KahawaBuiLogo } from './KahawaBuiLogo';

interface LoginProps {
  onLogin: (user: User) => void;
}

export default function Login({ onLogin }: LoginProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const u = username.trim().toLowerCase();
    const p = password.trim();

    if (u === 'admin' && p === 'admin123') {
      onLogin({ username: 'admin', role: 'Superadmin' });
    } else if (u === 'kasir' && p === 'kasir123') {
      onLogin({ username: 'kasir', role: 'Operator' });
    } else {
      setError('Kombinasi Username dan Password salah!');
    }
  };

  return (
    <div className="flex min-h-screen w-screen items-center justify-center bg-neutral-950 p-4 font-sans text-neutral-100 selection:bg-amber-500 selection:text-neutral-950">
      {/* Decorative ambient background glow */}
      <div className="absolute top-1/4 left-1/4 -z-10 h-80 w-80 rounded-full bg-amber-500/10 blur-[100px]" />
      <div className="absolute bottom-1/4 right-1/4 -z-10 h-80 w-80 rounded-full bg-orange-500/10 blur-[100px]" />

      <div className="w-full max-w-md overflow-hidden rounded-3xl border border-neutral-800 bg-neutral-900/40 p-8 shadow-2xl backdrop-blur-md">
        <div className="text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-500/10 text-amber-500 shadow-[0_0_15px_rgba(232,160,69,0.15)]">
            <KahawaBuiLogo className="h-9.5 w-9.5 text-amber-500 animate-[pulse_3s_infinite]" />
          </div>
          <h1 className="mt-4 font-display text-2xl font-bold tracking-tight text-white italic">
            KAHAWA BUI <span className="text-neutral-500 font-normal not-italic">Engine</span>
          </h1>
          <p className="mt-1 font-mono text-xs text-neutral-500 uppercase tracking-widest">
            v5.6 Enterprise PRO
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-8 space-y-4">
          {error && (
            <div className="flex items-center gap-2 rounded-2xl border border-red-900/40 bg-red-950/20 p-3.5 text-sm text-red-400">
              <ShieldAlert className="h-4 w-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className="block text-[10px] font-mono font-bold text-neutral-400 uppercase tracking-widest">
              Username Credential
            </label>
            <div className="relative mt-2">
              <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-neutral-500">
                <UserIcon className="h-4 w-4" />
              </span>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="misal: admin atau kasir"
                className="w-full rounded-2xl border border-neutral-800 bg-neutral-950 py-3 pr-4 pl-10 text-sm text-neutral-100 outline-none transition focus:border-amber-500/50 focus:ring-1 focus:ring-amber-500/20"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-mono font-bold text-neutral-400 uppercase tracking-widest">
              System Password
            </label>
            <div className="relative mt-2">
              <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-neutral-500">
                <KeyRound className="h-4 w-4" />
              </span>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-2xl border border-neutral-800 bg-neutral-950 py-3 pr-4 pl-10 text-sm text-neutral-100 outline-none transition focus:border-amber-500/50 focus:ring-1 focus:ring-amber-500/20"
                required
              />
            </div>
          </div>

          <button
            type="submit"
            className="w-full rounded-2xl bg-amber-500 py-3.5 font-bold text-neutral-950 hover:bg-amber-400 hover:shadow-[0_0_20px_rgba(232,160,69,0.3)] active:scale-[0.98] transition-all duration-300 cursor-pointer uppercase tracking-wider text-xs"
          >
            Masuk Konsol
          </button>
        </form>
      </div>
    </div>
  );
}
