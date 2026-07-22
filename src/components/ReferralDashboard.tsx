import React, { useState } from 'react';
import { Share2, Users, Trophy, Copy, CheckCircle2, ChevronLeft, Medal, BadgeCheck } from 'lucide-react';
import { Donor } from '../types';

interface ReferralDashboardProps {
  user: any;
  profile: Donor | null;
  donors: Donor[];
  onBack: () => void;
}

export default function ReferralDashboard({ user, profile, donors, onBack }: ReferralDashboardProps) {
  const [copied, setCopied] = useState(false);

  const referralCode = profile?.username || profile?.ownReferralCode;
  const PREVIEW_URL = 'https://amarbloodbank.netlify.app';

  // Find numeric referral number for current profile (creation order)
  const getReferralNumber = (uid: string) => {
    const registered = donors
      .filter(d => d.uid)
      .sort((a, b) => {
        const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        return timeA - timeB;
      });
    const index = registered.findIndex(d => d.uid === uid);
    return index !== -1 ? (index + 1).toString() : '';
  };

  const referralNumber = profile?.uid ? getReferralNumber(profile.uid) : '';
  const referralLink = referralNumber ? `${PREVIEW_URL}/?ref=${referralNumber}` : '';
  const myReferrals = donors.filter(d => 
    d.referredBy === referralNumber || 
    d.referredBy === referralCode || 
    (profile?.username && d.referredBy === profile.username) || 
    (profile?.ownReferralCode && d.referredBy === profile.ownReferralCode)
  );
  
  const leaderboard = [...donors]
    .filter(d => (d.referralCount || 0) > 0)
    .sort((a, b) => (b.referralCount || 0) - (a.referralCount || 0))
    .slice(0, 10);

  const handleCopy = async () => {
    if (referralLink) {
      await navigator.clipboard.writeText(referralLink);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleShare = async () => {
    if (referralLink) {
      const shareMessage = `রক্তের প্রয়োজনে ও রক্তদানে সহযোগিতায় ঘুরে আসতে পারেন সম্পূর্ণ বাংলা ইন্টারফেসের ডিজিটাল প্ল্যাটফর্ম "আমার ব্লাড ব্যাংক"।\n\n${referralLink}`;
      if (navigator.share) {
        try {
          await navigator.share({
            title: 'আমার ব্লাড ব্যাংক',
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
        setTimeout(() => setCopied(false), 2000);
      }
    }
  };

  return (
    <div className="max-w-3xl mx-auto p-4 mb-20 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex items-center gap-3 mb-6">
        <button 
          onClick={onBack}
          className="p-2 hover:bg-red-50 text-gray-600 hover:text-red-600 rounded-full transition-colors"
        >
          <ChevronLeft size={24} />
        </button>
        <div>
          <h2 className="text-2xl font-black text-gray-900 tracking-tight">রেফারেল ড্যাশবোর্ড</h2>
          <p className="text-xs font-bold text-gray-500">বন্ধুদের আমন্ত্রণ জানান, জীবন বাঁচান</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
        {/* Referral Link Card */}
        <div className="bg-gradient-to-br from-red-500 to-red-600 p-6 rounded-3xl shadow-lg shadow-red-200 text-white relative overflow-hidden">
          <div className="absolute top-0 right-0 p-4 opacity-10">
            <Share2 size={80} />
          </div>
          <div className="relative z-10">
            <h3 className="text-lg font-black mb-1">আপনার রেফারেল লিংক</h3>
            <p className="text-red-100 text-xs mb-4">এই লিংকটি কপি করে আপনার বন্ধুদের সাথে শেয়ার করুন</p>
            
            {referralCode ? (
              <div className="flex items-center gap-2 bg-white/10 p-2 rounded-2xl backdrop-blur-sm border border-white/20">
                <input 
                  type="text" 
                  readOnly 
                  value={referralLink}
                  className="bg-transparent border-none outline-none text-sm font-medium text-white w-full px-2"
                />
                <button 
                  onClick={handleCopy}
                  className="p-2 bg-white text-red-600 rounded-xl hover:bg-red-50 transition-colors flex items-center justify-center shrink-0"
                >
                  {copied ? <CheckCircle2 size={18} /> : <Copy size={18} />}
                </button>
              </div>
            ) : (
              <div className="bg-white/10 p-4 rounded-2xl backdrop-blur-sm border border-white/20 text-center">
                <p className="text-sm font-bold">প্রোফাইল অসম্পূর্ণ</p>
                <p className="text-[10px] text-red-100 mt-1">রেফারেল কোড পেতে আপনার প্রোফাইল সম্পূর্ণ করুন</p>
              </div>
            )}
            
            {referralCode && (
              <button 
                onClick={handleShare}
                className="w-full mt-3 py-3 bg-white text-red-600 rounded-xl font-black text-sm shadow-sm hover:bg-red-50 transition-colors flex items-center justify-center gap-2"
              >
                <Share2 size={16} /> শেয়ার করুন
              </button>
            )}
          </div>
        </div>

        {/* Stats Card */}
        <div className="bg-white p-6 rounded-3xl shadow-sm border border-gray-100 flex flex-col justify-center items-center text-center">
          <div className="w-16 h-16 bg-red-50 rounded-full flex items-center justify-center mb-4">
            <Users size={32} className="text-red-500" />
          </div>
          <h3 className="text-gray-500 font-bold text-sm">আপনার সফল রেফারেল</h3>
          <p className="text-5xl font-black text-gray-900 mt-2">{profile?.referralCount || 0}</p>
          <p className="text-[10px] text-gray-400 mt-2 bg-gray-50 px-3 py-1 rounded-full border border-gray-100">
             {myReferrals.length} জন বন্ধু যুক্ত হয়েছেন
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Referred Friends List */}
        <div className="bg-white p-6 rounded-3xl shadow-sm border border-gray-100">
          <div className="flex items-center gap-3 mb-6 border-b border-gray-50 pb-4">
            <div className="p-2 bg-blue-50 rounded-xl">
              <Users size={20} className="text-blue-500" />
            </div>
            <div>
              <h3 className="font-black text-gray-900">আমন্ত্রিত বন্ধুরা</h3>
              <p className="text-[10px] text-gray-400 font-bold">যারা আপনার লিংকে যুক্ত হয়েছেন</p>
            </div>
          </div>

          <div className="flex flex-col gap-3">
            {myReferrals.length > 0 ? (
              myReferrals.map(friend => (
                <div key={friend.uid} className="flex items-center justify-between p-3 bg-gray-50 rounded-2xl border border-gray-100">
                  <div className="flex items-center gap-3">
                    <img 
                      src={friend.photoURL || 'https://via.placeholder.com/150'} 
                      alt={friend.name}
                      className="w-10 h-10 rounded-full object-cover border-2 border-white shadow-sm"
                    />
                    <div>
                      <p className="font-bold text-sm text-gray-900 flex items-center gap-1">{friend.name} {friend.isVerified && <BadgeCheck size={14} className="text-white fill-[#1877F2] shrink-0" />}</p>
                      <p className="text-[10px] text-gray-500 font-medium">{friend.bloodGroup} • {friend.district}</p>
                    </div>
                  </div>
                  {friend.isVerified && (
                    <div className="bg-red-50 p-1.5 rounded-full">
                      <CheckCircle2 size={14} className="text-red-500" />
                    </div>
                  )}
                </div>
              ))
            ) : (
              <div className="text-center py-8">
                <Users size={32} className="text-gray-200 mx-auto mb-2" />
                <p className="text-sm font-bold text-gray-400">এখনো কোনো বন্ধু যুক্ত হয়নি</p>
              </div>
            )}
          </div>
        </div>

        {/* Leaderboard */}
        <div className="bg-white p-6 rounded-3xl shadow-sm border border-amber-100 relative overflow-hidden">
          <div className="absolute top-0 right-0 p-4 opacity-5">
            <Trophy size={100} className="text-amber-500" />
          </div>
          
          <div className="flex items-center gap-3 mb-6 border-b border-amber-50 pb-4 relative z-10">
            <div className="p-2 bg-amber-50 rounded-xl border border-amber-100">
              <Trophy size={20} className="text-amber-500" />
            </div>
            <div>
              <h3 className="font-black text-gray-900">টপ রেফারার লিডারবোর্ড</h3>
              <p className="text-[10px] text-amber-600 font-bold tracking-widest uppercase">সবচেয়ে বেশি আমন্ত্রণকারী</p>
            </div>
          </div>

          <div className="flex flex-col gap-3 relative z-10">
            {leaderboard.length > 0 ? (
              leaderboard.map((leader, index) => (
                <div key={leader.uid} className={`flex items-center justify-between p-3 rounded-2xl border ${
                  index === 0 ? 'bg-gradient-to-r from-amber-50 to-transparent border-amber-200 shadow-sm' : 
                  index === 1 ? 'bg-gradient-to-r from-gray-50 to-transparent border-gray-200' :
                  index === 2 ? 'bg-gradient-to-r from-orange-50 to-transparent border-orange-200' :
                  'bg-white border-gray-50'
                }`}>
                  <div className="flex items-center gap-3">
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center font-black text-sm shadow-inner border-2 border-white ${
                      index === 0 ? 'bg-amber-400 text-white' : 
                      index === 1 ? 'bg-gray-300 text-white' :
                      index === 2 ? 'bg-orange-400 text-white' :
                      'bg-gray-100 text-gray-500'
                    }`}>
                      {index === 0 ? <Medal size={16} /> : index === 1 ? <Medal size={16} /> : index === 2 ? <Medal size={16} /> : `#${index + 1}`}
                    </div>
                    <div className="flex items-center gap-2">
                      <img 
                        src={leader.photoURL || 'https://via.placeholder.com/150'} 
                        alt={leader.name}
                        className="w-8 h-8 rounded-full object-cover border border-gray-200"
                      />
                      <p className={`font-bold text-sm ${index < 3 ? 'text-gray-900' : 'text-gray-700'}`}>
                        {leader.name}
                      </p>
                    </div>
                  </div>
                  <div className={`px-3 py-1 rounded-full text-xs font-black shadow-sm ${
                    index === 0 ? 'bg-amber-100 text-amber-700 border border-amber-200' :
                    'bg-gray-50 text-gray-600 border border-gray-100'
                  }`}>
                    {leader.referralCount || 0} জন
                  </div>
                </div>
              ))
            ) : (
              <div className="text-center py-8">
                <p className="text-sm font-bold text-gray-400">লিডারবোর্ডে কেউ নেই</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
