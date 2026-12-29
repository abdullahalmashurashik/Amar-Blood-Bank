import React, { useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { motion } from 'motion/react';
import { X, Camera, Image, AlertCircle, Droplet } from 'lucide-react';

interface QRScannerModalProps {
  onClose: () => void;
  onScanSuccess: (donorUid: string) => void;
}

export default function QRScannerModal({ onClose, onScanSuccess }: QRScannerModalProps) {
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const qrScannerRef = useRef<Html5Qrcode | null>(null);
  const scannerId = "qr-reader-container";

  useEffect(() => {
    // Give a short delay to ensure DOM is ready
    const timer = setTimeout(() => {
      startScanner();
    }, 300);

    return () => {
      clearTimeout(timer);
      stopScanner();
    };
  }, []);

  const startScanner = async () => {
    try {
      setCameraError(null);
      setIsScanning(true);
      
      const html5QrCode = new Html5Qrcode(scannerId);
      qrScannerRef.current = html5QrCode;

      await html5QrCode.start(
        { facingMode: 'environment' },
        {
          fps: 10,
          qrbox: (width, height) => {
            const size = Math.min(width, height) * 0.7;
            return { width: size, height: size };
          }
        },
        (decodedText) => {
          handleDecodedText(decodedText);
        },
        () => {
          // Silent verbose scanner errors (seeking QR)
        }
      );
    } catch (err: any) {
      console.error("Camera access error:", err);
      setIsScanning(false);
      setCameraError("ক্যামেরা চালু করা সম্ভব হয়নি। অনুগ্রহ করে ক্যামেরার পারমিশন দিন অথবা ব্রাউজার রিফ্রেশ করুন।");
    }
  };

  const stopScanner = async () => {
    if (qrScannerRef.current) {
      try {
        if (qrScannerRef.current.isScanning) {
          await qrScannerRef.current.stop();
        }
        qrScannerRef.current.clear();
      } catch (err) {
        console.error("Error stopping scanner:", err);
      }
      qrScannerRef.current = null;
    }
    setIsScanning(false);
  };

  const handleDecodedText = async (text: string) => {
    try {
      // Stop scanner immediately upon detection to avoid multiple scans
      await stopScanner();
      
      // Parse the text to check if it has "donor=" parameter
      const urlObj = new URL(text);
      const params = new URLSearchParams(urlObj.search);
      const donorUid = params.get('donor');
      
      if (donorUid) {
        onScanSuccess(donorUid);
      } else {
        setCameraError("সঠিক কিউআর কোড পাওয়া যায়নি। দয়া করে মুক্তাগাছা ব্লাড ব্যাংকের প্রোফাইল কিউআর কোডটি স্ক্যান করুন।");
        // Restart scanner after 3 seconds
        setTimeout(() => {
          startScanner();
        }, 3000);
      }
    } catch (e) {
      // Try if the decoded text itself is just the donorUid
      if (text && text.length > 10 && !text.includes(' ') && !text.includes('/')) {
        onScanSuccess(text);
      } else {
        setCameraError("স্ক্যানকৃত তথ্যটি সঠিক নয়। দয়া করে প্রোফাইল কিউআর কোড স্ক্যান করুন।");
        setTimeout(() => {
          startScanner();
        }, 3000);
      }
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setCameraError(null);
      // Create temporary scanner instance for file scanning
      const tempScanner = new Html5Qrcode(scannerId);
      const decodedText = await tempScanner.scanFile(file, true);
      handleDecodedText(decodedText);
    } catch (err) {
      console.error("File QR scan error:", err);
      setCameraError("ছবি থেকে কিউআর কোড পড়া সম্ভব হয়নি। পরিষ্কার একটি কিউআর কোডের ছবি আপলোড করুন।");
    }
  };

  return (
    <div id="qr-scanner-overlay" className="fixed inset-0 z-[150] flex items-center justify-center bg-black/80 backdrop-blur-md p-4">
      <motion.div 
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.9, opacity: 0 }}
        className="relative bg-white max-w-sm w-full rounded-[32px] overflow-hidden shadow-2xl border border-gray-100 p-6 flex flex-col items-center"
      >
        {/* Close Button */}
        <button 
          id="close-qr-scanner-modal"
          onClick={() => {
            stopScanner();
            onClose();
          }}
          className="absolute top-4 right-4 p-1.5 bg-gray-100 hover:bg-gray-200 rounded-full transition-colors z-10"
        >
          <X size={18} className="text-gray-500" />
        </button>

        {/* Header Icon */}
        <div className="w-12 h-12 bg-red-50 rounded-2xl flex items-center justify-center mb-4">
          <Camera className="text-red-600 animate-pulse" size={24} />
        </div>

        <h3 className="font-black text-gray-900 text-base sm:text-lg text-center mb-1 leading-tight">কিউআর কোড স্ক্যান করুন</h3>
        <p className="text-[10px] sm:text-xs font-bold text-gray-400 text-center mb-5 px-4">
          রক্তদাতার কার্ডে থাকা কিউআর কোডটি ক্যামেরার সামনে ধরুন
        </p>

        {/* Scan Area Container */}
        <div className="relative w-64 h-64 bg-black rounded-3xl overflow-hidden border border-gray-200 shadow-inner flex items-center justify-center mb-5">
          <div id={scannerId} className="w-full h-full object-cover" />
          
          {/* Laser guide line animation */}
          {isScanning && !cameraError && (
            <motion.div 
              className="absolute left-4 right-4 h-0.5 bg-red-500 shadow-md shadow-red-500 z-10"
              animate={{ y: [-100, 100] }}
              transition={{ repeat: Infinity, duration: 1.8, ease: "easeInOut" }}
              style={{ top: '50%' }}
            />
          )}

          {cameraError && (
            <div className="absolute inset-0 bg-black/90 p-5 flex flex-col items-center justify-center text-center z-10">
              <AlertCircle className="text-red-500 mb-2" size={32} />
              <p className="text-[10px] font-bold text-red-100 leading-relaxed">{cameraError}</p>
            </div>
          )}
        </div>

        {/* Backup File Selector */}
        <div className="w-full flex flex-col items-center gap-3">
          <label 
            id="qr-file-upload-label"
            className="flex items-center gap-2 px-4 py-2.5 bg-red-50 hover:bg-red-100/75 border border-red-100 text-red-600 rounded-xl text-xs font-black cursor-pointer transition-all active:scale-95"
          >
            <Image size={14} />
            <span>গ্যালারি থেকে কিউআর আপলোড করুন</span>
            <input 
              type="file" 
              accept="image/*" 
              onChange={handleFileUpload} 
              className="hidden" 
            />
          </label>
          
          <p className="text-[10px] font-bold text-gray-400 text-center">
            অথবা ডিভাইস ক্যামেরা দিয়ে সরাসরি স্ক্যান করুন
          </p>
        </div>
      </motion.div>
    </div>
  );
}
