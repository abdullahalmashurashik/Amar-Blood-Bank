import React, { useState, useEffect, useRef } from 'react';
import { collection, doc, setDoc, addDoc, onSnapshot, query, orderBy, where, getDoc, limit } from 'firebase/firestore';
import { db, OperationType, handleFirestoreError } from '../lib/firebase';
import { MessageCircle, Send, ArrowLeft, Check, CornerUpLeft, Copy, X, CheckCircle2, Search, UserPlus } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Donor } from '../types';
import { isUserOnline } from '../utils/profile';

interface ChatMessage {
  id?: string;
  senderUid: string;
  senderName: string;
  text: string;
  createdAt: string;
  replyTo?: {
    id: string;
    text: string;
    senderName: string;
  };
}

interface ChatRoom {
  id: string;
  participants: string[];
  lastMessage: string;
  lastMessageAt: string;
  lastMessageSender: string;
  unreadBy?: string[];
  otherParticipant?: Donor;
}

interface ChatInterfaceProps {
  currentUser: any;
  currentProfile: Donor | null;
  onClose: () => void;
  initialOtherUid?: string | null;
  donors?: Donor[];
}

export const ChatInterface: React.FC<ChatInterfaceProps> = ({
  currentUser,
  currentProfile,
  onClose,
  initialOtherUid,
  donors = []
}) => {
  const [chats, setChats] = useState<ChatRoom[]>([]);
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [showNewChatList, setShowNewChatList] = useState(false);
  const [donorsMap, setDonorsMap] = useState<{ [uid: string]: Donor }>({});
  const [loadingChats, setLoadingChats] = useState(true);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const subscribedUidsRef = useRef<Map<string, () => void>>(new Map());

  // Threaded reply states
  const [replyToMessage, setReplyToMessage] = useState<ChatMessage | null>(null);
  const [activeMenuMessage, setActiveMenuMessage] = useState<ChatMessage | null>(null);
  const [menuPosition, setMenuPosition] = useState<{ x: number; y: number } | null>(null);
  const [copiedMessageId, setCopiedMessageId] = useState<string | null>(null);

  const longPressTimeout = useRef<any>(null);

  const handleTouchStart = (msg: ChatMessage, e: React.TouchEvent) => {
    const touch = e.touches[0];
    const x = touch.clientX;
    const y = touch.clientY;
    
    longPressTimeout.current = setTimeout(() => {
      setActiveMenuMessage(msg);
      setMenuPosition({ x, y: Math.min(y, window.innerHeight - 180) });
      if (navigator.vibrate) {
        navigator.vibrate(40);
      }
    }, 600);
  };

  const handleTouchEnd = () => {
    if (longPressTimeout.current) {
      clearTimeout(longPressTimeout.current);
    }
  };

  const handleMouseDown = (msg: ChatMessage, e: React.MouseEvent) => {
    if (e.button !== 0) return;
    const x = e.clientX;
    const y = e.clientY;
    
    longPressTimeout.current = setTimeout(() => {
      setActiveMenuMessage(msg);
      setMenuPosition({ x, y: Math.min(y, window.innerHeight - 180) });
    }, 600);
  };

  const handleMouseUp = () => {
    if (longPressTimeout.current) {
      clearTimeout(longPressTimeout.current);
    }
  };

  const handleContextMenu = (msg: ChatMessage, e: React.MouseEvent) => {
    e.preventDefault();
    const x = e.clientX;
    const y = e.clientY;
    setActiveMenuMessage(msg);
    setMenuPosition({ x, y: Math.min(y, window.innerHeight - 180) });
  };

  // Mark chat as read when it becomes active
  useEffect(() => {
    if (!activeChatId || !currentUser?.uid) return;

    const chat = chats.find(c => c.id === activeChatId);
    if (chat && chat.unreadBy?.includes(currentUser.uid)) {
      const chatRef = doc(db, 'chats', activeChatId);
      const newUnreadBy = chat.unreadBy.filter(uid => uid !== currentUser.uid);
      setDoc(chatRef, { unreadBy: newUnreadBy }, { merge: true }).catch(err => {
        console.error("Error marking chat as read:", err);
      });
    }
  }, [activeChatId, chats, currentUser?.uid]);

  // Load only the specific donors needed for active chat conversations
  useEffect(() => {
    if (!currentUser?.uid) return;

    // Collect all unique participant UIDs from chats and initialOtherUid
    const uidsToLoad = new Set<string>();
    chats.forEach(chat => {
      chat.participants.forEach(p => {
        if (p !== currentUser.uid) {
          uidsToLoad.add(p);
        }
      });
    });
    if (initialOtherUid) {
      uidsToLoad.add(initialOtherUid);
    }

    uidsToLoad.forEach(uid => {
      if (subscribedUidsRef.current.has(uid)) return;

      const unsub = onSnapshot(doc(db, 'donors', uid), (docSnap) => {
        if (docSnap.exists()) {
          setDonorsMap(prev => ({
            ...prev,
            [uid]: docSnap.data() as Donor
          }));
        }
      }, (error) => {
        console.error(`Error loading donor profile for ${uid}:`, error);
        subscribedUidsRef.current.delete(uid);
      });
      subscribedUidsRef.current.set(uid, unsub);
    });
  }, [chats, initialOtherUid, currentUser?.uid]);

  useEffect(() => {
    const subs = subscribedUidsRef.current;
    return () => {
      subs.forEach(unsub => unsub());
      subs.clear();
    };
  }, []);

  // Set up active chats list in real-time (bounded query)
  useEffect(() => {
    if (!currentUser?.uid) return;

    const q = query(
      collection(db, 'chats'),
      where('participants', 'array-contains', currentUser.uid),
      limit(50)
    );

    const unsubChats = onSnapshot(q, (snapshot) => {
      const fetchedChats = snapshot.docs.map(docSnap => {
        const data = docSnap.data() as any;
        return {
          id: docSnap.id,
          participants: data.participants || [],
          lastMessage: data.lastMessage || '',
          lastMessageAt: data.lastMessageAt || '',
          lastMessageSender: data.lastMessageSender || '',
          unreadBy: data.unreadBy || []
        } as ChatRoom;
      });

      // Sort chats by lastMessageAt descending
      fetchedChats.sort((a, b) => new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime());

      setChats(fetchedChats);
      setLoadingChats(false);
    }, (error) => handleFirestoreError(error, OperationType.LIST, 'chats'));

    return () => unsubChats();
  }, [currentUser?.uid]);

  const startDirectChat = async (targetUid: string) => {
    if (!currentUser?.uid || !targetUid || targetUid === currentUser.uid) return;
    try {
      const chatId = [currentUser.uid, targetUid].sort().join('_');
      const chatRef = doc(db, 'chats', chatId);
      const chatSnap = await getDoc(chatRef);

      if (!chatSnap.exists()) {
        const newChat = {
          participants: [currentUser.uid, targetUid],
          lastMessage: 'কথোপকথন শুরু হয়েছে।',
          lastMessageAt: new Date().toISOString(),
          lastMessageSender: currentUser.uid,
          unreadBy: []
        };
        await setDoc(chatRef, newChat);
      }
      setActiveChatId(chatId);
      setShowNewChatList(false);
      setSearchQuery('');
    } catch (error) {
      console.error('Error starting chat:', error);
    }
  };

  // Handle direct navigation to a chat when opening profile or starting a chat
  useEffect(() => {
    if (!currentUser?.uid || !initialOtherUid) return;
    startDirectChat(initialOtherUid);
  }, [currentUser?.uid, initialOtherUid]);

  // Load messages for the active chat in real-time (bounded query)
  useEffect(() => {
    if (!activeChatId) {
      setMessages([]);
      return;
    }

    const q = query(
      collection(db, 'chats', activeChatId, 'messages'),
      orderBy('createdAt', 'asc'),
      limit(100)
    );

    const unsubMessages = onSnapshot(q, (snapshot) => {
      const fetchedMessages = snapshot.docs.map(docSnap => ({
        id: docSnap.id,
        ...docSnap.data()
      } as ChatMessage));
      setMessages(fetchedMessages);
    }, (error) => handleFirestoreError(error, OperationType.LIST, `chats/${activeChatId}/messages`));

    return () => unsubMessages();
  }, [activeChatId]);

  // Auto scroll to latest message
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim() || !activeChatId || !currentUser?.uid) return;

    const currentChat = chats.find(c => c.id === activeChatId);
    if (!currentChat) return;

    const textToSend = inputText.trim();
    setInputText('');

    // Capture reply message and reset state
    const currentReply = replyToMessage;
    setReplyToMessage(null);

    try {
      const msgData: ChatMessage = {
        senderUid: currentUser.uid,
        senderName: currentProfile?.name || currentUser.displayName || 'ব্যবহারকারী',
        text: textToSend,
        createdAt: new Date().toISOString(),
        ...(currentReply ? {
          replyTo: {
            id: currentReply.id || '',
            text: currentReply.text,
            senderName: currentReply.senderName
          }
        } : {})
      };

      // Add message to subcollection
      await addDoc(collection(db, 'chats', activeChatId, 'messages'), msgData);

      // Update parent chat room last message and unreadBy
      const otherUid = currentChat.participants.find(p => p !== currentUser.uid);
      const chatRef = doc(db, 'chats', activeChatId);
      await setDoc(chatRef, {
        lastMessage: textToSend,
        lastMessageAt: new Date().toISOString(),
        lastMessageSender: currentUser.uid,
        unreadBy: otherUid ? [otherUid] : []
      }, { merge: true });

    } catch (err) {
      console.error("Error sending message:", err);
    }
  };

  const activeChat = chats.find(c => c.id === activeChatId);
  const otherParticipantUid = activeChat?.participants.find(p => p !== currentUser?.uid);
  const fallbackDonor = otherParticipantUid ? donors.find(d => d.uid === otherParticipantUid) : undefined;
  const otherParticipant = (otherParticipantUid ? donorsMap[otherParticipantUid] : undefined) || fallbackDonor;

  const trimmedQuery = searchQuery.trim().toLowerCase();
  const filteredChats = trimmedQuery
    ? chats.filter(chat => {
        const otherUid = chat.participants.find(p => p !== currentUser?.uid);
        const otherDonor = (otherUid ? donorsMap[otherUid] : undefined) || donors.find(d => d.uid === otherUid);
        const name = (otherDonor?.name || '').toLowerCase();
        const bg = (otherDonor?.bloodGroup || '').toLowerCase();
        return name.includes(trimmedQuery) || bg.includes(trimmedQuery) || (chat.lastMessage || '').toLowerCase().includes(trimmedQuery);
      })
    : chats;

  const availableMembers = donors
    .filter(d => d.uid && d.uid !== currentUser?.uid && d.name)
    .filter(d => {
      if (!trimmedQuery) return true;
      return (
        (d.name || '').toLowerCase().includes(trimmedQuery) ||
        (d.bloodGroup || '').toLowerCase().includes(trimmedQuery) ||
        (d.area || '').toLowerCase().includes(trimmedQuery) ||
        (d.upazila || '').toLowerCase().includes(trimmedQuery)
      );
    })
    .sort((a, b) => Number(isUserOnline(b, currentUser?.uid)) - Number(isUserOnline(a, currentUser?.uid)))
    .slice(0, 25);

  const stripMembers = donors
    .filter(d => d.uid && d.uid !== currentUser?.uid && d.name)
    .sort((a, b) => Number(isUserOnline(b, currentUser?.uid)) - Number(isUserOnline(a, currentUser?.uid)))
    .slice(0, 15);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[110] bg-gray-50 flex flex-col md:flex-row h-screen"
    >
      {/* Sidebar: Chats List */}
      <div className={`w-full md:w-80 bg-white border-r border-gray-100 flex flex-col h-full shrink-0 ${activeChatId ? 'hidden md:flex' : 'flex'}`}>
        <div className="p-4 border-b border-gray-50 flex items-center justify-between bg-red-600 text-white">
          <div className="flex items-center gap-2">
            <MessageCircle size={22} className="fill-white/10" />
            <h2 className="text-lg font-black tracking-tight">মেসেজ</h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowNewChatList(prev => !prev)}
              className="px-2.5 py-1.5 bg-white/15 hover:bg-white/25 rounded-xl text-xs font-bold transition-all flex items-center gap-1"
              title="নতুন চ্যাট শুরু করুন"
            >
              <UserPlus size={14} />
              <span>{showNewChatList ? 'চ্যাট তালিকা' : 'নতুন চ্যাট'}</span>
            </button>
            <button
              onClick={onClose}
              className="px-2.5 py-1.5 bg-white/10 hover:bg-white/20 rounded-xl text-xs font-bold transition-all"
            >
              বন্ধ
            </button>
          </div>
        </div>

        {/* Search Input */}
        <div className="p-3 border-b border-gray-100 bg-white">
          <div className="relative">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="নাম বা রক্তের গ্রুপ দিয়ে খুঁজুন..."
              className="w-full pl-9 pr-3 py-2 bg-gray-100 rounded-2xl text-xs font-bold text-gray-800 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-red-100 focus:bg-white transition-all"
            />
          </div>
        </div>

        {/* Active / Online Users Strip (Messenger Lite style) */}
        {!trimmedQuery && !showNewChatList && (
          <div className="px-3 py-2.5 border-b border-gray-100 bg-white overflow-x-auto no-scrollbar shrink-0">
            <div className="flex items-start gap-3">
              {/* Current User */}
              <div className="flex flex-col items-center gap-1 shrink-0 w-14">
                <div className="relative">
                  <div className="w-12 h-12 rounded-full overflow-hidden bg-red-50 border border-gray-100 flex items-center justify-center">
                    {currentProfile?.photoURL || currentUser?.photoURL ? (
                      <img
                        src={currentProfile?.photoURL || currentUser?.photoURL}
                        alt="আপনি"
                        className="w-full h-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <span className="text-red-500 font-black text-base">
                        {(currentProfile?.name || currentUser?.displayName || 'আ').charAt(0)}
                      </span>
                    )}
                  </div>
                  <span
                    title="অনলাইনে আছেন"
                    className="absolute bottom-0 right-0 w-3.5 h-3.5 rounded-full bg-[#31A24C] border-2 border-white"
                  />
                </div>
                <span className="text-[11px] font-bold text-gray-700 truncate w-full text-center">আপনি</span>
              </div>

              {stripMembers.map(member => {
                const online = isUserOnline(member, currentUser?.uid);
                const firstName = (member.name || 'রক্তদাতা').trim().split(/\s+/)[0];
                return (
                  <button
                    key={member.uid}
                    type="button"
                    onClick={() => startDirectChat(member.uid)}
                    className="flex flex-col items-center gap-1 shrink-0 w-14 active:scale-95 transition-transform"
                  >
                    <div className="relative">
                      <div className="w-12 h-12 rounded-full overflow-hidden bg-red-50 border border-gray-100 flex items-center justify-center">
                        {member.photoURL ? (
                          <img
                            src={member.photoURL}
                            alt={member.name}
                            loading="lazy"
                            decoding="async"
                            className="w-full h-full object-cover"
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <span className="text-red-500 font-black text-base">{firstName.charAt(0)}</span>
                        )}
                      </div>
                      {online && (
                        <span
                          title="অনলাইনে আছেন"
                          className="absolute bottom-0 right-0 w-3.5 h-3.5 rounded-full bg-[#31A24C] border-2 border-white"
                        />
                      )}
                    </div>
                    <span className="text-[11px] font-bold text-gray-700 truncate w-full text-center">{firstName}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-3 space-y-2">
          {showNewChatList || trimmedQuery ? (
            <>
              <p className="text-[10px] font-black text-gray-400 uppercase tracking-wider px-1">
                সকল সদস্য ({availableMembers.length})
              </p>
              {availableMembers.length === 0 ? (
                <p className="text-xs font-bold text-gray-400 text-center py-8">কোনো সদস্য পাওয়া যায়নি</p>
              ) : (
                availableMembers.map(member => (
                  <button
                    key={member.uid}
                    onClick={() => startDirectChat(member.uid)}
                    className="w-full flex items-center gap-3 p-2.5 rounded-2xl text-left transition-all border bg-white hover:bg-red-50/40 border-gray-100"
                  >
                    <div className="relative shrink-0">
                      <div className="w-10 h-10 rounded-full overflow-hidden bg-red-50 border border-gray-100 flex items-center justify-center">
                        {member.photoURL ? (
                          <img src={member.photoURL} alt={member.name} loading="lazy" decoding="async" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                        ) : (
                          <span className="text-red-500 font-black text-sm">{(member.name || 'র').charAt(0)}</span>
                        )}
                      </div>
                      {isUserOnline(member, currentUser?.uid) && (
                        <span
                          title="অনলাইনে আছেন"
                          className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-[#31A24C] border-2 border-white"
                        />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-black text-gray-800 truncate">{member.name}</p>
                      <p className="text-[10px] font-bold text-gray-400 truncate">
                        {[member.bloodGroup, member.area || member.upazila].filter(Boolean).join(' • ')}
                      </p>
                    </div>
                    <span className="text-[10px] font-black text-red-600 bg-red-50 px-2.5 py-1 rounded-full shrink-0">
                      মেসেজ
                    </span>
                  </button>
                ))
              )}
              {trimmedQuery && filteredChats.length > 0 && (
                <p className="text-[10px] font-black text-gray-400 uppercase tracking-wider px-1 pt-2">
                  পূর্ববর্তী কথোপকথন
                </p>
              )}
            </>
          ) : null}

          {!showNewChatList && (
            loadingChats ? (
              <div className="flex flex-col items-center justify-center h-48 gap-2">
                <div className="w-6 h-6 border-2 border-red-500 border-t-transparent rounded-full animate-spin"></div>
                <p className="text-xs font-bold text-gray-400">মেসেজ লোড হচ্ছে...</p>
              </div>
            ) : filteredChats.length === 0 && !trimmedQuery ? (
              <div className="flex flex-col items-center justify-center h-64 text-center p-6 text-gray-400">
                <MessageCircle size={40} className="stroke-[1.5] mb-3 text-gray-300" />
                <p className="text-sm font-bold">এখনো কোনো মেসেজ নেই</p>
                <p className="text-xs mt-1 text-gray-400">ওপরের "নতুন চ্যাট" বাটনে ক্লিক করে যেকোনো সদস্যের সাথে চ্যাট শুরু করুন।</p>
                <button
                  type="button"
                  onClick={() => setShowNewChatList(true)}
                  className="mt-4 px-4 py-2 bg-red-600 text-white rounded-2xl text-xs font-black shadow-md active:scale-95 transition-all"
                >
                  নতুন চ্যাট শুরু করুন
                </button>
              </div>
            ) : (
              filteredChats.map(chat => {
                const otherUid = chat.participants.find(p => p !== currentUser?.uid);
                const otherDonor = (otherUid ? donorsMap[otherUid] : undefined) || donors.find(d => d.uid === otherUid);
                const otherName = otherDonor?.name || 'রক্তদাতা';
                const otherPhoto = otherDonor?.photoURL;
                const isActive = chat.id === activeChatId;

                return (
                  <button
                    key={chat.id}
                    onClick={() => setActiveChatId(chat.id)}
                    className={`w-full flex items-center gap-3 p-3 rounded-2xl text-left transition-all border ${isActive ? 'bg-red-50 border-red-100/50' : 'bg-white hover:bg-gray-50/50 border-gray-50'}`}
                  >
                    <div className="relative shrink-0">
                      <div className="w-12 h-12 rounded-full overflow-hidden bg-red-50 border border-gray-100 flex items-center justify-center">
                        {otherPhoto ? (
                          <img src={otherPhoto} alt={otherName} className="w-full h-full object-cover" />
                        ) : (
                          <div className="text-red-500 font-black text-lg">{otherName.charAt(0)}</div>
                        )}
                      </div>
                      {isUserOnline(otherDonor, currentUser?.uid) && (
                        <span
                          title="অনলাইনে আছেন"
                          className="absolute bottom-0 right-0 w-3.5 h-3.5 bg-[#31A24C] border-2 border-white rounded-full"
                        />
                      )}
                      {chat.unreadBy?.includes(currentUser?.uid) && (
                        <span className="absolute top-0 right-0 w-3 h-3 bg-red-600 border-2 border-white rounded-full"></span>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between">
                        <p className={`text-sm truncate ${chat.unreadBy?.includes(currentUser?.uid) ? 'font-black text-gray-900' : 'font-bold text-gray-700'}`}>{otherName}</p>
                        {chat.lastMessageAt && (
                          <p className={`text-[9px] font-bold ${chat.unreadBy?.includes(currentUser?.uid) ? 'text-red-600' : 'text-gray-400'}`}>
                            {new Date(chat.lastMessageAt).toLocaleTimeString('bn-BD', { hour: '2-digit', minute: '2-digit' })}
                          </p>
                        )}
                      </div>
                      <p className={`text-xs truncate mt-0.5 ${chat.unreadBy?.includes(currentUser?.uid) ? 'font-black text-gray-800' : 'font-bold text-gray-500'}`}>
                        {chat.lastMessageSender === currentUser?.uid ? 'আপনি: ' : ''}{chat.lastMessage}
                      </p>
                    </div>
                  </button>
                );
              })
            )
          )}
        </div>
      </div>

      {/* Main Conversation Panel */}
      <div className={`flex-1 flex flex-col h-full bg-gray-50 ${!activeChatId ? 'hidden md:flex items-center justify-center text-center p-8' : 'flex'}`}>
        {activeChatId && activeChat ? (
          <>
            {/* Conversation Header */}
            <div className="bg-white px-4 py-3 border-b border-gray-100 flex items-center gap-3">
              <button
                onClick={() => setActiveChatId(null)}
                className="md:hidden p-2 hover:bg-gray-100 rounded-full transition-colors"
              >
                <ArrowLeft size={20} className="text-gray-600" />
              </button>

              <div className="relative shrink-0">
                <div className="w-10 h-10 rounded-full overflow-hidden bg-red-50 border border-gray-100 flex items-center justify-center">
                  {otherParticipant?.photoURL ? (
                    <img src={otherParticipant.photoURL} alt={otherParticipant.name} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                  ) : (
                    <div className="text-red-500 font-black text-base">{(otherParticipant?.name || 'র').charAt(0)}</div>
                  )}
                </div>
                {isUserOnline(otherParticipant, currentUser?.uid) && (
                  <span
                    title="অনলাইনে আছেন"
                    className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-[#31A24C] border-2 border-white"
                  />
                )}
              </div>

              <div className="min-w-0 flex-1">
                <h3 className="text-sm font-black text-gray-900 truncate">
                  {otherParticipant?.name || 'রক্তদাতা'}
                </h3>
                {isUserOnline(otherParticipant, currentUser?.uid) ? (
                  <p className="text-[10px] font-bold text-[#31A24C] flex items-center gap-1 mt-0.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#31A24C]"></span>
                    অনলাইনে আছেন
                  </p>
                ) : (
                  <p className="text-[10px] font-bold text-gray-400 mt-0.5">
                    সরাসরি যোগাযোগ চ্যাটরুম
                  </p>
                )}
              </div>
            </div>

            {/* Message Thread */}
            <div className="flex-grow overflow-y-auto p-4 space-y-4 bg-gray-50/50 relative">
              {messages.map((msg, index) => {
                const isMe = msg.senderUid === currentUser?.uid;

                return (
                  <div
                    key={msg.id || index}
                    className={`flex ${isMe ? 'justify-end' : 'justify-start'} group relative w-full items-center`}
                  >
                    {/* Swipe background icon - reveals on swipe/drag */}
                    <div className="absolute left-0 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-30 group-active:opacity-60 transition-opacity pl-2 pointer-events-none">
                      <div className="w-8 h-8 rounded-full bg-red-100 text-red-600 flex items-center justify-center border border-red-200">
                        <CornerUpLeft size={16} />
                      </div>
                    </div>

                    {/* Drag wrapper for Swipe-to-reply */}
                    <motion.div
                      drag="x"
                      dragDirectionLock
                      dragConstraints={{ left: 0, right: 0 }}
                      dragElastic={{ left: 0, right: 0.5 }}
                      onDragEnd={(event, info) => {
                        if (info.offset.x > 60) {
                          setReplyToMessage(msg);
                          if (navigator.vibrate) {
                            navigator.vibrate(30);
                          }
                        }
                      }}
                      className={`relative flex items-center gap-2 max-w-[80%] ${isMe ? 'flex-row-reverse' : 'flex-row'}`}
                    >
                      {/* Context menu triggers (long press / right click / hover button) */}
                      <div 
                        onContextMenu={(e) => handleContextMenu(msg, e)}
                        onTouchStart={(e) => handleTouchStart(msg, e)}
                        onTouchEnd={handleTouchEnd}
                        onMouseDown={(e) => handleMouseDown(msg, e)}
                        onMouseUp={handleMouseUp}
                        className={`flex flex-col ${isMe ? 'items-end' : 'items-start'} cursor-grab active:cursor-grabbing select-none`}
                      >
                        {/* Reply Preview inside Message Bubble */}
                        <div className={`p-3.5 rounded-3xl text-sm font-bold shadow-sm relative ${isMe ? 'bg-red-600 text-white rounded-br-none' : 'bg-white text-gray-800 border border-gray-100/80 rounded-bl-none'}`}>
                          {msg.replyTo && (
                            <div className={`mb-2 text-left p-2 rounded-2xl text-[10px] sm:text-[11px] flex flex-col gap-0.5 border-l-4 max-w-full ${isMe ? 'bg-black/15 text-white/95 border-white/70' : 'bg-gray-50 text-gray-500 border-red-500'}`}>
                              <span className={`text-[9px] font-black tracking-wide ${isMe ? 'text-red-100' : 'text-red-600'}`}>
                                {msg.replyTo.senderName}
                              </span>
                              <p className="truncate font-medium">
                                {msg.replyTo.text}
                              </p>
                            </div>
                          )}
                          <p className="whitespace-pre-wrap break-words">{msg.text}</p>
                        </div>
                        
                        <div className="flex items-center gap-1 mt-1 px-1.5">
                          <span className="text-[9px] font-bold text-gray-400">
                            {new Date(msg.createdAt).toLocaleTimeString('bn-BD', { hour: '2-digit', minute: '2-digit' })}
                          </span>
                          {isMe && <Check size={10} className="text-gray-400" />}
                        </div>
                      </div>

                      {/* Desktop Hover Reply Button */}
                      <button
                        type="button"
                        onClick={() => setReplyToMessage(msg)}
                        className={`hidden md:flex opacity-0 group-hover:opacity-100 hover:scale-110 active:scale-95 transition-all p-2 rounded-full bg-white border border-gray-100 text-gray-400 hover:text-red-600 shadow-sm shrink-0`}
                        title="রিপ্লাই দিন"
                      >
                        <CornerUpLeft size={13} />
                      </button>
                    </motion.div>
                  </div>
                );
              })}
              <div ref={messagesEndRef} />
            </div>

            {/* Input Bar & Reply Preview */}
            <div className="bg-white border-t border-gray-100 flex flex-col shrink-0">
              <AnimatePresence>
                {replyToMessage && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    className="overflow-hidden bg-gray-50/90 px-4 py-2.5 flex items-center justify-between border-b border-gray-100/60 gap-3"
                  >
                    <div className="flex-1 min-w-0 border-l-4 border-red-500 pl-3">
                      <p className="text-[10px] font-black text-red-600 uppercase tracking-wider">
                        {replyToMessage.senderUid === currentUser?.uid ? 'আপনার নিজের বার্তা' : replyToMessage.senderName} কে রিপ্লাই দিচ্ছেন
                      </p>
                      <p className="text-xs text-gray-500 font-bold truncate mt-0.5 leading-relaxed">
                        {replyToMessage.text}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setReplyToMessage(null)}
                      className="p-1.5 hover:bg-gray-200 text-gray-400 hover:text-gray-600 rounded-full transition-colors shrink-0"
                    >
                      <X size={14} />
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>

              <form onSubmit={handleSendMessage} className="p-3 flex gap-2">
                <input
                  type="text"
                  value={inputText}
                  onChange={e => setInputText(e.target.value)}
                  placeholder="আপনার বার্তাটি লিখুন..."
                  className="flex-grow p-3 bg-gray-50 hover:bg-gray-100/50 border border-gray-100 rounded-2xl text-sm font-bold focus:outline-none focus:ring-1 focus:ring-red-500 focus:bg-white transition-all outline-none"
                />
                <button
                  type="submit"
                  disabled={!inputText.trim()}
                  className="p-3 bg-red-600 hover:bg-red-700 disabled:bg-gray-100 disabled:text-gray-400 text-white rounded-2xl transition-all shadow-md active:scale-95 shrink-0 flex items-center justify-center"
                >
                  <Send size={18} />
                </button>
              </form>
            </div>
          </>
        ) : (
          <div className="flex flex-col items-center justify-center h-full text-center p-8 max-w-sm">
            <MessageCircle size={60} className="text-gray-300 stroke-[1.5] mb-4" />
            <h3 className="text-base font-black text-gray-700">সহজ যোগাযোগ ইন্টারফেস</h3>
            <p className="text-xs text-gray-400 mt-2 leading-relaxed">
              বাম পাশ থেকে যেকোনো সক্রিয় চ্যাট নির্বাচন করুন, অথবা রক্তদাতার প্রোফাইল থেকে মেসেজ পাঠিয়ে নতুন চ্যাট শুরু করুন।
            </p>
          </div>
        )}
      </div>

      {/* Context Menu Overlay */}
      <AnimatePresence>
        {activeMenuMessage && menuPosition && (
          <div 
            className="fixed inset-0 z-[150] bg-black/10" 
            onClick={() => {
              setActiveMenuMessage(null);
              setMenuPosition(null);
            }}
            onContextMenu={(e) => {
              e.preventDefault();
              setActiveMenuMessage(null);
              setMenuPosition(null);
            }}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="fixed bg-white/95 backdrop-blur-md rounded-2xl shadow-2xl border border-gray-100 py-1.5 min-w-[160px] z-[160]"
              style={{ 
                top: menuPosition.y, 
                left: Math.min(menuPosition.x, window.innerWidth - 180) 
              }}
            >
              <button
                onClick={() => {
                  setReplyToMessage(activeMenuMessage);
                  setActiveMenuMessage(null);
                  setMenuPosition(null);
                }}
                className="w-full flex items-center gap-2.5 px-4 py-2.5 text-xs font-bold text-gray-700 hover:bg-red-50/50 active:bg-red-50 transition-colors text-left"
              >
                <CornerUpLeft size={14} className="text-red-500" />
                <span>রিপ্লাই দিন</span>
              </button>
              <button
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(activeMenuMessage.text);
                    setCopiedMessageId(activeMenuMessage.id || 'copied');
                    setTimeout(() => setCopiedMessageId(null), 2000);
                  } catch (err) {
                    console.error('Error copying:', err);
                  }
                  setActiveMenuMessage(null);
                  setMenuPosition(null);
                }}
                className="w-full flex items-center gap-2.5 px-4 py-2.5 text-xs font-bold text-gray-700 hover:bg-gray-50 active:bg-gray-100 transition-colors border-t border-gray-50 text-left"
              >
                <Copy size={14} className="text-gray-400" />
                <span>বার্তা কপি করুন</span>
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Copy Toast */}
      <AnimatePresence>
        {copiedMessageId && (
          <motion.div 
            initial={{ opacity: 0, scale: 0.8, y: -20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.8, y: -20 }}
            className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-gray-950/95 backdrop-blur-md text-white text-xs font-black px-6 py-4 rounded-3xl whitespace-nowrap shadow-2xl flex items-center gap-2.5 z-[200] border border-gray-800"
          >
            <CheckCircle2 size={16} className="text-emerald-400" /> বার্তা কপি হয়েছে!
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};
