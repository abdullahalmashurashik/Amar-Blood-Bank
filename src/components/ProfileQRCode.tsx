import { useState, useEffect } from 'react';
import React from 'react';
import QRCode from 'qrcode';
import { motion, AnimatePresence } from 'motion/react';
import { X, Droplet } from 'lucide-react';

interface ProfileQRCodeProps {
  donorUid: string;
  name: string;
  forceEnlarged?: boolean;
  onCloseForceEnlarged?: () => void;
}

export default function ProfileQRCode({ donorUid, name, forceEnlarged = false, onCloseForceEnlarged }: ProfileQRCodeProps) {
  const [qrUrl, setQrUrl] = useState<string>('');
  const [showEnlarged, setShowEnlarged] = useState(false);

  useEffect(() => {
    const baseUrl = typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}` : 'https://muktagachabloodbank.netlify.app/';
    const profileUrl = `${baseUrl}?donor=${donorUid}`;
    QRCode.toDataURL(profileUrl, {
      margin: 2,
      width: 300,
      color: {
        dark: '#dc2626', // Red-600
        light: '#ffffff'
      }
    }).then(url => {
      setQrUrl(url);
    }).catch(err => {
      console.error('QR code generation error:', err);
    });
  }, [donorUid]);

  if (!qrUrl) return null;

  const isModalOpen = showEnlarged || forceEnlarged;

  const handleClose = () => {
    setShowEnlarged(false);
    onCloseForceEnlarged?.();
  };

  return (
    <>
      {!forceEnlarged && (
        <div 
          id={`qr-container-${donorUid}`}
          onClick={(e) => {
            e.stopPropagation();
            setShowEnlarged(true);
          }}
          className="flex flex-col items-center justify-center p-1 bg-white border border-gray-100 rounded-xl hover:border-red-200 hover:shadow-md transition-all cursor-pointer group shadow-sm shrink-0 w-[48px] h-[48px] sm:w-[60px] sm:h-[60px]"
          title="QR কোড (ক্লিক করে বড় করুন)"
        >
          <img src={qrUrl} alt={`${name} QR code`} className="w-full h-full object-contain" />
        </div>
      )}

      <AnimatePresence>
        {isModalOpen && (
          <div id="qr-modal-overlay" className="fixed inset-0 z-[150] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={(e) => {
                e.stopPropagation();
                handleClose();
              }}
              className="absolute inset-0 bg-black/60 backdrop-blur-xs"
            />
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="relative bg-white p-6 sm:p-8 rounded-[32px] shadow-2xl flex flex-col items-center text-center max-w-xs w-full border border-gray-100 z-10"
              onClick={(e) => e.stopPropagation()}
            >
              <button 
                id="close-qr-modal"
                onClick={handleClose}
                className="absolute top-4 right-4 p-1.5 hover:bg-gray-100 rounded-full transition-colors"
              >
                <X size={18} className="text-gray-400" />
              </button>

              <div className="w-12 h-12 bg-red-50 rounded-full flex items-center justify-center mb-4">
                <Droplet className="text-red-600 fill-red-500 animate-bounce" size={24} />
              </div>

              <h3 className="font-black text-gray-900 text-base sm:text-lg mb-1 leading-tight">{name}</h3>
              <p className="text-[10px] sm:text-xs font-bold text-gray-400 mb-4">রক্তদাতার প্রোফাইল লিংক কিউআর কোড</p>

              <div className="p-3 bg-red-50/50 rounded-2xl border border-red-100/50 mb-4 shadow-inner">
                <img src={qrUrl} alt="Enlarged QR Code" className="w-44 h-44 object-contain rounded-xl bg-white p-2" />
              </div>

              <p className="text-[11px] sm:text-xs font-bold text-gray-500 leading-relaxed px-1">
                অন্য কোনো রক্তদাতার মোবাইল ক্যামেরা দিয়ে স্ক্যান করলে সরাসরি এই প্রোফাইলটি ওপেন হবে।
              </p>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
