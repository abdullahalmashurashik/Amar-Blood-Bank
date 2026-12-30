import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, LogOut, ShieldCheck, Heart, Info, MessageCircle, MessageSquare, Settings, User, Moon, Sun, HelpCircle, Trash2, QrCode, Compass, Facebook, Building2 } from 'lucide-react';
import { collection, query, where, getDocs, deleteDoc, doc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import FAQSection from './FAQSection';

interface SideMenuProps {
  isOpen: boolean;
  onClose: () => void;
  onLogout: () => void;
  onAdminPanel: () => void;
  onProfile: () => void;
  onReferrals: () => void;
  onChats: () => void;
  onGiveFeedback: () => void;
  onQRScanner: () => void;
  onNearMe: () => void;
  onOrganizations?: () => void;
  userEmail?: string | null;
  userName?: string | null;
  userPhoto?: string | null;
  profileCompletion?: number;
  isProfileComplete?: boolean;
  hasUnreadMessages?: boolean;
}

const SideMenu: React.FC<SideMenuProps> = ({ 
  isOpen, 
  onClose, 
  onLogout, 
  onAdminPanel,
  onProfile,
  onReferrals,
  onChats,
  onGiveFeedback,
  onQRScanner,
  onNearMe,
  onOrganizations,
  userEmail,
  userName,
  userPhoto,
  profileCompletion,
  isProfileComplete,
  hasUnreadMessages
}) => {
  const [isFAQOpen, setIsFAQOpen] = React.useState(false);

  return (
    <>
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
            className="fixed top-0 right-0 bottom-0 w-72 bg-white z-[101] shadow-2xl flex flex-col p-5 overflow-y-auto border-l "
          >
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <div className="bg-red-50 p-1.5 rounded-lg">
                  <Heart className="text-red-500 fill-red-500" size={18} />
                </div>
                <span className="font-black text-gray-900 tracking-tight uppercase text-sm">মেনু</span>
              </div>
              <button 
                onClick={onClose}
                className="p-1.5 hover:bg-gray-100 rounded-full transition-colors"
              >
                <X size={20} className="text-gray-400" />
              </button>
            </div>

            <div className="flex flex-col gap-1.5 flex-grow">
               <button 
                onClick={() => { onProfile(); onClose(); }}
                className="flex items-center gap-3 py-2.5 px-3 hover:bg-gray-50 rounded-xl transition-all group relative"
               >
                  <div className="p-1.5 bg-gray-50 group-hover:bg-red-600 group-hover:text-white transition-colors rounded-lg">
                    <User size={18} />
                  </div>
                  <span className="font-bold text-gray-700 text-sm">আমার প্রোফাইল</span>
                  {isProfileComplete === false && (
                    <span className="ml-auto bg-red-600 text-white text-[8px] font-black px-1.5 py-0.5 rounded-full animate-pulse">
                      অসম্পূর্ণ
                    </span>
                  )}
               </button>

               <button 
                onClick={() => { onNearMe(); onClose(); }}
                className="flex items-center gap-3 py-2.5 px-3 hover:bg-gray-50 rounded-xl transition-all group"
               >
                  <div className="p-1.5 bg-gray-50 group-hover:bg-red-600 group-hover:text-white transition-colors rounded-lg">
                    <Compass size={18} />
                  </div>
                  <span className="font-bold text-gray-700 text-sm">কাছের রক্তদাতা</span>
               </button>

               <button 
                onClick={() => { onReferrals(); onClose(); }}
                className="flex items-center gap-3 py-2.5 px-3 hover:bg-gray-50 rounded-xl transition-all group"
               >
                  <div className="p-1.5 bg-gray-50 group-hover:bg-red-600 group-hover:text-white transition-colors rounded-lg">
                    <User size={18} />
                  </div>
                  <span className="font-bold text-gray-700 text-sm">রেফারেল ড্যাশবোর্ড</span>
               </button>

               {onOrganizations && (
                 <button 
                  onClick={() => { onOrganizations(); onClose(); }}
                  className="flex items-center gap-3 py-2.5 px-3 hover:bg-teal-50/70 rounded-xl transition-all group"
                 >
                    <div className="p-1.5 bg-teal-50 text-teal-600 group-hover:bg-teal-600 group-hover:text-white transition-colors rounded-lg">
                      <Building2 size={18} />
                    </div>
                    <span className="font-bold text-gray-700 text-sm">স্বেচ্ছাসেবী সংগঠন</span>
                 </button>
               )}

               <button 
                onClick={() => { onChats(); onClose(); }}
                className="flex items-center gap-3 py-2.5 px-3 hover:bg-gray-50 rounded-xl transition-all group"
               >
                  <div className="p-1.5 bg-gray-50 group-hover:bg-red-600 group-hover:text-white transition-colors rounded-lg relative">
                    <MessageCircle size={18} />
                    {hasUnreadMessages && (
                      <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-red-600 border-2 border-white rounded-full animate-bounce"></span>
                    )}
                  </div>
                  <span className={`text-sm ${hasUnreadMessages ? 'font-black text-red-600' : 'font-bold text-gray-700'}`}>মেসেজ ও চ্যাট</span>
                  {hasUnreadMessages && (
                    <span className="ml-auto bg-red-600 text-white text-[8px] font-black px-1.5 py-0.5 rounded-full">
                      নতুন বার্তা
                    </span>
                  )}
               </button>

               <button 
                onClick={() => { onAdminPanel(); onClose(); }}
                className="flex items-center gap-3 py-2.5 px-3 hover:bg-gray-50 rounded-xl transition-all group"
               >
                  <div className="p-1.5 bg-gray-50 group-hover:bg-red-600 group-hover:text-white transition-colors rounded-lg">
                    <ShieldCheck size={18} />
                  </div>
                  <span className="font-bold text-gray-700 text-sm">অ্যাডমিন প্যানেল</span>
               </button>

               <button 
                onClick={() => { setIsFAQOpen(true); }}
                className="flex items-center gap-3 py-2.5 px-3 hover:bg-gray-50 rounded-xl transition-all group"
               >
                  <div className="p-1.5 bg-gray-50 group-hover:bg-red-600 group-hover:text-white transition-colors rounded-lg">
                    <HelpCircle size={18} />
                  </div>
                  <span className="font-bold text-gray-700 text-sm">জিজ্ঞাসিত প্রশ্ন</span>
               </button>

               <button 
                onClick={() => { 
                  (window as any).toggleHealthTips?.();
                  onClose();
                }}
                className="flex items-center gap-3 py-2.5 px-3 hover:bg-gray-50 rounded-xl transition-all group"
               >
                  <div className="p-1.5 bg-gray-50 group-hover:bg-red-600 group-hover:text-white transition-colors rounded-lg">
                    <Info size={18} />
                  </div>
                  <span className="font-bold text-gray-700 text-sm">রক্তদান হেলথ টিপস</span>
               </button>

               {/* Give Feedback Option */}
               <button 
                id="sidemenu-give-feedback-btn"
                onClick={() => { 
                  onGiveFeedback();
                  onClose();
                }}
                className="flex items-center gap-3 py-2.5 px-3 hover:bg-gray-50 rounded-xl transition-all group"
               >
                  <div className="p-1.5 bg-gray-50 group-hover:bg-red-600 group-hover:text-white transition-colors rounded-lg">
                    <MessageSquare size={18} />
                  </div>
                  <span className="font-bold text-gray-700 text-sm">মতামত ও বাগ রিপোর্ট</span>
               </button>

               {/* Facebook Group Option */}
               <button 
                onClick={() => { 
                  window.open('https://www.facebook.com/groups/795930106910671/?ref=share&mibextid=NSMWBT', '_blank');
                  onClose();
                }}
                className="flex items-center gap-3 py-2.5 px-3 hover:bg-blue-50 rounded-xl transition-all group"
               >
                  <div className="p-1.5 bg-blue-50 group-hover:bg-[#1877F2] group-hover:text-white text-[#1877F2] transition-colors rounded-lg">
                    <Facebook size={18} />
                  </div>
                  <span className="font-bold text-gray-700 text-sm">ফেসবুক গ্রুপে জয়েন করুন</span>
               </button>

               <div className="h-[1px] bg-gray-100 my-1 mx-2" />
            </div>

            <div className="mt-auto flex flex-col gap-3">
              <button 
                onClick={onLogout}
                className="flex items-center gap-3 py-2.5 px-3 bg-gray-50 hover:bg-red-50 text-red-600 rounded-xl transition-all group"
              >
                 <div className="p-1.5 bg-white rounded-lg shadow-sm">
                   <LogOut size={18} />
                 </div>
                 <span className="font-black uppercase text-[10px] tracking-widest">লগআউট করুন</span>
              </button>

              <div className="flex flex-col items-start mb-1">
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
    <FAQSection isOpen={isFAQOpen} onClose={() => setIsFAQOpen(false)} />
    </>
  );
};

export default SideMenu;
