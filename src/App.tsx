/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect } from 'react';
import React from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, signInWithEmailAndPassword, createUserWithEmailAndPassword, updateProfile } from 'firebase/auth';
import { collection, getDocs, doc, setDoc, getDoc, getDocFromServer, onSnapshot, updateDoc, deleteDoc, increment, serverTimestamp, query, where, limit } from 'firebase/firestore'; 
import { Pencil, Droplet, X, Phone, MapPin, Mail, Facebook, History, Trash2, Users, Eye, LogOut, Menu, ShieldCheck, Home, Plus, PlusCircle, User, MessageSquare, Share2, CheckCircle2, Star, Moon, Sun, Search, Copy, Trophy, Compass, Download, Upload, Camera, QrCode, Bookmark, MessageCircle, ExternalLink, Lock, Sparkles, BadgeCheck, Coffee, AlertTriangle, Clock, ChevronDown, ChevronUp, Building2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import confetti from 'canvas-confetti';
import CustomSelect from '@/src/components/ui/CustomSelect';
import { auth, db, provider, browserPopupRedirectResolver, OperationType, handleFirestoreError, registerConnectionErrorListener, unregisterConnectionErrorListener } from '@/src/lib/firebase';
import { Donor, BloodRequest, Admin } from '@/src/types';
import { MUKTAGACHA_DATA, LOCATIONS, UPAZILAS, UNIONS } from '@/src/constants';
import { INITIAL_DONORS } from '@/src/data/initialDonors';
import AdminDashboard from '@/src/components/AdminDashboard';
import ReferralDashboard from '@/src/components/ReferralDashboard';
import RequestForm from '@/src/components/RequestForm';
import DonorForm from '@/src/components/DonorForm';
import ReviewSection from '@/src/components/ReviewSection';
import BottomNav from '@/src/components/BottomNav';
import HomeView from '@/src/components/HomeView';
import SideMenu from '@/src/components/SideMenu';
import { getDonorTimestamp } from '@/src/utils/profile';
import DonorProfile from '@/src/components/DonorProfile';
import HealthTipsModal from '@/src/components/HealthTipsModal';
import DonationCalendar from '@/src/components/DonationCalendar';
import DonationHistoryLineChart from '@/src/components/DonationHistoryLineChart';
import MyDonationDashboard from '@/src/components/MyDonationDashboard';
import InAppBrowserOverlay, { isInAppBrowser } from '@/src/components/InAppBrowserOverlay';
import { ChatInterface } from '@/src/components/ChatInterface';
import ProfileQRCode from '@/src/components/ProfileQRCode';
import { compressImage } from '@/src/lib/imageUtils';
import { jsPDF } from 'jspdf';
import * as XLSX from 'xlsx';
import SequentialProfileSetup from '@/src/components/SequentialProfileSetup';
import QRScannerModal from '@/src/components/QRScannerModal';
import { hasBlueBadge, hasSubmittedBasicInfo, isUserOnline } from '@/src/utils/profile';
import BasicInfoModal from '@/src/components/BasicInfoModal';
import FeedbackModal from '@/src/components/FeedbackModal';
import TopBar from '@/src/components/TopBar';
import UnifiedMap from '@/src/components/DonorMap';
import LocationPickerMap from '@/src/components/LocationPickerMap';
import OrganizationsCorner from '@/src/components/OrganizationsCorner';
import { requestNotificationPermission } from '@/src/lib/fcm';

let onConnectionErrorCallback: ((msg: string) => void) | null = null;

export function getFacebookPhotoURL(url: string | null | undefined): string | null {
  if (!url) return null;
  const cleanUrl = url.trim();
  if (cleanUrl.includes('graph.facebook.com')) return cleanUrl;
  
  try {
    const urlObj = new URL(cleanUrl);
    if (urlObj.hostname.includes('facebook.com')) {
      const idParam = urlObj.searchParams.get('id');
      if (idParam) {
        return `https://graph.facebook.com/${idParam}/picture?type=large`;
      }
      const pathParts = urlObj.pathname.split('/').filter(Boolean);
      if (pathParts.length > 0) {
        const username = pathParts[0];
        if (username && username !== 'profile.php' && username !== 'share' && username !== 'sharer' && username !== 'people' && username !== 'groups') {
          return `https://graph.facebook.com/${username}/picture?type=large`;
        }
        if (username === 'people' && pathParts.length >= 2) {
          const possibleUsername = pathParts[1];
          if (possibleUsername) return `https://graph.facebook.com/${possibleUsername}/picture?type=large`;
        }
      }
    }
  } catch (e) {
    if (/^\d+$/.test(cleanUrl)) {
      return `https://graph.facebook.com/${cleanUrl}/picture?type=large`;
    }
  }
  return null;
}

const ordinalSuffix = (n: number) => {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
};

const DonorCard: React.FC<{ 
  donor: Donor, 
  showDetails: boolean, 
  isMe?: boolean, 
  currentUserUid?: string | null,
  onProfileClick: (uid: string) => void,
  onIncompleteContactClick?: () => void,
  onStartChat?: (uid: string) => void
}> = React.memo(({ donor, showDetails, isMe, currentUserUid, onProfileClick, onIncompleteContactClick, onStartChat }) => {
  const [showQR, setShowQR] = useState(false);
  const donationCount = donor.donationHistory?.length || 0;
  const lastDonationDate = donor.donationHistory && donor.donationHistory.length > 0 ? donor.donationHistory[donor.donationHistory.length - 1] : donor.lastDonationDate;
  
  const isComplete = hasSubmittedBasicInfo(donor) && (() => {
    const p = donor.phone ? donor.phone.trim() : '';
    const hasP = p !== '' && !p.includes('XXXXXXXXX');
    const hasF = donor.facebookURL && donor.facebookURL.trim() !== '';
    const hasW = donor.whatsapp && donor.whatsapp.trim() !== '';
    const hasE = donor.email && donor.email.trim() !== '';
    return hasP || hasF || hasW || hasE;
  })();

  let isAvailable = true;
  if (lastDonationDate) {
    const lastDate = new Date(lastDonationDate);
    const time = lastDate.getTime();
    if (!isNaN(time)) {
      const nextDate = new Date(time);
      nextDate.setMonth(nextDate.getMonth() + 3);
      isAvailable = new Date() >= nextDate;
    }
  }

  const displayPhoto = donor.photoURL || getFacebookPhotoURL(donor.facebookURL);

  const addressText = (() => {
    const parts = [donor.area, donor.union, donor.upazila, donor.district, donor.division]
      .filter((val): val is string => !!val && typeof val === 'string' && val.trim() !== '')
      .map(s => s.trim());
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
    return uniqueParts.join(', ');
  })();

  const phoneVal = donor.phone ? donor.phone.trim() : '';
  const hasValidPhone = phoneVal !== '' && !phoneVal.includes('XXXXXXXXX');
  const hasValidFb = donor.facebookURL && donor.facebookURL.trim() !== '';
  const hasValidWa = donor.whatsapp && donor.whatsapp.trim() !== '';
  const hasValidEmail = donor.email && donor.email.trim() !== '';
  const hasValidContact = hasValidPhone || hasValidFb || hasValidWa || hasValidEmail;

  const ICONS = {
    phone: "https://img.icons8.com/?size=100&id=w26qbVgJAWQT&format=png&color=22C55E",
    facebook: "https://img.icons8.com/?size=100&id=uLWV5A9vXIPu&format=png",
    whatsapp: "https://img.icons8.com/?size=100&id=BkugfgmBwtEI&format=png",
    imo: "https://img.icons8.com/?size=100&id=PGYH6cFyMEjr&format=png",
    instagram: "https://img.icons8.com/?size=100&id=Xy10Jcu1L2Su&format=png",
    email: "https://img.icons8.com/?size=100&id=P7UIlhbpWzZm&format=png"
  };

  return (
    <div 
      className="perf-card bg-white p-4 sm:p-5 rounded-3xl sm:rounded-[28px] border border-gray-100/90 shadow-xs ring-1 ring-gray-100/60 w-full max-w-full overflow-hidden box-border"
    >
      <div className="flex flex-row items-center gap-3.5 sm:gap-5 min-w-0 w-full">
        {/* Left: Avatar with Badge */}
        <div className="shrink-0">
          <div className="relative">
            <div className="w-16 h-16 sm:w-22 sm:h-22 rounded-full border-2 border-red-600 p-0.5 bg-white overflow-hidden shadow-sm">
              {!!displayPhoto ? (
                <img src={displayPhoto} alt={donor.name} loading="lazy" decoding="async" className="w-full h-full rounded-full object-cover" referrerPolicy="no-referrer" />
              ) : (
                <div className="w-full h-full rounded-full bg-red-50 flex items-center justify-center text-red-600 font-black text-xl sm:text-3xl">
                  {donor.name?.charAt(0)}
                </div>
              )}
            </div>
            {isUserOnline(donor, currentUserUid) && (
              <span
                title="অনলাইনে আছেন"
                aria-label="অনলাইনে আছেন"
                className="absolute bottom-1 right-0 sm:bottom-1.5 sm:right-0.5 w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-full bg-[#31A24C] border-2 border-white shadow-xs z-20"
              />
            )}
            <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 bg-white px-2 sm:px-3.5 py-0.5 rounded-full border border-red-100 shadow-md flex items-center justify-center z-10 min-w-[36px] sm:min-w-[42px]">
               <span className="text-[10px] sm:text-[13px] font-black text-red-600 leading-none">{donor.bloodGroup}</span>
            </div>
          </div>
        </div>

        {/* Right: Info Section */}
        <div className="flex-1 flex flex-col min-w-0">
          <div className="mb-1.5 sm:mb-2.5 min-w-0">
            <div 
              onClick={() => onProfileClick(donor.uid)}
              className="text-base sm:text-lg font-bold text-gray-900 flex items-center justify-between gap-1.5 cursor-pointer hover:text-red-600 transition-colors w-full min-w-0"
            >
              <div className="flex items-center gap-1.5 min-w-0 overflow-hidden flex-1">
                <span className="truncate font-bold">{donor.name}</span>
                {isMe && <span className="text-gray-400 font-bold text-[9px] sm:text-xs shrink-0">(আপনি)</span>}
                {hasBlueBadge(donor) && (
                  <span title="১০০% সম্পূর্ণ প্রোফাইল / ভেরিফাইড" className="inline-flex items-center shrink-0">
                    <BadgeCheck size={18} className="text-white fill-[#1877F2] sm:w-[20px] sm:h-[20px]" />
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1 text-amber-500 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-100/50 shrink-0 ml-1">
                <Star size={10} className="fill-current sm:w-[12px]" />
                <span className="text-[10px] sm:text-xs font-black">
                  {donor.averageRating ? donor.averageRating.toFixed(1) : '0.0'}
                  {donor.totalReviews ? <span className="text-amber-600/50 font-bold ml-0.5">({donor.totalReviews})</span> : null}
                </span>
              </div>
            </div>
            <div className="mt-0.5 sm:mt-1 flex gap-1 flex-wrap">
              {!isComplete ? (
                <span className="text-[10px] sm:text-xs font-bold px-2 py-0.5 rounded-full inline-block bg-gray-100 text-gray-500 border border-gray-200">
                  অসম্পূর্ণ প্রোফাইল
                </span>
              ) : (
                <span className={`text-[10px] sm:text-xs font-bold px-2 py-0.5 rounded-full inline-block ${isAvailable ? 'bg-emerald-50 text-emerald-600' : 'bg-red-50 text-red-600'}`}>
                  {isAvailable ? 'বর্তমানে রক্ত দিতে পারবেন' : 'বর্তমানে রক্ত দিতে পারবেন না'}
                </span>
              )}
            </div>
          </div>

          {/* Donation Info Section (Green) */}
          <div className="space-y-0.5">
            {lastDonationDate && (
              <p className="text-[10px] sm:text-[12px] font-bold text-emerald-600 flex items-start sm:items-center gap-1.5 transition-colors">
                <History size={11} className="shrink-0 mt-0.5 sm:mt-0 sm:w-[13px]" />
                <span className="break-words">সর্বশেষ রক্ত দিয়েছেন: {new Date(lastDonationDate).toLocaleDateString('bn-BD', { day: '2-digit', month: 'long', year: 'numeric' })}</span>
              </p>
            )}
            <p className="text-[10px] sm:text-[12px] font-bold text-emerald-600 flex items-start sm:items-center gap-1.5">
              <History size={11} className="shrink-0 mt-0.5 sm:mt-0 sm:w-[13px]" />
              <span className="break-words truncate">মোট রক্ত দিয়েছেন: {donationCount || 0} বার</span>
            </p>
          </div>

          {/* Address Row */}
          {!!addressText && (
            <div className="mt-1.5 sm:mt-2 flex items-start sm:items-center gap-1.5 text-xs sm:text-sm text-gray-600 font-semibold overflow-hidden">
              <MapPin size={13} className="text-red-500 shrink-0 mt-0.5 sm:mt-0 sm:w-4 sm:h-4" />
              <span className="break-words line-clamp-1">
                {addressText}
              </span>
            </div>
          )}

          {/* Volunteer Organization Row */}
          {donor.organizationName && donor.organizationName.trim() !== '' && (
            <div className="mt-1 flex items-center gap-1.5 text-[11px] sm:text-xs text-teal-700 font-bold overflow-hidden">
              <Building2 size={12} className="text-teal-600 shrink-0 sm:w-3.5 sm:h-3.5" />
              <span className="truncate">{donor.organizationName}</span>
            </div>
          )}

          {/* Contact Buttons & QR Code Section - Flexbox Uniform Sizing and Spacing */}
          <div className="mt-2.5 sm:mt-3 flex items-center gap-2 flex-wrap w-full">
            {showDetails ? (
              hasValidContact ? (
                <>
                  {hasValidPhone && (
                    <a 
                      href={`tel:${donor.phone}`} 
                      className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-gray-50 hover:bg-gray-100 border border-gray-200/80 flex items-center justify-center transition-all active:scale-95 shrink-0 p-1.5 shadow-sm"
                      title="ফোন করুন"
                    >
                      <img src={ICONS.phone} alt="Phone" loading="lazy" decoding="async" className="w-full h-full object-contain" />
                    </a>
                  )}
                  
                  {hasValidFb && (
                    <a 
                      href={donor.facebookURL!.startsWith('http') ? donor.facebookURL : `https://${donor.facebookURL}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-gray-50 hover:bg-gray-100 border border-gray-200/80 flex items-center justify-center transition-all active:scale-95 shrink-0 p-0.5 shadow-sm"
                      title="ফেসবুক"
                    >
                      <img src={ICONS.facebook} alt="Facebook" loading="lazy" decoding="async" className="w-full h-full object-contain scale-105" />
                    </a>
                  )}

                  {hasValidWa && (
                    <a 
                      href={`https://wa.me/${donor.whatsapp!.replace(/\D/g, '')}`} 
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-gray-50 hover:bg-gray-100 border border-gray-200/80 flex items-center justify-center transition-all active:scale-95 shrink-0 p-0 shadow-sm"
                      title="হোয়াটসঅ্যাপ"
                    >
                      <img src={ICONS.whatsapp} alt="WhatsApp" loading="lazy" decoding="async" className="w-full h-full object-contain scale-[1.15]" />
                    </a>
                  )}

                  {donor.imo && (
                    <a 
                      href={`imo:chat?contact=${donor.imo}`} 
                      className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-gray-50 hover:bg-gray-100 border border-gray-200/80 flex items-center justify-center transition-all active:scale-95 shrink-0 p-1.5 shadow-sm"
                      title="ইমু"
                    >
                      <img src={ICONS.imo} alt="Imo" loading="lazy" decoding="async" className="w-full h-full object-contain" />
                    </a>
                  )}

                  {donor.instagramURL && (
                    <a 
                      href={donor.instagramURL.startsWith('http') ? donor.instagramURL : `https://${donor.instagramURL}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-gray-50 hover:bg-gray-100 border border-gray-200/80 flex items-center justify-center transition-all active:scale-95 shrink-0 p-1.5 shadow-sm"
                      title="ইনস্টাগ্রাম"
                    >
                      <img src={ICONS.instagram} alt="Instagram" loading="lazy" decoding="async" className="w-full h-full object-contain" />
                    </a>
                  )}

                  {hasValidEmail && (
                    <a 
                      href={`mailto:${donor.email}`} 
                      className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-gray-50 hover:bg-gray-100 border border-gray-200/80 flex items-center justify-center transition-all active:scale-95 shrink-0 p-1.5 shadow-sm"
                      title="ইমেইল"
                    >
                      <img src={ICONS.email} alt="Email" loading="lazy" decoding="async" className="w-full h-full object-contain" />
                    </a>
                  )}

                  {/* Messaging Button */}
                  {onStartChat && !isMe && donor.uid && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onStartChat(donor.uid);
                      }}
                      className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-[#0084FF] hover:bg-[#0073E6] text-white flex items-center justify-center transition-all active:scale-95 shrink-0 cursor-pointer shadow-sm"
                      title="মেসেজ পাঠান"
                      aria-label="মেসেজ পাঠান"
                    >
                      <MessageCircle size={14} className="sm:w-4 sm:h-4 fill-white/20" />
                    </button>
                  )}

                  {/* QR Code Button */}
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setShowQR(true);
                    }}
                    className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-red-50 hover:bg-red-100 text-red-600 border border-red-200/80 flex items-center justify-center transition-all active:scale-95 shrink-0 cursor-pointer p-1.5 shadow-sm"
                    title="QR কোড জেনারেট করুন"
                  >
                    <QrCode className="w-full h-full" />
                  </button>
                </>
              ) : (
                <div className="flex items-center gap-1.5 px-3 py-1.5 bg-amber-50 border border-amber-200 rounded-xl text-amber-800 text-xs font-black shadow-sm">
                  <AlertTriangle size={14} className="text-amber-600 shrink-0" />
                  <span>কন্টাক্ট অসম্পূর্ণ (ফোন, ফেসবুক, হোয়াটসঅ্যাপ বা ইমেইল নেই)</span>
                </div>
              )
            ) : (
              <>
                <div className="flex items-center gap-1.5">
                  <button 
                    onClick={onIncompleteContactClick}
                    className="flex items-center gap-1.5 px-3.5 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-[10px] sm:text-xs font-black active:scale-95 transition-all shadow-sm"
                  >
                    <Lock size={12} /> কন্টাক্ট ইনফো দেখুন
                  </button>
                  <span className="flex items-center gap-1 text-amber-600 bg-amber-50 px-2.5 py-1.5 rounded-xl border border-amber-200 text-[10px] sm:text-xs font-bold" title="প্রোফাইল অসম্পূর্ণ">
                    <AlertTriangle size={14} className="shrink-0 text-amber-500" />
                    <span>অসম্পূর্ণ</span>
                  </span>
                </div>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setShowQR(true);
                  }}
                  className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-red-50 hover:bg-red-100 text-red-600 border border-red-200/80 flex items-center justify-center transition-all active:scale-95 shrink-0 cursor-pointer p-1.5 shadow-sm"
                  title="QR কোড জেনারেট করুন"
                >
                  <QrCode className="w-full h-full" />
                </button>
              </>
            )}
          </div>
        </div>
      </div>
      
      {/* Visual warning banner inside the card when showDetails is false and it's not the user's own card */}
      {!showDetails && !isMe && (
        <div className="mt-3.5 p-2.5 bg-amber-50 border border-amber-200/60 rounded-xl flex items-center gap-2 text-[10px] sm:text-xs font-bold text-amber-700">
          <div className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0" />
          <span>রক্তদাতার যোগাযোগের তথ্য দেখতে আপনার প্রোফাইল সম্পূর্ণ করুন।</span>
          <button 
            onClick={(e) => {
              e.stopPropagation();
              onIncompleteContactClick?.();
            }}
            className="ml-auto px-2 py-1 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-[9px] sm:text-[10px] font-black shadow-sm"
          >
            সম্পন্ন করুন
          </button>
        </div>
      )}

      {/* QR Code Modal for sharing public profile */}
      {showQR && (
        <ProfileQRCode
          donorUid={donor.uid}
          name={donor.name}
          forceEnlarged={true}
          onCloseForceEnlarged={() => setShowQR(false)}
        />
      )}
    </div>
  );
});

const getCompatibleDonorGroups = (patientBlood: string): string[] => {
  const p = (patientBlood || '').trim().toUpperCase();
  const map: Record<string, string[]> = {
    'O-': ['O-'],
    'O+': ['O-', 'O+'],
    'A-': ['O-', 'A-'],
    'A+': ['O-', 'O+', 'A-', 'A+'],
    'B-': ['O-', 'B-'],
    'B+': ['O-', 'O+', 'B-', 'B+'],
    'AB-': ['O-', 'A-', 'B-', 'AB-'],
    'AB+': ['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+'],
    'BOMBAY BLOOD GROUP': ['BOMBAY BLOOD GROUP']
  };
  return map[p] || [];
};

const BloodRequestCard: React.FC<{ 
  req: BloodRequest; 
  requesterName?: string; 
  onViewRequester?: (uid: string) => void;
  onEdit?: (req: BloodRequest) => void;
  onDelete?: (id: string) => Promise<void> | void;
  currentUserId?: string;
  currentUserBloodGroup?: string;
  isBookmarked?: boolean;
  onToggleBookmark?: (id: string) => void;
  onStartChat?: (uid: string) => void;
}> = ({ req, requesterName, onViewRequester, onEdit, onDelete, currentUserId, currentUserBloodGroup, isBookmarked, onToggleBookmark, onStartChat }) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const [copied, setCopied] = useState(false);
  const isCompleted = req.status === 'Completed';
  const isOwner = currentUserId === req.requesterUid;
  
  // Calculate hours passed since request creation
  const getHoursPassedInfo = () => {
    if (!req.createdAt) return null;
    let timeMs = 0;
    if (typeof req.createdAt === 'string') {
      timeMs = new Date(req.createdAt).getTime();
    } else if (req.createdAt?.seconds) {
      timeMs = req.createdAt.seconds * 1000;
    } else if (typeof req.createdAt === 'number') {
      timeMs = req.createdAt;
    } else if (req.createdAt instanceof Date) {
      timeMs = req.createdAt.getTime();
    }

    if (!timeMs || isNaN(timeMs)) return null;
    const diffHours = Math.floor((Date.now() - timeMs) / (1000 * 60 * 60));
    
    if (diffHours < 1) {
      return { label: '১ ঘন্টার কম সময় আগে', hours: 0 };
    }
    const bnNum = diffHours.toString().replace(/\d/g, d => '০১২৩৪৫৬৭৮৯'[+d]);
    return { label: `${bnNum} ঘন্টা আগে`, hours: diffHours };
  };

  const hoursInfo = getHoursPassedInfo();

  const formatDate = (dateStr: string) => {
    try {
      const date = new Date(dateStr);
      return date.toLocaleString('bn-BD', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
      });
    } catch {
      return dateStr;
    }
  };

  const handleCopyDetails = async () => {
    const locationStr = [req.patientArea, req.patientUnion, req.patientUpazila, req.patientDistrict].filter(Boolean).join(', ') || req.patientAddress || 'নির্দিষ্ট নয়';
    const text = `🩸 রক্তের জরুরী রিকোয়েস্ট!\n` +
      `-------------------------\n` +
      `👤 রোগীর নাম: ${req.patientName || 'অজ্ঞাত'}\n` +
      `🩸 রক্তের গ্রুপ: ${req.bloodGroup}\n` +
      `📋 সমস্যা: ${req.patientProblem}\n` +
      `💉 পরিমাণ: ${req.amount} ব্যাগ\n` +
      `🧪 হিমোগ্লোবিন: ${req.hemoglobin || 'N/A'}\n` +
      `🏥 হাসপাতাল: ${req.hospital}\n` +
      `📍 ঠিকানা: ${locationStr}\n` +
      `⏰ রক্তদানের সময়: ${formatDate(req.donationTime)}\n` +
      `📞 যোগাযোগ: ${req.contactPhone} (${req.contactName ? `${req.contactName} - ${req.contactRelation}` : req.contactRelation})\n` +
      (hoursInfo ? `⏱️ পোস্টের সময়: ${hoursInfo.label}\n` : '') +
      `-------------------------\n` +
      `ব্লাড ব্যাংক অ্যাপ থেকে শেয়ারকৃত।`;

    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const textArea = document.createElement('textarea');
        textArea.value = text;
        document.body.appendChild(textArea);
        textArea.select();
        document.execCommand('copy');
        document.body.removeChild(textArea);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch (err) {
      console.error('Failed to copy', err);
      alert('কপি করার তথ্য:\n\n' + text);
    }
  };

  const handleShare = async () => {
    const text = `রক্তের রিকোয়েস্ট!\nরোগীর নাম: ${req.patientName}\nসমস্যা: ${req.patientProblem}\nগ্রুপ: ${req.bloodGroup}\nপরিমাণ: ${req.amount} ব্যাগ\nহিমোগ্লোবিন: ${req.hemoglobin}\nসময়: ${formatDate(req.donationTime)}\nহাসপাতাল: ${req.hospital}\nযোগাযোগ: ${req.contactPhone}`;
    
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'রক্তের রিকোয়েস্ট',
          text: text,
        });
      } catch (err: any) {
        if (err.name !== 'AbortError' && !err.message?.includes('canceled') && !err.message?.includes('cancelled')) {
          console.error('Error sharing:', err);
        }
      }
    } else {
      handleCopyDetails();
    }
  };

  return (
    <motion.div 
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className={`bg-white p-5 rounded-[32px] border border-gray-100 shadow-sm relative overflow-hidden transition-all ${isCompleted ? 'opacity-60 grayscale-[0.3]' : 'hover:shadow-md'}`}
    >
      {!isCompleted && (
        <div className="absolute top-0 right-0 w-24 h-24 bg-red-50/50 rounded-full -mr-12 -mt-12 pointer-events-none"></div>
      )}

      {/* Top Bar: Urgency Tag & Time Ago Badge */}
      <div className="flex items-center justify-between gap-2 mb-3 relative z-10">
        <div className="flex items-center gap-1.5 flex-wrap">
          {req.isUrgent && (
            <span className="text-[10px] font-black uppercase text-white bg-red-600 px-2 py-0.5 rounded-full shadow-sm animate-pulse">
              🚨 Urgent
            </span>
          )}
          {hoursInfo && (
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-800 bg-amber-50 border border-amber-200/80 px-2.5 py-0.5 rounded-full">
              <Clock size={12} className="text-amber-600 shrink-0" />
              <span>{hoursInfo.label}</span>
            </span>
          )}
        </div>

        {/* Dedicated Copy Button */}
        <button
          onClick={handleCopyDetails}
          className={`flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-xl transition-all shadow-sm ${
            copied ? 'bg-emerald-600 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
          }`}
          title="সকল তথ্য কপি করুন"
        >
          {copied ? <CheckCircle2 size={13} /> : <Copy size={13} />}
          <span>{copied ? 'কপি করা হয়েছে!' : 'কপি করুন'}</span>
        </button>
      </div>
      
      {/* Essential Info Always Visible */}
      <div className="flex gap-4 mb-3 relative z-10">
        {/* Blood Group Icon */}
        <div className="shrink-0 relative flex flex-col items-center">
          <div className={`w-16 h-16 rounded-full flex items-center justify-center border-[3px] shadow-sm bg-white overflow-hidden ${isCompleted ? 'border-gray-300' : 'border-red-600'}`}>
            <div className={`w-full h-full flex items-center justify-center ${isCompleted ? 'bg-gray-50' : 'bg-red-50/30'}`}>
               <Droplet size={24} className={isCompleted ? 'text-gray-300' : 'text-red-500'} />
            </div>
          </div>
          <div className={`absolute -bottom-1.5 left-1/2 -translate-x-1/2 px-2.5 py-0.5 rounded-lg border shadow-sm z-10 flex items-center justify-center min-w-[32px] ${isCompleted ? 'bg-gray-100 border-gray-200' : 'bg-white border-red-100'}`}>
            <span className={`font-black text-[11px] leading-none ${isCompleted ? 'text-gray-400' : 'text-red-600'}`}>{req.bloodGroup}</span>
          </div>
        </div>

        {/* Header Info */}
        <div className="flex-1 min-w-0">
          <h4 className="text-lg font-black text-gray-900 leading-tight truncate">
            {req.patientName || 'অজ্ঞাত রোগী'}
          </h4>
          <p className="text-red-600 font-bold text-sm mt-0.5">{req.patientProblem}</p>
          {req.patientArea || req.patientUnion || req.patientUpazila || req.patientDistrict || req.patientDivision ? (
            <p className="text-[11px] text-gray-500 font-medium mt-1 truncate">
              ঠিকানা: {[req.patientArea, req.patientUnion, req.patientUpazila, req.patientDistrict].filter(Boolean).join(', ')}
            </p>
          ) : req.patientAddress && (
            <p className="text-[11px] text-gray-500 font-medium mt-1 truncate">ঠিকানা: {req.patientAddress}</p>
          )}
          <div className="flex items-center gap-1.5 text-gray-600 mt-1">
            <MapPin size={14} className="shrink-0 text-red-500" />
            <span className="text-[13px] font-semibold truncate">{req.hospital}</span>
          </div>
        </div>
      </div>

      {/* Basic summary bar */}
      <div className="grid grid-cols-2 gap-3 mb-3 relative z-10">
        <div className="bg-red-50/60 p-2.5 rounded-2xl border border-red-100/60">
          <p className="text-[10px] text-gray-500 font-bold uppercase tracking-tight mb-0.5">রক্তের পরিমাণ</p>
          <p className="text-sm font-black text-red-700">{req.amount} ব্যাগ/ইউনিট</p>
        </div>
        <div className="bg-gray-50 p-2.5 rounded-2xl border border-gray-100">
          <p className="text-[10px] text-gray-400 font-bold uppercase tracking-tight mb-0.5">হিমোগ্লোবিন</p>
          <p className="text-sm font-black text-gray-800">{req.hemoglobin ? `${req.hemoglobin} HGB` : 'N/A'}</p>
        </div>
      </div>

      {/* Expand/Collapse Toggle Button */}
      <button 
        onClick={() => setIsExpanded(!isExpanded)}
        className="w-full py-2 px-3 mb-3 bg-gray-50 hover:bg-gray-100 border border-gray-200/80 rounded-2xl flex items-center justify-center gap-1.5 text-xs font-bold text-gray-700 transition-colors relative z-10"
      >
        <span>{isExpanded ? 'সংক্ষিপ্ত তথ্য দেখুন' : 'বিস্তারিত তথ্য দেখুন (Donation Time, Contact Info)'}</span>
        {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
      </button>

      {/* Expandable Details Area */}
      <AnimatePresence>
        {isExpanded && (
          <motion.div 
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.25 }}
            className="overflow-hidden space-y-3 mb-4 relative z-10 border-t border-b border-gray-100 py-3"
          >
            <div className="flex items-start gap-3 bg-red-50/40 p-2.5 rounded-2xl border border-red-100">
              <div className="bg-red-100 p-1.5 rounded-xl shrink-0 text-red-600">
                <Clock size={16} />
              </div>
              <div>
                <p className="text-[10px] text-gray-400 font-bold leading-none mb-1">রক্তদানের সময়</p>
                <p className="text-sm font-black text-gray-900">{formatDate(req.donationTime)}</p>
              </div>
            </div>

            <div className="flex items-start gap-3 bg-emerald-50/50 p-2.5 rounded-2xl border border-emerald-100">
              <div className="bg-emerald-100 p-1.5 rounded-xl shrink-0 text-emerald-600">
                <Phone size={16} />
              </div>
              <div>
                <p className="text-[10px] text-gray-400 font-bold leading-none mb-1">
                  যোগাযোগ: {req.contactName ? `${req.contactName} (${req.contactRelation})` : req.contactRelation}
                </p>
                <p className="text-sm font-black text-emerald-800">
                  <a href={`tel:${req.contactPhone}`} className="hover:underline flex items-center gap-1">
                    <span>{req.contactPhone}</span>
                    <span className="text-[10px] bg-emerald-600 text-white px-2 py-0.5 rounded-md">কল করুন</span>
                  </a>
                </p>
              </div>
            </div>

            {req.referenceName && (
              <div className="flex items-start gap-3 bg-blue-50/50 p-2.5 rounded-2xl border border-blue-100">
                <div className="bg-blue-100 p-1.5 rounded-xl shrink-0 text-blue-600">
                  <Facebook size={16} />
                </div>
                <div>
                  <p className="text-[10px] text-gray-400 font-bold leading-none mb-1">রেফারেন্স: {req.referenceName}</p>
                  {req.referencePhone && <p className="text-xs font-bold text-gray-800">{req.referencePhone}</p>}
                </div>
              </div>
            )}

            {/* Compatible Blood Types Indicator */}
            <div className="pt-2 flex flex-col gap-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-gray-600">উপযুক্ত রক্তদাতা গ্রুপ (Compatible):</span>
                <div className="flex flex-wrap gap-1">
                  {getCompatibleDonorGroups(req.bloodGroup).map(g => (
                    <span key={g} className={`px-2 py-0.5 rounded-md font-black text-[10px] ${currentUserBloodGroup && currentUserBloodGroup.trim().toUpperCase() === g ? 'bg-emerald-600 text-white shadow-sm ring-2 ring-emerald-300' : 'bg-gray-100 text-gray-700'}`}>
                      {g}
                    </span>
                  ))}
                </div>
              </div>
              {currentUserBloodGroup && getCompatibleDonorGroups(req.bloodGroup).includes(currentUserBloodGroup.trim().toUpperCase()) && (
                <div className="bg-emerald-50 border border-emerald-200 p-2.5 rounded-xl flex items-center gap-2 text-emerald-800 text-xs font-black">
                  <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
                  <span>আপনার রক্তের গ্রুপ ({currentUserBloodGroup}) এই রোগীর সাথে মিলে যায়! ✅ আপনি রক্তদান করতে পারেন।</span>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Action Footer */}
      <div className="flex items-center justify-between pt-2 border-t border-gray-50 relative z-10">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-full bg-gray-100 flex items-center justify-center text-[10px] font-bold text-gray-400 shrink-0">
            {requesterName?.charAt(0) || '?'}
          </div>
          <p className="text-[11px] text-gray-400">
            রিকোয়েস্টকারী: {' '}
            <button 
              onClick={() => onViewRequester && onViewRequester(req.requesterUid)}
              className="text-gray-900 font-bold hover:text-red-600 transition-colors"
            >
              {requesterName || 'অজানা'}
            </button>
          </p>
        </div>
        
        {isCompleted && (
          <span className="text-[10px] font-black uppercase text-emerald-600 bg-emerald-50 px-3 py-1 rounded-full">
            রক্ত ম্যানেজ হয়েছে
          </span>
        )}

        {isOwner && !isCompleted && (
          <div className="flex gap-2">
            <button 
              onClick={() => onToggleBookmark && onToggleBookmark(req.id!)}
              className={`p-2 rounded-xl transition-colors ${isBookmarked ? 'text-amber-600 bg-amber-50' : 'text-gray-400 bg-gray-50 hover:bg-gray-100'}`}
              title={isBookmarked ? "বুকমার্ক থেকে সরান" : "বুকমার্ক করুন"}
            >
              <Bookmark size={14} className={isBookmarked ? "fill-current" : ""} />
            </button>
            <button 
              onClick={handleShare}
              className="p-2 text-indigo-600 bg-indigo-50 rounded-xl hover:bg-indigo-100 transition-colors"
              title="শেয়ার করুন"
            >
              <Share2 size={14} />
            </button>
            <button 
              onClick={() => onEdit && onEdit(req)}
              className="p-2 text-blue-600 bg-blue-50 rounded-xl hover:bg-blue-100 transition-colors"
              title="এডিট করুন"
            >
              <Pencil size={14} />
            </button>
            <button 
              onClick={async () => {
                if (window.confirm('আপনি কি নিশ্চিত যে এই রিকোয়েস্টটি ডিলিট করতে চান?')) {
                  if (onDelete && req.id) {
                    await onDelete(req.id);
                  }
                }
              }}
              className="p-2 text-red-600 bg-red-50 rounded-xl hover:bg-red-100 transition-colors"
              title="ডিলিট করুন"
            >
              <Trash2 size={14} />
            </button>
          </div>
        )}
        {!isOwner && (
          <div className="flex gap-2">
            {currentUserId && req.requesterUid && onStartChat && (
              <button 
                onClick={() => onStartChat(req.requesterUid!)}
                className="px-3.5 py-2 text-xs font-black text-white bg-red-600 rounded-xl hover:bg-red-700 hover:shadow-md hover:shadow-red-100 transition-all flex items-center gap-1.5 active:scale-95"
                title="সরাসরি চ্যাট করুন (Direct Chat)"
              >
                <MessageCircle size={14} className="fill-white/10" /> Direct Chat
              </button>
            )}
            <button 
              onClick={() => onToggleBookmark && onToggleBookmark(req.id!)}
              className={`p-2 rounded-xl transition-colors ${isBookmarked ? 'text-amber-600 bg-amber-50' : 'text-gray-400 bg-gray-50 hover:bg-gray-100'}`}
              title={isBookmarked ? "বুকমার্ক থেকে সরান" : "বুকমার্ক করুন"}
            >
              <Bookmark size={14} className={isBookmarked ? "fill-current" : ""} />
            </button>
            <button 
              onClick={handleShare}
              className="p-2 text-indigo-600 bg-indigo-50 rounded-xl hover:bg-indigo-100 transition-colors"
              title="শেয়ার করুন"
            >
              <Share2 size={14} />
            </button>
          </div>
        )}
      </div>
    </motion.div>
  );
};

const handleGoogleSignIn = async () => {
    try {
      const result = await signInWithPopup(auth, provider, browserPopupRedirectResolver);
      if (result.user) {
        // Safe check if profile document already exists in Firestore for this Google user
        const profileRef = doc(db, 'donors', result.user.uid);
        const profileSnap = await getDoc(profileRef);
        let guestInfo: { name?: string; bloodGroup?: string; phone?: string } | null = null;
        try {
          const savedStr = localStorage.getItem('guest_basic_info');
          if (savedStr) guestInfo = JSON.parse(savedStr);
        } catch (e) {
          console.error('Error reading guest_basic_info:', e);
        }

        if (!profileSnap.exists()) {
          const initialDonorData = {
            uid: result.user.uid,
            name: guestInfo?.name || result.user.displayName || '',
            email: result.user.email || '',
            phone: guestInfo?.phone || result.user.phoneNumber || '',
            bloodGroup: guestInfo?.bloodGroup || '',
            photoURL: result.user.photoURL || 'https://api.dicebear.com/7.x/bottts/svg?seed=bloodhero&backgroundColor=fee2e2',
            division: '',
            district: '',
            upazila: '',
            union: '',
            area: '',
            isProfileComplete: Boolean(guestInfo?.name && guestInfo?.bloodGroup && guestInfo?.phone),
            createdAt: new Date().toISOString(),
            lastDonationDate: '',
            donationHistory: [],
            referralCount: 0,
            verificationStatus: 'none',
            donationCount: 0
          };
          await setDoc(profileRef, initialDonorData);
        } else if (guestInfo && guestInfo.bloodGroup && guestInfo.phone) {
          const existing = profileSnap.data();
          if (!existing.bloodGroup || !existing.phone) {
            await updateDoc(profileRef, {
              name: existing.name || guestInfo.name,
              bloodGroup: existing.bloodGroup || guestInfo.bloodGroup,
              phone: existing.phone || guestInfo.phone,
              isProfileComplete: true
            });
          }
        }
      }
      return !!result.user;
    } catch (error: any) {
      if (error.code === 'auth/cancelled-popup-request' || error.code === 'auth/popup-closed-by-user') {
        console.log('Sign-in cancelled by user:', error.message);
      } else {
        console.warn('Sign-in notice:', error?.code || error);
      }
      if (error.code === 'auth/popup-blocked') {
        alert('আপনার ব্রাউজারে পপআপ ব্লক করা আছে। অনুগ্রহ করে পপআপ এলাউ করুন অথবা ক্রোম ব্রাউজার দিয়ে সরাসরি ওপেন করুন।');
      } else if (error.code === 'auth/unauthorized-domain') {
        alert('এই ডোমেইনটি (Domain) ফায়ারবেস অথেন্টিকেশন সেকশনে (Authorized Domains) যুক্ত করা নেই। অনুগ্রহ করে অ্যাডমিনকে জানান।');
      } else if (error.code === 'auth/network-request-failed') {
        alert('নেটওয়ার্ক সংযোগ বা ইন্টারনেট ব্যবহারে সমস্যা হচ্ছে। অনুগ্রহ করে আপনার ইন্টারনেট কানেকশন ও পপআপ সেটিংস চেক করে আবার চেষ্টা করুন।');
      } else if (error.code === 'auth/cancelled-popup-request' || error.code === 'auth/popup-closed-by-user') {
        // User closed the popup, do nothing
      } else {
        alert('সাইন ইন করতে সমস্যা হচ্ছে। দয়া করে আপনার নেটওয়ার্ক চেক করে আবার চেষ্টা করুন।');
      }
      return false;
    }
  };

const LoginView: React.FC = () => {
  const [isSignUp, setIsSignUp] = useState(false);
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(false);

  // Helper to normalize phone numbers to a consistent internal format
  const normalizeIdentifier = (input: string) => {
    const trimmed = input.trim();
    // If it looks like a phone number (digits only, maybe starting with + or 0)
    if (/^[\+]?[(]?[0-9]{3}[)]?[-\s\.]?[0-9]{3}[-\s\.]?[0-9]{4,6}$/.test(trimmed)) {
      // Convert to internal email format: [clean_phone]@bloodbank.internal
      const cleanPhone = trimmed.replace(/\D/g, '');
      return `${cleanPhone}@bloodbank.internal`;
    }
    return trimmed; // Assume it's an email
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    
    if (!identifier || !password || (isSignUp && !name)) {
      alert('সবগুলো ঘর পূরণ করুন');
      return;
    }

    if (password.length < 6) {
      alert('পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে');
      return;
    }

    setLoading(true);
    const email = normalizeIdentifier(identifier);

    try {
      if (isSignUp) {
        const result = await createUserWithEmailAndPassword(auth, email, password);
        await updateProfile(result.user, { displayName: name });
        
        // Create initial donor document in Firestore immediately
        const initialDonorData = {
          uid: result.user.uid,
          name: name,
          email: (result.user.email && !result.user.email.endsWith('@bloodbank.internal')) ? result.user.email : '',
          phone: result.user.phoneNumber || (email.endsWith('@bloodbank.internal') ? email.split('@')[0] : ''),
          bloodGroup: '',
          photoURL: result.user.photoURL || 'https://api.dicebear.com/7.x/bottts/svg?seed=bloodhero&backgroundColor=fee2e2',
          division: '',
          district: '',
          upazila: '',
          union: '',
          area: '',
          isProfileComplete: false,
          createdAt: new Date().toISOString(),
          lastDonationDate: '',
          donationHistory: [],
          referralCount: 0,
          verificationStatus: 'none',
          donationCount: 0
        };
        await setDoc(doc(db, 'donors', result.user.uid), initialDonorData);

        confetti({
          particleCount: 150,
          spread: 70,
          origin: { y: 0.6 },
          colors: ['#ef4444', '#ffffff']
        });
      } else {
        await signInWithEmailAndPassword(auth, email, password);
      }
    } catch (error: any) {
      console.warn('Auth notice:', error?.code || error);
      if (error.code === 'auth/user-not-found' || error.code === 'auth/wrong-password' || error.code === 'auth/invalid-credential') {
        alert('ভুল ইমেইল/নাম্বার বা পাসওয়ার্ড');
      } else if (error.code === 'auth/email-already-in-use') {
        alert('এই ইমেইল বা নাম্বার দিয়ে ইতিমধ্যে অ্যাকাউন্ট খোলা হয়েছে');
      } else if (error.code === 'auth/network-request-failed') {
        alert('নেটওয়ার্ক সংযোগ সমস্যা! অনুগ্রহ করে আপনার ইন্টারনেট সার্ভিস বা ওয়াইফাই সংযোগ নিশ্চিত করে আবার চেষ্টা করুন।');
      } else {
        alert('একটি সমস্যা হয়েছে। অনুগ্রহ করে ইন্টারনেট বা নেটওয়ার্ক সংযোগ চেক করে আবার চেষ্টা করুন।');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center p-6 bg-[radial-gradient(#fee2e2_1px,transparent_1px)] [background-size:20px_20px]">
      <motion.div 
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        className="w-full max-w-[90vw] sm:max-w-sm bg-white p-6 sm:p-10 rounded-[32px] sm:rounded-[48px] shadow-2xl shadow-red-100 border border-red-50 flex flex-col items-center gap-6 relative overflow-hidden"
      >
        <div className="absolute top-0 right-0 w-32 h-32 bg-red-50/50 rounded-full -mr-16 -mt-16"></div>
        <div className="absolute bottom-0 left-0 w-24 h-24 bg-red-50/30 rounded-full -ml-12 -mb-12"></div>

        <div className="relative">
          <div className="w-16 h-16 bg-red-600 rounded-2xl flex items-center justify-center shadow-xl shadow-red-200 rotate-3">
             <Droplet size={32} className="text-white fill-white -rotate-3" />
          </div>
          <div className="absolute -bottom-1 -right-1 w-7 h-7 bg-white rounded-full flex items-center justify-center shadow-md border border-red-50">
             <span className="text-sm">❤️</span>
          </div>
        </div>

        <div className="text-center space-y-1">
          <h1 className="text-xl font-black text-gray-900 leading-tight">মুক্তাগাছা ব্লাড ব্যাংক</h1>
          <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">{isSignUp ? 'নতুন অ্যাকাউন্ট তৈরি করুন' : 'লগইন করুন'}</p>
        </div>

        <form onSubmit={handleEmailAuth} className="w-full flex flex-col gap-3 relative z-10">
          {isSignUp && (
            <div className="flex flex-col gap-1">
              <label className="text-[10px] font-black text-gray-400 ml-1 uppercase tracking-wider">আপনার নাম</label>
              <input 
                type="text"
                placeholder="পুরো নাম লিখুন"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full p-3 bg-gray-50 border border-gray-100 rounded-2xl text-sm focus:ring-2 focus:ring-red-100 focus:border-red-200 outline-none transition-all"
              />
            </div>
          )}
          
          <div className="flex flex-col gap-1">
            <label className="text-[10px] font-black text-gray-400 ml-1 uppercase tracking-wider">নাম্বার অথবা ইমেইল</label>
            <input 
              type="text"
              placeholder="যেমন: 017xxxxxxxx বা name@mail.com"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              className="w-full p-3 bg-gray-50 border border-gray-100 rounded-2xl text-sm focus:ring-2 focus:ring-red-100 focus:border-red-200 outline-none transition-all"
            />
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-[10px] font-black text-gray-400 ml-1 uppercase tracking-wider">পাসওয়ার্ড</label>
            <input 
              type="password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full p-3 bg-gray-50 border border-gray-100 rounded-2xl text-sm focus:ring-2 focus:ring-red-100 focus:border-red-200 outline-none transition-all"
            />
          </div>

          <button 
            type="submit"
            disabled={loading}
            className="w-full bg-red-600 text-white p-3.5 rounded-2xl font-black text-sm shadow-lg shadow-red-100 hover:bg-red-700 active:scale-[0.98] transition-all flex items-center justify-center gap-2 mt-2"
          >
            {loading ? <span className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></span> : (isSignUp ? 'অ্যাকাউন্ট তৈরি করুন' : 'লগইন করুন')}
          </button>

          <button 
            type="button"
            onClick={() => setIsSignUp(!isSignUp)}
            className="text-[11px] font-bold text-gray-400 hover:text-red-500 transition-colors text-center mt-1"
          >
            {isSignUp ? 'ইতিমধ্যে অ্যাকাউন্ট আছে? লগইন করুন' : 'নতুন অ্যাকাউন্ট তৈরি করতে চান? এখানে ক্লিক করুন'}
          </button>
        </form>

        <div className="w-full flex items-center gap-3">
          <div className="h-px bg-gray-100 flex-1"></div>
          <span className="text-[10px] font-black text-gray-300 uppercase tracking-widest">অথবা</span>
          <div className="h-px bg-gray-100 flex-1"></div>
        </div>

        <button 
          onClick={() => handleGoogleSignIn()}
          className="w-full bg-white border-2 border-gray-100 hover:border-red-100 p-3.5 rounded-2xl flex items-center justify-center gap-3 transition-all hover:shadow-lg active:scale-95 group relative z-10"
        >
          <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" className="w-5 h-5" alt="Google" />
          <span className="font-bold text-gray-700 text-sm">Google দিয়ে সাইন ইন করুন</span>
        </button>

        <div className="flex flex-col items-center gap-6 mt-2">
          <div className="flex items-center gap-2 text-[10px] font-black text-gray-200 uppercase tracking-widest">
            <span className="w-8 h-[1px] bg-gray-100"></span>
            নিরাপদ লগইন
            <span className="w-8 h-[1px] bg-gray-100"></span>
          </div>
        </div>
      </motion.div>

      <div className="mt-8 flex flex-col items-center">
      </div>
    </div>
  )
}

export default function App() {
  const [user, setUser] = useState(auth.currentUser);
  const [theme, setTheme] = useState<'light' | 'dark' | 'sepia'>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('app_theme') as 'light' | 'dark' | 'sepia';
      if (saved) return saved;
      if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
        return 'dark';
      }
    }
    return 'light';
  });

  useEffect(() => {
    document.body.classList.remove('theme-light', 'theme-dark', 'theme-sepia');
    document.body.classList.add(`theme-${theme}`);
    localStorage.setItem('app_theme', theme);
  }, [theme]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = (e: MediaQueryListEvent) => {
      if (!localStorage.getItem('app_theme_manual')) {
        setTheme(e.matches ? 'dark' : 'light');
      }
    };
    if (mediaQuery.addEventListener) {
      mediaQuery.addEventListener('change', handleChange);
      return () => mediaQuery.removeEventListener('change', handleChange);
    }
  }, []);

  const toggleTheme = () => {
    setTheme(prev => {
      const next = prev === 'light' ? 'dark' : prev === 'dark' ? 'sepia' : 'light';
      localStorage.setItem('app_theme_manual', 'true');
      return next;
    });
  };

  const [view, setView] = useState<'home' | 'list' | 'requests' | 'profile' | 'admin' | 'referrals' | 'organizations'>('home');
  const [donors, setDonors] = useState<Donor[]>(INITIAL_DONORS);
  const [showInAppBrowserWarning, setShowInAppBrowserWarning] = useState(false);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [view]);

  useEffect(() => {
    if (isInAppBrowser()) {
      setShowInAppBrowserWarning(true);
      // For Android users, attempt to automatically open the link in Chrome/Default browser
      if (/Android/i.test(navigator.userAgent)) {
        const cleanUrl = window.location.href
          .replace(/^https?:\/\//, '')
          .replace('ais-pre-', 'muktagachabloodbank.netlify.app');
        window.location.href = `intent://${cleanUrl}#Intent;scheme=https;action=android.intent.action.VIEW;end`;
      }
    }
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const refCode = params.get('ref');
    if (refCode) {
      localStorage.setItem('bloodlink_referral_code', refCode);
    }
    const donorId = params.get('donor');
    if (donorId) {
      setSelectedDonorUid(donorId);
    }
  }, []);
  const [bloodRequests, setBloodRequests] = useState<BloodRequest[]>([]);
  const [myProfile, setMyProfile] = useState<Donor | null>(null);
  const [guestBasicInfo, setGuestBasicInfo] = useState<{ name: string; bloodGroup: string; phone: string } | null>(() => {
    try {
      const saved = localStorage.getItem('guest_basic_info');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [showBasicInfoModal, setShowBasicInfoModal] = useState(false);

  const currentActiveUser = myProfile || guestBasicInfo;
  const isBasicInfoSubmitted = hasSubmittedBasicInfo(currentActiveUser);

  const handleBasicInfoSubmit = async (data: { name: string; bloodGroup: string; phone: string }) => {
    localStorage.setItem('guest_basic_info', JSON.stringify(data));
    setGuestBasicInfo(data);

    if (user) {
      try {
        const donorRef = doc(db, 'donors', user.uid);
        const currentDocSnap = await getDoc(donorRef);
        const existingData = currentDocSnap.exists() ? currentDocSnap.data() : {};

        const updatedData: Partial<Donor> = {
          ...existingData,
          uid: user.uid,
          name: data.name,
          bloodGroup: data.bloodGroup,
          phone: data.phone,
          isProfileComplete: true,
          updatedAt: new Date().toISOString()
        };

        if (!existingData.createdAt) {
          updatedData.createdAt = new Date().toISOString();
        }

        await setDoc(donorRef, updatedData, { merge: true });
        setMyProfile(updatedData as Donor);
      } catch (err) {
        console.error('Error saving basic info to Firestore:', err);
      }
    }

    confetti({ particleCount: 120, spread: 70, origin: { y: 0.6 } });
    setShowBasicInfoModal(false);
  };
  const [filterBloodGroup, setFilterBloodGroup] = useState<string>('All');
  const [filterDivision, setFilterDivision] = useState<string>('All');
  const [filterDistrict, setFilterDistrict] = useState<string>('All');
  const [filterUpazila, setFilterUpazila] = useState<string>('All');
  const [filterUnion, setFilterUnion] = useState<string>('All');
  const [filterArea, setFilterArea] = useState<string>('');
  const [searchTerm, setSearchTerm] = useState('');
  const [visibleAvailableCount, setVisibleAvailableCount] = useState(25);
  const [visibleUnavailableCount, setVisibleUnavailableCount] = useState(20);
  const [viewMode, setViewMode] = useState<'list' | 'map'>('list');
  const [requestsViewMode, setRequestsViewMode] = useState<'list' | 'map'>('list');
  const [donationReminder, setDonationReminder] = useState<{show: boolean, lastDate: string} | null>(null);
  const [selectedDonorUid, setSelectedDonorUid] = useState<string | null>(null);
  const [showRequestForm, setShowRequestForm] = useState(false);
  const [editingRequest, setEditingRequest] = useState<BloodRequest | null>(null);
  const [showAddDonorForm, setShowAddDonorForm] = useState(false);
  const [showAddOtherDonorForm, setShowAddOtherDonorForm] = useState(false);
  const [showAddChoice, setShowAddChoice] = useState(false);
  const [showHealthTips, setShowHealthTips] = useState(false);
  const [showCompletionPrompt, setShowCompletionPrompt] = useState(false);
  const [hasRedirectedForCompletion, setHasRedirectedForCompletion] = useState(false);
  const [showChats, setShowChats] = useState(false);
  const [chatOtherUid, setChatOtherUid] = useState<string | null>(null);
  const [bookmarks, setBookmarks] = useState<string[]>([]);
  const [requestsTab, setRequestsTab] = useState<'active' | 'completed' | 'bookmarks'>('active');

  // Geolocation and PDF Export states
  const [isGeolocating, setIsGeolocating] = useState(false);
  const [isGeoActive, setIsGeoActive] = useState(false);
  const [userLocation, setUserLocation] = useState<{
    division?: string;
    district?: string;
    upazila?: string;
    union?: string;
    area?: string;
    lat?: number;
    lng?: number;
  } | null>(null);
  const [geoError, setGeoError] = useState<string | null>(null);

  const handleDonorNearMe = () => {
    if (isGeoActive) {
      setIsGeoActive(false);
      setUserLocation(null);
      setGeoError(null);
      return;
    }

    setIsGeolocating(true);
    setGeoError(null);

    if (!navigator.geolocation) {
      setGeoError("আপনার ব্রাউজারে লোকেশন সুবিধা সাপোর্ট করে না।");
      setIsGeolocating(false);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude, longitude, accuracy } = position.coords;
        
        // Check for coarse location
        if (accuracy > 500) {
            setGeoError("আপনার লোকেশন সঠিক নয়। অনুগ্রহ করে আপনার জিপিএস সেটিংসে 'High Accuracy' মোড চালু করুন।");
        }

        try {
          const response = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&accept-language=bn,en`
          );
          if (!response.ok) {
            throw new Error("Failed to fetch location details");
          }
          const data = await response.json();
          const address = data.address || {};

          // Extract location fields
          const state = address.state || address.state_district || "";
          const county = address.county || address.district || address.suburb || "";
          const city = address.city || address.town || address.village || address.municipality || "";
          const neighbourhood = address.neighbourhood || address.suburb || address.road || "";

          const parsedLoc = {
            division: state,
            district: county,
            upazila: city,
            union: address.village || address.suburb || "",
            area: neighbourhood || city || "",
            lat: latitude,
            lng: longitude
          };

          setUserLocation(parsedLoc);
          setIsGeoActive(true);
        } catch (err) {
          console.error("Error reverse geocoding:", err);
          setGeoError("লোকেশন ডিটেইলস উদ্ধার করা যায়নি, তবে সোর্টিং চালু করা হয়েছে।");
          // Fallback near Muktagacha to keep things working gracefully
          setUserLocation({
            division: "Mymensingh",
            district: "Mymensingh",
            upazila: "Muktagachha"
          });
          setIsGeoActive(true);
        } finally {
          setIsGeolocating(false);
        }
      },
      (error) => {
        console.error("Geolocation error:", error);
        setGeoError(`লোকেশন পেতে সমস্যা হয়েছে: ${error.code === 1 ? 'পারমিশন নেই' : error.message}`);
        setIsGeolocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const exportToPDF = (donorsList: Donor[]) => {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const itemHeight = 60;
    const padding = 40;
    const headerHeight = 120;
    const canvasWidth = 800;
    const canvasHeight = headerHeight + (donorsList.length * itemHeight) + padding * 2 + 60;
    
    canvas.width = canvasWidth;
    canvas.height = canvasHeight;

    // Draw white background
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvasWidth, canvasHeight);

    // Draw header card
    ctx.fillStyle = '#dc2626'; // Red 600
    ctx.fillRect(0, 0, canvasWidth, headerHeight);

    // Title text
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 28px sans-serif';
    ctx.fillText('মুক্তাগাছা ব্লাড ব্যাংক - রক্তদাতার তালিকা', padding, 50);

    // Subtitle/Metadata
    ctx.font = '16px sans-serif';
    const currentDate = new Date().toLocaleDateString('bn-BD', { day: '2-digit', month: 'long', year: 'numeric' });
    ctx.fillText(`রিপোর্ট তৈরির তারিখ: ${currentDate} | মোট রক্তদাতা: ${donorsList.length} জন`, padding, 85);

    // Draw columns header
    let currentY = headerHeight + 30;
    ctx.fillStyle = '#f3f4f6'; // Gray 100
    ctx.fillRect(padding, currentY - 20, canvasWidth - padding * 2, 35);
    
    ctx.fillStyle = '#374151'; // Gray 700
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText('নাম', padding + 10, currentY);
    ctx.fillText('গ্রুপ', padding + 220, currentY);
    ctx.fillText('ফোন নাম্বার', padding + 300, currentY);
    ctx.fillText('ঠিকানা / এলাকা', padding + 480, currentY);

    currentY += 30;

    // Draw each donor row
    donorsList.forEach((donor, idx) => {
      // Zebra striping
      if (idx % 2 === 0) {
        ctx.fillStyle = '#f9fafb';
        ctx.fillRect(padding, currentY - 20, canvasWidth - padding * 2, 45);
      }

      // Border bottom
      ctx.strokeStyle = '#e5e7eb';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(padding, currentY + 25);
      ctx.lineTo(canvasWidth - padding, currentY + 25);
      ctx.stroke();

      // Donor Info
      ctx.fillStyle = '#111827';
      ctx.font = 'bold 13px sans-serif';
      ctx.fillText(donor.name || '', padding + 10, currentY + 5);

      // Blood Group
      ctx.fillStyle = '#dc2626';
      ctx.font = 'bold 15px sans-serif';
      ctx.fillText(donor.bloodGroup || '', padding + 220, currentY + 5);

      // Phone
      ctx.fillStyle = '#4b5563';
      ctx.font = 'bold 13px sans-serif';
      ctx.fillText(donor.phone || 'মোবাইল নাম্বার', padding + 300, currentY + 5);

      // Address
      ctx.fillStyle = '#4b5563';
      ctx.font = '12px sans-serif';
      const address = [donor.area, donor.union, donor.upazila].filter(Boolean).join(', ');
      const truncatedAddress = address.length > 35 ? address.substring(0, 35) + '...' : address;
      ctx.fillText(truncatedAddress || 'ঠিকানা নেই', padding + 480, currentY + 5);

      currentY += 50;
    });

    // Footer note
    ctx.fillStyle = '#9ca3af';
    ctx.font = 'italic 11px sans-serif';
    ctx.fillText('মানবতার কল্যাণে - মুক্তাগাছা ব্লাড ব্যাংক', padding, canvasHeight - 30);

    // Convert canvas to image and generate PDF
    const imgData = canvas.toDataURL('image/jpeg', 1.0);
    const pdf = new jsPDF('p', 'px', [canvasWidth, canvasHeight]);
    pdf.addImage(imgData, 'JPEG', 0, 0, canvasWidth, canvasHeight);
    pdf.save(`Blood-Donors-List-${new Date().toISOString().split('T')[0]}.pdf`);
  };

  const exportToExcel = (donorsList: Donor[]) => {
    const data = donorsList.map(donor => ({
      'নাম': donor.name || '',
      'রক্তের গ্রুপ': donor.bloodGroup || '',
      'ফোন নাম্বার': donor.phone || '',
      'ইমেইল': donor.email || '',
      'ফেসবুক আইডি': donor.facebookURL || '',
      'বিভাগ': donor.division || '',
      'জেলা': donor.district || '',
      'উপজেলা': donor.upazila || '',
      'ইউনিয়ন': donor.union || '',
      'এলাকা': donor.area || '',
      'শেষ রক্তদান': donor.lastDonationDate || '',
      'ভেরিফিকেশন': donor.isVerified ? 'ভেরিফাইড' : 'সাধারণ'
    }));

    const worksheet = XLSX.utils.json_to_sheet(data);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "FilteredDonors");
    XLSX.writeFile(workbook, `Filtered-Donors-${new Date().toISOString().split('T')[0]}.xlsx`);
  };

  // Expose toggle to window for SideMenu access
  useEffect(() => {
    (window as any).toggleHealthTips = () => setShowHealthTips(true);
    return () => { 
      delete (window as any).toggleHealthTips; 
    };
  }, []);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [showFeedbackModal, setShowFeedbackModal] = useState(false);
  const [showQRScanner, setShowQRScanner] = useState(false);
  const [showSetupModal, setShowSetupModal] = useState(false);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [isOffline, setIsOffline] = useState(!navigator.onLine);

  // Close setup modal on sign-out or once profile is completed (never auto-open on website entry)
  useEffect(() => {
    if (!user) {
      setShowSetupModal(false);
      return;
    }

    const isComplete = myProfile && (
      myProfile.isProfileComplete || 
      (myProfile.name && myProfile.phone && myProfile.bloodGroup && myProfile.division && myProfile.district && myProfile.upazila)
    );

    if (isComplete) {
      setShowSetupModal(false);
    }
  }, [user, myProfile]);

  useEffect(() => {
    // Revert to light mode and clear storage
    document.documentElement.classList.remove('dark');
    localStorage.removeItem('theme');
  }, []);

  const calculateProfileCompletion = (profile: Donor | null) => {
    if (!profile) return 0;
    let completed = 0;
    const total = 3;
    if (profile.name && String(profile.name).trim() !== '') completed++;
    if (profile.phone && String(profile.phone).trim() !== '') completed++;
    if (profile.photoURL && String(profile.photoURL).trim() !== '') completed++;
    
    return Math.round((completed / total) * 100);
  };

  const profileCompletion = calculateProfileCompletion(myProfile);

  const [newReferralToast, setNewReferralToast] = useState<{show: boolean, count: number}>({show: false, count: 0});

  useEffect(() => {
    if (myProfile?.uid && myProfile.referralCount !== undefined) {
      const storageKey = `lastReferralCount_${myProfile.uid}`;
      const lastCount = parseInt(localStorage.getItem(storageKey) || '0', 10);
      
      if (myProfile.referralCount > lastCount) {
          if (lastCount > 0 || (myProfile.referralCount === 1 && lastCount === 0)) {
             setNewReferralToast({show: true, count: myProfile.referralCount});
             confetti({ particleCount: 150, spread: 80, origin: { y: 0.6 } });
             setTimeout(() => setNewReferralToast({show: false, count: 0}), 8000);
          }
          localStorage.setItem(storageKey, myProfile.referralCount.toString());
      }
    }
  }, [myProfile?.referralCount, myProfile?.uid]);

  const [hasUnreadMessages, setHasUnreadMessages] = useState(false);
  const [unreadChatCount, setUnreadChatCount] = useState(0);

  useEffect(() => {
    if (!user) {
      setHasUnreadMessages(false);
      setUnreadChatCount(0);
      return;
    }

    const q = query(
      collection(db, 'chats'),
      where('participants', 'array-contains', user.uid),
      limit(50)
    );

    const unsubUnread = onSnapshot(q, (snapshot) => {
      const count = snapshot.docs.filter(d => {
        const data = d.data() as { unreadBy?: string[] };
        return Array.isArray(data.unreadBy) && data.unreadBy.includes(user.uid);
      }).length;
      setUnreadChatCount(count);
      setHasUnreadMessages(count > 0);
    }, (error) => {
      console.warn("Unread listener failed:", error);
    });

    return () => unsubUnread();
  }, [user]);

  // Lightweight, quota-efficient online presence heartbeat for the signed-in user
  useEffect(() => {
    if (!user?.uid || !myProfile?.uid) return;
    const uid = user.uid;
    let lastWriteAt = 0;

    const writePresence = (online: boolean, force = false) => {
      const now = Date.now();
      if (!force && now - lastWriteAt < 2 * 60 * 1000) return;
      lastWriteAt = now;
      updateDoc(doc(db, 'donors', uid), {
        isOnline: online,
        lastActiveAt: now,
      }).catch(() => {
        // Silently ignore transient network/permission errors on presence ping
      });
    };

    writePresence(true, true);

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        writePresence(true, true);
      }
    }, 150000);

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        writePresence(true, false);
      }
    };

    const handleUnload = () => {
      writePresence(false, true);
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('pagehide', handleUnload);
    window.addEventListener('beforeunload', handleUnload);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('pagehide', handleUnload);
      window.removeEventListener('beforeunload', handleUnload);
    };
  }, [user?.uid, myProfile?.uid]);

  useEffect(() => {
    onConnectionErrorCallback = (msg) => {
      setConnectionError(msg);
    };
    registerConnectionErrorListener((msg) => {
      setConnectionError(msg);
    });
    
    const handleOnline = () => {
      setIsOffline(false);
      setConnectionError(null);
    };
    const handleOffline = () => setIsOffline(true);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      onConnectionErrorCallback = null;
      unregisterConnectionErrorListener();
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);
  const [visitorCount, setVisitorCount] = useState(0);
  const [isVisitorLoaded, setIsVisitorLoaded] = useState(false);
  const [isDonorsLoaded, setIsDonorsLoaded] = useState(false);
  const [showAdminPasswordPrompt, setShowAdminPasswordPrompt] = useState(false);
  const [adminEmailValue, setAdminEmailValue] = useState('');
  const [adminPasswordValue, setAdminPasswordValue] = useState('');
  const [isAdminAuth, setIsAdminAuth] = useState(false);
  const [currentAdmin, setCurrentAdmin] = useState<Admin | null>(null);

  const handleAdminLogin = async () => {
    if (!adminEmailValue || !adminPasswordValue) {
        alert('ইমেইল এবং পাসওয়ার্ড উভয়ই প্রদান করুন!');
        return;
    }

    // Check if Firebase Auth is already signed in and matches
    const isGoogleAuthCorrect = auth.currentUser?.email?.toLowerCase() === adminEmailValue.toLowerCase();

    // Super admin hardcoded check
    if (adminEmailValue.toLowerCase() === 'abdullahalmashurashik@gmail.com' && adminPasswordValue === '55555555') {
       if (!isGoogleAuthCorrect && !auth.currentUser) {
          const confirmLogin = confirm('সুপার অ্যাডমিন হিসেবে ফায়ারবেস অথেন্টিকেশন প্রয়োজন। গুগল দিয়ে সাইন ইন করতে চান?');
          if (confirmLogin) {
              const success = await handleGoogleSignIn();
              if (!success) return;
          } else {
             return;
          }
       } else if (auth.currentUser && auth.currentUser.email !== 'abdullahalmashurashik@gmail.com') {
          alert('আপনি বর্তমানে অন্য একটি ইমেইল দিয়ে লগইন করা আছেন। অনুগ্রহ করে লগ আউট করে সুপার অ্যাডমিন ইমেইল দিয়ে ট্রাই করুন।');
          return;
       }

       const superAdmin: Admin = { email: adminEmailValue, role: 'super_admin' };
       setCurrentAdmin(superAdmin);
       setIsAdminAuth(true);
       setShowAdminPasswordPrompt(false);
       setAdminEmailValue('');
       setAdminPasswordValue('');
       setView('admin');
       setIsMenuOpen(false);
       return;
    }

    // Check Firestore for other admins
    try {
      if (!auth.currentUser) {
         alert('অনুগ্রহ করে প্রথমে গুগল দিয়ে সাইন ইন করুন (Donors Login)।');
         return;
      }

      const q = query(collection(db, 'admins'), where('email', '==', adminEmailValue.toLowerCase().trim()), where('password', '==', adminPasswordValue));
      const querySnapshot = await getDocs(q);
      if (!querySnapshot.empty) {
        const adminData = querySnapshot.docs[0].data() as Admin;
        // Verify current google user email matches the admin record email
        if (auth.currentUser.email?.toLowerCase() !== adminData.email.toLowerCase()) {
           alert('আপনার গুগল ইমেইল এবং অ্যাডমিন ইমেইল মিলছে না।');
           return;
        }

        setCurrentAdmin({ ...adminData, id: querySnapshot.docs[0].id });
        setIsAdminAuth(true);
        setShowAdminPasswordPrompt(false);
        setAdminEmailValue('');
        setAdminPasswordValue('');
        setView('admin');
        setIsMenuOpen(false);
      } else {
        alert('ভুল ইমেইল অথবা পাসওয়ার্ড!');
      }
    } catch (error) {
      console.error("Admin login error", error);
      alert('লগইন করতে সমস্যা হচ্ছে। সেশন চেক করুন।');
    }
  };

  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, (currUser) => {
      setUser(currUser);
    });
    return unsubAuth;
  }, []);

  useEffect(() => {
    if (!user) return;
    
    const seedNewDonors = async () => {
      if (localStorage.getItem('initial_83_donors_seeded_v3') === 'true') return;
      
      try {
        console.log("Auto-seeding 83 requested donors to Firestore...");
        for (const donor of INITIAL_DONORS) {
          const docRef = doc(db, 'donors', donor.uid);
          await setDoc(docRef, donor, { merge: true });
        }
        localStorage.setItem('initial_83_donors_seeded_v3', 'true');
        console.log("Auto-seeding of 83 donors successfully complete.");
      } catch (err) {
        console.error("Error auto-seeding 83 donors client-side:", err);
      }
    };

    seedNewDonors();
  }, [user]);

  useEffect(() => {
    // Visitor tracking logic (runs for everyone)
    const trackVisitor = async () => {
        const statsRef = doc(db, 'siteStats', 'main');
        try {
            // Using setDoc with merge and increment for atomic creation/increment
            await setDoc(statsRef, {
                visitorCount: increment(1),
                updatedAt: serverTimestamp()
            }, { merge: true });
        } catch (err) {
            console.error("Error tracking visitor", err);
        }
    };
    trackVisitor();

    // Subscribe to stats (runs for everyone)
    const unsubStats = onSnapshot(doc(db, 'siteStats', 'main'), (docSnap) => {
        if (docSnap.exists()) {
            setVisitorCount(docSnap.data().visitorCount || 0);
        } else {
            // Handle case where document doesn't exist yet
            setVisitorCount(0);
        }
        setIsVisitorLoaded(true);
    }, (error) => {
        handleFirestoreError(error, OperationType.GET, 'siteStats/main');
        setIsVisitorLoaded(true);
    });

    // Safety fallback timer for data loading
    const timer = setTimeout(() => {
      setIsVisitorLoaded(true);
      setIsDonorsLoaded(true);
    }, 2500);

    return () => {
      unsubStats();
      clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    // Combine list with INITIAL_DONORS so all 83 donors are always present
    const combineWithInitial = (list: Donor[]) => {
      const map = new Map<string, Donor>();
      INITIAL_DONORS.forEach(d => map.set(d.uid, d));
      list.forEach(d => map.set(d.uid, d));
      return Array.from(map.values());
    };

    // Load cached donors if offline or initial load
    const cachedDonorsStr = localStorage.getItem('cachedDonors');
    let loadedCache: Donor[] = [];
    if (cachedDonorsStr) {
      try {
        loadedCache = JSON.parse(cachedDonorsStr);
      } catch (e) {
        console.error('Failed to parse cached donors', e);
      }
    }

    setDonors(combineWithInitial(loadedCache));

    if (!user) {
      setBloodRequests([]);
      setMyProfile(null);
      setHasRedirectedForCompletion(false);
      setIsDonorsLoaded(true);
      return;
    }

    // Real-time listener for current user profile
    const unsubProfile = onSnapshot(doc(db, 'donors', user.uid), (docSnap) => {
      if (docSnap.exists()) {
        const profileData = docSnap.data() as Donor;
        setMyProfile(profileData);
        setBookmarks(profileData.bookmarks || []);
        
        // Request notifications permission and record FCM token in Firestore
        requestNotificationPermission(user.uid).catch(err => {
          console.warn("FCM token registration failed:", err);
        });
      } else {
        setMyProfile(null);
        setBookmarks([]);
      }
    }, (error) => handleFirestoreError(error, OperationType.GET, 'donors/' + user.uid));

    const unsubDonors = onSnapshot(collection(db, 'donors'), (snapshot) => {
      const fetchedDonors = snapshot.docs.map(doc => {
        const data = doc.data();
        return { 
          ...data,
          id: doc.id, 
          uid: data.uid || doc.id
        } as Donor;
      });

      const allDonors = combineWithInitial(fetchedDonors);

      // Sort donors by newest first (createdAt descending)
      allDonors.sort((a, b) => getDonorTimestamp(b) - getDonorTimestamp(a));

      setDonors(allDonors);
      setIsDonorsLoaded(true);
      try {
        // Optimize cache: store essential fields
        const optimizedCache = allDonors.slice(0, 500).map(d => ({
          id: d.id,
          uid: d.uid,
          name: d.name,
          bloodGroup: d.bloodGroup,
          division: d.division,
          district: d.district,
          upazila: d.upazila,
          union: d.union,
          area: d.area,
          phone: d.phone,
          photoURL: d.photoURL,
          lastDonationDate: d.lastDonationDate,
          isProfileComplete: d.isProfileComplete,
          verificationStatus: d.verificationStatus
        }));
        localStorage.setItem('cachedDonors', JSON.stringify(optimizedCache));
      } catch (e) {
        console.warn('LocalStorage quota exceeded for cachedDonors, clearing cache...', e);
        localStorage.removeItem('cachedDonors');
      }
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'donors');
      setIsDonorsLoaded(true);
    });

    // Real-time listener for blood requests
    const unsubRequests = onSnapshot(collection(db, 'requests'), (snapshot) => {
      setBloodRequests(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as BloodRequest)));
    }, (error) => handleFirestoreError(error, OperationType.LIST, 'requests'));

    return () => {
      unsubProfile();
      unsubDonors();
      unsubRequests();
    };
  }, [user]);

  const handleToggleBookmark = async (requestId: string) => {
    if (!user || !myProfile) return;
    
    const isBookmarked = bookmarks.includes(requestId);
    const newBookmarks = isBookmarked 
      ? bookmarks.filter(id => id !== requestId)
      : [...bookmarks, requestId];
    
    setBookmarks(newBookmarks); // Optimistic update

    try {
      await updateDoc(doc(db, 'donors', user.uid), {
        bookmarks: newBookmarks
      });
    } catch (error) {
      console.error('Error toggling bookmark:', error);
      setBookmarks(bookmarks); // Rollback
      handleFirestoreError(error, OperationType.UPDATE, 'donors/' + user.uid);
    }
  };

  useEffect(() => {
    if (!myProfile?.lastDonationDate || !user) return;

    const lastDonation = new Date(myProfile.lastDonationDate).getTime();
    if (isNaN(lastDonation)) return;

    const now = Date.now();
    const threeMonthsInMs = 90 * 24 * 60 * 60 * 1000;

    if (now - lastDonation >= threeMonthsInMs) {
      const lastReminder = myProfile.lastDonationReminderDate ? new Date(myProfile.lastDonationReminderDate).getTime() : 0;
      const sevenDaysInMs = 7 * 24 * 60 * 60 * 1000; // Remind once a week

      if (now - lastReminder >= sevenDaysInMs) {
        setDonationReminder({ show: true, lastDate: myProfile.lastDonationDate });
      }
    }
  }, [myProfile?.lastDonationDate, myProfile?.lastDonationReminderDate, user]);

  const dismissDonationReminder = async () => {
    if (!user) return;
    setDonationReminder(null);
    try {
      await updateDoc(doc(db, 'donors', user.uid), {
        lastDonationReminderDate: new Date().toISOString()
      });
    } catch (err) {
      console.error("Error updating reminder date:", err);
    }
  };

  const validDonors = donors;

  const filteredDonors = (() => {
    let list = validDonors.filter(d => {
      if (selectedDonorUid) return d.uid === selectedDonorUid;
      const matchesGroup = filterBloodGroup === 'All' || d.bloodGroup === filterBloodGroup;
      const matchesDivision = filterDivision === 'All' || d.division === filterDivision;
      const matchesDistrict = filterDistrict === 'All' || d.district === filterDistrict;
      const matchesUpazila = filterUpazila === 'All' || d.upazila === filterUpazila;
      const matchesUnion = filterUnion === 'All' || d.union === filterUnion;
      const matchesArea = filterArea === '' || d.area.toLowerCase().includes(filterArea.toLowerCase());
      const matchesSearch = searchTerm === '' || 
        d.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
        d.area.toLowerCase().includes(searchTerm.toLowerCase()) || 
        d.union?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (d.upazila && d.upazila.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (d.district && d.district.toLowerCase().includes(searchTerm.toLowerCase()));
      return matchesGroup && matchesDivision && matchesDistrict && matchesUpazila && matchesUnion && matchesArea && matchesSearch;
    });

    list = [...list].sort((a, b) => getDonorTimestamp(b) - getDonorTimestamp(a));

    if (isGeoActive && userLocation) {
      const cleanName = (str: string): string => {
        return str
          .replace(/(Division|District|Upazila|Union|Municipality|City Corporation|পৌরসভা|বিভাগ|জেলা|উপজেলা|ইউনিয়ন)/gi, '')
          .trim()
          .toLowerCase();
      };

      const namesMatch = (nameA?: string, nameB?: string): boolean => {
        if (!nameA || !nameB) return false;
        const a = cleanName(nameA);
        const b = cleanName(nameB);
        if (a === b) return true;
        if (a.includes(b) || b.includes(a)) return true;
        
        const englishToBengali: Record<string, string> = {
          'dhaka': 'ঢাকা', 'gazipur': 'গাজীপুর', 'narayanganj': 'নারায়ণগঞ্জ', 'narsingdi': 'নরসিংদী',
          'munshiganj': 'মুন্সিগঞ্জ', 'manikganj': 'মানিকগঞ্জ', 'tangail': 'টাঙ্গাইল', 'kishoreganj': 'কিশোরগঞ্জ',
          'madaripur': 'মাদারীপুর', 'shariatpur': 'শরীয়তপুর', 'gopalganj': 'গোপালগঞ্জ', 'faridpur': 'ফریدপুর',
          'rajbari': 'রাজবাড়ী', 'chittagong': 'চট্টগ্রাম', 'coxsbazar': 'কক্সবাজার', 'bandarban': 'বান্দরবান',
          'rangamati': 'রাঙ্গামাটি', 'khagrachhari': 'খাগড়াছড়ি', 'feni': 'ফেনী', 'noakhali': 'নোয়াখালী',
          'lakshmipur': 'লক্ষ্মীপুর', 'comilla': 'কুমিল্লা', 'brahmanbaria': 'ব্রাহ্মণবাড়িয়া', 'chandpur': 'চাঁদপুর',
          'rajshahi': 'রাজশাহী', 'natore': 'নাটোর', 'naogaon': 'নওগাঁ', 'chapainawabganj': 'চাঁপাইনবাবগঞ্জ',
          'pabna': 'পাবনা', 'sirajganj': 'সিরাজগঞ্জ', 'bogra': 'বগুড়া', 'joypurhat': 'জয়পুরহাট',
          'khulna': 'খুলনা', 'bagerhat': 'বাগেরহাট', 'satkhira': 'সাতক্ষীরা', 'jessore': 'যশোর',
          'jhenaidah': 'ঝিনাইদহ', 'magura': 'মাগুরা', 'narail': 'নড়াইল', 'kushtia': 'কুষ্টিয়া',
          'chuadanga': 'চুয়াডাঙ্গা', 'meherpur': 'মেহেরপুর', 'barisal': 'বরিশাল', 'bhola': 'ভোলা',
          'patuakhali': 'পটুয়াখালী', 'barguna': 'বরগুনা', 'jhalokati': 'ঝালকাঠি', 'pirojpur': 'পিরোজপুর',
          'sylhet': 'সিলেট', 'moulvibazar': 'মৌলভীবাজার', 'habiganj': 'হবিগঞ্জ', 'sunamganj': 'সুনামগঞ্জ',
          'rangpur': 'রংপুর', 'dinajpur': 'দিনাজপুর', 'kurigram': 'কুড়িগ্রাম', 'gaibandha': 'গাইবান্ধা',
          'nilphamari': 'নীলфামারী', 'panchagarh': 'পঞ্চগড়', 'lalmonirhat': 'লালমনিরহাট', 'thakurgaon': 'ঠাকুরগাঁও',
          'mymensingh': 'ময়মনসিংহ', 'jamalpur': 'জামালপুর', 'sherpur': 'শেরপুর', 'netrokona': 'নেত্রকোনা',
          'muktagacha': 'মুক্তাগাছা', 'muktagachha': 'মুক্তাগাছা', 'dulla': 'দুল্লা', 'borogram': 'বড়গ্রাম',
          'tarati': 'তারাটি', 'kumargata': 'কুমারগাতা', 'bashati': 'বাঁশাটি', 'mankon': 'মানকোন',
          'ghoga': 'ঘোগা', 'daogaon': 'দাওগাঁও', 'kasimpur': 'কাশিমপুর', 'kheruajani': 'খেরুয়াজানী'
        };
        
        if (englishToBengali[a] === b || englishToBengali[b] === a) return true;
        return false;
      };

      list = [...list].sort((a, b) => {
        const getScore = (donor: Donor) => {
          let score = 0;
          if (namesMatch(donor.area, userLocation.area)) score += 100;
          if (namesMatch(donor.union, userLocation.union)) score += 50;
          if (namesMatch(donor.upazila, userLocation.upazila)) score += 25;
          if (namesMatch(donor.district, userLocation.district)) score += 10;
          if (namesMatch(donor.division, userLocation.division)) score += 5;
          return score;
        };
        const scoreDiff = getScore(b) - getScore(a);
        if (scoreDiff !== 0) return scoreDiff;
        return getDonorTimestamp(b) - getDonorTimestamp(a);
      });
    }

    return list;
  })();
  const isProfileComplete = !!(
    myProfile && 
    myProfile.name?.trim() && 
    myProfile.phone?.trim() && 
    myProfile.photoURL?.trim()
  );
  
  const scrollToProfile = () => {
    setView('profile');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const viewDonor = (uid: string) => {
    setSelectedDonorUid(uid);
    setView('list');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDeleteRequest = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'requests', id));
      setBloodRequests(prev => prev.filter(r => r.id !== id));
    } catch (error: any) {
      console.error("Error deleting request:", error);
      handleFirestoreError(error, OperationType.DELETE, `requests/${id}`);
      alert('রিকোয়েস্টটি ডিলিট করতে সমস্যা হয়েছে: ' + (error?.message || 'অনুগ্রহ করে আবার চেষ্টা করুন'));
    }
  };

  const handleEditRequest = (req: BloodRequest) => {
    setEditingRequest(req);
    setShowRequestForm(true);
    setView('requests');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const refreshData = async () => {
    if (!user) return;
    try {
        const dSnap = await getDocs(collection(db, 'donors'));
        const fetchedDonors = dSnap.docs.map(doc => {
           const data = doc.data();
           return { ...data, id: doc.id, uid: data.uid || doc.id } as Donor;
        });
        setDonors(fetchedDonors);

        const rSnap = await getDocs(collection(db, 'requests'));
        setBloodRequests(rSnap.docs.map(doc => ({ id: doc.id, ...doc.data() } as BloodRequest)));
    } catch (error) {
        console.warn('Error refreshing data\n', error instanceof Error ? error.message : String(error));
        handleFirestoreError(error, OperationType.LIST, 'donors');
    }
  };

  return (
    <div className="min-h-screen font-sans overflow-x-hidden selection:bg-red-100 selection:text-red-900">
      <div className="min-h-screen bg-gray-50 text-gray-900 transition-colors duration-300">
        {/* Connection Status Banner */}
        {(isOffline || connectionError) && (
          <div className="bg-amber-500  text-white text-xs font-bold px-4 py-2 flex items-center justify-between gap-2 shadow-inner sticky top-0 z-[120]">
          <div className="flex items-center gap-2">
            <span className="animate-pulse">⚠️</span>
            <span>
              {connectionError?.includes('Quota limit exceeded') || connectionError?.includes('resource-exhausted') || connectionError?.includes('Quota exceeded') ? (
                <span>
                  ডাটাবেস কোটা শেষ হয়েছে (Quota Limit Exceeded)। ফ্রি টায়ারের দৈনিক সীমা শেষ হয়ে গেছে, অনুগ্রহ করে আগামীকাল চেষ্টা করুন অথবা{' '}
                  <a
                    href="https://console.firebase.google.com/project/gen-lang-client-0702700039/firestore/databases/ai-studio-fadf3f64-e65a-4227-8817-3c12e99be028/data?openUpgradeDialog=true"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline text-yellow-100 hover:text-white font-bold ml-1"
                  >
                    Firebase Console-এ আপগ্রেড করুন
                  </a>
                  ।
                </span>
              ) : isOffline ? (
                "ইন্টারনেট সংযোগ নেই! অনুগ্রহ করে আপনার ইন্টারনেট কানেকশন চেক করুন।"
              ) : (
                "ডাটাবেজ সংযোগে সমস্যা হচ্ছে! (প্রক্সি বা বিজ্ঞাপন ব্লকার সংযোগ ব্লক করতে পারে)"
              )}
            </span>
          </div>
          <button 
            onClick={() => {
              setConnectionError(null);
              refreshData();
            }}
            className="bg-white/25 hover:bg-white/40 px-2.5 py-1 rounded-xl text-[10px] uppercase font-black transition-all"
          >
            পুনরায় চেষ্টা
          </button>
        </div>
      )}

      {/* In-App Browser Warning Overlay */}
      <AnimatePresence>
        {showInAppBrowserWarning && (
          <InAppBrowserOverlay onDismiss={() => setShowInAppBrowserWarning(false)} />
        )}
      </AnimatePresence>

      <TopBar onNearMe={handleDonorNearMe} isGeolocating={isGeolocating} isGeoActive={isGeoActive} />

      {/* Admin Password Overlay */}
      <AnimatePresence>
        {showAdminPasswordPrompt && (
            <div className="fixed inset-0 z-[100] flex items-center justify-center p-6">
                <motion.div 
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    onClick={() => setShowAdminPasswordPrompt(false)}
                    className="absolute inset-0 bg-black/50 backdrop-blur-sm"
                />
                <motion.div 
                    initial={{ scale: 0.9, opacity: 0, y: 20 }}
                    animate={{ scale: 1, opacity: 1, y: 0 }}
                    exit={{ scale: 0.9, opacity: 0, y: 20 }}
                    className="relative w-full max-w-[340px] bg-white rounded-[40px] shadow-2xl p-10 flex flex-col items-center gap-8"
                >
                    <button 
                        onClick={() => setShowAdminPasswordPrompt(false)}
                        className="absolute top-6 right-8 text-gray-300 hover:text-gray-400 transition-colors"
                    >
                        <X size={24} />
                    </button>

                    <h2 className="text-xl font-bold text-gray-800 mt-2">অ্যাডমিন লগইন</h2>

                    <div className="w-full flex flex-col gap-4">
                        <div className="w-full border-2 border-red-50 rounded-2xl p-1 shadow-sm">
                            <input 
                                type="email" 
                                value={adminEmailValue} 
                                onChange={(e) => setAdminEmailValue(e.target.value)} 
                                placeholder="ইমেইল এড্রেস" 
                                className="w-full px-4 py-3 rounded-[14px] outline-none bg-white text-gray-800 font-medium placeholder:text-gray-300 focus:ring-1 focus:ring-red-200"
                                autoFocus
                            />
                        </div>
                        <div className="w-full border-2 border-red-50 rounded-2xl p-1 shadow-sm">
                            <input 
                                type="password" 
                                value={adminPasswordValue} 
                                onChange={(e) => setAdminPasswordValue(e.target.value)} 
                                placeholder="পাসওয়ার্ড" 
                                className="w-full px-4 py-3 rounded-[14px] outline-none bg-white text-gray-800 font-medium placeholder:text-gray-300 focus:ring-1 focus:ring-red-200"
                                onKeyDown={(e) => e.key === 'Enter' && handleAdminLogin()}
                            />
                        </div>

                        <button 
                            onClick={handleAdminLogin}
                            className="w-full bg-red-600 hover:bg-red-700 text-white font-black py-4 rounded-[20px] shadow-lg shadow-red-100 active:scale-95 transition-all text-lg mt-2"
                        >
                            লগ ইন
                        </button>
                    </div>

                    <p className="text-[10px] text-gray-300 font-medium tracking-wide uppercase">অ্যাক্সেস সংরক্ষিত</p>
                </motion.div>
            </div>
        )}
      </AnimatePresence>

      {!user ? (
        <LoginView />
      ) : view === 'admin' ? (
        <div className="bg-gray-50 min-h-screen">
          <AdminDashboard 
            donors={donors} 
            bloodRequests={bloodRequests} 
            onUpdate={refreshData} 
            currentAdmin={currentAdmin!} 
            onBack={() => setView('list')}
            onLogout={() => {
                setView('list');
                setIsAdminAuth(false);
                setCurrentAdmin(null);
            }}
          />
        </div>
      ) : (
        <>
          <header className="bg-white sticky top-0 z-50 border-b border-gray-100 shadow-xs">
            <div className="max-w-3xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-4">
              {/* Left: Branding */}
              <div 
                className="flex items-center gap-3 cursor-pointer group flex-1 min-w-0" 
                onClick={() => setView('home')}
              >
                <div className="bg-red-50 p-2.5 rounded-2xl group-hover:bg-red-100 transition-all shadow-sm shrink-0">
                  <Droplet className="text-red-600 fill-red-600" size={24} />
                </div>
                <div className="flex flex-col min-w-0">
                  <h1 className="text-lg font-black text-red-600 whitespace-nowrap tracking-tight leading-none">মুক্তাগাছা ব্লাড ব্যাংক</h1>
                  <span className="text-[9px] font-black text-gray-300 uppercase tracking-widest mt-1 hidden sm:block">মুক্তাগাছা ব্লাড সোসাইটি</span>
                </div>
              </div>

              {/* Right: Profile Toggle & Theme Switcher */}
              <div className="flex items-center gap-2.5 shrink-0">
                 <button 
                   onClick={() => setShowHealthTips(true)} 
                   className="hidden sm:flex items-center gap-2 bg-blue-50 text-blue-600 px-3 py-2 rounded-xl text-xs font-bold hover:bg-blue-100 transition-colors"
                 >
                   💡 হেলথ টিপস
                 </button>

                 {/* Theme Switcher Button (Replaces Admin Panel Button) */}
                 <button 
                    onClick={toggleTheme}
                    className={`p-2 sm:p-2.5 rounded-2xl transition-all active:scale-90 flex items-center gap-1.5 font-bold text-xs shadow-xs border ${
                      theme === 'dark' 
                        ? 'bg-slate-800 text-amber-300 border-slate-700 hover:bg-slate-700' 
                        : theme === 'sepia' 
                        ? 'bg-[#e8dec0] text-[#5c4731] border-[#d8cca8] hover:bg-[#decfa8]' 
                        : 'bg-gray-50 text-gray-700 border-gray-200 hover:bg-red-50 hover:text-red-600'
                    }`}
                    title={theme === 'light' ? 'লাইট মোড (ডার্কে পরিবর্তন করুন)' : theme === 'dark' ? 'ডার্ক মোড (সেপিয়ায় পরিবর্তন করুন)' : 'সেপিয়া মোড (লাইটে পরিবর্তন করুন)'}
                 >
                    {theme === 'light' && (
                      <>
                        <Sun size={18} className="text-amber-500 fill-amber-400 shrink-0" />
                        <span className="text-[11px] font-black hidden sm:inline">লাইট</span>
                      </>
                    )}
                    {theme === 'dark' && (
                      <>
                        <Moon size={18} className="text-indigo-400 fill-indigo-400 shrink-0" />
                        <span className="text-[11px] font-black hidden sm:inline">ডার্ক</span>
                      </>
                    )}
                    {theme === 'sepia' && (
                      <>
                        <Coffee size={18} className="text-amber-800 fill-amber-700 shrink-0" />
                        <span className="text-[11px] font-black hidden sm:inline">সেপিয়া</span>
                      </>
                    )}
                 </button>

                 {/* Facebook Lite-style Message Button */}
                 <button
                    onClick={() => {
                      if (user) {
                        setChatOtherUid(null);
                        setShowChats(true);
                      } else {
                        handleGoogleSignIn();
                      }
                    }}
                    className="relative p-2 sm:p-2.5 rounded-2xl bg-gray-50 hover:bg-red-50 text-gray-700 hover:text-red-600 border border-gray-200 transition-all active:scale-90 flex items-center justify-center shadow-xs"
                    title="মেসেজ ও চ্যাট"
                    aria-label="মেসেজ ও চ্যাট"
                 >
                    <MessageCircle size={18} />
                    {unreadChatCount > 0 && (
                      <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 bg-red-600 text-white text-[9px] font-black rounded-full flex items-center justify-center border-2 border-white animate-pulse">
                        {unreadChatCount > 9 ? '9+' : unreadChatCount}
                      </span>
                    )}
                 </button>

                 {/* 3-line Menu Button (swapped from BottomNav) */}
                 <button
                    onClick={() => setIsMenuOpen(true)}
                    className="relative p-2 sm:p-2.5 rounded-2xl bg-gray-50 hover:bg-red-50 text-gray-700 hover:text-red-600 border border-gray-200 transition-all active:scale-90 flex items-center justify-center shadow-xs"
                    title="মেনু"
                    aria-label="মেনু"
                 >
                    <Menu size={18} />
                 </button>
              </div>
            </div>
          </header>

          {/* Sub-Header: Search & Filter (Full Width style) */}
          {user && view === 'list' && !selectedDonorUid && (
            <div className="bg-gray-50/50 border-b border-gray-100 px-4 sm:px-6 lg:px-8 py-4 flex flex-col gap-3 max-w-4xl mx-auto w-full box-border">
              <div className="flex items-center justify-between">
                <h2 className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em]">সার্চ ও ফিল্টার</h2>
                <button 
                  onClick={() => {
                    setFilterBloodGroup('All');
                    setFilterDivision('All');
                    setFilterDistrict('All');
                    setFilterUpazila('All');
                    setFilterUnion('All');
                    setFilterArea('');
                    setSearchTerm('');
                  }}
                  className="text-[10px] font-black text-red-600 bg-red-50/50 px-2 py-1 rounded-lg hover:bg-red-100 transition-all"
                >
                  ক্লিয়ার
                </button>
              </div>
              <div className="relative">
                <input 
                  type="text" 
                  placeholder="রক্তদাতার নাম দিয়ে খুঁজুন..." 
                  className="w-full pl-10 pr-4 py-3.5 bg-white border border-gray-100 rounded-2xl text-sm font-bold text-gray-700 focus:ring-2 focus:ring-red-100 focus:outline-none transition-all placeholder:text-gray-300 shadow-sm"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-300" size={18} />
              </div>
            </div>
          )}

          <main className="w-full max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pb-24 box-border">
            {view === 'home' && (!isVisitorLoaded || !isDonorsLoaded ? (
              <div className="flex flex-col items-center justify-center py-28 space-y-6">
                <div className="relative w-20 h-20">
                  <div className="absolute inset-0 rounded-full border-4 border-red-200 animate-pulse"></div>
                  <div className="absolute inset-0 rounded-full border-4 border-red-600 border-t-transparent animate-spin"></div>
                  <div className="absolute inset-0 flex items-center justify-center text-red-600">
                    <Droplet size={28} className="animate-bounce" />
                  </div>
                </div>
                <div className="text-center space-y-2">
                  <h3 className="text-lg font-black text-gray-900">হোম পেজ ও ভিউজ কাউন্ট লোড হচ্ছে...</h3>
                  <p className="text-xs text-gray-500 font-bold">সকল ডাটা এবং ইউজার ভিজিট গণনা করা হচ্ছে, অনুগ্রহ করে অপেক্ষা করুন।</p>
                </div>
              </div>
            ) : (
              <HomeView 
                donorCount={validDonors.length}
                requestCount={bloodRequests.length}
                visitorCount={visitorCount}
                donors={validDonors}
                onSelectGroup={(bg) => {
                  setFilterBloodGroup(bg);
                  setView('list');
                }}
                onViewList={() => setView('list')}
                onViewRequests={() => setView('requests')}
                onAddDonor={() => {
                   setView('profile');
                   setShowAddDonorForm(true);
                }}
                onAddRequest={() => {
                  setEditingRequest(null);
                  setShowRequestForm(true);
                  setView('requests');
                }}
                onOpenHealthTips={() => setShowHealthTips(true)}
                onViewOrganizations={() => setView('organizations')}
              />
            ))}
            {view === 'organizations' ? (
              <OrganizationsCorner
                user={user}
                profile={myProfile}
                isAdmin={isAdminAuth}
                onBack={() => setView('home')}
                onRequireSignIn={handleGoogleSignIn}
              />
            ) :
             view === 'referrals' && user ? <ReferralDashboard user={user} profile={myProfile} donors={donors} onBack={() => setView('home')} /> : 
             view === 'profile' && user ? <ProfileView user={user} profile={myProfile} onUpdate={setMyProfile} onViewChange={setView} donors={donors} bloodRequests={bloodRequests} refreshData={refreshData} onOpenAdmin={() => setView('admin')} onEditRequest={handleEditRequest} onDeleteRequest={handleDeleteRequest} completion={profileCompletion} onOpenSetup={() => setShowSetupModal(true)} /> : 
            !isProfileComplete ? (
              <div className="flex flex-col items-center justify-center pt-20 text-center space-y-6">
                <div className="w-24 h-24 bg-red-50 rounded-full flex items-center justify-center shadow-inner">
                    <Droplet size={48} className="text-red-500 animate-pulse" />
                </div>
                <div className="space-y-2">
                  <h3 className="text-xl font-black text-gray-900">প্রোফাইল অসম্পূর্ণ!</h3>
                  <p className="text-sm text-gray-500 px-6">রক্তদাতা তালিকা দেখতে এবং রিকোয়েস্ট পাঠাতে আগে আপনার প্রোফাইল সম্পূর্ণ করুন</p>
                </div>
                <button 
                  onClick={scrollToProfile}
                  className="bg-red-600 text-white px-8 py-3.5 rounded-2xl text-base font-black shadow-xl shadow-red-100 flex items-center gap-2 transform active:scale-95 transition-all"
                >
                  <Pencil size={20} /> প্রোফাইল ফিলাপ করুন
                </button>
              </div>
            ) :
            view === 'requests' ? (
                <div className="flex flex-col gap-6">
                    {/* Primary Action Button */}
                    {!showRequestForm ? (
                        <button 
                            onClick={() => setShowRequestForm(true)}
                            className="w-full bg-red-600 text-white font-black py-3 rounded-2xl shadow-xl shadow-red-100 flex items-center justify-center gap-2 transform active:scale-[0.98] transition-all border-b-4 border-red-800"
                        >
                            <span className="text-xl">+</span> নতুন রক্তের রিকোয়েস্ট
                        </button>
                    ) : (
                        <div className="bg-white p-5 rounded-2xl border-2 border-red-100 shadow-xl animate-in fade-in slide-in-from-top-4 duration-300">
                             <div className="mb-4">
                                <h3 className="font-bold text-red-600">নতুন রক্ত রিকোয়েস্ট ফরম</h3>
                             </div>
                             {isProfileComplete ? (
                                <div className="flex flex-col gap-3">
                                    <RequestForm 
                                        key={editingRequest?.id || 'new'}
                                        editData={editingRequest || undefined}
                                        onCreated={() => {
                                            refreshData();
                                            confetti({
                                              particleCount: 100,
                                              spread: 70,
                                              origin: { y: 0.6 },
                                              colors: ['#10b981', '#34d399', '#059669']
                                            });
                                            setShowRequestForm(false);
                                            setEditingRequest(null);
                                        }} 
                                    />
                                    <button 
                                        onClick={() => {
                                            setShowRequestForm(false);
                                            setEditingRequest(null);
                                        }} 
                                        className="w-full py-2 text-sm font-bold text-gray-400 hover:text-gray-600 transition-colors"
                                    >
                                        বাতিল করুন
                                    </button>
                                </div>
                             ) : (
                                <div className="flex flex-col gap-4">
                                    <div className="p-4 bg-amber-50 text-amber-800 rounded-xl text-sm border border-amber-100 italic text-center">
                                        রক্তের রিকোয়েস্ট দিতে আপনার প্রোফাইল সম্পূর্ণ করুন। <button onClick={() => setView('profile')} className="font-bold underline">এখানে ক্লিক করুন</button>
                                    </div>
                                    <button 
                                        onClick={() => setShowRequestForm(false)} 
                                        className="w-full py-2 text-sm font-bold text-gray-400 hover:text-gray-600 transition-colors"
                                    >
                                        বাতিল করুন
                                    </button>
                                </div>
                             )}
                        </div>
                    )}

                    <div className="flex flex-col gap-4">
                        <div className="flex justify-between items-center">
                            <h2 className="text-xl font-bold text-gray-800">রক্তের রিকোয়েস্ট</h2>
                            <div className="flex bg-gray-100 rounded-lg p-0.5">
                                <button 
                                    onClick={() => setRequestsViewMode('list')} 
                                    className={`px-3 py-1 text-xs font-bold rounded-md transition-all ${requestsViewMode === 'list' ? 'bg-white shadow-sm text-gray-900' : 'text-gray-500'}`}
                                >
                                    লিস্ট
                                </button>
                                <button 
                                    onClick={() => setRequestsViewMode('map')} 
                                    className={`px-3 py-1 text-xs font-bold rounded-md transition-all ${requestsViewMode === 'map' ? 'bg-white shadow-sm text-gray-900' : 'text-gray-500'}`}
                                >
                                    ম্যাপ
                                </button>
                            </div>
                        </div>
                        
                        {requestsViewMode === 'map' ? (
                            <UnifiedMap 
                                donors={donors} 
                                requests={bloodRequests} 
                                userLocation={userLocation ? { lat: userLocation.lat || 0, lng: userLocation.lng || 0 } : null} 
                            />
                        ) : (
                            <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide">
                                {[
                                    { id: 'active', label: 'সক্রিয়', count: bloodRequests.filter(r => r.status !== 'Completed').length },
                                    { id: 'bookmarks', label: 'বুকমার্ক', count: bloodRequests.filter(r => bookmarks.includes(r.id!)).length },
                                    { id: 'completed', label: 'হিস্ট্রি', count: bloodRequests.filter(r => r.status === 'Completed').length }
                                ].map(tab => (
                                    <button
                                        key={tab.id}
                                        onClick={() => setRequestsTab(tab.id as any)}
                                        className={`px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap transition-all flex items-center gap-2 ${requestsTab === tab.id ? 'bg-red-600 text-white shadow-md' : 'bg-white text-gray-500 border border-gray-100 hover:bg-gray-50'}`}
                                    >
                                        {tab.id === 'bookmarks' && <Bookmark size={12} className={requestsTab === tab.id ? "fill-current" : ""} />}
                                        {tab.label} <span className={`px-1.5 py-0.5 rounded-full text-[10px] ${requestsTab === tab.id ? 'bg-red-500 text-white' : 'bg-gray-100 text-gray-400'}`}>{tab.count}</span>
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>
                    
                    {/* Filtered Content */}
                    {requestsViewMode === 'list' && (() => {
                        let filtered = [];
                        if (requestsTab === 'active') filtered = bloodRequests.filter(r => r.status !== 'Completed');
                        else if (requestsTab === 'bookmarks') filtered = bloodRequests.filter(r => bookmarks.includes(r.id!));
                        else filtered = bloodRequests.filter(r => r.status === 'Completed');

                        if (filtered.length === 0) {
                            return (
                                <div className="p-12 bg-gray-50 rounded-[32px] border border-dashed border-gray-200 text-center flex flex-col items-center gap-3">
                                    <div className="w-12 h-12 bg-gray-100 rounded-full flex items-center justify-center text-gray-300">
                                        {requestsTab === 'bookmarks' ? <Bookmark size={24} /> : <Droplet size={24} />}
                                    </div>
                                    <p className="italic text-gray-400 text-sm">
                                        {requestsTab === 'active' ? 'এই মুহূর্তে কোনো সক্রিয় রিকোয়েস্ট নেই' : 
                                         requestsTab === 'bookmarks' ? 'আপনার কোনো বুকমার্ক করা রিকোয়েস্ট নেই' : 
                                         'কোনো সম্পন্ন রিকোয়েস্ট নেই'}
                                    </p>
                                </div>
                            );
                        }

                        return (
                            <div className="flex flex-col gap-4">
                                {filtered.map(req => (
                                    <BloodRequestCard 
                                        key={req.id} 
                                        req={req} 
                                        requesterName={donors.find(d => d.uid === req.requesterUid)?.name} 
                                        onViewRequester={viewDonor}
                                        onEdit={handleEditRequest}
                                        onDelete={handleDeleteRequest}
                                        currentUserId={user?.uid}
                                        currentUserBloodGroup={myProfile?.bloodGroup}
                                        isBookmarked={bookmarks.includes(req.id!)}
                                        onToggleBookmark={handleToggleBookmark}
                                        onStartChat={(uid) => {
                                          setShowChats(true);
                                          setChatOtherUid(uid);
                                        }}
                                    />
                                ))}
                            </div>
                        );
                    })()}
                </div>
            ) :
            <div className="flex flex-col gap-4">
                {/* Advanced Search & Filtering Section */}
                {!selectedDonorUid && (
                    <>
                        <div className="flex items-center justify-between px-2 mb-2 mt-2">
                            <h2 className="text-sm font-black text-gray-400 uppercase tracking-widest">ফিল্টার ও সার্চ</h2>
                            <button 
                                onClick={() => {
                                    setFilterBloodGroup('All');
                                    setFilterDivision('All');
                                    setFilterDistrict('All');
                                    setFilterUpazila('All');
                                    setFilterUnion('All');
                                    setFilterArea('');
                                    setSearchTerm('');
                                }}
                                className="text-xs font-black text-red-600 bg-red-50 px-3 py-1.5 rounded-xl active:scale-95 transition-all"
                            >
                                সব মুছুন
                            </button>
                        </div>
                        <div className="bg-white p-4 rounded-[28px] border border-gray-100 shadow-sm space-y-3">
                            <div className="grid grid-cols-2 gap-3">
                            {/* Blood Group */}
                            <div className="flex flex-col gap-1">
                                <label className="text-[10px] font-bold text-gray-400 px-1">রক্তের গ্রুপ</label>
                                <select 
                                    className="w-full bg-gray-50 border border-gray-100 rounded-xl p-2.5 text-xs font-bold text-red-600 focus:outline-none focus:ring-1 focus:ring-red-200 transition-all appearance-none"
                                    value={filterBloodGroup}
                                    onChange={e => setFilterBloodGroup(e.target.value)}
                                >
                                    <option value="All">সকল গ্রুপ</option>
                                    {['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'Bombay Blood Group'].map(bg => <option key={bg} value={bg}>{bg}</option>)}
                                </select>
                            </div>

                            {/* Division */}
                            <div className="flex flex-col gap-1">
                                <label className="text-[10px] font-bold text-gray-400 px-1">বিভাগ</label>
                                <select 
                                    className="w-full bg-gray-50 border border-gray-100 rounded-xl p-2.5 text-xs font-bold text-gray-700 focus:outline-none focus:ring-1 focus:ring-red-200 transition-all appearance-none"
                                    value={filterDivision}
                                    onChange={e => {
                                        setFilterDivision(e.target.value);
                                        setFilterDistrict('All');
                                        setFilterUpazila('All');
                                        setFilterUnion('All');
                                    }}
                                >
                                    <option value="All">সকল বিভাগ</option>
                                    {Object.keys(LOCATIONS).map(div => <option key={div} value={div}>{div}</option>)}
                                </select>
                            </div>

                            {/* District */}
                            <div className="flex flex-col gap-1">
                                <label className="text-[10px] font-bold text-gray-400 px-1">জেলা</label>
                                <select 
                                    className="w-full bg-gray-50 border border-gray-100 rounded-xl p-2.5 text-xs font-bold text-gray-700 focus:outline-none focus:ring-1 focus:ring-red-200 transition-all appearance-none"
                                    value={filterDistrict}
                                    disabled={filterDivision === 'All'}
                                    onChange={e => {
                                        setFilterDistrict(e.target.value);
                                        setFilterUpazila('All');
                                        setFilterUnion('All');
                                    }}
                                >
                                    <option value="All">সকল জেলা</option>
                                    {filterDivision !== 'All' && (LOCATIONS as any)[filterDivision]?.map((dist: string) => <option key={dist} value={dist}>{dist}</option>)}
                                </select>
                            </div>

                            {/* Upazila */}
                            <div className="flex flex-col gap-1">
                                <label className="text-[10px] font-bold text-gray-400 px-1">উপজেলা</label>
                                <select 
                                    className="w-full bg-gray-50 border border-gray-100 rounded-xl p-2.5 text-xs font-bold text-gray-700 focus:outline-none focus:ring-1 focus:ring-red-200 transition-all appearance-none"
                                    value={filterUpazila}
                                    disabled={filterDistrict === 'All'}
                                    onChange={e => {
                                        setFilterUpazila(e.target.value);
                                        setFilterUnion('All');
                                    }}
                                >
                                    <option value="All">সকল উপজেলা</option>
                                    {filterDistrict !== 'All' && UPAZILAS[filterDistrict]?.map(upa => <option key={upa} value={upa}>{upa}</option>)}
                                </select>
                            </div>

                            {/* Union */}
                            <div className="flex flex-col gap-1">
                                <label className="text-[10px] font-bold text-gray-400 px-1">ইউনিয়ন</label>
                                <select 
                                    className="w-full bg-gray-50 border border-gray-100 rounded-xl p-2.5 text-xs font-bold text-gray-700 focus:outline-none focus:ring-1 focus:ring-red-200 transition-all appearance-none"
                                    value={filterUnion}
                                    disabled={filterUpazila === 'All'}
                                    onChange={e => setFilterUnion(e.target.value)}
                                >
                                    <option value="All">সকল ইউনিয়ন</option>
                                    {filterUpazila !== 'All' && UNIONS[filterUpazila]?.map(uni => <option key={uni} value={uni}>{uni}</option>)}
                                </select>
                            </div>

                            {/* Area/Village */}
                            <div className="flex flex-col gap-1">
                                <label className="text-[10px] font-bold text-gray-400 px-1">গ্রাম/এলাকা</label>
                                {filterUpazila === "মুক্তাগাছা" ? (
                                    <select
                                        className="w-full bg-gray-50 border border-gray-100 rounded-xl p-2.5 text-xs font-bold text-gray-700 focus:outline-none focus:ring-1 focus:ring-red-200 transition-all appearance-none"
                                        value={filterArea}
                                        onChange={e => setFilterArea(e.target.value)}
                                    >
                                        <option value="">সকল এলাকা</option>
                                        {Array.from(new Set(filterUnion !== 'All' && MUKTAGACHA_DATA[filterUnion as keyof typeof MUKTAGACHA_DATA] 
                                            ? MUKTAGACHA_DATA[filterUnion as keyof typeof MUKTAGACHA_DATA] 
                                            : Object.values(MUKTAGACHA_DATA).flat()
                                        )).sort().map(area => (
                                            <option key={area} value={area}>{area}</option>
                                        ))}
                                    </select>
                                ) : (
                                    <input 
                                        type="text"
                                        placeholder="গ্রাম বা এলাকা..."
                                        className="w-full bg-gray-50 border border-gray-100 rounded-xl p-2.5 text-xs font-bold text-gray-700 focus:outline-none focus:ring-1 focus:ring-red-200 transition-all placeholder:text-gray-300"
                                        value={filterArea}
                                        onChange={e => setFilterArea(e.target.value)}
                                    />
                                )}
                            </div>
                        </div>
                    </div>
                </>
            )}

                {/* Add Donor Button & Form */}
                {user && (
                    !showAddDonorForm ? (
                        <button 
                            onClick={() => setShowAddDonorForm(true)}
                            className="w-full bg-emerald-600 text-white font-black py-3 rounded-2xl shadow-xl shadow-emerald-100 flex items-center justify-center gap-2 transform active:scale-[0.98] transition-all border-b-4 border-emerald-800"
                        >
                            <span className="text-xl">+</span> নতুন রক্তদাতা যুক্ত করুন
                        </button>
                    ) : (
                        <div className="animate-in fade-in slide-in-from-top-2 duration-300">
                            <DonorForm 
                                onCreated={() => {
                                    confetti({ particleCount: 100, spread: 70, origin: { y: 0.6 } }); setShowAddDonorForm(false);
                                    refreshData();
                                }} 
                                onCancel={() => setShowAddDonorForm(false)} 
                            />
                        </div>
                    )
                )}

                {/* Donors List Section */}
                <section>
                    {!isBasicInfoSubmitted ? (
                        <div className="bg-white p-6 sm:p-8 rounded-3xl border border-red-100 shadow-xl text-center flex flex-col items-center gap-4 my-4">
                            <div className="w-16 h-16 rounded-full bg-red-50 text-red-600 flex items-center justify-center border-2 border-red-100 shadow-inner">
                                <Lock size={30} />
                            </div>
                            <div className="space-y-1.5 max-w-sm">
                                <h3 className="text-lg font-black text-gray-900">
                                    রক্তদাতাদের তালিকা সুরক্ষিত
                                </h3>
                                <p className="text-xs font-semibold text-gray-500 leading-relaxed">
                                    অন্যান্য রক্তদাতাদের তালিকা দেখতে আগে আপনার নাম, রক্তের গ্রুপ ও ফোন নম্বর সাবমিট করুন।
                                </p>
                            </div>
                            <button 
                                onClick={() => setShowBasicInfoModal(true)}
                                className="bg-gradient-to-r from-red-600 to-rose-600 text-white font-black py-3.5 px-6 rounded-2xl shadow-lg shadow-red-200 active:scale-95 transition-all flex items-center gap-2 text-sm mt-1"
                            >
                                <Droplet size={18} />
                                <span>মৌলিক তথ্য জমা দিন</span>
                            </button>
                        </div>
                    ) : (
                    <div className="flex flex-col gap-8">
                        {selectedDonorUid ? (
                            <div className="space-y-6">
                                <div className="flex items-center justify-between px-1 border-b border-gray-100 pb-2">
                                    <h2 className="text-lg font-bold text-gray-900">পছন্দকৃত রক্তদাতার প্রোফাইল</h2>
                                    <button 
                                        onClick={() => setSelectedDonorUid(null)}
                                        className="text-xs font-bold text-red-600 bg-red-50 px-3 py-1.5 rounded-full"
                                    >
                                        সকলের তালিকা দেখুন
                                    </button>
                                </div>
                                <div className="grid gap-4 w-full">
                                    {filteredDonors.map(donor => (
                                        <div key={donor.uid} className="w-full min-w-0 box-border">
                                        <motion.div
                                            layout="position"
                                            initial={{ opacity: 0, y: 10 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            exit={{ opacity: 0, y: -10 }}
                                            transition={{ duration: 0.2 }}
                                            className="w-full min-w-0 box-border"
                                        >
                                            <DonorCard donor={donor} showDetails={!!user} isMe={donor.uid === user?.uid} currentUserUid={user?.uid} onProfileClick={setSelectedDonorUid} onIncompleteContactClick={() => setShowCompletionPrompt(true)} onStartChat={(uid) => { if (user) { setChatOtherUid(uid); setShowChats(true); } else { handleGoogleSignIn(); } }} />
                                        </motion.div>
                                            <ReviewSection donorUid={donor.uid} currentUser={user} isAdmin={isAdminAuth} />
                                        </div>
                                    ))}
                                </div>
                            </div>
                        ) : (
                            <div className="space-y-6">
                                <div className="flex flex-col gap-2 px-1 border-b border-gray-100 pb-3">
                                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                        <div className="flex items-center justify-between gap-3 w-full">
                                            <h2 className="text-lg font-black text-gray-900 leading-tight">রক্তদাতার তালিকা</h2>
                                            <div className="flex bg-gray-100 rounded-lg p-0.5">
                                                <button onClick={() => setViewMode('list')} className={`px-3 py-1 text-xs font-bold rounded-md ${viewMode === 'list' ? 'bg-white shadow-sm' : ''}`}>লিস্ট</button>
                                                <button onClick={() => setViewMode('map')} className={`px-3 py-1 text-xs font-bold rounded-md ${viewMode === 'map' ? 'bg-white shadow-sm' : ''}`}>ম্যাপ</button>
                                            </div>
                                        </div>
                                    </div>
                                    <div className="sm:flex sm:items-center justify-between gap-3">
                                        {isGeoActive && userLocation && (
                                            <p className="text-[10px] sm:text-xs font-bold text-emerald-600 flex items-center gap-1 mt-0.5 animate-pulse">
                                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
                                                আপনার অবস্থান: {[userLocation.area || userLocation.union, userLocation.upazila, userLocation.district].filter(Boolean).join(', ')}
                                            </p>
                                        )}
                                    </div>
                                    <div className="flex flex-wrap items-center gap-2">
                                        {/* Export PDF Button */}
                                        <button 
                                            id="export-pdf-btn"
                                            onClick={() => exportToPDF(filteredDonors)}
                                            className={`flex items-center gap-1.5 px-3 py-2 bg-gray-50 text-gray-700 border border-gray-100 rounded-xl text-xs font-black hover:bg-gray-100 transition-all active:scale-95 shadow-sm ${isAdminAuth ? '' : 'hidden'}`}
                                        >
                                            <Download size={14} className="text-gray-400" />
                                            <span>পিডিএফ ডাউনলোড</span>
                                        </button>
                                         {/* Export Excel Button */}
                                         <button 
                                             id="export-excel-btn"
                                             onClick={() => exportToExcel(filteredDonors)}
                                             className={`flex items-center gap-1.5 px-3 py-2 bg-emerald-50 text-emerald-700 border border-emerald-100 rounded-xl text-xs font-black hover:bg-emerald-100 transition-all active:scale-95 shadow-sm ${isAdminAuth ? '' : 'hidden'}`}
                                         >
                                             <Download size={14} className="text-emerald-500" />
                                             <span>এক্সেল (.xlsx) ডাউনলোড</span>
                                         </button>
                                    </div>
                                    {geoError && (
                                        <div className="p-2 bg-red-50 border border-red-100 rounded-xl text-[10px] sm:text-xs font-bold text-red-600 animate-pulse mt-1">
                                            {geoError}
                                        </div>
                                    )}
                                </div>

                                

                                <div className="flex gap-2 overflow-x-auto pb-4 scrollbar-hide">
                                    {['All', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'Bombay Blood Group'].map(group => (
                                        <button
                                            key={group}
                                            onClick={() => setFilterBloodGroup(group)}
                                            className={`px-3 py-1.5 rounded-full text-xs font-bold transition-all whitespace-nowrap ${filterBloodGroup === group ? 'bg-red-600 text-white shadow-md' : 'bg-white text-gray-600 border border-gray-200'}`}
                                        >
                                            {group}
                                        </button>
                                    ))}
                                </div>

                                {viewMode === 'map' ? (
                                    <div className="relative">
                                        <button 
                                            onClick={() => setViewMode('list')} 
                                            className="absolute top-4 left-4 z-[1001] bg-white text-gray-700 p-2 rounded-full shadow-md hover:bg-gray-50 border border-gray-100"
                                            title="লিস্ট ভিউতে ফিরে যান"
                                        >
                                            <X size={20} />
                                        </button>
                                        <UnifiedMap donors={filteredDonors} userLocation={userLocation ? { lat: userLocation.lat || 0, lng: userLocation.lng || 0 } : null} />
                                    </div>
                                ) : (
                                    <div className="flex flex-col gap-8">
                                        {/* available grouping */}
                        {isGeolocating ? (
                           <div className="space-y-4">
                             {[...Array(3)].map((_, i) => (
                               <div key={i} className="animate-pulse bg-white p-4 rounded-2xl border border-gray-100 h-24" />
                             ))}
                           </div>
                        ) : (() => {
                            const available = filteredDonors.filter(d => {
                                if (!hasSubmittedBasicInfo(d)) return false;
                                const phone = d.phone ? d.phone.trim() : '';
                                const hasPhone = phone !== '' && !phone.includes('XXXXXXXXX');
                                const hasFb = d.facebookURL && d.facebookURL.trim() !== '';
                                const hasWa = d.whatsapp && d.whatsapp.trim() !== '';
                                const hasEmail = d.email && d.email.trim() !== '';
                                const hasContact = hasPhone || hasFb || hasWa || hasEmail;
                                if (!hasContact) return false;

                                const lastDate = d.donationHistory?.length > 0 ? d.donationHistory[d.donationHistory.length - 1] : d.lastDonationDate;
                                if (!lastDate) return true;
                                const time = new Date(lastDate).getTime();
                                if (isNaN(time)) return true;
                                const diff = new Date().getTime() - time;
                                return (diff / (1000 * 3600 * 24)) >= 90;
                            });

                            if (available.length === 0) return null;

                            return (
                                <div className="space-y-4">
                                    <h3 className="text-sm font-black text-emerald-600 flex items-center gap-2 px-1">
                                        <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                                        রক্ত দিতে পারবে ({available.length})
                                    </h3>
                                    <div className="grid gap-4 w-full">
                                        {available.slice(0, visibleAvailableCount).map(donor => (
                                            <div key={donor.uid} className="w-full min-w-0 box-border">
                                                <DonorCard donor={donor} showDetails={!!user} isMe={donor.uid === user?.uid} currentUserUid={user?.uid} onProfileClick={setSelectedDonorUid} onIncompleteContactClick={() => setShowCompletionPrompt(true)} onStartChat={(uid) => { if (user) { setChatOtherUid(uid); setShowChats(true); } else { handleGoogleSignIn(); } }} />
                                            </div>
                                        ))}
                                    </div>
                                    {available.length > visibleAvailableCount && (
                                      <button
                                        type="button"
                                        onClick={() => setVisibleAvailableCount(c => c + 25)}
                                        className="w-full py-3 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-black text-xs rounded-2xl border border-emerald-200 transition-colors"
                                      >
                                        আরও রক্তদাতা দেখুন ({available.length - visibleAvailableCount} জন বাকি)
                                      </button>
                                    )}
                                </div>
                            );
                        })()}

                        {/* unavailable grouping */}
                        {(() => {
                            const unavailable = filteredDonors.filter(d => {
                                if (!hasSubmittedBasicInfo(d)) return true;
                                const phone = d.phone ? d.phone.trim() : '';
                                const hasPhone = phone !== '' && !phone.includes('XXXXXXXXX');
                                const hasFb = d.facebookURL && d.facebookURL.trim() !== '';
                                const hasWa = d.whatsapp && d.whatsapp.trim() !== '';
                                const hasEmail = d.email && d.email.trim() !== '';
                                const hasContact = hasPhone || hasFb || hasWa || hasEmail;
                                if (!hasContact) return true;

                                const lastDate = d.donationHistory?.length > 0 ? d.donationHistory[d.donationHistory.length - 1] : d.lastDonationDate;
                                if (!lastDate) return false;
                                const time = new Date(lastDate).getTime();
                                if (isNaN(time)) return false;
                                const diff = new Date().getTime() - time;
                                return (diff / (1000 * 3600 * 24)) < 90;
                            });

                            if (unavailable.length === 0) return null;

                            return (
                                <div className="space-y-4">
                                    <h3 className="text-sm font-black text-amber-600 flex items-center gap-2 px-1">
                                        <span className="w-2 h-2 rounded-full bg-amber-500"></span>
                                        রক্ত দিতে পারবে না ({unavailable.length})
                                    </h3>
                                    <div className="grid gap-4 opacity-80 w-full">
                                        {unavailable.slice(0, visibleUnavailableCount).map(donor => (
                                            <div key={donor.uid} className="w-full min-w-0 box-border">
                                                <DonorCard donor={donor} showDetails={!!user} isMe={donor.uid === user?.uid} currentUserUid={user?.uid} onProfileClick={setSelectedDonorUid} onIncompleteContactClick={() => setShowCompletionPrompt(true)} onStartChat={(uid) => { if (user) { setChatOtherUid(uid); setShowChats(true); } else { handleGoogleSignIn(); } }} />
                                            </div>
                                        ))}
                                    </div>
                                    {unavailable.length > visibleUnavailableCount && (
                                      <button
                                        type="button"
                                        onClick={() => setVisibleUnavailableCount(c => c + 20)}
                                        className="w-full py-3 bg-amber-50 hover:bg-amber-100 text-amber-700 font-black text-xs rounded-2xl border border-amber-200 transition-colors"
                                      >
                                        আরও দেখুন ({unavailable.length - visibleUnavailableCount} জন বাকি)
                                      </button>
                                    )}
                                </div>
                            );
                        })()}

                        {filteredDonors.length === 0 && (
                            <div className="text-center py-12 text-gray-400 bg-white rounded-2xl border border-gray-100 italic">
                                কোনো দাতা পাওয়া যায়নি
                            </div>
                        )}
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                    )}
                </section>
            </div>
        }
          </main>

          {/* User Specific Modals */}
          <AnimatePresence>
            {showAddOtherDonorForm && (
              <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
                <motion.div 
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  onClick={() => setShowAddOtherDonorForm(false)}
                  className="absolute inset-0 bg-black/60 backdrop-blur-sm"
                />
                <motion.div 
                  initial={{ scale: 0.9, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.9, opacity: 0 }}
                  className="relative w-full max-w-lg z-10"
                >
                  <DonorForm 
                    onCreated={() => { 
                      confetti({ particleCount: 100, spread: 70, origin: { y: 0.6 } });
                      setShowAddOtherDonorForm(false); 
                      refreshData(); 
                    }} 
                    onCancel={() => setShowAddOtherDonorForm(false)} 
                  />
                </motion.div>
              </div>
            )}
          </AnimatePresence>

          {/* Bottom Navigation */}
          <BottomNav 
            activeView={view as any} 
            onViewChange={setView} 
            onAddClick={() => setShowAddChoice(true)} 
            onProfileClick={() => {
              if (user) {
                setView(view === 'profile' ? 'home' : 'profile');
              } else {
                handleGoogleSignIn();
              }
            }}
            userPhoto={myProfile?.photoURL || user?.photoURL}
            userName={myProfile?.name || user?.displayName}
            isLoggedIn={!!user}
            profileCompletion={profileCompletion}
          />

          <AnimatePresence>
            {selectedDonorUid && (
              <DonorProfile 
                donorUid={selectedDonorUid} 
                currentUser={user} 
                isAdmin={isAdminAuth}
                isProfileComplete={isProfileComplete}
                onIncompleteContactClick={() => setShowCompletionPrompt(true)}
                onStartChat={(otherUid) => {
                  if (user) {
                    setShowChats(true);
                    setChatOtherUid(otherUid);
                  } else {
                    handleGoogleSignIn();
                  }
                }}
                onClose={() => setSelectedDonorUid(null)} 
              />
            )}
          </AnimatePresence>

          <AnimatePresence>
            {showChats && (
              <ChatInterface 
                currentUser={user} 
                currentProfile={myProfile} 
                donors={donors}
                initialOtherUid={chatOtherUid} 
                onClose={() => {
                  setShowChats(false);
                  setChatOtherUid(null);
                }} 
              />
            )}
          </AnimatePresence>

          <HealthTipsModal isOpen={showHealthTips} onClose={() => setShowHealthTips(false)} />

          <FeedbackModal 
            isOpen={showFeedbackModal} 
            onClose={() => setShowFeedbackModal(false)} 
            currentUser={user} 
            currentProfile={myProfile} 
          />

          <AnimatePresence>
            {showQRScanner && (
              <QRScannerModal 
                onClose={() => setShowQRScanner(false)} 
                onScanSuccess={(uid) => {
                  setSelectedDonorUid(uid);
                  setShowQRScanner(false);
                }} 
              />
            )}
          </AnimatePresence>

          {user && (
            <SequentialProfileSetup 
              user={user} 
              profile={myProfile} 
              donors={donors} 
              isOpen={showSetupModal}
              onClose={() => setShowSetupModal(false)}
              onComplete={(updated) => {
                setMyProfile(updated);
                refreshData();
              }}
            />
          )}

          <BasicInfoModal
            isOpen={showBasicInfoModal}
            onClose={() => setShowBasicInfoModal(false)}
            initialData={{
              name: myProfile?.name || user?.displayName || guestBasicInfo?.name || '',
              bloodGroup: myProfile?.bloodGroup || guestBasicInfo?.bloodGroup || '',
              phone: myProfile?.phone || user?.phoneNumber || guestBasicInfo?.phone || ''
            }}
            onSubmit={handleBasicInfoSubmit}
            onGoogleSignIn={handleGoogleSignIn}
            isLoggedIn={!!user}
          />

          {/* Side Menu */}
          <SideMenu 
            isOpen={isMenuOpen}
            onClose={() => setIsMenuOpen(false)}
            onLogout={() => signOut(auth)}
            onAdminPanel={() => {
                if (isAdminAuth) {
                    setView('admin');
                } else {
                    setShowAdminPasswordPrompt(true);
                }
            }}
            onProfile={() => setView('profile')}
            onReferrals={() => setView('referrals')}
            onOrganizations={() => setView('organizations')}
            onChats={() => setShowChats(true)}
            onQRScanner={() => setShowQRScanner(true)}
            onNearMe={handleDonorNearMe}
            onGiveFeedback={() => setShowFeedbackModal(true)}
            userEmail={user?.email}
            userName={myProfile?.name || user?.displayName}
            userPhoto={myProfile?.photoURL || user?.photoURL}
            profileCompletion={profileCompletion}
            isProfileComplete={isProfileComplete}
            hasUnreadMessages={hasUnreadMessages}
          />

          {/* Add Choice Modal */}
          <AnimatePresence>
            {showAddChoice && (
              <div className="fixed inset-0 z-[100] flex items-end justify-center p-6">
                <motion.div 
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  onClick={() => setShowAddChoice(false)}
                  className="absolute inset-0 bg-black/40 backdrop-blur-[2px]"
                />
                <motion.div 
                  initial={{ y: '100%' }}
                  animate={{ y: 0 }}
                  exit={{ y: '100%' }}
                  transition={{ type: 'spring', damping: 25, stiffness: 200 }}
                  className="relative w-full max-w-md bg-white rounded-t-[40px] shadow-2xl p-8 flex flex-col gap-4 overflow-hidden"
                >
                  <div className="w-12 h-1.5 bg-gray-100 rounded-full mx-auto mb-2" />
                  <h3 className="text-lg font-black text-gray-900 text-center mb-2">আপনি কি করতে চান?</h3>
                  
                  <button 
                    onClick={() => {
                        setShowAddChoice(false);
                        setView('profile');
                        setShowAddDonorForm(true);
                    }}
                    className="w-full bg-red-50 hover:bg-red-100 p-5 rounded-3xl flex items-center gap-4 transition-all"
                  >
                    <div className="bg-white p-3 rounded-2xl shadow-sm text-red-600">
                      <User size={24} />
                    </div>
                    <div className="text-left">
                      <p className="font-black text-red-600">রক্তদাতা হিসেবে নিবন্ধন</p>
                      <p className="text-xs text-red-400 font-bold">নিজেও রক্তদাতা হোন ও জীবন বাঁচান</p>
                    </div>
                  </button>

                  <button 
                    onClick={() => {
                        setShowAddChoice(false);
                        setShowAddOtherDonorForm(true);
                    }}
                    className="w-full bg-blue-50 hover:bg-blue-100 p-5 rounded-3xl flex items-center gap-4 transition-all"
                  >
                    <div className="bg-white p-3 rounded-2xl shadow-sm text-blue-600">
                      <PlusCircle size={24} />
                    </div>
                    <div className="text-left">
                      <p className="font-black text-blue-600">অন্য রক্তদাতা যুক্ত করুন</p>
                      <p className="text-xs text-blue-400 font-bold">অন্যান্যদের তথ্য ইনপুট দেওয়ার জন্য</p>
                    </div>
                  </button>

                  <button 
                    onClick={() => {
                        setShowAddChoice(false);
                        setEditingRequest(null);
                        setShowRequestForm(true);
                        setView('requests');
                    }}
                    className="w-full bg-emerald-50 hover:bg-emerald-100 p-5 rounded-3xl flex items-center gap-4 transition-all"
                  >
                    <div className="bg-white p-3 rounded-2xl shadow-sm text-emerald-600">
                      <Droplet size={24} />
                    </div>
                    <div className="text-left">
                      <p className="font-black text-emerald-600">রক্তের রিকোয়েস্ট তৈরি করুন</p>
                      <p className="text-xs text-emerald-400 font-bold">জরুরি রক্তের প্রয়োজনে পোস্ট করুন</p>
                    </div>
                  </button>

                  <button 
                    onClick={() => setShowAddChoice(false)}
                    className="w-full py-4 text-gray-400 font-bold text-sm"
                  >
                    বন্ধ করুন
                  </button>
                </motion.div>
              </div>
            )}
          </AnimatePresence>

          <AnimatePresence>
            {newReferralToast.show && (
              <motion.div
                initial={{ opacity: 0, y: 50, scale: 0.9 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 50, scale: 0.9 }}
                className="fixed bottom-24 left-4 right-4 md:left-1/2 md:-translate-x-1/2 md:w-full md:max-w-md bg-white p-4 rounded-3xl shadow-2xl border-2 border-emerald-500 z-[100] flex items-center gap-4"
              >
                <div className="w-12 h-12 bg-emerald-100 rounded-full flex items-center justify-center shrink-0">
                  <span className="text-2xl">🎉</span>
                </div>
                <div className="flex-1">
                  <h4 className="font-black text-emerald-900 text-sm">অভিনন্দন!</h4>
                  <p className="text-xs text-emerald-700 font-medium">আপনার রেফারেল লিংক ব্যবহার করে নতুন একজন রক্তদাতা অ্যাপে যুক্ত হয়েছেন! আপনার বর্তমান রেফারেল: <span className="font-black">{newReferralToast.count}</span></p>
                </div>
                <button onClick={() => setNewReferralToast({show: false, count: 0})} className="p-2 bg-gray-50 text-gray-400 hover:text-gray-600 rounded-full">
                  <X size={16} />
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          <AnimatePresence>
            {showCompletionPrompt && (
              <div className="fixed inset-0 z-[120] flex items-center justify-center p-4">
                <motion.div 
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="absolute inset-0 bg-black/60 backdrop-blur-[2px]"
                  onClick={() => setShowCompletionPrompt(false)}
                />
                <motion.div 
                  initial={{ scale: 0.9, opacity: 0, y: 20 }}
                  animate={{ scale: 1, opacity: 1, y: 0 }}
                  exit={{ scale: 0.9, opacity: 0, y: 20 }}
                  className="relative bg-white w-full max-w-sm rounded-[32px] overflow-hidden shadow-2xl p-8 text-center flex flex-col items-center gap-4"
                >
                  <div className="w-16 h-16 bg-red-50 rounded-full flex items-center justify-center text-red-500 shrink-0">
                    <User size={32} />
                  </div>
                  <div className="space-y-2">
                    <h3 className="text-xl font-black text-gray-900">প্রোফাইল সম্পন্ন করুন</h3>
                    <p className="text-sm font-bold text-gray-600 leading-relaxed">
                      রক্তদাতার সাথে যোগাযোগের তথ্যগুলো দেখতে দয়া করে আপনার প্রোফাইলটি সম্পূর্ণ করুন।
                    </p>
                    
                    {/* Missing Fields Checklist */}
                    <div className="w-full bg-gray-50 p-4 rounded-2xl border border-gray-100 text-left space-y-2.5 my-3">
                      <p className="text-[10px] font-black text-gray-400 uppercase tracking-wider mb-1">যা যা পূরণ করা প্রয়োজন:</p>
                      
                      <div className="flex items-center gap-2">
                        <div className={`w-4 h-4 rounded-full flex items-center justify-center text-[10px] font-bold ${myProfile?.name?.trim() ? 'bg-emerald-500 text-white' : 'bg-amber-100 text-amber-600'}`}>
                          {myProfile?.name?.trim() ? '✓' : '!'}
                        </div>
                        <span className={`text-xs font-bold ${myProfile?.name?.trim() ? 'text-gray-500' : 'text-amber-700 font-extrabold'}`}>
                          ১. নাম (Name) {!myProfile?.name?.trim() && '— প্রয়োজনীয়'}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <div className={`w-4 h-4 rounded-full flex items-center justify-center text-[10px] font-bold ${myProfile?.phone?.trim() ? 'bg-emerald-500 text-white' : 'bg-amber-100 text-amber-600'}`}>
                          {myProfile?.phone?.trim() ? '✓' : '!'}
                        </div>
                        <span className={`text-xs font-bold ${myProfile?.phone?.trim() ? 'text-gray-500' : 'text-amber-700 font-extrabold'}`}>
                          ২. ফোন নম্বর (Phone) {!myProfile?.phone?.trim() && '— প্রয়োজনীয়'}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <div className={`w-4 h-4 rounded-full flex items-center justify-center text-[10px] font-bold ${myProfile?.photoURL?.trim() ? 'bg-emerald-500 text-white' : 'bg-amber-100 text-amber-600'}`}>
                          {myProfile?.photoURL?.trim() ? '✓' : '!'}
                        </div>
                        <span className={`text-xs font-bold ${myProfile?.photoURL?.trim() ? 'text-gray-500' : 'text-amber-700 font-extrabold'}`}>
                          ৩. প্রোফাইল ছবি (Photo) {!myProfile?.photoURL?.trim() && '— প্রয়োজনীয়'}
                        </span>
                      </div>
                    </div>

                    <p className="text-[11px] text-gray-400 font-medium">
                      অন্যান্য রক্তদাতাদের সাথে যোগাযোগের মাধ্যমগুলো উন্মুক্ত করতে আপনার নিজের নাম, ছবি এবং ফোন নাম্বার প্রদান করে প্রোফাইলটি সম্পূর্ণ করুন।
                    </p>
                  </div>
                  <div className="flex flex-col w-full gap-3 mt-4">
                    <button 
                      onClick={() => {
                        setShowCompletionPrompt(false);
                        setView('profile');
                      }}
                      className="w-full py-4 bg-red-600 text-white rounded-2xl font-black text-sm shadow-xl shadow-red-200 active:scale-95 hover:bg-red-700 transition-all"
                    >
                      প্রোফাইল সম্পন্ন করুন
                    </button>
                    <button 
                      onClick={() => setShowCompletionPrompt(false)}
                      className="w-full py-3 bg-gray-50 text-gray-500 rounded-xl font-bold text-xs active:scale-95 transition-all"
                    >
                      না, পরে করব
                    </button>
                  </div>
                </motion.div>
              </div>
            )}
          </AnimatePresence>

          {donationReminder?.show && (
            <motion.div 
              initial={{ opacity: 0, y: 50 }}
              animate={{ opacity: 1, y: 0 }}
              className="fixed bottom-24 left-4 right-4 z-[60] max-w-md mx-auto"
            >
              <div className="bg-white p-5 rounded-[32px] border-2 border-emerald-100 shadow-2xl flex flex-col gap-4">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-emerald-100 rounded-2xl flex items-center justify-center text-emerald-600 shrink-0">
                    <Droplet size={24} />
                  </div>
                  <div className="flex-1">
                    <h4 className="text-sm font-black text-gray-900">রক্তদানের সময় হয়েছে!</h4>
                    <p className="text-[11px] font-bold text-gray-500 leading-tight mt-0.5">
                      আপনার সর্বশেষ রক্তদান ছিল {new Date(donationReminder.lastDate).toLocaleDateString('bn-BD')} তারিখে। ৩ মাস অতিক্রান্ত হয়েছে, আপনি চাইলে এখন আবার রক্ত দান করতে পারেন।
                    </p>
                  </div>
                </div>
                <div className="flex gap-2">
                  <button 
                    onClick={() => {
                      dismissDonationReminder();
                      setView('requests');
                    }}
                    className="flex-1 py-3 bg-emerald-600 text-white rounded-2xl font-black text-xs shadow-lg shadow-emerald-100 active:scale-95 transition-all"
                  >
                    রিকোয়েস্ট দেখুন
                  </button>
                  <button 
                    onClick={dismissDonationReminder}
                    className="px-6 py-3 bg-gray-100 text-gray-500 rounded-2xl font-black text-xs active:scale-95 transition-all"
                  >
                    বন্ধ করুন
                  </button>
                </div>
              </div>
            </motion.div>
          )}

        </>
      )}

    </div>
  </div>
);
}

function ProfileView({ 
  user, 
  profile, 
  onUpdate, 
  onViewChange, 
  donors, 
  bloodRequests, 
  refreshData, 
  onOpenAdmin,
  onEditRequest,
  onDeleteRequest,
  completion,
  onOpenSetup
}: { 
  user: any; 
  profile: Donor | null; 
  onUpdate: (p: Donor) => void; 
  onViewChange: (v: 'list' | 'requests' | 'profile' | 'referrals') => void; 
  donors: Donor[]; 
  bloodRequests: BloodRequest[]; 
  refreshData: () => Promise<void>; 
  onOpenAdmin: () => void;
  onEditRequest: (req: BloodRequest) => void;
  onDeleteRequest: (id: string) => Promise<void> | void;
  completion: number;
  onOpenSetup?: () => void;
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [autoSaveStatus, setAutoSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const hasAutoStartedEdit = React.useRef(false);

  React.useEffect(() => {
    if (profile && !hasAutoStartedEdit.current) {
      if (!profile.name?.trim() || !profile.phone?.trim() || !profile.photoURL?.trim()) {
        setIsEditing(true);
        hasAutoStartedEdit.current = true;
      }
    }
  }, [profile]);

  const [loading, setLoading] = useState(false);
  const [approvedOrgs, setApprovedOrgs] = useState<{ id: string; name: string }[]>([]);

  React.useEffect(() => {
    if (!isEditing) return;
    let active = true;
    const q = query(collection(db, 'organizations'), where('status', '==', 'approved'), limit(100));
    getDocs(q)
      .then((snap) => {
        if (!active) return;
        const list = snap.docs
          .map((d) => ({ id: d.id, name: String((d.data() as any).name || '').trim() }))
          .filter((o) => o.name);
        list.sort((a, b) => a.name.localeCompare(b.name, 'bn'));
        setApprovedOrgs(list);
      })
      .catch((err) => {
        console.warn('Error loading approved organizations:', err);
      });
    return () => {
      active = false;
    };
  }, [isEditing]);
  const [copied, setCopied] = useState(false);
  const [showCopyToast, setShowCopyToast] = useState(false);

  const referralCode = profile?.username || profile?.ownReferralCode;
  const PREVIEW_URL = 'https://muktagachabloodbank.netlify.app';

  // Find numeric referral number for current profile (creation order)
  const getReferralNumber = (uid: string) => {
    const registered = donors
      .filter(d => d.uid)
      .sort((a, b) => getDonorTimestamp(a) - getDonorTimestamp(b));
    const index = registered.findIndex(d => d.uid === uid);
    return index !== -1 ? (index + 1).toString() : '';
  };

  const referralNumber = profile?.uid ? getReferralNumber(profile.uid) : '';
  const referralLink = referralNumber ? `${PREVIEW_URL}/?ref=${referralNumber}` : '';

  const handleCopy = async () => {
    if (referralLink) {
      await navigator.clipboard.writeText(referralLink);
      setCopied(true);
      setShowCopyToast(true);
      setTimeout(() => setCopied(false), 2000);
      setTimeout(() => setShowCopyToast(false), 3000);
    }
  };

  const handleShare = async () => {
    if (referralLink) {
      const shareMessage = `রক্তের প্রয়োজনে ও রক্তদানে সহযোগিতায় ঘুরে আসতে পারেন সম্পূর্ণ বাংলা ইন্টারফেসের ডিজিটাল প্ল্যাটফর্ম "মুক্তাগাছা ব্লাড ব্যাংক"।\n\n${referralLink}`;
      if (navigator.share) {
        try {
          await navigator.share({
            title: 'মুক্তাগাছা ব্লাড ব্যাংক',
            text: shareMessage,
          });
        } catch (err: any) {
          if (err.name !== 'AbortError' && !err.message?.includes('canceled') && !err.message?.includes('cancelled')) {
            console.error('Error sharing:', err);
          }
        }
      } else {
        await navigator.clipboard.writeText(shareMessage);
        setCopied(true);
        setShowCopyToast(true);
        setTimeout(() => setCopied(false), 2000);
        setTimeout(() => setShowCopyToast(false), 3000);
      }
    }
  };

  const [formData, setFormData] = useState<Donor>(() => {
    const draft = localStorage.getItem(`draft_profile_data_${user?.uid}`);
    let parsedDraft: Donor | null = null;
    if (draft) {
      try {
        const parsed = JSON.parse(draft);
        if (parsed && parsed.uid === user?.uid) {
          if (parsed.email && parsed.email.endsWith('@bloodbank.internal')) {
            parsed.email = '';
          }
          parsedDraft = parsed;
        }
      } catch (e) {
        console.error(e);
      }
    }

    const defaultEmail = (user?.email && !user.email.endsWith('@bloodbank.internal')) ? user.email : '';
    const defaultPhone = (user?.email && user.email.endsWith('@bloodbank.internal')) ? user.email.split('@')[0] : '';

    if (parsedDraft) {
      if (!parsedDraft.phone && defaultPhone) {
        parsedDraft.phone = defaultPhone;
      }
      return parsedDraft;
    }

    if (profile) {
      const emailIsInternal = profile.email && profile.email.endsWith('@bloodbank.internal');
      return {
        ...profile,
        email: emailIsInternal ? '' : (profile.email || ''),
        phone: profile.phone || (emailIsInternal ? profile.email.split('@')[0] : '') || defaultPhone
      };
    }

    return {
      name: user?.displayName || '',
      phone: defaultPhone,
      email: defaultEmail,
      bloodGroup: 'O+',
      division: '',
      district: '',
      upazila: '',
      union: '',
      lastDonationDate: '',
      donationHistory: [],
      area: '',
      facebookURL: '',
      uid: user?.uid,
      photoURL: user?.photoURL || null,
      referredBy: localStorage.getItem('bloodlink_referral_code') || ''
    };
  });

  const [historyInput, setHistoryInput] = useState('');

  useEffect(() => {
    if (profile && !isEditing) {
      const emailIsInternal = profile.email && profile.email.endsWith('@bloodbank.internal');
      const defaultPhone = (user?.email && user.email.endsWith('@bloodbank.internal')) ? user.email.split('@')[0] : '';
      setFormData({
        ...profile,
        email: emailIsInternal ? '' : (profile.email || ''),
        phone: profile.phone || (emailIsInternal ? profile.email.split('@')[0] : '') || defaultPhone
      });
    }
  }, [profile, isEditing, user]);

  useEffect(() => {
    if (!user?.uid) return;
    try {
      localStorage.setItem(`draft_profile_data_${user.uid}`, JSON.stringify(formData));
    } catch (e) {
      console.warn('LocalStorage quota exceeded for draft profile data', e);
    }

    if (isEditing) {
      setAutoSaveStatus('saving');
      const delayDebounceFn = setTimeout(async () => {
        try {
          const docRef = doc(db, 'donors', user.uid);
          const isProfileComplete = !!(
            formData.name?.trim() && 
            formData.phone?.trim() && 
            formData.photoURL?.trim()
          );
          
          const submittedUsername = formData.username || formData.ownReferralCode || '';
          const formattedUsername = submittedUsername.trim().toLowerCase().replace(/[^a-z0-9_]/g, '');

          let locationType: 'city_corporation' | 'union' | null = null;
          if (formData.upazila === "ময়মনসিংহ সদর" && formData.union === "ময়মনসিংহ সিটি কর্পোরেশন") {
            locationType = 'city_corporation';
          } else if (formData.upazila === "ময়মনসিংহ সদর") {
            locationType = 'union';
          }

          const updatedData = {
            ...formData,
            username: formattedUsername || null,
            locationType,
            isProfileComplete
          };
          await setDoc(docRef, updatedData, { merge: true });
          setAutoSaveStatus('saved');
          console.log("Background profile auto-saved to Firestore");
        } catch (err) {
          setAutoSaveStatus('error');
          console.error("Background profile auto-save to Firestore failed:", err);
        }
      }, 1500);

      return () => clearTimeout(delayDebounceFn);
    }
  }, [formData, user?.uid, isEditing]);

  const handleSave = async () => {
    if (loading) return;

    // Validation
    const submittedUsername = formData.username || formData.ownReferralCode;
    if (!submittedUsername?.trim()) { alert('ইউজারনেম আবশ্যিক'); return; }
    const formattedUsername = submittedUsername.trim().toLowerCase().replace(/[^a-z0-9_]/g, '');
    
    // Check uniqueness
    const existing = donors.find(d => (d.username === formattedUsername || d.ownReferralCode === formattedUsername) && d.uid !== user.uid);
    if (existing) {
        alert('এই ইউজারনেমটি আগে থেকেই ব্যবহৃত হচ্ছে। অনুগ্রহ করে অন্য একটি ইউজারনেম দিন।');
        return;
    }

    if (!formData.name?.trim()) { alert('নাম আবশ্যিক'); return; }
    if (!formData.phone?.trim()) { alert('ফোন নম্বর আবশ্যিক'); return; }
    if (!formData.photoURL?.trim()) { alert('প্রোফাইল ছবি আবশ্যিক'); return; }

    setLoading(true);
    try {
        let locationType: 'city_corporation' | 'union' | undefined;
        if (formData.upazila === "ময়মনসিংহ সদর" && formData.union === "ময়মনসিংহ সিটি কর্পোরেশন") {
            locationType = 'city_corporation';
        } else if (formData.upazila === "ময়মনসিংহ সদর") {
            locationType = 'union';
        }

        const ownReferralCode = formattedUsername;

        const isProfileComplete = !!(
          formData.name?.trim() && 
          formData.phone?.trim() && 
          formData.photoURL?.trim()
        );

        // Sanitize & compress image if needed
        let safePhotoURL = formData.photoURL;
        if (safePhotoURL && safePhotoURL.length > 300000) {
          safePhotoURL = await compressImage(safePhotoURL, 400, 400, 0.6);
        }

        const updatedData: Donor = { 
          ...formData, 
          photoURL: safePhotoURL,
          username: formattedUsername,
          ownReferralCode,
          referralCount: formData.referralCount || 0,
          locationType: locationType || null, 
          isProfileComplete,
          createdAt: formData.createdAt || new Date().toISOString()
        };

        const docRef = doc(db, 'donors', user.uid);
        await setDoc(docRef, updatedData, { merge: true });

        // Update referrer's count if applicable
        if (formData.referredBy && !profile?.referredBy) {
            let referrerDoc = null;
            const refCodeStr = formData.referredBy.toString().trim();
            if (/^\d+$/.test(refCodeStr)) {
                const refNum = parseInt(refCodeStr, 10);
                const registered = donors
                  .filter(d => d.uid)
                  .sort((a, b) => {
                    const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
                    const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
                    return timeA - timeB;
                  });
                referrerDoc = registered[refNum - 1];
            } else {
                referrerDoc = donors.find(d => d.ownReferralCode === refCodeStr || d.username === refCodeStr);
            }

            if (referrerDoc && referrerDoc.uid) {
                const referrerRef = doc(db, 'donors', referrerDoc.uid);
                await updateDoc(referrerRef, {
                    referralCount: increment(1)
                }).catch(e => console.warn('Referrer update warning:', e));
            }
        }

        try {
          localStorage.removeItem(`draft_profile_data_${user.uid}`);
        } catch (e) {
          console.warn('LocalStorage clear draft warning', e);
        }

        onUpdate(updatedData);
        setIsEditing(false);
        confetti({
          particleCount: 100,
          spread: 70,
          origin: { y: 0.6 },
          colors: ['#ef4444', '#dc2626', '#fca5a5']
        });

        // Non-blocking background refresh
        refreshData().catch(err => console.warn('Background refresh error:', err));
    } catch(error) {
        handleFirestoreError(error, OperationType.WRITE, 'donors/' + user.uid);
    } finally {
        setLoading(false);
    }
  };

  const latestDonation = profile?.donationHistory?.length ? [...profile.donationHistory].sort().pop() : null;
  const isReadyToDonate = latestDonation ? (Date.now() - new Date(latestDonation).getTime()) >= 90 * 24 * 60 * 60 * 1000 : true;

  return (
    <div className="max-w-3xl mx-auto p-4">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-2">
          <button onClick={() => onViewChange('list')} className="p-2 bg-gray-100   rounded-full transition-colors">←</button>
          <h2 className="text-xl font-bold ">ইউজার প্রোফাইল</h2>
        </div>
        {!isEditing && isReadyToDonate && (
          <div className="bg-emerald-100 text-emerald-700 px-3 py-1.5 rounded-full text-[10px] font-black flex items-center gap-1 shadow-sm border border-emerald-200 animate-pulse">
            <Droplet size={12} className="fill-emerald-600" />
            রক্তদানের জন্য প্রস্তুত
          </div>
        )}
      </div>
      <div className="flex flex-col items-center mb-6 relative mt-2 z-10">
        <div className="relative">
          <img src={formData.photoURL || getFacebookPhotoURL(formData.facebookURL) || undefined || 'https://via.placeholder.com/150'} className="w-24 h-24 rounded-full border-4 border-white object-cover shadow-md bg-white" referrerPolicy="no-referrer" />
          {!isEditing && (
            <span
              title="অনলাইনে আছেন"
              aria-label="অনলাইনে আছেন"
              className="absolute bottom-1 right-1 w-5 h-5 rounded-full bg-[#31A24C] border-[3px] border-white shadow-xs"
            />
          )}
          {isEditing && (
            <label className="absolute bottom-0 right-0 bg-emerald-600 text-white p-2 rounded-full cursor-pointer shadow-lg hover:bg-emerald-700 transition-colors border-2 border-white ">
              <Pencil size={14} />
              <input 
                type="file" 
                accept="image/*" 
                className="hidden" 
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    const reader = new FileReader();
                    reader.onloadend = async () => {
                      try {
                        const compressed = await compressImage(reader.result as string);
                        setFormData({...formData, photoURL: compressed});
                      } catch (err) {
                        console.error('Profile photo compression failed', err);
                        setFormData({...formData, photoURL: reader.result as string});
                      }
                    };
                    reader.readAsDataURL(file);
                  }
                }} 
              />
            </label>
          )}
        </div>
        <h3 className="text-xl font-bold mt-4 ">{formData.name}</h3>
        {formData.organizationName && formData.organizationName.trim() !== '' && (
          <p className="mt-1.5 px-3 py-1 rounded-full bg-teal-50 text-teal-700 border border-teal-100 text-xs font-black inline-flex items-center gap-1.5 max-w-full">
            <Building2 size={13} className="shrink-0" />
            <span className="truncate">{formData.organizationName}</span>
          </p>
        )}
        <div className="mt-2 w-full max-w-[200px] flex flex-col items-center gap-1">
          <div className="w-full bg-gray-100  h-2 rounded-full overflow-hidden">
            <motion.div 
              initial={{ width: 0 }}
              animate={{ width: `${completion}%` }}
              className={`h-full ${completion === 100 ? 'bg-emerald-500' : 'bg-red-500'} transition-all`}
            />
          </div>
          <span className="text-[10px] font-black text-gray-400  uppercase tracking-widest">প্রোফাইল {completion}% সম্পন্ন</span>
          {completion < 100 && (
            <button
              onClick={onOpenSetup}
              className="mt-2 px-4 py-1.5 bg-red-600 text-white rounded-full text-[11px] font-black shadow-sm flex items-center gap-1.5 hover:bg-red-700 transition-colors"
            >
              <Sparkles size={14} />
              সহজে প্রোফাইল সম্পন্ন করুন
            </button>
          )}
        </div>
        {profile?.createdAt && (
          <div className="mt-4 px-4 py-2 bg-red-50  rounded-2xl border border-red-100  flex flex-col items-center gap-1">
            <p className="text-[9px] font-black text-red-400 uppercase tracking-widest">আমাদের সাথে সংযুক্ত আছেন</p>
            <p className="text-xs font-bold text-red-600 ">
              {(() => {
                const start = new Date(profile.createdAt);
                const now = new Date();
                
                let years = now.getFullYear() - start.getFullYear();
                let months = now.getMonth() - start.getMonth();
                let days = now.getDate() - start.getDate();
                let hours = now.getHours() - start.getHours();
                let minutes = now.getMinutes() - start.getMinutes();

                if (minutes < 0) { minutes += 60; hours--; }
                if (hours < 0) { hours += 24; days--; }
                if (days < 0) {
                  const prevMonthLastDay = new Date(now.getFullYear(), now.getMonth(), 0).getDate();
                  days += prevMonthLastDay;
                  months--;
                }
                if (months < 0) { months += 12; years--; }

                const toBengali = (num: number) => {
                  const bengaliNumbers = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
                  return num.toString().split('').map(digit => bengaliNumbers[parseInt(digit)] || digit).join('');
                };

                let result = [];
                if (years > 0) result.push(`${toBengali(years)}বছর`);
                if (months > 0) result.push(`${toBengali(months)} মাস`);
                if (days > 0) result.push(`${toBengali(days)} দিন`);
                if (hours > 0) result.push(`${toBengali(hours)} ঘন্টা`);
                if (minutes > 0) result.push(`${toBengali(minutes)} মিনিট`);

                return result.join(' ') || 'এইমাত্র যুক্ত হয়েছেন';
              })()}
            </p>
          </div>
        )}
      </div>

      {/* My Donation Dashboard Section */}
      <MyDonationDashboard 
        profile={profile} 
        className="mb-6"
        onLogDonationClick={() => {
          setIsEditing(true);
        }}
      />

      {/* Annual Donation Target Section */}
      <div className="mb-6 bg-white p-5 rounded-3xl border border-gray-100 shadow-sm relative overflow-hidden group">
        <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-500/5 -mr-16 -mt-16 rounded-full pointer-events-none" />
        
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-emerald-50 rounded-xl">
              <Trophy size={16} className="text-emerald-600" />
            </div>
            <div>
              <h4 className="font-black text-gray-900 text-xs sm:text-sm">বার্ষিক লক্ষ্যমাত্রা (Donation Target)</h4>
              <p className="text-[10px] font-bold text-gray-400 mt-0.5">রক্তদানের বার্ষিক লক্ষ্যমাত্রা: ৫ বার</p>
            </div>
          </div>
          <span className="text-[10px] font-black text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-100 shrink-0">
            {new Date().getFullYear()} সাল
          </span>
        </div>

        {(() => {
          const currentYear = new Date().getFullYear();
          const currentYearDonations = profile?.donationHistory?.filter(dateStr => {
            try {
              const yr = new Date(dateStr).getFullYear();
              return yr === currentYear;
            } catch(e) {
              return false;
            }
          }).length || 0;
          
          const target = 5;
          const pct = Math.min((currentYearDonations / target) * 100, 100);
          
          let motivationalMsg = "রক্ত দিয়ে বছরের শুরু করুন এবং জীবন বাঁচান! 🩸";
          if (currentYearDonations === 1 || currentYearDonations === 2) {
            motivationalMsg = "অসাধারণ শুরু! আপনি মানবতার চমৎকার উদাহরণ। 🌟";
          } else if (currentYearDonations === 3 || currentYearDonations === 4) {
            motivationalMsg = "লক্ষ্যমাত্রার খুব কাছাকাছি! প্রায় অসম্ভব এক কীর্তি! 🔥";
          } else if (currentYearDonations >= 5) {
            motivationalMsg = "অবিশ্বাস্য! আপনি এ বছরের লক্ষ্যমাত্রা সম্পূর্ণ করেছেন! আপনি একজন বীর! 🏆";
          }

          const toBengaliNum = (num: number) => {
            const bengaliNumbers = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
            return num.toString().split('').map(digit => bengaliNumbers[parseInt(digit)] || digit).join('');
          };

          return (
            <div className="space-y-4">
              <div className="flex justify-between items-end">
                <span className="text-xs font-bold text-gray-600">রক্তদান করেছেন: <strong className="text-gray-900 font-black">{toBengaliNum(currentYearDonations)} বার</strong></span>
                <span className="text-xs font-bold text-gray-400">লক্ষ্য: <strong className="text-emerald-600 font-black">{toBengaliNum(target)} বার</strong></span>
              </div>
              
              <div className="w-full bg-gray-100 h-2.5 rounded-full overflow-hidden p-0.5">
                <motion.div 
                  initial={{ width: 0 }}
                  animate={{ width: `${pct}%` }}
                  className={`h-full rounded-full transition-all duration-500 ${
                    pct >= 100 
                      ? 'bg-gradient-to-r from-emerald-500 to-teal-500 shadow-[0_0_10px_rgba(16,185,129,0.3)]' 
                      : 'bg-gradient-to-r from-red-500 to-emerald-500'
                  }`}
                />
              </div>

              {/* Progress checkpoints */}
              <div className="flex justify-between px-1">
                {[1, 2, 3, 4, 5].map((step) => {
                  const active = currentYearDonations >= step;
                  return (
                    <div key={step} className="flex flex-col items-center gap-1">
                      <div className={`w-3.5 h-3.5 rounded-full flex items-center justify-center border-2 transition-all ${
                        active 
                          ? 'bg-emerald-500 border-emerald-500 scale-110 shadow-sm shadow-emerald-100 text-white' 
                          : 'bg-white border-gray-200 text-transparent'
                      }`}>
                        <span className="text-[6px] font-bold">✔</span>
                      </div>
                      <span className={`text-[8px] font-black ${active ? 'text-emerald-600' : 'text-gray-300'}`}>{toBengaliNum(step)}ম</span>
                    </div>
                  );
                })}
              </div>

              <div className="p-3 bg-gray-50 rounded-2xl text-[10px] sm:text-xs font-bold text-gray-500 border border-gray-100 text-center">
                {motivationalMsg}
              </div>
            </div>
          );
        })()}
      </div>

      {/* Milestone Badges Section */}
      <div className="mb-6 bg-white  p-5 rounded-3xl border border-gray-100  shadow-sm overflow-hidden relative group">
        <div className="absolute top-0 right-0 w-32 h-32 bg-red-500/5 -mr-16 -mt-16 rounded-full pointer-events-none" />
        
        <div className="flex flex-col items-center gap-1 mb-5 relative">
          <div className="p-1.5 bg-red-50  rounded-lg mb-1">
            <Star size={14} className="text-red-500 fill-red-500" />
          </div>
          <p className="text-[10px] font-black text-red-500 uppercase tracking-widest">অর্জিত মেডেল ও মাইলস্টোন</p>
          <p className="text-xs font-bold text-gray-500 ">আপনার রক্তদানের অবদান</p>
        </div>
        
        <div className="grid grid-cols-3 gap-3 relative">
          {[
            { count: 5, label: 'ব্রোঞ্জ', color: 'from-orange-400 to-orange-600', shadow: 'shadow-orange-200 ', icon: '🥉' },
            { count: 10, label: 'সিলভার', color: 'from-gray-300 to-gray-500', shadow: 'shadow-gray-200 ', icon: '🥈' },
            { count: 20, label: 'গোল্ড', color: 'from-amber-400 to-amber-600', shadow: 'shadow-amber-200 ', icon: '🥇' },
          ].map((m) => {
            const count = profile?.donationHistory?.length || 0;
            const isUnlocked = count >= m.count;
            return (
              <div key={m.label} className="flex flex-col items-center group/badge">
                <div className={`w-14 h-14 rounded-2xl flex items-center justify-center text-2xl shadow-inner border-2 ${
                  isUnlocked 
                    ? `bg-gradient-to-br ${m.color} text-white border-white/20 scale-105 shadow-lg ${m.shadow}` 
                    : 'bg-gray-50  text-gray-300  border-gray-100  grayscale opacity-40'
                } transition-all duration-500 relative`}>
                  {m.icon}
                  {isUnlocked && (
                    <motion.div 
                      initial={{ scale: 0, rotate: -45 }}
                      animate={{ scale: 1, rotate: 0 }}
                      className="absolute -top-1.5 -right-1.5 bg-emerald-500 text-white rounded-full p-0.5 shadow-sm border-2 border-white "
                    >
                      <CheckCircle2 size={10} strokeWidth={3} />
                    </motion.div>
                  )}
                </div>
                <span className={`mt-2 text-[11px] font-bold ${isUnlocked ? 'text-gray-900 ' : 'text-gray-400 '}`}>{m.label}</span>
                <span className="text-[9px] font-black text-gray-400  uppercase tracking-tighter">{m.count} বার</span>
              </div>
            );
          })}
        </div>
        
        {/* Next Milestone Progress */}
        {(() => {
          const count = profile?.donationHistory?.length || 0;
          const milestones = [5, 10, 20];
          const nextMilestone = milestones.find(m => count < m);
          
          if (nextMilestone) {
            const prevMilestoneIndex = milestones.indexOf(nextMilestone) - 1;
            const prevMilestone = prevMilestoneIndex >= 0 ? milestones[prevMilestoneIndex] : 0;
            const progress = ((count - prevMilestone) / (nextMilestone - prevMilestone)) * 100;
            
            return (
              <div className="mt-6 pt-5 border-t border-gray-50 ">
                <div className="flex justify-between items-end mb-2">
                  <div className="flex flex-col gap-0.5">
                    <span className="text-[9px] font-black text-gray-400 uppercase tracking-widest">পরবর্তী লক্ষ্য</span>
                    <span className="text-xs font-bold text-gray-700 ">{nextMilestone}তম রক্তদান</span>
                  </div>
                  <span className="text-[10px] font-black text-red-500 bg-red-50  px-2 py-0.5 rounded-full">বাকি {nextMilestone - count} বার</span>
                </div>
                <div className="w-full bg-gray-100  h-2 rounded-full overflow-hidden p-0.5">
                  <motion.div 
                    initial={{ width: 0 }}
                    animate={{ width: `${progress}%` }}
                    className="h-full bg-red-500 rounded-full shadow-[0_0_10px_rgba(239,68,68,0.3)]"
                  />
                </div>
              </div>
            );
          } else if (count >= 20) {
            return (
              <div className="mt-6 pt-5 border-t border-gray-50  flex flex-col items-center">
                 <p className="text-xs font-bold text-amber-600  bg-amber-50  px-4 py-2 rounded-2xl border border-amber-100 ">
                   ✨ আপনি একজন রক্তদান লিজেন্ড! আপনার অসামান্য অবদানের জন্য ধন্যবাদ।
                 </p>
              </div>
            );
          }
          return null;
         })()}
      </div>

      {/* Donation Calendar Section */}
      <DonationCalendar donationHistory={profile?.donationHistory || []} />

      {/* 12-Month Donation History Line Chart */}
      <DonationHistoryLineChart 
        donationHistory={profile?.donationHistory || []} 
        lastDonationDate={profile?.lastDonationDate} 
        className="mt-6"
      />

      <div className="bg-white  p-6 rounded-3xl shadow-sm border border-gray-100 ">
        <div className="flex justify-between items-center mb-4 border-b border-gray-50 pb-3">
            <h4 className="font-bold text-lg ">রক্তদাতার তথ্য</h4>
            {isEditing && (
              <div className="flex items-center gap-1.5 px-2.5 py-1 bg-gray-50 rounded-full border border-gray-100">
                {autoSaveStatus === 'saving' && (
                  <>
                    <div className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                    <span className="text-[10px] text-amber-600 font-bold">সংরক্ষণ হচ্ছে... (Saving...)</span>
                  </>
                )}
                {autoSaveStatus === 'saved' && (
                  <>
                    <div className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                    <span className="text-[10px] text-emerald-600 font-bold">সংরক্ষিত (Saved)</span>
                  </>
                )}
                {autoSaveStatus === 'error' && (
                  <>
                    <div className="w-1.5 h-1.5 rounded-full bg-red-500" />
                    <span className="text-[10px] text-red-600 font-bold">ত্রুটি হয়েছে (Error)</span>
                  </>
                )}
                {autoSaveStatus === 'idle' && (
                  <>
                    <div className="w-1.5 h-1.5 rounded-full bg-gray-300" />
                    <span className="text-[10px] text-gray-500 font-bold">অপরিবর্তিত (Idle)</span>
                  </>
                )}
              </div>
            )}
        </div>
        
        {isEditing ? (
            <div className="flex flex-col gap-3">
                <div className="flex flex-col gap-1">
                    <label className="text-[10px] text-gray-400 ml-1 font-bold">ইউজারনেম (রেফার লিংক এর জন্য) <span className="text-red-500">*</span></label>
                    <input 
                        value={formData.username || formData.ownReferralCode || ''} 
                        onChange={e => setFormData({...formData, username: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '')})} 
                        className="p-2.5 border border-gray-200 rounded-xl text-sm focus:ring-1 focus:ring-red-500 outline-none" 
                        placeholder="যেমন: rakib_123" 
                    />
                    <p className="text-[10px] text-emerald-600 font-bold ml-1">আপনি চাইলে আপনার ইউজারনেম পরিবর্তন করতে পারবেন (এভেলেবল থাকা সাপেক্ষে)।</p>
                </div>
                <div className="flex flex-col gap-1">
                    <label className="text-[10px] text-gray-400 ml-1 font-bold">পুরো নাম <span className="text-red-500">*</span></label>
                    <input value={formData.name || ''} onChange={e => setFormData({...formData, name: e.target.value})} className="p-2.5 border border-gray-200 rounded-xl text-sm focus:ring-1 focus:ring-red-500 outline-none" placeholder="পুরো নাম" />
                </div>
                <div className="flex flex-col gap-1">
                    <label className="text-[10px] text-gray-400 ml-1 font-bold">ফোন নম্বর <span className="text-red-500">*</span></label>
                    <input value={formData.phone || ''} onChange={e => setFormData({...formData, phone: e.target.value})} className="p-2.5 border border-gray-200 rounded-xl text-sm focus:ring-1 focus:ring-red-500 outline-none" placeholder="ফোন নম্বর" />
                </div>
                <div className="flex flex-col gap-1">
                    <label className="text-[10px] text-gray-400 ml-1 font-bold">ইমেইল অ্যাড্রেস</label>
                    <input value={formData.email || ''} onChange={e => setFormData({...formData, email: e.target.value})} className="p-2.5 border border-gray-200 rounded-xl text-sm focus:ring-1 focus:ring-red-500 outline-none" placeholder="ইমেইল অ্যাড্রেস" />
                </div>
                <div className="flex flex-col gap-1">
                    <label className="text-[10px] text-gray-400 ml-1 font-bold">ফেসবুক প্রোফাইল লিংক (ঐচ্ছিক)</label>
                    <input value={formData.facebookURL || ''} onChange={e => setFormData({...formData, facebookURL: e.target.value})} className="p-2.5 border border-gray-200 rounded-xl text-sm focus:ring-1 focus:ring-red-500 outline-none" placeholder="ফেসবুক প্রোফাইল লিংক" />
                </div>
                <div className="flex flex-col gap-1.5">
                    <label className="text-[10px] text-gray-400 ml-1 font-bold flex items-center gap-1">
                      <Building2 size={11} className="text-teal-600" />
                      স্বেচ্ছাসেবী সংগঠন (ঐচ্ছিক)
                    </label>
                    {approvedOrgs.length > 0 && (
                      <select
                        value={approvedOrgs.find(o => o.name === formData.organizationName)?.id || ''}
                        onChange={(e) => {
                          const selected = approvedOrgs.find(o => o.id === e.target.value);
                          if (selected) {
                            setFormData({
                              ...formData,
                              organizationId: selected.id,
                              organizationName: selected.name,
                            });
                          } else {
                            setFormData({
                              ...formData,
                              organizationId: '',
                              organizationName: '',
                            });
                          }
                        }}
                        className="p-2.5 border border-gray-200 rounded-xl text-sm bg-white focus:ring-1 focus:ring-teal-500 outline-none"
                      >
                        <option value="">তালিকা থেকে সংগঠন নির্বাচন করুন...</option>
                        {approvedOrgs.map((org) => (
                          <option key={org.id} value={org.id}>{org.name}</option>
                        ))}
                      </select>
                    )}
                    <input
                      maxLength={200}
                      value={formData.organizationName || ''}
                      onChange={e => {
                        const val = e.target.value;
                        const match = approvedOrgs.find(o => o.name === val.trim());
                        setFormData({
                          ...formData,
                          organizationName: val,
                          organizationId: match ? match.id : '',
                        });
                      }}
                      className="p-2.5 border border-gray-200 rounded-xl text-sm focus:ring-1 focus:ring-teal-500 outline-none"
                      placeholder="আপনার স্বেচ্ছাসেবী সংগঠনের নাম লিখুন"
                    />
                </div>
                
                <div className="flex flex-col gap-1">
                    <label className="text-[10px] text-gray-400 ml-1 font-bold">প্রোফাইল ছবি <span className="text-red-500">*</span></label>
                    <input 
                        value={formData.photoURL || ''} 
                        onChange={e => setFormData({...formData, photoURL: e.target.value})} 
                        className="p-2.5 border border-gray-200 rounded-xl text-sm focus:ring-1 focus:ring-red-500 outline-none" 
                        placeholder="প্রোফাইল ছবির লিংক" 
                    />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-1">
                        <div className="flex flex-col gap-1">
                            <label className="text-[10px] font-bold text-gray-400 ml-1 uppercase tracking-tighter">অথবা ছবি আপলোড করুন</label>
                            <input 
                                type="file" 
                                accept="image/*" 
                                onChange={async (e) => {
                                  const file = e.target.files?.[0];
                                  if (file) {
                                    const reader = new FileReader();
                                    reader.onloadend = async () => {
                                      try {
                                        const compressed = await compressImage(reader.result as string);
                                        setFormData({...formData, photoURL: compressed});
                                      } catch (err) {
                                        console.error('Profile photo compression failed', err);
                                        setFormData({...formData, photoURL: reader.result as string});
                                      }
                                    };
                                    reader.readAsDataURL(file);
                                  }
                                }} 
                                className="p-2 border border-gray-200 rounded-xl text-xs outline-none focus:ring-1 focus:ring-red-500 bg-gray-50"
                            />
                        </div>
                        {(() => {
                            const photoPreview = formData.photoURL?.trim();
                            return (
                                <div className="flex items-center gap-3 bg-red-50/40 p-2.5 rounded-xl border border-red-100/50">
                                    <div className="w-12 h-12 rounded-lg border border-red-200 p-0.5 bg-white overflow-hidden shrink-0 shadow-sm">
                                        {!!photoPreview ? (
                                            <img src={photoPreview} alt="Photo Preview" className="w-full h-full rounded-lg object-cover" referrerPolicy="no-referrer" />
                                        ) : (
                                            <div className="w-full h-full rounded-lg bg-red-50 flex items-center justify-center text-red-500 font-bold text-base">
                                                P
                                            </div>
                                        )}
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <p className="text-[11px] font-bold text-gray-700 leading-tight">ছবি প্রিভিউ</p>
                                        <p className="text-[9px] text-gray-500 truncate font-medium">
                                            {photoPreview ? 'সফল' : 'নেই'}
                                        </p>
                                    </div>
                                </div>
                            );
                        })()}
                    </div>
                </div>

                
                <div className="bg-gray-50 p-4 rounded-2xl border border-gray-100">
                    <label className="text-xs font-black text-gray-400 uppercase tracking-tighter mb-2 block">রক্তদানের ইতিহাস</label>
                    <div className="flex gap-2 mb-3">
                        <input 
                            type="date" 
                            value={historyInput} 
                            onChange={e => setHistoryInput(e.target.value)}
                            className="flex-1 p-2 border rounded-xl text-sm outline-none focus:ring-1 focus:ring-red-500"
                        />
                        <button 
                            type="button"
                            onClick={() => {
                                if(historyInput && !(formData.donationHistory || []).includes(historyInput)) {
                                    setFormData({...formData, donationHistory: [...(formData.donationHistory || []), historyInput].sort()});
                                    setHistoryInput('');
                                }
                            }}
                            className="bg-gray-900 text-white px-4 py-2 rounded-xl text-xs font-bold"
                        >
                            যোগ করুন
                        </button>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        {(formData.donationHistory || []).map((date, idx) => (
                            <div key={idx} className="bg-white border border-gray-200 px-3 py-1.5 rounded-full flex items-center gap-2 shadow-sm">
                                <span className="text-[11px] font-bold text-gray-700">{idx + 1}তম: {new Date(date).toLocaleDateString('bn-BD')}</span>
                                <button 
                                    type="button"
                                    onClick={() => setFormData({...formData, donationHistory: (formData.donationHistory || []).filter((_, i) => i !== idx)})}
                                    className="text-red-500 hover:bg-red-50 rounded-full p-0.5"
                                >
                                    <X size={12} />
                                </button>
                            </div>
                        ))}
                        {(!formData.donationHistory || formData.donationHistory.length === 0) && (
                            <p className="text-[10px] text-gray-400 italic">এখনো কোনো তারিখ যোগ করা হয়নি</p>
                        )}
                    </div>
                </div>

                <div className="flex flex-col gap-1">
                    <label className="text-[10px] text-gray-400 ml-1 font-bold uppercase tracking-widest">মোট কতবার রক্ত দিয়েছেন? <span className="text-red-500">*</span></label>
                    <input 
                        type="number" 
                        min="0"
                        value={formData.donationCount || 0} 
                        onChange={e => setFormData({...formData, donationCount: parseInt(e.target.value) || 0})} 
                        className="p-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:ring-1 focus:ring-red-500 outline-none font-black text-red-600" 
                        placeholder="সংখ্যা লিখুন (যেমনঃ ৪)" 
                    />
                </div>

                {/* Present Address Header & Inputs */}
                <div className="border-t pt-3 mt-2">
                    <p className="text-xs font-black text-red-600 uppercase tracking-wider mb-2">বর্তমান ঠিকানা</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-2">
                        <div className="flex flex-col gap-1">
                            <label className="text-[10px] text-gray-400 ml-1 font-bold">বিভাগ (ঐচ্ছিক)</label>
                            <CustomSelect 
                                label="বিভাগ"
                                value={formData.division || ''}
                                options={Object.keys(LOCATIONS)}
                                onChange={val => setFormData({...formData, division: val, district: '', upazila: '', union: '', area: ''})}
                                placeholder="বিভাগ"
                            />
                        </div>
                        <div className="flex flex-col gap-1">
                            <label className="text-[10px] text-gray-400 ml-1 font-bold">জেলা (ঐচ্ছিক)</label>
                            <CustomSelect 
                                label="জেলা"
                                value={formData.district || ''}
                                options={formData.division ? LOCATIONS[formData.division as keyof typeof LOCATIONS] : []}
                                onChange={val => setFormData({...formData, district: val, upazila: '', union: '', area: ''})}
                                placeholder="জেলা"
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-2">
                        <div className="flex flex-col gap-1">
                            <label className="text-[10px] text-gray-400 ml-1 font-bold">উপজেলা (ঐচ্ছিক)</label>
                            <CustomSelect 
                                label="উপজেলা"
                                value={formData.upazila || ''}
                                options={formData.district ? (UPAZILAS[formData.district] || []) : []}
                                onChange={val => setFormData({...formData, upazila: val, union: '', area: ''})}
                                placeholder="উপজেলা"
                            />
                        </div>
                        <div className="flex flex-col gap-1">
                            <label className="text-[10px] text-gray-400 ml-1 font-bold">ইউনিয়ন/এলাকা (ঐচ্ছিক)</label>
                            {formData.upazila && UNIONS[formData.upazila] ? (
                                <CustomSelect 
                                    label="ইউনিয়ন/এলাকা"
                                    value={formData.union || ''}
                                    options={UNIONS[formData.upazila]}
                                    onChange={val => setFormData({...formData, union: val, area: ''})}
                                    placeholder="ইউনিয়ন নির্বাচন করুন"
                                />
                            ) : (
                                <input 
                                    value={formData.union || ''} 
                                    onChange={e => setFormData({...formData, union: e.target.value})} 
                                    className="p-2.5 border rounded-xl text-sm outline-none focus:ring-1 focus:ring-red-500" 
                                    placeholder="ইউনিয়ন" 
                                />
                            )}
                        </div>
                    </div>

                    <div className="grid grid-cols-1 gap-2 mb-2">
                        <div className="flex flex-col gap-1">
                            <label className="text-[10px] text-gray-400 ml-1 font-bold">এলাকা/গ্রাম (ঐচ্ছিক)</label>
                            {formData.upazila === "মুক্তাগাছা" && formData.union && MUKTAGACHA_DATA[formData.union as keyof typeof MUKTAGACHA_DATA] ? (
                                <CustomSelect 
                                    label="এলাকা"
                                    value={formData.area || ''}
                                    options={MUKTAGACHA_DATA[formData.union as keyof typeof MUKTAGACHA_DATA]}
                                    onChange={val => setFormData({...formData, area: val})}
                                    placeholder="এলাকা"
                                />
                            ) : (
                                <input 
                                    value={formData.area || ''} 
                                    onChange={e => setFormData({...formData, area: e.target.value})} 
                                    className="p-2.5 border rounded-xl text-sm outline-none focus:ring-1 focus:ring-red-500" 
                                    placeholder="এলাকা/গ্রাম" 
                                />
                            )}
                        </div>
                    </div>
                </div>

                {/* Permanent Address Header & Inputs */}
                <div className="border-t pt-3 mt-2">
                    <div className="flex items-center justify-between mb-2">
                        <p className="text-xs font-black text-gray-700 uppercase tracking-wider">স্থায়ী ঠিকানা</p>
                        <button 
                            type="button"
                            onClick={() => setFormData({
                                ...formData, 
                                permDivision: formData.division, 
                                permDistrict: formData.district, 
                                permUpazila: formData.upazila, 
                                permUnion: formData.union, 
                                permArea: formData.area 
                            })}
                            className="text-[11px] font-bold text-red-600 bg-red-50 hover:bg-red-100 border border-red-200 px-2.5 py-1 rounded-lg"
                        >
                            বর্তমান ঠিকানার মতোই
                        </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-2">
                        <div className="flex flex-col gap-1">
                            <label className="text-[10px] text-gray-400 ml-1 font-bold">স্থায়ী বিভাগ (ঐচ্ছিক)</label>
                            <CustomSelect 
                                label="বিভাগ"
                                value={formData.permDivision || ''}
                                options={Object.keys(LOCATIONS)}
                                onChange={val => setFormData({...formData, permDivision: val, permDistrict: '', permUpazila: '', permUnion: '', permArea: ''})}
                                placeholder="বিভাগ"
                            />
                        </div>
                        <div className="flex flex-col gap-1">
                            <label className="text-[10px] text-gray-400 ml-1 font-bold">স্থায়ী জেলা (ঐচ্ছিক)</label>
                            <CustomSelect 
                                label="জেলা"
                                value={formData.permDistrict || ''}
                                options={formData.permDivision ? LOCATIONS[formData.permDivision as keyof typeof LOCATIONS] : []}
                                onChange={val => setFormData({...formData, permDistrict: val, permUpazila: '', permUnion: '', permArea: ''})}
                                placeholder="জেলা"
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-2">
                        <div className="flex flex-col gap-1">
                            <label className="text-[10px] text-gray-400 ml-1 font-bold">স্থায়ী উপজেলা (ঐচ্ছিক)</label>
                            <CustomSelect 
                                label="উপজেলা"
                                value={formData.permUpazila || ''}
                                options={formData.permDistrict ? (UPAZILAS[formData.permDistrict] || []) : []}
                                onChange={val => setFormData({...formData, permUpazila: val, permUnion: '', permArea: ''})}
                                placeholder="উপজেলা"
                            />
                        </div>
                        <div className="flex flex-col gap-1">
                            <label className="text-[10px] text-gray-400 ml-1 font-bold">স্থায়ী ইউনিয়ন/এলাকা (ঐচ্ছিক)</label>
                            {formData.permUpazila && UNIONS[formData.permUpazila] ? (
                                <CustomSelect 
                                    label="ইউনিয়ন/এলাকা"
                                    value={formData.permUnion || ''}
                                    options={UNIONS[formData.permUpazila]}
                                    onChange={val => setFormData({...formData, permUnion: val, permArea: ''})}
                                    placeholder="ইউনিয়ন নির্বাচন করুন"
                                />
                            ) : (
                                <input 
                                    value={formData.permUnion || ''} 
                                    onChange={e => setFormData({...formData, permUnion: e.target.value})} 
                                    className="p-2.5 border rounded-xl text-sm outline-none focus:ring-1 focus:ring-red-500" 
                                    placeholder="ইউনিয়ন" 
                                />
                            )}
                        </div>
                    </div>

                    <div className="grid grid-cols-1 gap-2">
                        <div className="flex flex-col gap-1">
                            <label className="text-[10px] text-gray-400 ml-1 font-bold">স্থায়ী এলাকা/গ্রাম (ঐচ্ছিক)</label>
                            {formData.permUpazila === "মুক্তাগাছা" && formData.permUnion && MUKTAGACHA_DATA[formData.permUnion as keyof typeof MUKTAGACHA_DATA] ? (
                                <CustomSelect 
                                    label="এলাকা"
                                    value={formData.permArea || ''}
                                    options={MUKTAGACHA_DATA[formData.permUnion as keyof typeof MUKTAGACHA_DATA]}
                                    onChange={val => setFormData({...formData, permArea: val})}
                                    placeholder="এলাকা"
                                />
                            ) : (
                                <input 
                                    value={formData.permArea || ''} 
                                    onChange={e => setFormData({...formData, permArea: e.target.value})} 
                                    className="p-2.5 border rounded-xl text-sm outline-none focus:ring-1 focus:ring-red-500" 
                                    placeholder="এলাকা/গ্রাম" 
                                />
                            )}
                        </div>
                    </div>
                </div>

                <div className="flex flex-col gap-1 mt-2">
                    <label className="text-[10px] text-gray-400 ml-1 font-bold">ম্যাপে লোকেশন (ঐচ্ছিক)</label>
                    <LocationPickerMap 
                        value={formData.location || null} 
                        onChange={(loc) => setFormData({...formData, location: loc ? { lat: loc.lat, lng: loc.lng } : null})} 
                    />
                </div>

                <div className="flex flex-col gap-1 mt-2">
                    <label className="text-[10px] text-gray-400 ml-1 font-bold">রক্তের গ্রুপ</label>
                    <CustomSelect 
                        label="রক্তের গ্রুপ নির্বাচন করুন"
                        value={formData.bloodGroup || 'O+'}
                        options={['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'Bombay Blood Group']}
                        onChange={val => setFormData({...formData, bloodGroup: val})}
                        placeholder="রক্তের গ্রুপ"
                    />
                </div>
                
                <div className="flex flex-col gap-1 mt-2">
                    <label className="text-[10px] text-gray-400 ml-1 font-bold">রেফারেল কোড (যদি থাকে)</label>
                    <input 
                        value={formData.referredBy || ''} 
                        onChange={e => setFormData({...formData, referredBy: e.target.value})} 
                        className="p-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:ring-1 focus:ring-red-500 outline-none" 
                        placeholder="যেমন: A1B2C3" 
                        disabled={!!profile?.referredBy}
                    />
                    {referralLink && (
                        <p className="text-[10px] text-emerald-600 font-bold ml-1 mt-1">আপনার নিজের রেফারেল লিংক: <span className="bg-emerald-50 px-1 py-0.5 rounded border border-emerald-100">{referralLink}</span></p>
                    )}
                </div>

                <div className="flex gap-2 mt-4 text-sm font-bold">
                    <button 
                        onClick={handleSave} 
                        disabled={loading}
                        className={`flex-1 ${loading ? 'bg-emerald-400' : 'bg-emerald-600'} text-white py-3 rounded-xl`}
                    >
                        {loading ? 'সেভ হচ্ছে...' : 'সেভ করুন'}
                    </button>
                    <button onClick={() => setIsEditing(false)} disabled={loading} className="bg-gray-100 text-gray-600 px-4 rounded-xl">বাতিল</button>
                </div>
            </div>
        ) : (
            <div className="flex flex-col gap-4 text-sm">
                <div>
                   <p className="text-gray-500 text-xs mb-1">পুরো নাম</p>
                   <p className="font-bold text-gray-900 text-base">{formData.name}</p>
                </div>
                <div>
                   <p className="text-gray-500 text-xs mb-1">ফোন নম্বর</p>
                   <p className="font-bold text-gray-900 text-base">
                     <a href={`tel:${formData.phone}`} className="hover:underline">{formData.phone}</a>
                   </p>
                </div>
                {formData.email && (
                  <div>
                    <p className="text-gray-500 text-xs mb-1">ইমেইল অ্যাড্রেস</p>
                    <p className="font-bold text-gray-900 text-base">
                      <a href={`mailto:${formData.email}`} className="hover:underline">{formData.email}</a>
                    </p>
                  </div>
                )}
                {formData.facebookURL && (
                  <div>
                    <p className="text-gray-500 text-xs mb-1">ফেসবুক প্রোফাইল</p>
                    <p className="font-bold text-blue-600 text-base break-all">{formData.facebookURL}</p>
                  </div>
                )}
                {formData.organizationName && formData.organizationName.trim() !== '' && (
                  <div>
                    <p className="text-gray-500 text-xs mb-1">স্বেচ্ছাসেবী সংগঠন</p>
                    <p className="font-bold text-teal-700 text-base flex items-center gap-1.5">
                      <Building2 size={16} className="shrink-0" />
                      <span>{formData.organizationName}</span>
                    </p>
                  </div>
                )}
                <div>
                   <p className="text-gray-500 text-xs mb-1">বর্তমান ঠিকানা</p>
                   <p className="font-bold text-gray-900 text-base">
                     {formData.area ? `${formData.area}, ` : ''}{formData.union ? `${formData.union}` : ''}
                     {(formData.upazila || formData.district || formData.division) && (
                       <span className="text-gray-500 font-medium">
                         {[formData.upazila, formData.district, formData.division].filter(Boolean).map(x => `, ${x}`).join('')}
                       </span>
                     )}
                   </p>
                </div>
                {(formData.permDivision || formData.permDistrict || formData.permUpazila || formData.permUnion || formData.permArea) && (
                  <div>
                     <p className="text-gray-500 text-xs mb-1">স্থায়ী ঠিকানা</p>
                     <p className="font-bold text-gray-900 text-base">
                       {formData.permArea ? `${formData.permArea}, ` : ''}{formData.permUnion ? `${formData.permUnion}` : ''}
                       {(formData.permUpazila || formData.permDistrict || formData.permDivision) && (
                         <span className="text-gray-500 font-medium">
                           {[formData.permUpazila, formData.permDistrict, formData.permDivision].filter(Boolean).map(x => `, ${x}`).join('')}
                         </span>
                       )}
                     </p>
                  </div>
                )}
                <div>
                   <p className="text-gray-500 text-xs mb-1">রক্তের গ্রুপ</p>
                   <p className="font-bold text-gray-900 text-base">{formData.bloodGroup}</p>
                </div>
                <div>
                   <p className="text-gray-500 text-xs mb-1">রক্তদানের ইতিহাস ({formData.donationHistory?.length || 0} বার)</p>
                   <div className="flex flex-wrap gap-2 mt-1">
                       {formData.donationHistory?.length > 0 ? formData.donationHistory.sort().map((date, i) => (
                           <span key={i} className="bg-gray-100 px-2 py-1 rounded text-xs font-bold text-gray-600 shadow-sm">
                               {new Date(date).toLocaleDateString('bn-BD')}
                           </span>
                       )) : <span className="text-gray-400 italic">কোনো ইতিহাস নেই</span>}
                   </div>
                </div>

                {/* Referral Leaderboard Section */}
                <div className="mt-4 p-5 rounded-3xl border border-red-100 bg-gradient-to-br from-red-50 to-white shadow-sm overflow-hidden relative">
                    <div className="flex items-center justify-between mb-4">
                        <h5 className="font-black text-gray-900 text-sm flex items-center gap-2">
                            <Trophy size={18} className="text-red-500" /> রেফারেল ও লিডারবোর্ড
                        </h5>
                        <div className="bg-white px-3 py-1 rounded-full border border-red-100 shadow-sm flex items-center gap-1">
                            <Users size={14} className="text-red-500" />
                            <span className="font-bold text-gray-800 text-xs">{profile?.referralCount || 0} রেফারেল</span>
                        </div>
                    </div>
                    
                    {referralLink ? (
                      <div className="flex flex-col gap-3">
                          <p className="text-[11px] text-gray-500 font-medium leading-relaxed">আপনার রেফারেল লিংক ব্যবহার করে বন্ধুদের রক্তদান অ্যাপে যুক্ত করুন।</p>
                          <div className="flex items-center gap-2 bg-white p-2 rounded-2xl border border-gray-200 shadow-inner">
                            <input 
                              type="text" 
                              readOnly 
                              value={referralLink}
                              className="bg-transparent border-none outline-none text-xs font-medium text-gray-600 w-full px-2"
                            />
                            <button 
                              onClick={handleCopy}
                              className="p-2 bg-red-50 text-red-600 rounded-xl hover:bg-red-100 transition-colors flex items-center justify-center shrink-0 relative"
                            >
                              {copied ? <CheckCircle2 size={16} /> : <Copy size={16} />}
                              {showCopyToast && (
                                <motion.div 
                                    initial={{ opacity: 0, scale: 0.8, y: -20 }}
                                    animate={{ opacity: 1, scale: 1, y: 0 }}
                                    exit={{ opacity: 0, scale: 0.8, y: -20 }}
                                    className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-gray-950/95 backdrop-blur-md text-white text-xs sm:text-sm font-black px-6 py-4 rounded-3xl whitespace-nowrap shadow-2xl flex items-center gap-2.5 z-[999] border border-gray-800"
                                >
                                    <CheckCircle2 size={16} className="text-emerald-400" /> লিংক কপি হয়েছে!
                                </motion.div>
                              )}
                            </button>
                          </div>
                          
                          <div className="flex gap-2">
                            <button 
                                onClick={handleShare}
                                className="flex-1 py-2.5 bg-red-600 text-white rounded-xl font-bold text-xs shadow-sm hover:bg-red-700 transition-colors flex items-center justify-center gap-2"
                            >
                                <Share2 size={14} /> শেয়ার করুন
                            </button>
                            <button
                                onClick={() => onViewChange('referrals')}
                                className="flex-1 py-2.5 bg-white text-red-600 border border-red-200 rounded-xl font-bold text-xs shadow-sm hover:bg-red-50 transition-colors flex items-center justify-center gap-2"
                            >
                                <Trophy size={14} /> লিডারবোর্ড দেখুন
                            </button>
                          </div>
                      </div>
                    ) : (
                      <div className="text-center py-4 bg-white rounded-2xl border border-gray-100">
                          <p className="text-xs font-bold text-gray-700">প্রোফাইল অসম্পূর্ণ</p>
                          <p className="text-[10px] text-gray-500 mt-1">রেফারেল কোড পেতে আগে প্রোফাইল সম্পূর্ণ করুন</p>
                      </div>
                    )}
                </div>

                <div className="mt-6 pt-6 border-t border-gray-100">
                    <h5 className="font-bold text-gray-800 mb-4 flex items-center gap-2">
                        <Droplet size={16} className="text-red-500" /> আমার রিকোয়েস্টসমূহ
                    </h5>
                    <div className="flex flex-col gap-3">
                        {bloodRequests.filter(r => r.requesterUid === user.uid).length > 0 ? (
                            bloodRequests.filter(r => r.requesterUid === user.uid).map(req => (
                                <BloodRequestCard 
                                    key={req.id} 
                                    req={req} 
                                    requesterName={profile?.name} 
                                    onEdit={onEditRequest}
                                    onDelete={onDeleteRequest}
                                    currentUserId={user.uid}
                                    currentUserBloodGroup={profile?.bloodGroup}
                                />
                            ))
                        ) : (
                            <p className="text-xs text-gray-400 italic text-center py-4 bg-gray-50 rounded-xl">আপনি এখনো কোনো রিকোয়েস্ট করেননি</p>
                        )}
                    </div>
                </div>
                {/* Verification Section */}
                <div className="mt-4 p-4 rounded-3xl border-2 border-red-50 bg-white shadow-sm overflow-hidden relative">
                    <div className="absolute top-0 right-0 p-3 opacity-10">
                        <ShieldCheck size={60} className="text-red-600" />
                    </div>
                    <h5 className="font-black text-gray-900 text-sm mb-1 uppercase tracking-tighter flex items-center gap-2">
                        <ShieldCheck size={16} className="text-red-600" /> ভেরিফাইড ব্যাজ
                    </h5>
                    
                    {profile?.isVerified ? (
                        <div className="flex flex-col gap-2">
                            <div className="bg-emerald-50 text-emerald-700 px-3 py-2 rounded-xl text-[10px] font-bold flex items-center gap-2 border border-emerald-100">
                                <CheckCircle2 size={14} /> আপনার প্রোফাইল সফলভাবে ভেরিফাইড
                            </div>
                            <p className="text-[10px] text-gray-400 font-medium">অভিনন্দন! আপনি এখন আমাদের প্ল্যাটফর্মের একজন স্বীকৃত রক্তদাতা।</p>
                        </div>
                    ) : profile?.verificationStatus === 'pending' ? (
                        <div className="flex flex-col gap-2">
                            <div className="bg-amber-50 text-amber-700 px-3 py-2 rounded-xl text-[10px] font-bold flex items-center gap-2 border border-amber-100 animate-pulse">
                                <History size={14} /> ভেরিফিকেশন রিকোয়েস্ট পেন্ডিং
                            </div>
                            <p className="text-[10px] text-gray-400 font-medium">এডমিন আপনার প্রোফাইল চেক করছেন। অনুগ্রহ করে অপেক্ষা করুন।</p>
                        </div>
                    ) : (profile?.donationCount || 0) >= 3 ? (
                        <div className="flex flex-col gap-3">
                            <p className="text-[10px] text-gray-500 font-medium leading-relaxed">
                                আপনি ৩ বা তার বেশি বার রক্ত দান করেছেন! আপনি এখন **লাল ভেরিফাইড ব্যাজ** এর জন্য রিকোয়েস্ট করতে পারেন।
                            </p>
                            <button 
                                onClick={async () => {
                                    if(loading) return;
                                    setLoading(true);
                                    try {
                                        await updateDoc(doc(db, 'donors', user.uid), {
                                            verificationStatus: 'pending'
                                        });
                                        await refreshData();
                                        alert('ভেরিফিকেশন রিকোয়েস্ট পাঠানো হয়েছে!');
                                    } catch(e) {
                                        console.error(e);
                                    } finally {
                                        setLoading(false);
                                    }
                                }}
                                disabled={loading}
                                className="w-full py-2.5 bg-red-600 text-white rounded-xl text-xs font-black shadow-lg shadow-red-100 hover:bg-red-700 transition-all active:scale-95"
                            >
                                ভেরিফাইড ব্যাজ রিকোয়েস্ট করুন
                            </button>
                        </div>
                    ) : (
                        <div className="flex flex-col gap-2">
                            <p className="text-[10px] text-gray-400 font-medium leading-relaxed">
                                ভেরিফাইড ব্যাজ পেতে আপনাকে কমপক্ষে ৩ বার রক্ত দান করতে হবে। বর্তমানে আপনার রক্তদানের সংখ্যা: <span className="text-red-600 font-black">{profile?.donationCount || 0}</span>
                            </p>
                            <div className="w-full bg-gray-100 h-1.5 rounded-full overflow-hidden mt-1">
                                <div 
                                    className="h-full bg-red-400 transition-all duration-1000" 
                                    style={{ width: `${Math.min(((profile?.donationCount || 0) / 3) * 100, 100)}%` }}
                                />
                            </div>
                        </div>
                    )}
                </div>

                {/* Backup & Recovery Section */}
                <div className="mt-4 p-5 rounded-3xl border border-gray-150 bg-white shadow-sm overflow-hidden relative">
                    <h5 className="font-black text-gray-900 text-sm mb-2 flex items-center gap-2">
                        <Download size={16} className="text-gray-600" /> প্রোফাইল ডেটা ব্যাকআপ ও রিকভারি
                    </h5>
                    <p className="text-[10px] text-gray-400 font-medium mb-4 leading-relaxed">
                        আপনার প্রোফাইলের গুরুত্বপূর্ণ তথ্য ব্যাকআপ নিয়ে রাখুন। মোবাইল পরিবর্তন করলে বা অ্যাপ নতুন করে ইনস্টল করলে ব্যাকআপ ফাইল থেকে তথ্য রিকভার করতে পারবেন।
                    </p>
                    
                    <div className="flex gap-2.5">
                        <button 
                            onClick={() => {
                                const backupData = {
                                    name: formData.name,
                                    phone: formData.phone,
                                    email: formData.email || '',
                                    bloodGroup: formData.bloodGroup || 'O+',
                                    division: formData.division || '',
                                    district: formData.district || '',
                                    upazila: formData.upazila || '',
                                    union: formData.union || '',
                                    area: formData.area || '',
                                    facebookURL: formData.facebookURL || '',
                                    organizationName: formData.organizationName || '',
                                    donationHistory: formData.donationHistory || [],
                                    photoURL: formData.photoURL || ''
                                };
                                const blob = new Blob([JSON.stringify(backupData, null, 2)], { type: 'application/json' });
                                const url = URL.createObjectURL(blob);
                                const link = document.createElement('a');
                                link.href = url;
                                link.download = `মুক্তাগাছা_ব্লাড_ব্যাংক_প্রোফাইল_ব্যাকআপ_${formData.name || 'রক্তদাতা'}.json`;
                                link.click();
                                URL.revokeObjectURL(url);
                            }}
                            className="flex-1 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl font-bold text-xs shadow-xs transition-colors flex items-center justify-center gap-1.5"
                        >
                            <Download size={14} /> ব্যাকআপ ডাউনলোড (JSON)
                        </button>
                        
                        <label className="flex-1 py-2.5 bg-red-50 hover:bg-red-100 text-red-600 border border-red-100 rounded-xl font-bold text-xs shadow-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer text-center">
                            <Upload size={14} /> রিকভার করুন (JSON)
                            <input 
                                type="file" 
                                accept=".json" 
                                className="hidden" 
                                onChange={(e) => {
                                    const file = e.target.files?.[0];
                                    if (file) {
                                        const reader = new FileReader();
                                        reader.onload = async (event) => {
                                            try {
                                                const imported = JSON.parse(event.target?.result as string);
                                                if (!imported.name || !imported.phone) {
                                                    alert('ভুল ফাইল! সঠিক ব্যাকআপ ফাইল নির্বাচন করুন। (নাম এবং ফোন নাম্বার অবশ্যই থাকতে হবে)');
                                                    return;
                                                }
                                                const mergedData = {
                                                    ...formData,
                                                    name: imported.name || formData.name,
                                                    phone: imported.phone || formData.phone,
                                                    email: imported.email || formData.email || '',
                                                    bloodGroup: imported.bloodGroup || formData.bloodGroup || 'O+',
                                                    division: imported.division || formData.division || '',
                                                    district: imported.district || formData.district || '',
                                                    upazila: imported.upazila || formData.upazila || '',
                                                    union: imported.union || formData.union || '',
                                                    area: imported.area || formData.area || '',
                                                    facebookURL: imported.facebookURL || formData.facebookURL || '',
                                                    organizationName: imported.organizationName || formData.organizationName || '',
                                                    donationHistory: imported.donationHistory || formData.donationHistory || [],
                                                    photoURL: imported.photoURL || formData.photoURL || ''
                                                };
                                                setFormData(mergedData);
                                                
                                                // Save to firebase
                                                if (user?.uid) {
                                                    setLoading(true);
                                                    await setDoc(doc(db, 'donors', user.uid), mergedData, { merge: true });
                                                    await refreshData();
                                                    alert('অভিনন্দন! আপনার প্রোফাইল ডেটা সফলভাবে রিকভার হয়েছে।');
                                                } else {
                                                    alert('প্রোফাইল রিকভার করা হয়েছে। সেভ করতে সেভ বাটনে চাপুন।');
                                                }
                                            } catch (err) {
                                                alert('ফাইলটি পড়া যায়নি। সঠিক JSON ফাইল দিন।');
                                                console.error(err);
                                            } finally {
                                                setLoading(false);
                                            }
                                        };
                                        reader.readAsText(file);
                                    }
                                }}
                            />
                        </label>
                    </div>
                </div>

                {!isEditing && (
                  <button 
                    onClick={() => setIsEditing(true)} 
                    className="mt-6 w-full py-3.5 bg-emerald-50 text-emerald-700 rounded-2xl font-black text-sm flex items-center justify-center gap-2 border border-emerald-100 transform active:scale-[0.98] transition-all shadow-sm shadow-emerald-100/50"
                  >
                    <Pencil size={16} /> প্রোফাইল এডিট করুন
                  </button>
                )}
            </div>
        )}
      </div>

      <footer className="mt-8 text-center pb-8">
      </footer>
    </div>
  );
}
