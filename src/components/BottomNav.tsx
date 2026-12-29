import React from 'react';
import { Home, Users, Plus, History, User } from 'lucide-react';

interface BottomNavProps {
  activeView: string;
  onViewChange: (view: 'home' | 'list' | 'requests' | 'profile') => void;
  onAddClick: () => void;
  onProfileClick: () => void;
  userPhoto?: string | null;
  userName?: string | null;
  isLoggedIn?: boolean;
  profileCompletion?: number;
}

const BottomNav: React.FC<BottomNavProps> = ({
  activeView,
  onViewChange,
  onAddClick,
  onProfileClick,
  userPhoto,
  userName,
  isLoggedIn,
  profileCompletion,
}) => {
  return (
    <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-100 pb-safe z-50 transition-colors">
      <div className="max-w-3xl mx-auto px-6 py-2 flex justify-between items-center relative">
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
          onClick={onProfileClick}
          className={`flex flex-col items-center gap-1 transition-all relative ${activeView === 'profile' ? 'text-red-600 scale-110' : 'text-gray-400 hover:text-red-600'}`}
        >
          {isLoggedIn ? (
            <div className={`w-6 h-6 rounded-full overflow-hidden border-2 flex items-center justify-center bg-red-50 ${activeView === 'profile' ? 'border-red-600' : 'border-gray-200'}`}>
              {userPhoto ? (
                <img src={userPhoto} alt={userName || 'প্রোফাইল'} className="w-full h-full object-cover" />
              ) : (
                <span className="text-[10px] font-black text-red-600">{(userName || 'U').charAt(0)}</span>
              )}
            </div>
          ) : (
            <User size={22} />
          )}
          <span className="text-[10px] font-black uppercase tracking-tighter">
            {isLoggedIn ? 'প্রোফাইল' : 'লগইন'}
          </span>
          {isLoggedIn && profileCompletion !== undefined && profileCompletion < 100 && (
            <span className="absolute -top-1 -right-1 bg-red-600 text-white text-[8px] font-black w-4 h-4 rounded-full flex items-center justify-center border-2 border-white animate-pulse">
              !
            </span>
          )}
          {isLoggedIn && profileCompletion !== undefined && profileCompletion === 100 && (
            <span className="absolute -top-1 -right-1 bg-emerald-500 text-white text-[8px] font-black w-4 h-4 rounded-full flex items-center justify-center border-2 border-white">
              ✓
            </span>
          )}
        </button>
      </div>
    </div>
  );
};

export default BottomNav;
