import React from 'react';
import { Calendar, Home, Image, Music, Newspaper } from 'lucide-react';
import type { NavTab } from '../types';

interface BottomNavBarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
}

const ITEMS: Array<{ id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'home', label: 'Accueil', icon: Home },
  { id: 'music', label: 'Musique', icon: Music },
  { id: 'gallery', label: 'Galerie', icon: Image },
  { id: 'blog', label: 'Actus', icon: Newspaper },
  { id: 'agenda', label: 'Agenda', icon: Calendar },
];

export const BottomNavBar: React.FC<BottomNavBarProps> = ({ activeTab, onSelectTab }) => {
  return (
    <nav
      className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-[#faf7f2]/95 dark:bg-[#100e0d]/95 backdrop-blur-md border-t border-[#e8dfd4] dark:border-[#241f1c] px-2 py-1.5"
      aria-label="Navigation mobile"
    >
      <div className="flex items-center justify-around">
        {ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onSelectTab(item.id)}
              className={`flex flex-col items-center gap-0.5 px-3 py-1 rounded-lg transition-colors ${
                active
                  ? 'text-[#c62828] dark:text-[#f2be22]'
                  : 'text-[#6e5f56] dark:text-[#9c8d82]'
              }`}
            >
              <Icon className="w-4.5 h-4.5" />
              <span className="text-[11px] font-medium">{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
