import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, MessageSquare, AlertTriangle, Send, CheckCircle2, Heart } from 'lucide-react';
import { db } from '../lib/firebase';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';

interface FeedbackModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: any;
  currentProfile: any;
}

export default function FeedbackModal({ isOpen, onClose, currentUser, currentProfile }: FeedbackModalProps) {
  const [type, setType] = useState<'suggestion' | 'bug' | 'other'>('suggestion');
  const [message, setMessage] = useState('');
  const [name, setName] = useState(currentProfile?.name || currentUser?.displayName || '');
  const [contact, setContact] = useState(currentProfile?.phone || currentUser?.email || '');
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [status, setStatus] = useState<{message: string, type: 'success' | 'error'} | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim()) {
      setStatus({ message: 'মতামত বা বার্তার বিবরণ লিখুন।', type: 'error' });
      return;
    }

    setLoading(true);
    setStatus(null);

    try {
      await addDoc(collection(db, 'feedback'), {
        uid: currentUser?.uid || 'anonymous',
        name: name.trim() || 'Anonymous User',
        contact: contact.trim() || 'No Contact Info',
        type,
        message: message.trim(),
        createdAt: new Date().toISOString()
      });

      setSubmitted(true);
      setMessage('');
      setStatus({ message: 'মতামত সফলভাবে পাঠানো হয়েছে!', type: 'success' });
      setTimeout(() => {
        setSubmitted(false);
        onClose();
        setStatus(null);
      }, 3000);
    } catch (err: any) {
      console.error('Error submitting feedback:', err);
      setStatus({ message: 'মতামত জমা দিতে সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।', type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div id="feedback-modal-overlay" className="fixed inset-0 z-[150] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <AnimatePresence mode="wait">
        <motion.div 
          initial={{ scale: 0.95, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.95, opacity: 0 }}
          className="bg-white max-w-md w-full rounded-[32px] overflow-hidden shadow-2xl border border-gray-50 flex flex-col relative max-h-[90vh]"
        >
          {/* Header */}
          <div className="bg-red-50/50 px-6 py-5 border-b border-red-100/30 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 bg-red-100 rounded-xl flex items-center justify-center text-red-600">
                <MessageSquare size={18} />
              </div>
            </div>
            <button 
              id="close-feedback-modal-btn"
              onClick={onClose}
              className="p-1.5 hover:bg-gray-100 rounded-full transition-colors"
            >
              <X size={18} className="text-gray-400" />
            </button>
          </div>

          {/* Form Content */}
          <div className="p-6 overflow-y-auto text-left flex-grow">
            {submitted ? (
              <motion.div 
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex flex-col items-center justify-center py-8 text-center space-y-4"
              >
                <div className="w-16 h-16 bg-emerald-50 rounded-full flex items-center justify-center text-emerald-500 shadow-inner">
                  <CheckCircle2 size={36} className="animate-bounce" />
                </div>
                <div>
                  <h4 className="font-black text-gray-900 text-base">ধন্যবাদ! মতামত জমা হয়েছে</h4>
                  <p className="text-xs font-bold text-gray-400 mt-1.5 px-4">
                    আপনার গুরুত্বপূর্ণ মন্তব্যটি অ্যাডমিন প্যানেলে পাঠানো হয়েছে। আমরা অ্যাপের অভিজ্ঞতা উন্নত করতে নিয়মিত কাজ করছি।
                  </p>
                </div>
                <div className="flex items-center gap-1 bg-red-50 text-red-600 text-[10px] font-black px-3 py-1.5 rounded-full">
                  <Heart size={10} className="fill-current" />
                  <span>মানবতার কল্যাণে - মুক্তাগাছা ব্লাড ব্যাংক</span>
                </div>
              </motion.div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                {/* Feedback Type Tabs */}
                <div className="space-y-1.5">
                  <label className="text-[11px] sm:text-xs font-black text-gray-500">মন্তব্যের ধরন (Feedback Type)</label>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { id: 'suggestion', label: 'পরামর্শ', icon: MessageSquare, color: 'text-blue-600 bg-blue-50 border-blue-100' },
                      { id: 'bug', label: 'বাগ রিপোর্ট', icon: AlertTriangle, color: 'text-amber-600 bg-amber-50 border-amber-100' },
                      { id: 'other', label: 'অন্যান্য', icon: MessageSquare, color: 'text-gray-600 bg-gray-50 border-gray-100' }
                    ].map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        id={`feedback-type-tab-${t.id}`}
                        onClick={() => setType(t.id as any)}
                        className={`py-2 px-3 rounded-xl border font-black text-xs flex flex-col items-center gap-1.5 transition-all ${
                          type === t.id 
                            ? 'bg-red-600 text-white border-red-600 shadow-md shadow-red-100 scale-105' 
                            : 'bg-white text-gray-600 border-gray-100 hover:border-red-100'
                        }`}
                      >
                        <t.icon size={14} className={type === t.id ? "text-white" : ""} />
                        <span>{t.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Name */}
                <div className="space-y-1">
                  <label className="text-[11px] sm:text-xs font-black text-gray-500">আপনার নাম</label>
                  <input
                    id="feedback-name-input"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="যেমন: আব্দুল্লাহ আল মামুন"
                    className="w-full px-4 py-2.5 bg-gray-50 border border-gray-100 rounded-2xl text-xs sm:text-sm font-bold text-gray-800 focus:outline-none focus:ring-2 focus:ring-red-500 focus:bg-white transition-all shadow-inner"
                  />
                </div>

                {/* Contact */}
                <div className="space-y-1">
                  <label className="text-[11px] sm:text-xs font-black text-gray-500">যোগাযোগের নম্বর / ইমেইল</label>
                  <input
                    id="feedback-contact-input"
                    type="text"
                    value={contact}
                    onChange={(e) => setContact(e.target.value)}
                    placeholder="যেমন: 017xxxxxxxx বা email@example.com"
                    className="w-full px-4 py-2.5 bg-gray-50 border border-gray-100 rounded-2xl text-xs sm:text-sm font-bold text-gray-800 focus:outline-none focus:ring-2 focus:ring-red-500 focus:bg-white transition-all shadow-inner"
                  />
                </div>

                {/* Message Body */}
                <div className="space-y-1">
                  <label className="text-[11px] sm:text-xs font-black text-gray-500">আপনার মন্তব্য / বিবরণের বিস্তারিত</label>
                  <textarea
                    id="feedback-message-textarea"
                    rows={4}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="আপনার মতামত বা সমস্যা সম্পর্কে বিস্তারিত এখানে লিখুন..."
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-100 rounded-2xl text-xs sm:text-sm font-bold text-gray-800 focus:outline-none focus:ring-2 focus:ring-red-500 focus:bg-white transition-all shadow-inner resize-none"
                  />
                </div>

                {/* Footer Buttons */}
                <div className="flex gap-3 pt-2">
                  <button
                    type="button"
                    id="cancel-feedback-btn"
                    onClick={onClose}
                    className="flex-1 py-2.5 border border-gray-200 hover:bg-gray-50 rounded-xl font-black text-xs text-gray-500 text-center transition-all active:scale-95"
                  >
                    বাতিল
                  </button>
                  <button
                    type="submit"
                    id="submit-feedback-btn"
                    disabled={loading}
                    className="flex-1 py-2.5 bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white rounded-xl font-black text-xs flex items-center justify-center gap-1.5 shadow-md shadow-red-100 transition-all active:scale-95"
                  >
                    {loading ? (
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <>
                        <Send size={12} />
                        <span>পাঠিয়ে দিন</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}
          </div>

          {status && (
            <div className={`px-6 py-3 border-t font-black text-xs ${status.type === 'success' ? 'bg-emerald-50 text-emerald-600 border-emerald-100' : 'bg-red-50 text-red-600 border-red-100'}`}>
              {status.message}
            </div>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
