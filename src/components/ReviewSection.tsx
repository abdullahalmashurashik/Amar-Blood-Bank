import React, { useState, useEffect } from 'react';
import { collection, addDoc, onSnapshot, query, orderBy, serverTimestamp, doc, updateDoc, increment, getDoc, deleteDoc } from 'firebase/firestore';
import { db, OperationType, handleFirestoreError } from '@/src/lib/firebase';
import { Review, Donor } from '@/src/types';
import { Star, Send, User as UserIcon, Trash2, ShieldAlert } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface ReviewSectionProps {
  donorUid: string;
  currentUser: any;
  isAdmin?: boolean;
}

const ReviewSection: React.FC<ReviewSectionProps> = ({ donorUid, currentUser, isAdmin }) => {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [loading, setLoading] = useState(false);
  const [hoverRating, setHoverRating] = useState(0);
  const [aiSummary, setAiSummary] = useState('');
  const [loadingSummary, setLoadingSummary] = useState(false);

  useEffect(() => {
    const reviewsRef = collection(db, 'donors', donorUid, 'reviews');
    const q = query(reviewsRef, orderBy('createdAt', 'desc'));
    
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const fetchedReviews = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Review[];
      setReviews(fetchedReviews);
    });

    return () => unsubscribe();
  }, [donorUid]);

  // Fetch AI Summary when reviews change
  useEffect(() => {
    const fetchAiSummary = async () => {
      if (reviews.length === 0) {
        setAiSummary('');
        return;
      }
      setLoadingSummary(true);
      try {
        const response = await fetch('/api/gemini/summarize-reviews', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ reviews }),
        });
        if (!response.ok) throw new Error('Failed to fetch summary');
        const data = await response.json();
        setAiSummary(data.summary);
      } catch (error) {
        setAiSummary("এই মুহূর্তে এআই সামারি তৈরি করা যাচ্ছে না।");
      } finally {
        setLoadingSummary(false);
      }
    };

    fetchAiSummary();
  }, [reviews.length]);

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return alert('রিভিউ দিতে লগইন করুন');
    if (donorUid === currentUser.uid) return alert('নিজের প্রোফাইলে রিভিউ দেওয়া সম্ভব নয়');
    if (!comment.trim()) return alert('একটি মন্তব্য লিখুন');

    setLoading(true);
    const reviewPath = `donors/${donorUid}/reviews`;
    try {
      const reviewData = {
        donorUid,
        reviewerUid: currentUser.uid,
        reviewerName: currentUser.displayName || 'Anonymous',
        reviewerPhotoURL: currentUser.photoURL || null,
        rating,
        comment: comment.trim(),
        createdAt: serverTimestamp()
      };

      // Add review to subcollection
      await addDoc(collection(db, 'donors', donorUid, 'reviews'), reviewData);

      // Update donor average rating
      const donorRef = doc(db, 'donors', donorUid);
      const donorSnap = await getDoc(donorRef);
      if (donorSnap.exists()) {
        const donorData = donorSnap.data() as Donor;
        const currentTotal = donorData.totalReviews || 0;
        const currentAvg = donorData.averageRating || 0;
        
        const newTotal = currentTotal + 1;
        const newAvg = ((currentAvg * currentTotal) + rating) / newTotal;

        await updateDoc(donorRef, {
          averageRating: Number(newAvg.toFixed(1)),
          totalReviews: newTotal
        });
      }

      setComment('');
      setRating(5);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, reviewPath);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteReview = async (reviewId: string, reviewRating: number) => {
    if (!window.confirm('আপনি কি নিশ্চিত যে এই রিভিউটি ডিলিট করতে চান?')) return;

    const reviewPath = `donors/${donorUid}/reviews/${reviewId}`;
    try {
      // Delete from subcollection
      await deleteDoc(doc(db, 'donors', donorUid, 'reviews', reviewId));

      // Update donor average rating
      const donorRef = doc(db, 'donors', donorUid);
      const donorSnap = await getDoc(donorRef);
      if (donorSnap.exists()) {
        const donorData = donorSnap.data() as Donor;
        const currentTotal = donorData.totalReviews || 0;
        const currentAvg = donorData.averageRating || 0;
        
        const newTotal = Math.max(0, currentTotal - 1);
        let newAvg = 0;
        if (newTotal > 0) {
          newAvg = ((currentAvg * currentTotal) - reviewRating) / newTotal;
        }

        await updateDoc(donorRef, {
          averageRating: Number(Math.max(0, newAvg).toFixed(1)),
          totalReviews: newTotal
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, reviewPath);
    }
  };

  const averageRating = reviews.length > 0 
    ? (reviews.reduce((acc, r) => acc + r.rating, 0) / reviews.length).toFixed(1)
    : 0;

  const formatDate = (timestamp: any) => {
    if (!timestamp) return 'অজানা সময়';
    try {
      const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
      return date.toLocaleDateString('bn-BD', { 
        day: '2-digit', 
        month: 'long', 
        year: 'numeric' 
      });
    } catch (e) {
      return 'অজানা সময়';
    }
  };

  return (
    <div className="mt-8 space-y-6">
      {/* Header & Summary */}
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between px-1">
          <h3 className="text-lg font-black text-gray-900 flex items-center gap-2">
            রিভিউ এবং রেটিং ({reviews.length})
          </h3>
        </div>

        {/* Design Refresh: Rating Summary Card */}
        <div className="bg-white p-6 rounded-[32px] border-2 border-red-50 shadow-xl shadow-red-50/50 flex flex-col items-center text-center gap-4 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-24 h-24 bg-red-50/30 rounded-full blur-2xl -mr-8 -mt-8"></div>
          
          <div className="flex flex-col items-center gap-1.5 relative z-10">
            <div className="flex items-center gap-0.5 text-amber-500">
              {[...Array(5)].map((_, i) => (
                <Star key={i} size={22} className={Number(averageRating) >= i + 1 ? 'fill-current' : 'text-gray-100'} />
              ))}
            </div>
            <div className="flex items-baseline gap-1">
              <span className="text-4xl font-black text-gray-900">{averageRating || '0.0'}</span>
              <span className="text-xs font-black text-gray-400 uppercase tracking-widest">/ 5.0</span>
            </div>
          </div>
        </div>
        
        <div className="px-2">
          <p className="text-[12px] font-bold text-gray-400 leading-relaxed italic text-center">
            রক্তদাতা সম্পর্কে যথেষ্ট রিভিউ জমা হলে সার্বিক রিভিউ তৈরি হবে। আপনিও নিচে রিভিউ অপশন থেকে একটি রিভিউ দিন👇
          </p>
        </div>
      </div>

      {/* Review Form */}
      {currentUser && donorUid !== currentUser.uid && (
        <div className="bg-gray-50 p-4 rounded-3xl border border-gray-100">
          <p className="text-xs font-black text-gray-400 uppercase tracking-widest mb-3">আপনার অভিজ্ঞতা শেয়ার করুন</p>
          <form onSubmit={handleSubmitReview} className="space-y-4">
            <div className="flex items-center gap-2">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRating(star)}
                  onMouseEnter={() => setHoverRating(star)}
                  onMouseLeave={() => setHoverRating(0)}
                  className="transition-transform hover:scale-110 active:scale-95"
                >
                  <Star 
                    size={24} 
                    className={`${(hoverRating || rating) >= star ? 'text-amber-500 fill-current' : 'text-gray-300'} transition-colors`} 
                  />
                </button>
              ))}
            </div>
            <div className="relative">
              <textarea
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="দাতা সম্পর্কে আপনার মূল্যবান মতামত লিখুন..."
                className="w-full bg-white border border-gray-200 rounded-2xl p-4 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-red-100 transition-all resize-none h-24"
              />
              <button
                type="submit"
                disabled={loading || !comment.trim()}
                className="absolute bottom-3 right-3 bg-red-600 text-white p-2 rounded-xl shadow-lg shadow-red-100 disabled:opacity-50 disabled:shadow-none transition-all active:scale-90"
              >
                <Send size={18} />
              </button>
            </div>
          </form>
        </div>
      )}

      {currentUser && donorUid === currentUser.uid && (
        <div className="bg-amber-50 p-4 rounded-3xl border border-amber-100 flex items-center gap-3">
           <ShieldAlert size={20} className="text-amber-600 shrink-0" />
           <p className="text-xs font-bold text-amber-800">আপনি নিজের প্রোফাইলে রিভিউ দিতে পারবেন না।</p>
        </div>
      )}

      {/* Reviews List */}
      <div className="space-y-4">
        {reviews.length === 0 ? (
          <div className="text-center py-10 text-gray-400">
             <p className="text-sm font-bold">এখনো কোনো রিভিউ নেই</p>
          </div>
        ) : (
          reviews.map((review) => (
            <motion.div 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              key={review.id} 
              className="bg-white p-4 rounded-3xl border border-gray-50 shadow-sm"
            >
              <div className="flex items-center gap-3 mb-3">
                <div className="w-10 h-10 rounded-full bg-gray-100 flex items-center justify-center overflow-hidden border-2 border-white shadow-sm">
                  {!!review.reviewerPhotoURL ? (
                    <img src={review.reviewerPhotoURL} alt={review.reviewerName} className="w-full h-full object-cover" />
                  ) : (
                    <UserIcon size={20} className="text-gray-400" />
                  )}
                </div>
                <div className="flex-1">
                  <div className="flex items-center justify-between">
                    <p className="font-bold text-gray-900 text-sm leading-none">{review.reviewerName}</p>
                    <div className="flex items-center gap-3">
                      <div className="flex items-center gap-0.5 text-amber-500">
                        {[...Array(review.rating)].map((_, i) => (
                          <Star key={i} size={10} className="fill-current" />
                        ))}
                      </div>
                      {(isAdmin || (currentUser && currentUser.uid === review.reviewerUid)) && (
                        <button 
                          onClick={() => handleDeleteReview(review.id, review.rating)}
                          className="text-red-400 hover:text-red-600 transition-colors"
                        >
                          <Trash2 size={12} />
                        </button>
                      )}
                    </div>
                  </div>
                  <p className="text-[10px] font-bold text-gray-400 mt-1">
                    {formatDate(review.createdAt)}
                  </p>
                </div>
              </div>
              <p className="text-sm font-medium text-gray-700 leading-relaxed px-1">
                {review.comment}
              </p>
            </motion.div>
          ))
        )}
      </div>
    </div>
  );
};

export default ReviewSection;
