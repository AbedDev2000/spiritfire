import React, { useState, useEffect } from 'react';
import {
  Calendar,
  Home,
  Image,
  Menu,
  Moon,
  Music,
  Newspaper,
  ShieldCheck,
  ShoppingBag,
  Sun,
  X,
} from 'lucide-react';
import type { NavTab } from '../types';
import { LOGO_URL } from '../lib/mediaAssets';

interface TopNavBarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  cartCount: number;
  onOpenCart: () => void;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  isAdmin: boolean;
  pendingCount: number;
}

const BURGER_PRIMARY_NAV: Array<{
  id: NavTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'home', label: 'Accueil', icon: Home },
  { id: 'music', label: 'Musique', icon: Music },
  { id: 'gallery', label: 'Galerie', icon: Image },
  { id: 'blog', label: 'Actualités', icon: Newspaper },
  { id: 'agenda', label: 'Agenda', icon: Calendar },
];

const BURGER_MINISTRY_NAV: Array<{ id: NavTab; label: string; desc: string }> = [
  { id: 'about', label: 'À propos', desc: 'Histoire & équipe du ministère' },
  { id: 'levites', label: 'Vision Lévites', desc: 'Appel, valeurs & engagement' },
  { id: 'shop', label: 'Boutique', desc: 'Albums & éditions Spirit Fire' },
  { id: 'member', label: 'Espace Lévites', desc: 'Répétitions, documents & présences' },
];

