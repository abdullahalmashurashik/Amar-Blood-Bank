import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, LogOut, ShieldCheck, Heart, Info, MessageCircle, Settings, User } from 'lucide-react';

interface SideMenuProps {
  isOpen: boolean;
  onClose: () => void;
  onLogout: () => void;
  onAdminPanel: () => void;
  onProfile: () => void;
  userEmail?: string | null;
  userName?: string | null;
  userPhoto?: string | null;
}

const SideMenu: React.FC<SideMenuProps> = ({ 
  isOpen, 
  onClose, 
  onLogout, 
  onAdminPanel,
  onProfile,
  userEmail,
  userName,
  userPhoto
}) => {
  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Overlay */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/40 backdrop-blur-[2px] z-[100]"
          />
          
          {/* Sidebar */}
          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 25, stiffness: 200 }}
            className="fixed top-0 right-0 bottom-0 w-72 bg-white z-[101] shadow-2xl flex flex-col p-6 overflow-y-auto"
          >
            <div className="flex items-center justify-between mb-8">
              <div className="flex items-center gap-2">
                <div className="bg-red-50 p-2 rounded-xl">
                  <Heart className="text-red-500 fill-red-500" size={20} />
                </div>
                <span className="font-black text-gray-900 tracking-tight uppercase">মেনু</span>
              </div>
              <button 
                onClick={onClose}
                className="p-2 hover:bg-gray-100 rounded-full transition-colors"
              >
                <X size={24} className="text-gray-400" />
              </button>
            </div>

            {/* Profile Section */}
            <div className="bg-red-50/50 p-4 rounded-3xl mb-6 flex flex-col items-center text-center gap-2 border border-red-50">
               <img src={userPhoto || ''} className="w-16 h-16 rounded-full border-2 border-white shadow-sm mb-1 object-cover" />
               <div>
                  <p className="font-black text-gray-900 leading-tight">{userName}</p>
                  <p className="text-[10px] font-bold text-gray-400 truncate max-w-[200px]">{userEmail}</p>
               </div>
            </div>

            <div className="flex flex-col gap-2 flex-grow">
               <button 
                onClick={() => { onProfile(); onClose(); }}
                className="flex items-center gap-4 p-4 hover:bg-gray-50 rounded-2xl transition-all group"
               >
                  <div className="p-2 bg-gray-50 group-hover:bg-red-600 group-hover:text-white transition-colors rounded-xl">
                    <User size={20} />
                  </div>
                  <span className="font-bold text-gray-700">আমার প্রোফাইল</span>
               </button>

               <button 
                onClick={() => { onAdminPanel(); onClose(); }}
                className="flex items-center gap-4 p-4 hover:bg-gray-50 rounded-2xl transition-all group"
               >
                  <div className="p-2 bg-gray-50 group-hover:bg-red-600 group-hover:text-white transition-colors rounded-xl">
                    <ShieldCheck size={20} />
                  </div>
                  <span className="font-bold text-gray-700">অ্যাডমিন প্যানেল</span>
               </button>

               <div className="h-[1px] bg-gray-100 my-2 mx-4" />
            </div>

            <div className="mt-auto flex flex-col gap-4">
              <button 
                onClick={onLogout}
                className="flex items-center gap-4 p-4 bg-gray-50 hover:bg-red-50 text-red-600 rounded-2xl transition-all group"
              >
                 <div className="p-2 bg-white rounded-xl shadow-sm">
                   <LogOut size={20} />
                 </div>
                 <span className="font-black uppercase text-xs tracking-widest">লগআউট করুন</span>
              </button>

              <div className="flex flex-col items-center mb-2">
                <p className="text-[10px] font-bold text-gray-400">
                  সহযোগিতায়: {' '}
                  <a 
                    href="https://www.facebook.com/abdullah.al.mashur.bd" 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="text-red-500 hover:text-red-600 transition-colors"
                  >
                    Abdullah Al Mashur (Ashik)
                  </a>
                </p>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};

export default SideMenu;
