// Firebase Cloud Messaging Service Worker
importScripts('https://www.gstatic.com/firebasejs/9.0.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/9.0.0/firebase-messaging-compat.js');

firebase.initializeApp({
  apiKey: "AIzaSyDummyKeyForServiceWorkerLoadingOnly",
  projectId: "amar-blood-bank",
  messagingSenderId: "1234567890"
});

const messaging = firebase.messaging();

messaging.onBackgroundMessage((payload) => {
  console.log('[firebase-messaging-sw.js] Received background message ', payload);
  const notificationTitle = payload.notification.title || 'রক্তের জরুরি রিকোয়েস্ট!';
  const notificationOptions = {
    body: payload.notification.body || 'আপনার এলাকায় একটি নতুন রক্তের রিকোয়েস্ট তৈরি হয়েছে।',
    icon: '/logo.png',
    badge: '/logo.png'
  };

  self.registration.showNotification(notificationTitle, notificationOptions);
});