export const TopNavBar: React.FC<TopNavBarProps> = ({
  activeTab,
  onSelectTab,
  cartCount,
  onOpenCart,
  theme,
  onToggleTheme,
  isAdmin,
  pendingCount,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, []);

  const navigate = (tab: NavTab) => {
    onSelectTab(tab);
    setMenuOpen(false);
  };

  return (
    <>
      <header className="sticky top-0 z-40 w-full bg-[#faf7f2]/95 dark:bg-[#100e0d]/95 backdrop-blur-md border-b border-[#e8dfd4] dark:border-[#241f1c] transition-colors">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          {/* Brand Logo */}
          <button
            onClick={() => navigate('home')}
            className="flex items-center gap-2.5 shrink-0 text-left group"
            aria-label="Spirit Fire"
          >
            <img
              src={LOGO_URL}
              alt="Logo Spirit Fire"
              className="w-9 h-9 object-contain shrink-0 transition-transform duration-200 group-hover:scale-105"
            />
            <span className="font-headline text-lg font-bold tracking-tight text-[#1f1916] dark:text-[#f7f2ec] whitespace-nowrap">
              Spirit <span className="text-[#c62828] dark:text-[#ef5350]">Fire</span>
            </span>
          </button>

          {/* Compact Right Actions + Always-Visible Burger Menu */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Activer le mode clair' : 'Activer le mode sombre'}
              title={theme === 'dark' ? 'Mode clair' : 'Mode sombre'}
              className="w-9 h-9 rounded-lg inline-flex items-center justify-center text-[#4f433b] dark:text-[#c7bab0] hover:bg-[#efe7dc] dark:hover:bg-[#211c19] transition-colors"
            >
              {theme === 'dark' ? <Sun className="w-[18px] h-[18px]" /> : <Moon className="w-[18px] h-[18px]" />}
            </button>

            <button
              onClick={onOpenCart}
              aria-label="Ouvrir le panier"
              className="relative w-9 h-9 rounded-lg inline-flex items-center justify-center text-[#4f433b] dark:text-[#c7bab0] hover:bg-[#efe7dc] dark:hover:bg-[#211c19] transition-colors"
            >
              <ShoppingBag className="w-[18px] h-[18px]" />
              {cartCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#c62828] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                  {cartCount}
                </span>
              )}
            </button>

            <button
              onClick={() => navigate('admin')}
              className={`hidden sm:inline-flex items-center gap-1.5 px-3.5 h-9 rounded-lg text-xs font-bold whitespace-nowrap transition-colors ${
                activeTab === 'admin'
                  ? 'bg-[#c62828] text-white'
                  : 'bg-[#1f1916] text-[#faf7f2] hover:bg-[#382e29] dark:bg-[#f2be22] dark:text-[#151210] dark:hover:bg-[#ffd24d]'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>{isAdmin ? 'Administration' : 'Admin'}</span>
              {isAdmin && pendingCount > 0 && (
                <span className="ml-0.5 px-1.5 py-0.2 rounded bg-white/25 text-[10px] tabular-nums">
                  {pendingCount}
                </span>
              )}
            </button>

            <button
              onClick={() => setMenuOpen((prev) => !prev)}
              className="w-9 h-9 rounded-lg inline-flex items-center justify-center text-[#1f1916] dark:text-[#f3ede6] hover:bg-[#efe7dc] dark:hover:bg-[#211c19] transition-colors"
              aria-label="Ouvrir le menu"
              aria-expanded={menuOpen}
            >
              {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </header>

      {/* Slide-Over Burger Menu (Desktop & Mobile) */}
      {menuOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex justify-end"
          onClick={() => setMenuOpen(false)}
        >
          <aside
            role="dialog"
            aria-label="Menu de navigation"
            className="w-full max-w-xs sm:max-w-sm h-full bg-[#faf7f2] dark:bg-[#141110] border-l border-[#e8dfd4] dark:border-[#26201c] shadow-2xl flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="h-16 px-5 border-b border-[#e8dfd4] dark:border-[#241f1c] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <img src={LOGO_URL} alt="Spirit Fire" className="w-8 h-8 object-contain" />
                <span className="font-headline text-base font-bold text-[#1f1916] dark:text-[#f7f2ec]">
                  Spirit <span className="text-[#c62828] dark:text-[#ef5350]">Fire</span>
                </span>
              </div>
              <button
                onClick={() => setMenuOpen(false)}
                aria-label="Fermer le menu"
                className="w-9 h-9 rounded-lg inline-flex items-center justify-center text-[#4f433b] dark:text-[#c7bab0] hover:bg-[#efe7dc] dark:hover:bg-[#211c19]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <nav className="flex-1 overflow-y-auto px-4 py-5 space-y-6" aria-label="Menu principal">
              <div className="space-y-1">
                <p className="px-3 pb-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-[#7c6c62] dark:text-[#8f8075]">
                  Navigation
                </p>
                {BURGER_PRIMARY_NAV.map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => navigate(item.id)}
                      className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-semibold transition-colors ${
                        active
                          ? 'bg-[#c62828] text-white'
                          : 'text-[#2f2722] dark:text-[#e6dcd2] hover:bg-[#efe6da] dark:hover:bg-[#211c19]'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="space-y-1 pt-4 border-t border-[#e8dfd4] dark:border-[#241f1c]">
                <p className="px-3 pb-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-[#7c6c62] dark:text-[#8f8075]">
                  Ministère
                </p>
                {BURGER_MINISTRY_NAV.map((item) => {
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => navigate(item.id)}
                      className={`w-full text-left px-3.5 py-2.5 rounded-lg transition-colors ${
                        active
                          ? 'bg-[#efe6da] dark:bg-[#241f1c] text-[#c62828] dark:text-[#f2be22]'
                          : 'text-[#2f2722] dark:text-[#e6dcd2] hover:bg-[#efe6da] dark:hover:bg-[#211c19]'
                      }`}
                    >
                      <div className="text-sm font-semibold">{item.label}</div>
                      <div className="text-xs text-[#6e5f56] dark:text-[#9c8d82] mt-0.5">{item.desc}</div>
                    </button>
                  );
                })}
              </div>
            </nav>

            <div className="p-4 border-t border-[#e8dfd4] dark:border-[#241f1c]">
              <button
                onClick={() => navigate('admin')}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#c62828] hover:bg-[#ad1f1f] text-white text-sm font-bold transition-colors"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>{isAdmin ? 'Administration' : 'Admin'}</span>
                {isAdmin && pendingCount > 0 && (
                  <span className="px-1.5 py-0.2 rounded bg-white/25 text-[10px] tabular-nums">
                    {pendingCount}
                  </span>
                )}
              </button>
            </div>
          </aside>
        </div>
      )}
    </>
  );
};
