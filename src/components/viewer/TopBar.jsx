import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { Edit3, ChevronDown, Compass, Info, LogOut, UserCircle } from 'lucide-react';
import { useAuth } from '@/lib/AuthContext';

const ROLE_LABEL = { admin: 'Amministratore', editor: 'Editor', utente: 'Visitatore' };

export default function TopBar({ currentPanorama, panoramas, onSelect, showInfo, onToggleInfo }) {
  const [open, setOpen] = useState(false);
  const [userOpen, setUserOpen] = useState(false);
  const { user, canEdit, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <>
      {(open || userOpen) && (
        <div className="fixed inset-0 z-40" onClick={() => { setOpen(false); setUserOpen(false); }} />
      )}

      <div className="absolute top-0 left-0 right-0 z-50 flex items-center justify-between px-4 pt-3 pb-8"
        style={{ background: 'linear-gradient(to bottom, rgba(0,0,0,0.7) 0%, transparent 100%)', pointerEvents: 'none' }}>

        {/* Left: title */}
        <div className="flex items-center gap-2 pointer-events-auto">
          <Compass className="w-4 h-4 text-blue-400 flex-shrink-0" />
          <span className="text-white font-semibold text-sm tracking-wide drop-shadow-md truncate max-w-[160px]">
            {currentPanorama?.title || 'Vista 360°'}
          </span>
          {currentPanorama?.description && (
            <button
              onClick={onToggleInfo}
              className={`ml-1 w-7 h-7 rounded-full flex items-center justify-center transition-all ${showInfo ? 'glass-pill glass-pill-active' : 'glass-pill'}`}
              title="Info scena"
            >
              <Info className="w-3.5 h-3.5 text-white" />
            </button>
          )}
        </div>

        {/* Right: scene picker + editor + user */}
        <div className="flex items-center gap-2 pointer-events-auto">
          {panoramas.length > 1 && (
            <div className="relative">
              <button
                onClick={() => { setOpen(v => !v); setUserOpen(false); }}
                className="flex items-center gap-1.5 text-white text-xs px-3.5 py-2 rounded-full glass-pill"
              >
                <span className="font-medium">Scene</span>
                <ChevronDown className={`w-3 h-3 transition-transform ${open ? 'rotate-180' : ''}`} />
              </button>

              <AnimatePresence>
                {open && (
                  <motion.div
                    initial={{ opacity: 0, y: -6, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -6, scale: 0.96 }}
                    transition={{ duration: 0.15 }}
                    className="absolute right-0 top-full mt-2 w-60 rounded-2xl overflow-hidden glass-strong"
                  >
                    <div className="p-2 max-h-72 overflow-y-auto">
                      {panoramas.map(p => (
                        <button
                          key={p.id}
                          onClick={() => { onSelect(p); setOpen(false); }}
                          className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-colors ${
                            currentPanorama?.id === p.id ? 'bg-blue-500/20 text-blue-300' : 'text-white/80 hover:bg-white/8'
                          }`}
                        >
                          <div className="w-10 h-10 rounded-lg overflow-hidden flex-shrink-0 bg-white/5">
                            {(p.thumbnail_url || p.image_url) && (
                              <img src={p.thumbnail_url || p.image_url} alt={p.title} className="w-full h-full object-cover" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-medium truncate">{p.title}</p>
                            {p.description && <p className="text-xs text-white/55 truncate mt-0.5">{p.description}</p>}
                          </div>
                          {currentPanorama?.id === p.id && (
                            <div className="w-1.5 h-1.5 rounded-full bg-blue-400 flex-shrink-0 ml-auto" />
                          )}
                        </button>
                      ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}

          {canEdit && (
            <button
              onClick={() => navigate('/admin')}
              className="flex items-center gap-1.5 text-white text-xs px-3.5 py-2 rounded-full glass-pill"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline font-medium">Editor</span>
            </button>
          )}

          {/* User menu */}
          {user && (
            <div className="relative">
              <button
                onClick={() => { setUserOpen(v => !v); setOpen(false); }}
                className="flex items-center gap-1.5 text-white text-xs pl-2.5 pr-3 py-2 rounded-full glass-pill"
                title={user.name}
              >
                <UserCircle className="w-4 h-4 text-blue-300" />
                <span className="hidden sm:inline max-w-[110px] truncate">{user.name}</span>
                <ChevronDown className={`w-3 h-3 transition-transform ${userOpen ? 'rotate-180' : ''}`} />
              </button>

              <AnimatePresence>
                {userOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: -6, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -6, scale: 0.96 }}
                    transition={{ duration: 0.15 }}
                    className="absolute right-0 top-full mt-2 w-52 rounded-2xl overflow-hidden glass-strong"
                  >
                    <div className="px-4 py-3 border-b border-white/10">
                      <p className="text-white text-sm font-medium truncate">{user.name}</p>
                      <p className="text-blue-300/80 text-[11px] mt-0.5">{ROLE_LABEL[user.role] || user.role}</p>
                    </div>
                    <button
                      onClick={handleLogout}
                      className="w-full flex items-center gap-2 px-4 py-3 text-left text-white/80 hover:bg-white/8 transition-colors text-sm"
                    >
                      <LogOut className="w-4 h-4" />
                      Esci
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
