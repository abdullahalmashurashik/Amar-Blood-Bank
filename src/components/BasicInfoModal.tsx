import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Droplet, User, Phone, CheckCircle2, ShieldAlert, Sparkles, Heart, X } from 'lucide-react';
import CustomSelect from '@/src/components/ui/CustomSelect';

interface BasicInfoModalProps {
  isOpen: boolean;
  onClose?: () => void;
  initialData?: {
    name?: string;
    bloodGroup?: string;
    phone?: string;
  };
  onSubmit: (data: { name: string; bloodGroup: string; phone: string }) => Promise<void> | void;
  onGoogleSignIn?: () => Promise<boolean>;
  isLoggedIn?: boolean;
}

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'Bombay Blood Group'];

export const BasicInfoModal: React.FC<BasicInfoModalProps> = ({
  isOpen,
  onClose,
  initialData,
  onSubmit,
  onGoogleSignIn,
  isLoggedIn
}) => {
  const [name, setName] = useState(initialData?.name || '');
  const [bloodGroup, setBloodGroup] = useState(initialData?.bloodGroup || '');
  const [phone, setPhone] = useState(initialData?.phone || '');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (initialData) {
      if (initialData.name && !name) setName(initialData.name);
      if (initialData.bloodGroup && !bloodGroup) setBloodGroup(initialData.bloodGroup);
      if (initialData.phone && !phone) setPhone(initialData.phone);
    }
  }, [initialData]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const cleanName = name.trim();
    const cleanBlood = bloodGroup.trim();
    const cleanPhone = phone.trim();

    if (!cleanName || cleanName.length < 2) {
      setError('অনুগ্রহ করে আপনার সঠিক নাম লিখুন');
      return;
    }

    if (!cleanBlood || !BLOOD_GROUPS.includes(cleanBlood)) {
      setError('অনুগ্রহ করে আপনার রক্তের গ্রুপ নির্বাচন করুন');
      return;
    }

    if (!cleanPhone || cleanPhone.length < 10) {
      setError('অনুগ্রহ করে একটি সঠিক ১০ বা ১১ ডিজিটের মোবাইল নম্বর দিন');
      return;
    }

    try {
      setSubmitting(true);
      await onSubmit({
        name: cleanName,
        bloodGroup: cleanBlood,
        phone: cleanPhone
      });
      if (onClose) onClose();
    } catch (err: any) {
      console.error('Error submitting basic info:', err);
      setError('তথ্য জমা দিতে সমস্যা হয়েছে। আবার চেষ্টা করুন।');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/60 backdrop-blur-md overflow-y-auto">
        <motion.div
          initial={{ opacity: 0, scale: 0.9, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.9, y: 20 }}
          transition={{ type: 'spring', damping: 25, stiffness: 300 }}
          className="bg-white rounded-3xl sm:rounded-[32px] shadow-2xl border border-red-100 p-6 sm:p-8 max-w-md w-full mx-auto relative overflow-hidden text-gray-800 my-8"
        >
          {/* Top Decorative Header */}
          <div className="absolute top-0 left-0 right-0 h-3 bg-gradient-to-r from-red-500 via-rose-600 to-red-600" />

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="বন্ধ করুন"
              className="absolute top-5 right-4 w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-500 flex items-center justify-center transition-colors"
            >
              <X size={16} />
            </button>
          )}

          {/* Badge & Icon */}
          <div className="flex flex-col items-center text-center mt-2 mb-6">
            <div className="w-16 h-16 rounded-full bg-red-50 border-2 border-red-100 flex items-center justify-center text-red-600 shadow-inner mb-3 relative">
              <Droplet size={32} className="fill-red-600 animate-pulse" />
              <div className="absolute -top-1 -right-1 bg-amber-400 text-white p-1 rounded-full shadow-sm">
                <Sparkles size={14} />
              </div>
            </div>

            <h2 className="text-xl sm:text-2xl font-black text-gray-900 leading-snug">
              রক্তদাতা হিসেবে আপনার মৌলিক তথ্যগুলো দিন
            </h2>
            <p className="text-xs sm:text-sm font-semibold text-gray-500 mt-1.5 leading-relaxed">
              অন্যান্য রক্তদাতাদের তালিকা দেখতে ও জরুরি প্রয়োজনে সাহায্য পেতে নিচে আপনার তথ্য জমা দিন।
            </p>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <motion.div
                initial={{ opacity: 0, y: -5 }}
                animate={{ opacity: 1, y: 0 }}
                className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs font-bold rounded-2xl flex items-center gap-2"
              >
                <ShieldAlert size={16} className="shrink-0 text-red-500" />
                <span>{error}</span>
              </motion.div>
            )}

            {/* Field 1: Name */}
            <div>
              <label className="block text-xs font-black text-gray-700 mb-1.5 flex items-center gap-1.5">
                <User size={15} className="text-red-500" />
                <span>আপনার পূর্ণ নাম <span className="text-red-500">*</span></span>
              </label>
              <input
                type="text"
                required
                placeholder="যেমন: মোঃ রহিম উল্লাহ"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full bg-gray-50 border border-gray-200 focus:border-red-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-red-100 rounded-2xl p-3 text-sm font-bold text-gray-800 transition-all placeholder:text-gray-300"
              />
            </div>

            {/* Field 2: Blood Group */}
            <div>
              <label className="block text-xs font-black text-gray-700 mb-1.5 flex items-center gap-1.5">
                <Droplet size={15} className="text-red-500" />
                <span>রক্তের গ্রুপ <span className="text-red-500">*</span></span>
              </label>
              <CustomSelect
                label="রক্তের গ্রুপ"
                options={BLOOD_GROUPS}
                value={bloodGroup}
                onChange={(val) => setBloodGroup(val)}
                placeholder="রক্তের গ্রুপ নির্বাচন করুন"
              />
            </div>

            {/* Field 3: Phone */}
            <div>
              <label className="block text-xs font-black text-gray-700 mb-1.5 flex items-center gap-1.5">
                <Phone size={15} className="text-red-500" />
                <span>মোবাইল নম্বর <span className="text-red-500">*</span></span>
              </label>
              <input
                type="tel"
                required
                placeholder="যেমন: 017XXXXXXXX"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full bg-gray-50 border border-gray-200 focus:border-red-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-red-100 rounded-2xl p-3 text-sm font-bold text-gray-800 transition-all placeholder:text-gray-300"
              />
            </div>

            {/* Quick Google Sign In option if not logged in */}
            {!isLoggedIn && onGoogleSignIn && (
              <div className="pt-1">
                <button
                  type="button"
                  onClick={async () => {
                    const success = await onGoogleSignIn();
                    if (success) {
                      // Profile will reload
                    }
                  }}
                  className="w-full py-2.5 px-4 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-2xl text-xs font-bold transition-all flex items-center justify-center gap-2 border border-gray-200"
                >
                  <svg className="w-4 h-4" viewBox="0 0 24 24">
                    <path
                      fill="#4285F4"
                      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                    />
                  </svg>
                  <span>গুগল অ্যাকাউন্ট দিয়ে দ্রুত সাইন ইন করুন</span>
                </button>
              </div>
            )}

            {/* Submit Button */}
            <button
              type="submit"
              disabled={submitting}
              className="w-full bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-700 hover:to-rose-700 text-white font-black py-3.5 px-6 rounded-2xl shadow-lg shadow-red-200 transition-all transform active:scale-[0.98] flex items-center justify-center gap-2 text-sm mt-2"
            >
              {submitting ? (
                <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <>
                  <CheckCircle2 size={18} />
                  <span>তথ্য জমা দিন ও তালিকা দেখুন</span>
                </>
              )}
            </button>
          </form>

          {/* Footer note */}
          <div className="mt-4 pt-3 border-t border-gray-100 text-center">
            <p className="text-[11px] font-medium text-gray-400 flex items-center justify-center gap-1">
              <Heart size={12} className="text-red-500 fill-red-500" />
              আপনার নাম ও রক্তের গ্রুপ অন্য রক্তদাতারা খুঁজে পেতে দেখতে পাবেন।
            </p>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};

export default BasicInfoModal;
