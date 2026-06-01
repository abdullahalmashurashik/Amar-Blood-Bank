import React from 'react';
import { motion } from 'motion/react';
import { Droplet, Users, History, Eye, Search, PlusCircle, ShieldCheck } from 'lucide-react';

interface HomeViewProps {
  donorCount: number;
  requestCount: number;
  visitorCount: number;
  onViewList: () => void;
  onViewRequests: () => void;
  onAddDonor: () => void;
  onAddRequest: () => void;
}

const HomeView: React.FC<HomeViewProps> = ({ 
  donorCount, 
  requestCount, 
  visitorCount, 
  onViewList, 
  onViewRequests,
  onAddDonor,
  onAddRequest
}) => {
  return (
    <div className="flex flex-col gap-6 pb-24">
      {/* Hero Section */}
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-white p-6 rounded-[32px] border border-red-50 shadow-sm relative overflow-hidden"
      >
        <div className="absolute top-0 right-0 w-32 h-32 bg-red-50/30 rounded-full -mr-16 -mt-16"></div>
        <div className="relative z-10 flex flex-col gap-4">
          <div className="flex items-center gap-2">
            <div className="bg-red-600 p-2 rounded-xl text-white">
              <Droplet size={20} fill="white" />
            </div>
            <h1 className="text-xl font-black text-gray-900 uppercase tracking-tight">আমার ব্লাড ব্যাংক</h1>
          </div>
          <p className="text-sm font-bold text-gray-500 leading-relaxed">রক্তদান মহান দান! আপনার একব্যাগ রক্ত বাঁচাতে পারে একটি মুমূর্ষু প্রাণ। আজই রক্তদাতা হিসেবে নিবন্ধন করুন।</p>
          <div className="flex gap-2">
            <button 
              onClick={onAddDonor}
              className="flex-1 bg-red-600 text-white font-black py-3 rounded-2xl shadow-lg shadow-red-100 active:scale-95 transition-all text-sm flex items-center justify-center gap-2"
            >
              <PlusCircle size={18} /> দাতা হোন
            </button>
            <button 
              onClick={onAddRequest}
              className="flex-1 bg-white border-2 border-red-100 text-red-600 font-black py-3 rounded-2xl active:scale-95 transition-all text-sm flex items-center justify-center gap-2"
            >
              <History size={18} /> রক্ত খুঁজুন
            </button>
          </div>
        </div>
      </motion.div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 gap-4">
        <motion.div 
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.1 }}
          className="bg-white p-5 rounded-[28px] border border-gray-100 shadow-sm flex flex-col items-center text-center gap-3"
        >
          <div className="w-12 h-12 bg-red-50 rounded-2xl flex items-center justify-center text-red-600">
            <Users size={24} />
          </div>
          <div>
            <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">মোট রক্তদাতা</p>
            <p className="text-2xl font-black text-gray-900">{donorCount}</p>
          </div>
        </motion.div>

        <motion.div 
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.2 }}
          className="bg-white p-5 rounded-[28px] border border-gray-100 shadow-sm flex flex-col items-center text-center gap-3"
        >
          <div className="w-12 h-12 bg-emerald-50 rounded-2xl flex items-center justify-center text-emerald-600">
            <History size={24} />
          </div>
          <div>
            <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">রক্তের রিকোয়েস্ট</p>
            <p className="text-2xl font-black text-gray-900">{requestCount}</p>
          </div>
        </motion.div>

        <motion.div 
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.3 }}
          className="bg-white p-5 rounded-[28px] border border-gray-100 shadow-sm flex flex-col items-center text-center gap-3 col-span-2 flex-row justify-between text-left"
        >
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-blue-50 rounded-2xl flex items-center justify-center text-blue-600 shrink-0">
              <Eye size={24} />
            </div>
            <div>
              <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">মোট ভিজিটর</p>
              <p className="text-2xl font-black text-gray-900">{visitorCount}</p>
            </div>
          </div>
          <div className="bg-blue-50 px-3 py-1 rounded-full flex items-center gap-1">
             <ShieldCheck size={12} className="text-blue-600" />
             <span className="text-[10px] font-black text-blue-600 uppercase">নিরাপদ</span>
          </div>
        </motion.div>
      </div>

      {/* Quick Access List */}
      <div className="flex flex-col gap-3">
        <h2 className="text-sm font-black text-gray-400 uppercase tracking-widest px-2">দ্রুত অ্যাক্সেস</h2>
        <button 
          onClick={onViewList}
          className="w-full bg-white p-4 rounded-2xl border border-gray-100 flex items-center justify-between group active:scale-[0.98] transition-all"
        >
          <div className="flex items-center gap-3">
            <div className="bg-red-50 p-2.5 rounded-xl group-hover:bg-red-600 group-hover:text-white transition-colors">
              <Search size={20} />
            </div>
            <span className="font-bold text-gray-700">রক্তদাতা খুঁজুন</span>
          </div>
          <span className="text-gray-300">→</span>
        </button>

        <button 
          onClick={onViewRequests}
          className="w-full bg-white p-4 rounded-2xl border border-gray-100 flex items-center justify-between group active:scale-[0.98] transition-all"
        >
          <div className="flex items-center gap-3">
            <div className="bg-emerald-50 p-2.5 rounded-xl group-hover:bg-emerald-600 group-hover:text-white transition-colors">
              <History size={20} />
            </div>
            <span className="font-bold text-gray-700">জরুরি রক্তের রিকোয়েস্ট</span>
          </div>
          <span className="text-gray-300">→</span>
        </button>
      </div>
    </div>
  );
};

export default HomeView;
