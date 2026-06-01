import React from 'react';
import { Home, Users, Plus, History, Menu } from 'lucide-react';

interface BottomNavProps {
  activeView: string;
  onViewChange: (view: 'home' | 'list' | 'requests' | 'profile') => void;
  onAddClick: () => void;
  onMenuClick: () => void;
}

const BottomNav: React.FC<BottomNavProps> = ({ activeView, onViewChange, onAddClick, onMenuClick }) => {
  return (
    <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-100 pb-safe z-50">
      <div className="max-w-md mx-auto px-6 py-2 flex justify-between items-center relative">
        <button 
          onClick={() => onViewChange('home')}
          className={`flex flex-col items-center gap-1 transition-all ${activeView === 'home' ? 'text-red-600 scale-110' : 'text-gray-400'}`}
        >
          <Home size={22} className={activeView === 'home' ? 'fill-red-50/50' : ''} />
          <span className="text-[10px] font-black uppercase tracking-tighter">হোম</span>
        </button>

        <button 
          onClick={() => onViewChange('list')}
          className={`flex flex-col items-center gap-1 transition-all ${activeView === 'list' ? 'text-red-600 scale-110' : 'text-gray-400'}`}
        >
          <Users size={22} className={activeView === 'list' ? 'fill-red-50/50' : ''} />
          <span className="text-[10px] font-black uppercase tracking-tighter">রক্তদাতা</span>
        </button>

        {/* Center Add Button */}
        <div className="relative -top-6">
          <button 
            onClick={onAddClick}
            className="w-14 h-14 bg-red-600 text-white rounded-full flex items-center justify-center shadow-xl shadow-red-200 border-4 border-white active:scale-90 transition-all"
          >
            <Plus size={28} strokeWidth={3} />
          </button>
        </div>

        <button 
          onClick={() => onViewChange('requests')}
          className={`flex flex-col items-center gap-1 transition-all ${activeView === 'requests' ? 'text-red-600 scale-110' : 'text-gray-400'}`}
        >
          <History size={22} className={activeView === 'requests' ? 'fill-red-50/50' : ''} />
          <span className="text-[10px] font-black uppercase tracking-tighter">রিকোয়েস্ট</span>
        </button>

        <button 
          onClick={onMenuClick}
          className="flex flex-col items-center gap-1 text-gray-400 hover:text-red-600 transition-all"
        >
          <Menu size={22} />
          <span className="text-[10px] font-black uppercase tracking-tighter">মেনু</span>
        </button>
      </div>
    </div>
  );
};

export default BottomNav;
