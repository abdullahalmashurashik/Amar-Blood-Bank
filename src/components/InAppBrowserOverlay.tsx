import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { Chrome, Copy, CheckCircle2, AlertCircle, RefreshCw, X, HelpCircle, ExternalLink } from 'lucide-react';
import confetti from 'canvas-confetti';

interface InAppBrowserOverlayProps {
  onDismiss: () => void;
}

export function isInAppBrowser(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = navigator.userAgent || navigator.vendor || (window as any).opera || '';
  return (
    /FB_IAB/i.test(ua) || // Facebook Instant Articles
    /FBAN/i.test(ua) ||   // Facebook App
    /FBAV/i.test(ua) ||   // Facebook App
    /Instagram/i.test(ua) ||
    /Messenger/i.test(ua) ||
    /WhatsApp/i.test(ua) ||
    /GSA/i.test(ua) ||    // Google Search App
    /Line/i.test(ua) ||
    (/Webkit.*Mobile/i.test(ua) && (/wv/i.test(ua) || /Pinterest/i.test(ua))) // Generic WebView / Pinterest
  );
}

export default function InAppBrowserOverlay({ onDismiss }: InAppBrowserOverlayProps) {
  const [copied, setCopied] = useState(false);
  const [isAndroid, setIsAndroid] = useState(false);

  useEffect(() => {
    setIsAndroid(/Android/i.test(navigator.userAgent));
  }, []);

  const handleCopyLink = async () => {
    try {
      const currentUrl = window.location.href.replace('ais-pre-', 'muktagachabloodbank.netlify.app');
      await navigator.clipboard.writeText(currentUrl);
      setCopied(true);
      confetti({ particleCount: 30, spread: 40, origin: { y: 0.8 } });
      setTimeout(() => setCopied(false), 3000);
    } catch (err) {
      console.error('Failed to copy link:', err);
    }
  };

  const handleOpenInDefaultBrowser = () => {
    const cleanUrl = window.location.href
      .replace(/^https?:\/\//, '')
      .replace('ais-pre-', 'muktagachabloodbank.netlify.app');
    
    // Android Intent format to force open Chrome or default system browser
    const intentUrl = `intent://${cleanUrl}#Intent;scheme=https;action=android.intent.action.VIEW;end`;
    window.location.href = intentUrl;
  };

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
      {/* Background overlay with blur */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="absolute inset-0 bg-gray-900/80 backdrop-blur-md"
        onClick={onDismiss}
      />

      {/* Card Content */}
      <motion.div
        initial={{ scale: 0.95, opacity: 0, y: 20 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        transition={{ type: 'spring', damping: 25, stiffness: 200 }}
        className="relative w-full max-w-md bg-white rounded-[32px] shadow-2xl p-6 sm:p-8 flex flex-col gap-6 border border-gray-100 overflow-hidden"
      >
        {/* Accent decorations */}
        <div className="absolute top-0 right-0 w-24 h-24 bg-red-50 rounded-full -mr-12 -mt-12 opacity-50"></div>
        <div className="absolute bottom-0 left-0 w-20 h-20 bg-emerald-50 rounded-full -ml-10 -mb-10 opacity-50"></div>

        {/* Header with App Logo / Warning Icon */}
        <div className="flex flex-col items-center text-center gap-3 relative">
          <div className="w-14 h-14 bg-red-50 rounded-2xl flex items-center justify-center shadow-inner relative border border-red-100">
            <Chrome className="text-red-500 w-8 h-8 animate-pulse" />
            <div className="absolute -top-1 -right-1 w-5 h-5 bg-amber-500 rounded-full flex items-center justify-center shadow">
              <AlertCircle size={12} className="text-white" />
            </div>
          </div>
          
          <div className="space-y-1">
            <h3 className="text-lg font-black text-gray-900 leading-tight">অনুগ্রহ করে ক্রোম ব্রাউজার ব্যবহার করুন</h3>
            <p className="text-[10px] font-black text-red-500 uppercase tracking-widest bg-red-50 px-3 py-1 rounded-full border border-red-100 inline-block">
              ইন-অ্যাপ ব্রাউজার ডিটেক্ট হয়েছে
            </p>
          </div>
        </div>

        {/* Message */}
        <div className="text-xs text-gray-600 font-medium leading-relaxed bg-gray-50 p-4 rounded-2xl border border-gray-100 text-center space-y-2">
          <p>
            আপনি বর্তমানে <strong>মেসেঞ্জার, ফেসবুক বা হোয়াটসঅ্যাপের</strong> ভেতরের ব্রাউজার ব্যবহার করছেন।
          </p>
          <p className="text-red-600 font-bold">
            ⚠️ এই ব্রাউজারগুলোতে গুগল দিয়ে লগইন (Google Sign-In) বা অন্যান্য সিকিউরিটি ফিচার কাজ নাও করতে পারে।
          </p>
          <p className="text-gray-500 text-[11px]">
            সরাসরি ও নিরবচ্ছিন্নভাবে রক্তদাতা খুঁজতে এবং রক্তদান করতে নিচের যেকোনো একটি উপায়ে সাধারণ ব্রাউজারে লিংকটি ওপেন করুন:
          </p>
        </div>

        {/* Actions */}
        <div className="flex flex-col gap-3 relative">
          {isAndroid && (
            <button
              onClick={handleOpenInDefaultBrowser}
              className="w-full bg-red-600 text-white py-3.5 px-4 rounded-2xl font-black text-sm shadow-lg shadow-red-100 hover:bg-red-700 active:scale-[0.98] transition-all flex items-center justify-center gap-2"
            >
              <ExternalLink size={16} /> ক্রোম/ডিফল্ট ব্রাউজারে ওপেন করুন
            </button>
          )}

          <button
            onClick={handleCopyLink}
            className={`w-full py-3.5 px-4 rounded-2xl font-black text-sm transition-all flex items-center justify-center gap-2 border-2 ${
              copied
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50 active:scale-[0.98]'
            }`}
          >
            {copied ? <CheckCircle2 size={16} className="text-emerald-600" /> : <Copy size={16} />}
            {copied ? 'লিংকটি কপি হয়েছে!' : 'লিংকটি কপি করুন'}
          </button>
        </div>

        {/* Multi-step Visual Guidance */}
        <div className="space-y-3 bg-red-50/40 p-4 rounded-2xl border border-red-50/60">
          <h4 className="text-xs font-bold text-gray-800 flex items-center gap-1.5 justify-center">
            <HelpCircle size={14} className="text-red-500" /> থ্রি-ডট মেনু ব্যবহার করে ওপেন করার নিয়ম:
          </h4>
          <ol className="text-[11px] text-gray-600 space-y-1.5 font-medium">
            <li className="flex items-start gap-2">
              <span className="w-5 h-5 bg-red-100 text-red-600 rounded-full flex items-center justify-center shrink-0 font-bold text-[10px]">১</span>
              <span>স্ক্রিনের একদম উপরে ডানদিকের থ্রি-ডট <strong>(⋮ বা ৩টি ডট)</strong> আইকনে ক্লিক করুন।</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="w-5 h-5 bg-red-100 text-red-600 rounded-full flex items-center justify-center shrink-0 font-bold text-[10px]">২</span>
              <span>মেনু থেকে <strong>"Open in Chrome"</strong> অথবা <strong>"Open in Browser"</strong> অপশনটি সিলেক্ট করুন।</span>
            </li>
          </ol>
        </div>

        {/* Footer Link to Dismiss */}
        <div className="text-center">
          <button
            onClick={onDismiss}
            className="text-[11px] font-bold text-gray-400 hover:text-red-500 transition-colors py-1 inline-flex items-center gap-1"
          >
            তবুও ইন-অ্যাপ ব্রাউজারে চালিয়ে যান <X size={12} />
          </button>
        </div>
      </motion.div>
    </div>
  );
}
