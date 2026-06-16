import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useAuth } from '@/lib/AuthContext';
import { LogIn, Lock, User, AlertCircle } from 'lucide-react';

export default function Login() {
  const { login, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from?.pathname || '/';

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Already logged in → go straight in
  if (isAuthenticated) {
    navigate(from, { replace: true });
    return null;
  }

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    const session = login(username, password);
    setSubmitting(false);
    if (session) {
      navigate(from, { replace: true });
    } else {
      setError('Credenziali non valide. Riprova.');
    }
  };

  return (
    <div
      className="fixed inset-0 flex items-center justify-center px-6"
      style={{ background: 'radial-gradient(ellipse at center, #0f172a 0%, #020617 100%)' }}
    >
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: 'easeOut' }}
        className="w-full max-w-sm"
      >
        {/* Branding */}
        <div className="flex flex-col items-center mb-8">
          <div className="relative w-20 h-20 mb-4">
            <svg viewBox="0 0 96 96" className="w-full h-full">
              <defs>
                <linearGradient id="loginRing" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#3b82f6" />
                  <stop offset="100%" stopColor="#8b5cf6" />
                </linearGradient>
              </defs>
              <circle cx="48" cy="48" r="44" fill="none" stroke="url(#loginRing)" strokeWidth="4" opacity="0.25" />
              <motion.circle
                cx="48" cy="48" r="44" fill="none" stroke="url(#loginRing)" strokeWidth="4"
                strokeDasharray="276" strokeLinecap="round"
                initial={{ strokeDashoffset: 276 }}
                animate={{ strokeDashoffset: 0 }}
                transition={{ duration: 1.4, ease: 'easeInOut' }}
              />
              <text x="48" y="56" textAnchor="middle" fontSize="20" fontWeight="bold" fill="white" fontFamily="system-ui">360°</text>
            </svg>
          </div>
          <h1 className="text-white text-2xl font-bold tracking-tight">Cunicoli di Orvieto</h1>
          <p className="text-white/45 text-sm mt-1 tracking-[0.15em] uppercase">Tour Virtuale</p>
        </div>

        {/* Login card */}
        <form onSubmit={handleSubmit} className="glass rounded-[1.6rem] p-6 space-y-4">

          <div className="space-y-1.5">
            <label className="text-white/60 text-xs font-medium uppercase tracking-wide">Utente</label>
            <div className="relative">
              <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30" />
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoFocus
                autoComplete="username"
                className="w-full bg-black/30 text-white text-sm rounded-lg pl-10 pr-3 py-2.5 border border-white/10 focus:border-blue-400/60 focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-colors placeholder:text-white/25"
                placeholder="nome utente"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-white/60 text-xs font-medium uppercase tracking-wide">Password</label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30" />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                className="w-full bg-black/30 text-white text-sm rounded-lg pl-10 pr-3 py-2.5 border border-white/10 focus:border-blue-400/60 focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-colors placeholder:text-white/25"
                placeholder="••••••••"
              />
            </div>
          </div>

          {error && (
            <div className="flex items-center gap-2 text-red-300 text-xs bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting || !username || !password}
            className="w-full flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-40 disabled:cursor-not-allowed text-white text-sm font-semibold rounded-lg py-2.5 transition-colors"
          >
            <LogIn className="w-4 h-4" />
            Accedi
          </button>

          {/* Demo credentials hint */}
          <div className="pt-2 border-t border-white/10">
            <p className="text-white/30 text-[11px] leading-relaxed">
              Account demo: <span className="text-white/55">admin / admin123</span> ·{' '}
              <span className="text-white/55">editor / editor123</span> ·{' '}
              <span className="text-white/55">utente / utente123</span>
            </p>
          </div>
        </form>
      </motion.div>
    </div>
  );
}
