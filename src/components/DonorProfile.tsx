import React, { useState, useEffect } from 'react';
import { doc, getDoc, collection, onSnapshot, query, orderBy } from 'firebase/firestore';
import { db, OperationType, handleFirestoreError } from '@/src/lib/firebase';
import { Donor, Review, Claim } from '@/src/types';
import { Star, MapPin, History, ShieldCheck, ArrowLeft, Sparkles, User, MoreVertical, Share2, QrCode, Download, X, CheckCircle2, BadgeCheck, Phone, MessageCircle, Edit3, Building2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import ReviewSection from './ReviewSection';
import { getFacebookPhotoURL } from '../App';
import ProfileQRCode from './ProfileQRCode';
import { hasBlueBadge, isUserOnline } from '../utils/profile';

import { jsPDF } from 'jspdf';
import DonationHistoryLineChart from './DonationHistoryLineChart';
import SuggestCorrectionModal from './SuggestCorrectionModal';

interface DonorProfileProps {
  donorUid: string;
  currentUser: any;
  onClose: () => void;
  isAdmin?: boolean;
  isProfileComplete?: boolean;
  onIncompleteContactClick?: () => void;
  onStartChat?: (otherUid: string) => void;
}

const DonorProfile: React.FC<DonorProfileProps> = ({ 
  donorUid, 
  currentUser, 
  onClose, 
  isAdmin, 
  isProfileComplete = true, 
  onIncompleteContactClick,
  onStartChat
}) => {
  const [donor, setDonor] = useState<Donor | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [aiSummary, setAiSummary] = useState('');
  const [loadingSummary, setLoadingSummary] = useState(false);
  const [loading, setLoading] = useState(true);
  const [showClaimModal, setShowClaimModal] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [showQRModal, setShowQRModal] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [showSuggestModal, setShowSuggestModal] = useState(false);
  const [showCopyToast, setShowCopyToast] = useState(false);

  const containerRef = React.useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (containerRef.current) {
      containerRef.current.scrollTo(0, 0);
    }
  }, [donorUid]);
  useEffect(() => {
    const fetchDonorData = async () => {
      setLoading(true);
      try {
        const donorRef = doc(db, "donors", donorUid);
        const donorSnap = await getDoc(donorRef);
        if (donorSnap.exists()) {
          setDonor({ uid: donorUid, ...donorSnap.data() } as Donor);
        }
      } catch (error) {
        console.error("Error fetching donor:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchDonorData();

    // Listen for reviews to update AI summary
    const reviewsRef = collection(db, 'donors', donorUid, 'reviews');
    const q = query(reviewsRef, orderBy('createdAt', 'desc'));
    
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const fetchedReviews = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Review[];
      setReviews(fetchedReviews);
      
      if (fetchedReviews.length > 0) {
        generateAiSummary(fetchedReviews);
      }
    });

    return () => unsubscribe();
  }, [donorUid]);

  const generateAiSummary = async (allReviews: Review[]) => {
    if (allReviews.length === 0) return;
    setLoadingSummary(true);
    try {
      const response = await fetch("/api/gemini/summarize-reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reviews: allReviews }),
      });
      const data = await response.json();
      if (data.summary) {
        setAiSummary(data.summary);
      }
    } catch (error) {
      console.error("AI Summary Error:", error);
      setAiSummary("এই মুহূর্তে এআই সামারি তৈরি করা যাচ্ছে না।");
    } finally {
      setLoadingSummary(false);
    }
  };

  if (loading) {
    return (
      <div className="fixed inset-0 bg-white z-50 flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
           <div className="w-12 h-12 border-4 border-red-600 border-t-transparent rounded-full animate-spin"></div>
           <p className="font-bold text-gray-500">লোডিং হচ্ছে...</p>
        </div>
      </div>
    );
  }

  if (!donor) return null;

  const donationCount = donor.donationHistory?.length || donor.donationCount || 0;
  const lastDonationDate = donor.donationHistory?.length > 0 
    ? donor.donationHistory[donor.donationHistory.length - 1] 
    : donor.lastDonationDate;

  let isAvailable = true;
  let daysRemaining = 0;
  if (lastDonationDate) {
    const lastDate = new Date(lastDonationDate);
    const today = new Date();
    const eligibilityDate = new Date(lastDate);
    eligibilityDate.setDate(eligibilityDate.getDate() + 90);
    
    isAvailable = today >= eligibilityDate;
    
    const timeDiff = eligibilityDate.getTime() - today.getTime();
    daysRemaining = Math.ceil(timeDiff / (1000 * 3600 * 24));
  }

  const displayPhoto = donor.photoURL || getFacebookPhotoURL(donor.facebookURL);

  const handleDownloadReport = () => {
    const pdf = new jsPDF('p', 'mm', 'a4');
    const today = new Date().toLocaleDateString('en-US', { day: 'numeric', month: 'long', year: 'numeric' });
    
    pdf.setFontSize(24);
    pdf.setTextColor(220, 38, 38);
    pdf.text('Muktagacha Blood Bank', 105, 25, { align: 'center' });
    
    pdf.setFontSize(16);
    pdf.setTextColor(55, 65, 81);
    pdf.text('Monthly Donation & Health Report', 105, 35, { align: 'center' });
    
    pdf.setDrawColor(229, 231, 235);
    pdf.line(20, 42, 190, 42);
    
    pdf.setFontSize(12);
    pdf.setTextColor(107, 114, 128);
    pdf.text(`Date: ${today}`, 20, 52);
    
    pdf.setTextColor(31, 41, 55);
    pdf.setFontSize(14);
    pdf.text('Member Information', 20, 65);
    pdf.setFontSize(11);
    pdf.text(`Name: ${donor.name}`, 25, 72);
    pdf.text(`Blood Group: ${donor.bloodGroup}`, 25, 79);
    pdf.text(`Phone: ${donor.phone || 'N/A'}`, 25, 86);
    pdf.text(`Address: ${[donor.area, donor.union, donor.upazila].filter(Boolean).join(', ')}`, 25, 93);
    
    pdf.setFontSize(14);
    pdf.text('Donation Summary', 20, 108);
    pdf.setFontSize(11);
    pdf.text(`Total Donations: ${donationCount} times`, 25, 115);
    pdf.text(`Last Donation: ${lastDonationDate ? new Date(lastDonationDate).toLocaleDateString() : 'No record'}`, 25, 122);
    
    pdf.setFontSize(14);
    pdf.text('Health Tips & Guidelines', 20, 137);
    pdf.setFontSize(10);
    const guidelines = [
      '1. Drink plenty of water (at least 3-4 liters daily).',
      '2. Eat iron-rich foods like spinach, liver, and pomegranates.',
      '3. Maintain a regular sleep schedule (7-8 hours).',
      '4. If you donated recently, rest well and avoid heavy lifting for 24 hours.',
      '5. You are eligible to donate again every 90 days.'
    ];
    guidelines.forEach((line, i) => {
      pdf.text(line, 25, 145 + (i * 7));
    });
    
    pdf.setDrawColor(239, 68, 68);
    pdf.setLineWidth(0.5);
    pdf.rect(15, 15, 180, 267); // Border
    
    pdf.setFontSize(9);
    pdf.setTextColor(156, 163, 175);
    pdf.text('Generated by Muktagacha Blood Bank - For Humanity', 105, 275, { align: 'center' });

    pdf.save(`Blood-Report-${donor.name}.pdf`);
  };

  const handleDownloadCardImage = async () => {
    if (!donor) return;
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = 450;
    const height = 640;
    canvas.width = width;
    canvas.height = height;

    // 1. White Background & Elegant Border
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);

    // Draw border
    ctx.strokeStyle = '#e5e7eb';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, width - 10, height - 10);

    // 2. Crimson Red Header
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(10, 10, width - 20, 100);

    // Header Title
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('মুক্তাগাছা ব্লাড ব্যাংক', width / 2, 55);
    ctx.font = '13px sans-serif';
    ctx.fillText('রক্তদাতা পরিচয় পত্র', width / 2, 80);

    // 3. Draw Profile Photo Placeholder or Circular Image
    const avatarX = width / 2;
    const avatarY = 210;
    const avatarRadius = 55;

    // Outer circle
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(avatarX, avatarY, avatarRadius + 2, 0, 2 * Math.PI);
    ctx.stroke();

    // Fill white
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(avatarX, avatarY, avatarRadius, 0, 2 * Math.PI);
    ctx.fill();

    const drawInitialAndBadge = () => {
      // Draw initial fallback
      ctx.fillStyle = '#fef2f2';
      ctx.beginPath();
      ctx.arc(avatarX, avatarY, avatarRadius, 0, 2 * Math.PI);
      ctx.fill();

      ctx.fillStyle = '#dc2626';
      ctx.font = 'bold 44px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(donor.name?.charAt(0) || 'R', avatarX, avatarY + 16);

      drawBloodBadge();
    };

    const drawBloodBadge = () => {
      // Blood Group Badge below photo
      const badgeY = avatarY + 55;
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.arc(avatarX, badgeY, 22, 0, 2 * Math.PI);
      ctx.fill();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(avatarX, badgeY, 22, 0, 2 * Math.PI);
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 16px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(donor.bloodGroup, avatarX, badgeY + 6);

      finishDrawing();
    };

    const finishDrawing = () => {
      // 4. Name & Verification
      ctx.fillStyle = '#111827';
      ctx.font = 'bold 24px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(donor.name || '', width / 2, 315);

      if (donor.isVerified) {
        ctx.fillStyle = '#3b82f6';
        ctx.font = 'bold 12px sans-serif';
        ctx.fillText('✓ যাচাইকৃত রক্তদাতা', width / 2, 340);
      }

      // 5. Address / Location
      ctx.fillStyle = '#4b5563';
      ctx.font = '14px sans-serif';
      ctx.textAlign = 'center';
      const address = [donor.area, donor.union, donor.upazila].filter(Boolean).join(', ') || 'ঠিকানা নেই';
      ctx.fillText(`📍 ${address}`, width / 2, 375);

      // 6. Availability Status
      const statusText = isAvailable ? '🟢 এখন রক্ত দিতে প্রস্তুত' : '🔴 রক্ত দিতে প্রস্তুত নয়';
      ctx.fillStyle = isAvailable ? '#047857' : '#b91c1c';
      ctx.font = 'bold 14px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(statusText, width / 2, 410);

      // 7. Contact Number (if present)
      let currentY = 450;
      if (donor.phone && donor.phone.trim() !== '') {
        ctx.fillStyle = '#111827';
        ctx.font = 'bold 16px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`যোগাযোগ: ${donor.phone}`, width / 2, currentY);
        currentY += 25;
      }

      // 8. Generate QR Code in the bottom right corner
      import('qrcode').then((QRCodeLib) => {
        const shareUrl = `${window.location.origin}/?donor=${donor.uid}`;
        QRCodeLib.toDataURL(shareUrl, { width: 90, margin: 1 }, (err, url) => {
          if (!err && url) {
            const qrImg = new Image();
            qrImg.onload = () => {
              ctx.drawImage(qrImg, width - 110, height - 110, 85, 85);
              // Draw footer note beside QR
              ctx.fillStyle = '#9ca3af';
              ctx.font = 'italic 11px sans-serif';
              ctx.textAlign = 'left';
              ctx.fillText('স্ক্যান করে প্রোফাইল দেখুন', 25, height - 55);
              ctx.fillText('মানবতার কল্যাণে - মুক্তাগাছা ব্লাড ব্যাংক', 25, height - 35);
              
              saveCanvas();
            };
            qrImg.src = url;
          } else {
            // No QR fallback
            ctx.fillStyle = '#9ca3af';
            ctx.font = 'italic 11px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('মানবতার কল্যাণে - মুক্তাগাছা ব্লাড ব্যাংক', width / 2, height - 40);
            saveCanvas();
          }
        });
      }).catch(() => {
        ctx.fillStyle = '#9ca3af';
        ctx.font = 'italic 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('মানবতার কল্যাণে - মুক্তাগাছা ব্লাড ব্যাংক', width / 2, height - 40);
        saveCanvas();
      });
    };

    const saveCanvas = () => {
      const imgData = canvas.toDataURL('image/png', 1.0);
      const link = document.createElement('a');
      link.href = imgData;
      link.download = `Blood-Donor-Card-${donor.name}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    };

    // Try to load profile image
    if (displayPhoto) {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        ctx.save();
        ctx.beginPath();
        ctx.arc(avatarX, avatarY, avatarRadius, 0, 2 * Math.PI);
        ctx.clip();
        ctx.drawImage(img, avatarX - avatarRadius, avatarY - avatarRadius, avatarRadius * 2, avatarRadius * 2);
        ctx.restore();
        drawBloodBadge();
      };
      img.onerror = () => {
        drawInitialAndBadge();
      };
      img.src = displayPhoto;
    } else {
      drawInitialAndBadge();
    }
  };

  return (
    <motion.div 
      ref={containerRef}
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 20 }}
      className="fixed inset-0 bg-gray-50 z-50 overflow-y-auto"
    >
      {/* Claim Modal */}
      <AnimatePresence>
        {showClaimModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
              onClick={() => setShowClaimModal(false)}
            />
            <motion.div 
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="relative bg-white w-full max-w-sm rounded-[32px] overflow-hidden shadow-2xl"
            >
              <div className="p-8 text-center flex flex-col items-center gap-4">
                <div className="w-20 h-20 bg-amber-50 rounded-full flex items-center justify-center">
                  <ShieldCheck size={40} className="text-amber-500" />
                </div>
                <div className="space-y-2">
                  <h3 className="text-2xl font-black text-gray-900">এটি কি আপনার রক্তদাতা প্রোফাইল?</h3>
                  <p className="text-base font-bold text-gray-600 leading-relaxed px-4">
                    যদি এটি আপনার রক্তদাতা প্রোফাইল হয় তাহলে নিচের "Claim Now" বাটনে ক্লিক করে ক্লেইম করুন। এডমিন আপনার তথ্য যাচাই করে প্রোফাইলটি আপনার বর্তমান একাউন্টের সাথে মার্জ করে দেবে।
                  </p>
                </div>
                <div className="flex flex-col w-full gap-3 mt-6">
                  <button 
                    onClick={async () => {
                      const claimPath = 'claims';
                      try {
                        const { addDoc, collection, serverTimestamp } = await import('firebase/firestore');
                        const claimData: Claim = {
                          newUserUid: currentUser.uid,
                          newUserName: currentUser.displayName || 'ইউজার',
                          newUserEmail: currentUser.email || '',
                          oldDonorId: donor.uid,
                          oldDonorName: donor.name,
                          status: 'pending',
                          createdAt: serverTimestamp() as any
                        };
                        await addDoc(collection(db, claimPath), claimData);
                        setShowClaimModal(false);
                        alert("আপনার ক্লেইম রিকোয়েস্টটি অ্যাডমিনের কাছে পাঠানো হয়েছে। যাচাই বাছাই শেষে এটি মার্জ করা হবে।");
                      } catch (error) {
                        handleFirestoreError(error, OperationType.CREATE, claimPath);
                      }
                    }}
                    className="w-full py-5 bg-red-600 text-white rounded-3xl font-black text-lg shadow-2xl shadow-red-200 active:scale-95 hover:bg-red-700 transition-all"
                  >
                    Claim Now
                  </button>
                  <button 
                    onClick={() => setShowClaimModal(false)}
                    className="w-full py-4 bg-gray-50 text-gray-400 rounded-2xl font-black text-sm active:scale-95 transition-all"
                  >
                    না, থাক
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Header */}
      <div className="sticky top-0 bg-white/80 backdrop-blur-md z-10 border-b border-gray-100 px-4 py-4 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-full transition-colors">
            <ArrowLeft size={24} className="text-gray-900" />
          </button>
          <h1 className="text-lg font-black text-gray-900">রক্তদাতার প্রোফাইল</h1>
        </div>
        
        {/* Three-dot menu button */}
        <div className="relative mr-2">
          <button 
            id="donor-profile-menu-btn"
            onClick={() => setShowMenu(!showMenu)} 
            className="p-2 hover:bg-gray-100 rounded-full transition-colors flex items-center justify-center text-gray-700 active:scale-95"
            title="মেনু"
          >
            <MoreVertical size={24} />
          </button>
          
          <AnimatePresence>
            {showMenu && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setShowMenu(false)} />
                <motion.div
                  initial={{ opacity: 0, scale: 0.95, y: -10 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95, y: -10 }}
                  className="absolute right-0 mt-2 w-72 bg-white rounded-3xl border border-gray-100 shadow-2xl py-2 z-50 overflow-hidden origin-top-right"
                >
                  <button
                    onClick={() => {
                      setShowMenu(false);
                      if (!currentUser) {
                        alert('প্রোফাইল ক্লেইম করতে দয়া করে লগইন করুন।');
                        return;
                      }
                      if (currentUser.uid === donor.uid) {
                        alert('এটি আপনার নিজের প্রোফাইল, মার্জ করার প্রয়োজন নেই।');
                        return;
                      }
                      if (donor.isVerified) {
                        alert('এই প্রোফাইলটি ইতিমধ্যে যাচাইকৃত।');
                        return;
                      }
                      setShowClaimModal(true);
                    }}
                    className="w-full px-5 py-4 text-left text-sm font-bold text-gray-700 hover:bg-red-50 hover:text-red-600 transition-colors flex items-center gap-4 border-b border-gray-50"
                  >
                    <div className="p-2 bg-red-50 text-red-500 rounded-xl shrink-0">
                      <User size={18} />
                    </div>
                    <div className="flex flex-col text-left">
                      <span className="font-black text-gray-800 text-[13px]">প্রোফাইল মার্জ করুন</span>
                      <span className="text-[10px] text-gray-400 font-medium">এটি কি আপনার প্রোফাইল?</span>
                    </div>
                  </button>
                  <button
                    onClick={() => {
                      setShowMenu(false);
                      setShowShareModal(true);
                    }}
                    className="w-full px-5 py-4 text-left text-sm font-bold text-gray-700 hover:bg-red-50 hover:text-red-600 transition-colors flex items-center gap-4"
                  >
                    <div className="p-2 bg-blue-50 text-blue-500 rounded-xl shrink-0">
                      <Share2 size={18} />
                    </div>
                    <div className="flex flex-col text-left">
                      <span className="font-black text-gray-800 text-[13px]">প্রোফাইল শেয়ার করুন</span>
                      <span className="text-[10px] text-gray-400 font-medium">অন্যদের সাথে লিংকটি শেয়ার করুন</span>
                    </div>
                  </button>
                  {currentUser?.uid === donor.uid && (
                    <button
                      onClick={() => {
                        setShowMenu(false);
                        handleDownloadReport();
                      }}
                      className="w-full px-5 py-4 text-left text-sm font-bold text-gray-700 hover:bg-emerald-50 hover:text-emerald-600 transition-colors flex items-center gap-4 border-t border-gray-50"
                    >
                      <div className="p-2 bg-emerald-50 text-emerald-500 rounded-xl shrink-0">
                        <Download size={18} />
                      </div>
                      <div className="flex flex-col text-left">
                        <span className="font-black text-gray-800 text-[13px]">স্বাস্থ্য রিপোর্ট ডাউনলোড</span>
                        <span className="text-[10px] text-gray-400 font-medium">মাসিক ডোনেশন ও হেলথ সামারি PDF</span>
                      </div>
                    </button>
                  )}
                  <button
                    onClick={() => {
                      setShowMenu(false);
                      setShowSuggestModal(true);
                    }}
                    className="w-full px-5 py-4 text-left text-sm font-bold text-gray-700 hover:bg-amber-50 hover:text-amber-600 transition-colors flex items-center gap-4 border-t border-gray-50"
                  >
                    <div className="p-2 bg-amber-50 text-amber-600 rounded-xl shrink-0">
                      <Edit3 size={18} />
                    </div>
                    <div className="flex flex-col text-left">
                      <span className="font-black text-gray-800 text-[13px]">তথ্য সংশোধনের প্রস্তাব দিন</span>
                      <span className="text-[10px] text-gray-400 font-medium">ভুল তথ্য থাকলে সঠিক তথ্য সাজেস্ট করুন</span>
                    </div>
                  </button>
                  <button
                    onClick={() => {
                      setShowMenu(false);
                      setShowQRModal(true);
                    }}
                    className="w-full px-5 py-4 text-left text-sm font-bold text-gray-700 hover:bg-red-50 hover:text-red-600 transition-colors flex items-center gap-4 border-t border-gray-50"
                  >
                    <div className="p-2 bg-indigo-50 text-indigo-500 rounded-xl shrink-0">
                      <QrCode size={18} />
                    </div>
                    <div className="flex flex-col text-left">
                      <span className="font-black text-gray-800 text-[13px]">QR কোড দেখুন</span>
                      <span className="text-[10px] text-gray-400 font-medium">রক্তদাতার প্রোফাইল কিউআর কোড</span>
                    </div>
                  </button>
                </motion.div>
              </>
            )}
          </AnimatePresence>
        </div>
      </div>

      <div className="max-w-2xl mx-auto px-4 py-6 space-y-6">
        {/* Profile Card */}
        <div className="bg-white p-8 rounded-[40px] border border-gray-100 shadow-xl shadow-gray-200/50 flex flex-col items-center text-center relative overflow-hidden">
          <div className="relative mt-2">
            <div className="w-32 h-32 rounded-full border-4 border-white shadow-2xl p-1 bg-white overflow-hidden">
              {!!displayPhoto ? (
                <img src={displayPhoto} alt={donor.name} className="w-full h-full rounded-full object-cover" />
              ) : (
                <div className="w-full h-full rounded-full bg-red-50 flex items-center justify-center text-red-600 font-black text-4xl">
                  {donor.name?.charAt(0)}
                </div>
              )}
            </div>
            {isUserOnline(donor, currentUser?.uid) && (
              <span
                title="অনলাইনে আছেন"
                aria-label="অনলাইনে আছেন"
                className="absolute bottom-2 right-1 w-6 h-6 rounded-full bg-[#31A24C] border-[3px] border-white shadow-sm z-20"
              />
            )}
            <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 bg-red-600 text-white px-4 py-1 rounded-full border-2 border-white shadow-lg font-black text-lg z-10">
              {donor.bloodGroup}
            </div>
          </div>

          <div className="mt-8 flex flex-col items-center">
            <h2 className="text-2xl font-black text-gray-900 flex items-center justify-center gap-2 w-full max-w-full overflow-hidden flex-wrap">
              <span className="truncate text-ellipsis" style={{ fontSize: donor.name.length > 20 ? '1.25rem' : '1.5rem' }}>{donor.name}</span>
              {hasBlueBadge(donor) && <BadgeCheck size={22} className="text-white fill-[#1877F2] shrink-0" />}
            </h2>
            {donor.username && donor.username.trim() !== '' && (
              <p className="text-sm sm:text-base font-bold text-gray-500 mt-1">
                @{donor.username.startsWith('@') ? donor.username.substring(1) : donor.username}
              </p>
            )}
            <p className="text-gray-500 font-bold mt-1.5 flex items-center justify-center gap-1.5 px-4 overflow-hidden">
              <MapPin size={14} className="shrink-0" />
              <span className="text-[13px] truncate whitespace-nowrap">
                {(() => {
                  const parts = [donor.area, donor.union, donor.upazila, donor.district, donor.division].filter(val => val && val.trim() !== '').map(s => s!.trim());
                  const uniqueParts: string[] = [];
                  for (const p of parts) {
                    const existingIdx = uniqueParts.findIndex(existing => existing === p || existing.includes(p) || p.includes(existing));
                    if (existingIdx === -1) {
                      uniqueParts.push(p);
                    } else {
                      if (p.length > uniqueParts[existingIdx].length) {
                        uniqueParts[existingIdx] = p;
                      }
                    }
                  }
                  return uniqueParts.join(', ') || 'ঠিকানা নেই';
                })()}
              </span>
            </p>
            {donor.organizationName && donor.organizationName.trim() !== '' && (
              <p className="mt-2 px-3 py-1 rounded-full bg-teal-50 text-teal-700 border border-teal-100 text-xs font-black inline-flex items-center gap-1.5 max-w-full">
                <Building2 size={13} className="shrink-0" />
                <span className="truncate">{donor.organizationName}</span>
              </p>
            )}
          </div>

          {/* Eligibility Alert */}
          {daysRemaining > 0 && daysRemaining <= 7 && (
            <div className="mt-6 w-full bg-amber-50 border border-amber-200 p-4 rounded-3xl flex flex-col sm:flex-row items-center justify-center gap-3 text-center sm:text-left">
              <div className="w-10 h-10 bg-amber-100 rounded-full flex items-center justify-center text-amber-600 shrink-0">
                <Sparkles size={20} />
              </div>
              <div>
                <p className="text-xs font-black text-amber-800 uppercase tracking-tight">নোটিফিকেশন</p>
                <p className="text-sm font-bold text-amber-700">আর মাত্র {daysRemaining} দিন পর আপনি পুনরায় রক্ত দিতে পারবেন!</p>
              </div>
            </div>
          )}

          <div className="flex flex-col items-center justify-center w-full max-w-sm gap-3 mt-6 mx-auto text-center">
            <div className={`w-full px-6 py-2 rounded-full font-bold text-sm text-center ${isAvailable ? 'bg-emerald-50 text-emerald-600 border border-emerald-100' : 'bg-red-50 text-red-600 border border-red-100'}`}>
              {isAvailable ? "🟢 এখন রক্ত দিতে প্রস্তুত" : `🔴 রক্ত দিতে পারবেন না`}
            </div>
                          {/* Helper function to get icon source */}
              {(() => {
                const ICONS = {
                  phone: "https://img.icons8.com/?size=100&id=w26qbVgJAWQT&format=png&color=22C55E",
                  facebook: "https://img.icons8.com/?size=100&id=uLWV5A9vXIPu&format=png",
                  whatsapp: "https://img.icons8.com/?size=100&id=BkugfgmBwtEI&format=png",
                  imo: "https://img.icons8.com/?size=100&id=PGYH6cFyMEjr&format=png",
                  instagram: "https://img.icons8.com/?size=100&id=Xy10Jcu1L2Su&format=png",
                  email: "https://img.icons8.com/?size=100&id=P7UIlhbpWzZm&format=png"
                };

                return (
                  <div className="flex flex-wrap items-center justify-center gap-3 mt-4">
                    {donor.phone && donor.phone.trim() !== "" && (
                      <a href={`tel:${donor.phone}`} className="p-1 hover:opacity-80 transition-opacity" title="কল করুন">
                        <img src={ICONS.phone} alt="Phone" className="w-10 h-10 object-contain" />
                      </a>
                    )}
                    {onStartChat && donor.uid && (!currentUser || currentUser.uid !== donor.uid) && (
                      <button
                        type="button"
                        onClick={() => onStartChat(donor.uid)}
                        className="w-10 h-10 rounded-full bg-[#0084FF] hover:bg-[#0073E6] text-white flex items-center justify-center shadow-sm transition-all active:scale-95"
                        title="মেসেজ পাঠান"
                        aria-label="মেসেজ পাঠান"
                      >
                        <MessageCircle size={20} className="fill-white/20" />
                      </button>
                    )}
                    {donor.facebookURL && donor.facebookURL.trim() !== "" && (
                      <a href={donor.facebookURL.startsWith('http') ? donor.facebookURL : `https://${donor.facebookURL}`} target="_blank" rel="noreferrer" className="p-1 hover:opacity-80 transition-opacity flex items-center justify-center" title="ফেসবুক প্রোফাইল">
                        <img src={ICONS.facebook} alt="Facebook" className="w-10 h-10 object-contain scale-105" />
                      </a>
                    )}
                    {donor.whatsapp && donor.whatsapp.trim() !== "" && (
                      <a href={`https://wa.me/${donor.whatsapp.replace(/\D/g, "")}`} target="_blank" rel="noreferrer" className="p-1 hover:opacity-80 transition-opacity flex items-center justify-center" title="হোয়াটসঅ্যাপ">
                        <img src={ICONS.whatsapp} alt="WhatsApp" className="w-10 h-10 object-contain scale-[1.15]" />
                      </a>
                    )}
                    {donor.imo && donor.imo.trim() !== "" && (
                      <a href={`imo:chat?contact=${donor.imo}`} className="p-1 hover:opacity-80 transition-opacity" title="ইমো">
                        <img src={ICONS.imo} alt="Imo" className="w-10 h-10 object-contain" />
                      </a>
                    )}
                    {donor.instagramURL && donor.instagramURL.trim() !== "" && (
                      <a href={donor.instagramURL.startsWith('http') ? donor.instagramURL : `https://${donor.instagramURL}`} target="_blank" rel="noreferrer" className="p-1 hover:opacity-80 transition-opacity" title="ইনস্টাগ্রাম">
                        <img src={ICONS.instagram} alt="Instagram" className="w-10 h-10 object-contain" />
                      </a>
                    )}
                    {donor.email && donor.email.trim() !== "" && (
                      <a href={`mailto:${donor.email}`} className="p-1 hover:opacity-80 transition-opacity" title="ইমেইল">
                        <img src={ICONS.email} alt="Email" className="w-10 h-10 object-contain" />
                      </a>
                    )}
                  </div>
                );

              })()}

              {currentUser && currentUser.uid !== donor.uid && onStartChat && (
                <div className="w-full mt-4">
                  <button
                    onClick={() => onStartChat(donor.uid)}
                    className="w-full py-3.5 px-6 bg-red-600 hover:bg-red-700 text-white rounded-2xl font-black text-sm flex items-center justify-center gap-2.5 shadow-lg shadow-red-200/50 transition-all active:scale-95"
                  >
                    <MessageCircle size={18} />
                    <span>সরাসরি মেসেজ পাঠান (In-App Chat)</span>
                  </button>
                </div>
              )}
          </div>
        </div>

        {/* Annual Blood Donation Trends & Next Eligible Date Calculation Section */}
        <div className="bg-white p-6 sm:p-8 rounded-[40px] border border-gray-100 shadow-sm space-y-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center font-black">
              <History size={20} />
            </div>
            <div>
              <h3 className="text-lg font-black text-gray-900">রক্তদানের প্রবণতা ও পরবর্তী তারিখ</h3>
              <p className="text-xs text-gray-500 font-bold">বার্ষিক পরিসংখ্যান এবং পরবর্তী রক্তদানের সম্ভাব্য দিন গণনা</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Next Eligible Date Card */}
            <div className="bg-gradient-to-br from-red-50 to-rose-50/50 border border-red-100/60 p-5 rounded-3xl flex flex-col justify-between">
              <div>
                <p className="text-xs font-black text-red-600 uppercase tracking-wider">পরবর্তী সম্ভাব্য রক্তদান</p>
                <p className="text-xl font-black text-gray-900 mt-2">
                  {lastDonationDate ? (() => {
                    const lastDate = new Date(lastDonationDate);
                    const eligibleDate = new Date(lastDate);
                    eligibleDate.setDate(eligibleDate.getDate() + 90);
                    return eligibleDate.toLocaleDateString('bn-BD', { day: 'numeric', month: 'long', year: 'numeric' });
                  })() : 'যেকোনো সময় প্রস্তুত'}
                </p>
              </div>
              <div className="mt-4 pt-3 border-t border-red-100/60 flex items-center justify-between text-xs font-bold">
                <span className="text-gray-600">অবস্থা:</span>
                <span className={isAvailable ? 'text-emerald-600 font-black' : 'text-red-600 font-black'}>
                  {isAvailable ? 'রক্তদানে প্রস্তুত ✅' : `বাকি আছে ${daysRemaining} দিন`}
                </span>
              </div>
            </div>

            {/* Total Donations & Last Date */}
            <div className="bg-gray-50/80 border border-gray-100 p-5 rounded-3xl flex flex-col justify-between">
              <div>
                <p className="text-xs font-black text-gray-500 uppercase tracking-wider">মোট রক্তদানের সংখ্যা</p>
                <p className="text-2xl font-black text-gray-900 mt-2">{donationCount} বার</p>
              </div>
              <div className="mt-4 pt-3 border-t border-gray-200/50 flex items-center justify-between text-xs font-bold text-gray-500">
                <span>সর্বশেষ রক্তদান:</span>
                <span className="text-gray-900 font-bold">
                  {lastDonationDate ? new Date(lastDonationDate).toLocaleDateString('bn-BD', { day: 'numeric', month: 'short', year: 'numeric' }) : 'তথ্য নেই'}
                </span>
              </div>
            </div>
          </div>

          {/* Annual Donation Trends breakdown */}
          <div>
            <p className="text-xs font-black text-gray-700 uppercase tracking-wider mb-3">বার্ষিক প্রবণতা বিশ্লেষণ (Annual Trends)</p>
            {(() => {
              const history = [...(donor.donationHistory || [])];
              const yearCounts: { [year: string]: number } = {};
              
              if (lastDonationDate && !history.includes(lastDonationDate)) {
                history.push(lastDonationDate);
              }

              history.forEach(dStr => {
                try {
                  const yr = new Date(dStr).getFullYear().toString();
                  if (!isNaN(Number(yr))) {
                    yearCounts[yr] = (yearCounts[yr] || 0) + 1;
                  }
                } catch (e) {}
              });

              const years = Object.keys(yearCounts).sort((a, b) => Number(b) - Number(a));

              if (years.length === 0) {
                return (
                  <div className="text-center py-6 bg-gray-50 rounded-2xl border border-gray-100">
                    <p className="text-xs font-bold text-gray-400">কোনো পূর্ববর্তী রক্তদানের ইতিহাস রেকর্ড করা হয়নি।</p>
                  </div>
                );
              }

              const maxCount = Math.max(...Object.values(yearCounts), 1);

              return (
                <div className="space-y-2.5">
                  {years.map(year => {
                    const count = yearCounts[year];
                    const pct = Math.round((count / maxCount) * 100);
                    return (
                      <div key={year} className="flex items-center gap-3 bg-gray-50/60 p-3 rounded-2xl border border-gray-100">
                        <span className="text-xs font-black text-gray-700 w-12">{year}</span>
                        <div className="flex-1 bg-gray-200/70 h-3 rounded-full overflow-hidden">
                          <div 
                            className="bg-red-600 h-full rounded-full transition-all duration-500" 
                            style={{ width: `${Math.max(pct, 12)}%` }}
                          />
                        </div>
                        <span className="text-xs font-black text-red-600 shrink-0 min-w-[50px] text-right">{count} বার</span>
                      </div>
                    );
                  })}
                </div>
              );
            })()}
          </div>
        </div>

        {/* 12-Month Donation History Line Chart */}
        <DonationHistoryLineChart 
          donationHistory={donor.donationHistory || []} 
          lastDonationDate={lastDonationDate} 
        />

        {/* AI Summary Section */}
        <div className="bg-gradient-to-br from-indigo-500 to-purple-600 p-6 rounded-[40px] text-white shadow-xl shadow-indigo-200/50 relative overflow-hidden">
           <Sparkles className="absolute top-4 right-4 opacity-20" size={40} />
           <div className="flex items-center gap-2 mb-3">
              <Sparkles size={18} />
              <h3 className="font-black text-sm uppercase tracking-wider">রক্তদাতা সম্পর্কে সার্বিক রিভিউ</h3>
           </div>
           {loadingSummary ? (
             <div className="flex items-center gap-2">
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                <p className="text-sm font-bold opacity-80 italic">রিভিউ বিশ্লেষণ করা হচ্ছে...</p>
             </div>
           ) : (
             <p className="text-sm font-bold leading-relaxed">
               {aiSummary || "রক্তদাতা সম্পর্কে যথেষ্ট রিভিউ জমা হলে সার্বিক রিভিউ তৈরি হবে।"}
             </p>
           )}
        </div>

        {/* Review Section Integration */}
        <div className="bg-white p-6 rounded-[40px] border border-gray-100 shadow-sm text-left">
           <ReviewSection donorUid={donorUid} currentUser={currentUser} isAdmin={isAdmin} />
        </div>
      </div>

      <AnimatePresence>
        {showQRModal && (
          <div className="fixed inset-0 z-[150] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowQRModal(false)}
              className="absolute inset-0 bg-black/60 backdrop-blur-xs"
            />
            <motion.div 
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="relative bg-white rounded-3xl p-6 shadow-2xl z-10"
            >
              <ProfileQRCode 
                donorUid={donor.uid} 
                name={donor.name} 
                forceEnlarged={true} 
                onCloseForceEnlarged={() => setShowQRModal(false)} 
              />
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showShareModal && (
          <div className="fixed inset-0 z-[150] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/60 backdrop-blur-md"
              onClick={() => setShowShareModal(false)}
            />
            
            <motion.div 
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="relative bg-white w-full max-w-sm rounded-[36px] overflow-hidden shadow-2xl z-10 flex flex-col max-h-[90vh]"
            >
              {/* Modal Header */}
              <div className="p-6 border-b border-gray-100 flex items-center justify-between shrink-0">
                <h3 className="text-xl font-black text-gray-900">প্রোফাইল কার্ড প্রিভিউ</h3>
                <button 
                  onClick={() => setShowShareModal(false)}
                  className="p-2 hover:bg-gray-100 rounded-full transition-colors"
                >
                  <X size={20} className="text-gray-500" />
                </button>
              </div>

              {/* Visual Preview Card */}
              <div className="p-6 bg-gray-50 flex justify-center flex-1 overflow-y-auto">
                <div id="share-id-card-preview" className="bg-white w-full max-w-[320px] rounded-[32px] border border-gray-100 shadow-xl overflow-hidden relative flex flex-col items-center text-center p-6 shrink-0 h-fit">
                  {/* Top Red Decoration Header */}
                  <div className="absolute top-0 left-0 w-full h-20 bg-red-600 flex flex-col items-center justify-center text-white px-4">
                    <span className="font-black text-sm tracking-wide">মুক্তাগাছা ব্লাড ব্যাংক</span>
                    <span className="text-[10px] font-bold opacity-80">রক্তদাতা পরিচয় পত্র</span>
                  </div>

                  {/* Photo Section */}
                  <div className="relative mt-12 z-10">
                    <div className="w-24 h-24 rounded-full border-4 border-white shadow-md overflow-hidden bg-white">
                      {!!displayPhoto ? (
                        <img src={displayPhoto} alt={donor.name} className="w-full h-full object-cover rounded-full animate-fade-in" />
                      ) : (
                        <div className="w-full h-full bg-red-50 text-red-600 flex items-center justify-center font-black text-2xl">
                          {donor.name?.charAt(0)}
                        </div>
                      )}
                    </div>
                    <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 bg-red-600 text-white px-3 py-0.5 rounded-full border-2 border-white shadow font-black text-xs">
                      {donor.bloodGroup}
                    </div>
                  </div>

                  {/* Profile details */}
                  <div className="mt-6 w-full">
                    <h4 className="text-lg font-black text-gray-900 flex items-center justify-center gap-1.5 flex-wrap">
                      <span>{donor.name}</span>
                      {donor.username && donor.username.trim() !== '' && (
                        <span className="text-[11px] font-bold text-gray-500 bg-gray-100 px-2 py-0.5 rounded-full">
                          @{donor.username.startsWith('@') ? donor.username.substring(1) : donor.username}
                        </span>
                      )}
                      {hasBlueBadge(donor) && <BadgeCheck size={18} className="text-white fill-[#1877F2] shrink-0" />}
                    </h4>
                    
                    <p className="text-[11px] text-gray-500 font-bold mt-1 flex items-center justify-center gap-1 px-2">
                      <MapPin size={11} className="shrink-0" />
                      <span className="truncate">
                        {[donor.area, donor.union, donor.upazila].filter(Boolean).join(', ') || 'ঠিকানা নেই'}
                      </span>
                    </p>

                    <div className={`mt-3 inline-block px-4 py-1 rounded-full font-bold text-[11px] ${isAvailable ? 'bg-emerald-50 text-emerald-600 border border-emerald-100' : 'bg-red-50 text-red-600 border border-red-100'}`}>
                      {isAvailable ? "🟢 এখন রক্ত দিতে প্রস্তুত" : `🔴 রক্ত দিতে প্রস্তুত নয়`}
                    </div>

                    {/* Phone details */}
                    {donor.phone && donor.phone.trim() !== '' && (
                      <div className="mt-4 p-2.5 bg-gray-50 rounded-2xl border border-gray-100/50 inline-flex items-center gap-2">
                        <Phone size={12} className="text-teal-600" />
                        <span className="text-xs font-black text-gray-700">{donor.phone}</span>
                      </div>
                    )}
                  </div>

                  {/* Bottom Footer & Mini QR */}
                  <div className="mt-6 pt-4 border-t border-gray-100 w-full flex items-center justify-between text-left">
                    <div className="flex flex-col gap-0.5">
                      <span className="text-[9px] text-gray-400 font-bold italic">মুক্তাগাছা ব্লাড ব্যাংক</span>
                      <span className="text-[8px] text-gray-300 font-medium">মানবতার কল্যাণে সদা নিয়োজিত</span>
                    </div>
                    <div className="w-10 h-10 bg-gray-50 border border-gray-100 p-0.5 rounded-lg flex items-center justify-center">
                      <ProfileQRCode donorUid={donor.uid} name={donor.name} />
                    </div>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="p-6 border-t border-gray-100 flex flex-col gap-3 bg-white shrink-0">
                <button 
                  onClick={handleDownloadCardImage}
                  className="w-full py-4 bg-red-600 hover:bg-red-700 text-white rounded-2xl font-black text-sm flex items-center justify-center gap-2 shadow-lg shadow-red-100 transition-all active:scale-[0.98]"
                >
                  <Download size={16} /> কার্ড ইমেজ ডাউনলোড করুন
                </button>
                
                <button 
                  onClick={async () => {
                    const shareUrl = `${window.location.origin}/?donor=${donor.uid}`;
                    const text = `রক্তদাতা প্রোফাইল!\nনাম: ${donor.name}\nরক্তের গ্রুপ: ${donor.bloodGroup}\nএলাকা: ${[donor.area, donor.union, donor.upazila, donor.district].filter(Boolean).join(', ')}\nলিংক: ${shareUrl}`;
                    if (navigator.share) {
                      try {
                        await navigator.share({
                          title: `${donor.name} - রক্তদাতা প্রোফাইল`,
                          text: text,
                          url: shareUrl
                        });
                      } catch (err: any) {
                        if (err.name !== 'AbortError' && !err.message?.includes('canceled') && !err.message?.includes('cancelled')) {
                          console.error('Error sharing:', err);
                        }
                      }
                    } else {
                      try {
                        await navigator.clipboard.writeText(shareUrl);
                        setShowCopyToast(true);
                        setTimeout(() => setShowCopyToast(false), 3000);
                      } catch (err) {
                        console.error('Error copying link:', err);
                        setShowCopyToast(true);
                        setTimeout(() => setShowCopyToast(false), 3000);
                      }
                    }
                  }}
                  className="w-full py-4 bg-gray-100 hover:bg-gray-200 text-gray-800 rounded-2xl font-black text-sm flex items-center justify-center gap-2 transition-all active:scale-[0.98]"
                >
                  <Share2 size={16} /> প্রোফাইল লিংক শেয়ার করুন
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showSuggestModal && donor && (
          <SuggestCorrectionModal
            donor={donor}
            currentUser={currentUser}
            onClose={() => setShowSuggestModal(false)}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showCopyToast && (
          <motion.div 
            initial={{ opacity: 0, scale: 0.8, y: -20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.8, y: -20 }}
            className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-gray-950/95 backdrop-blur-md text-white text-xs sm:text-sm font-black px-6 py-4 rounded-3xl whitespace-nowrap shadow-2xl flex items-center gap-2.5 z-[200] border border-gray-800"
          >
            <CheckCircle2 size={16} className="text-emerald-400" /> লিংক কপি হয়েছে!
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};

export default DonorProfile;
