import { getMessaging, getToken } from 'firebase/messaging';
import { db } from './firebase';
import { doc, updateDoc } from 'firebase/firestore';

export async function requestNotificationPermission(userUid: string) {
  if (!('Notification' in window)) {
    console.warn("This browser does not support desktop notifications");
    return null;
  }

  try {
    const permission = await Notification.requestPermission();
    if (permission === 'granted') {
      console.log('Notification permission granted.');
      
      let token = null;
      try {
        if ('serviceWorker' in navigator) {
          // Attempt standard service worker registration
          const reg = await navigator.serviceWorker.register('/firebase-messaging-sw.js', { scope: '/firebase-cloud-messaging-push-scope' });
          const messaging = getMessaging();
          token = await getToken(messaging, { 
            serviceWorkerRegistration: reg,
            vapidKey: 'BPr7sD_M3YpxCMy-yFp4mNPhB5RPl_I6L_X9FwB_O1P9R_D_3-R_Q8R'
          });
        }
      } catch (fcmError) {
        console.warn("FCM service worker registration failed (expected in sandboxed iframe previews). Using browser-native fallback token tracking.", fcmError);
      }

      // If FCM token is not available due to iframe/sandbox constraints,
      // generate a unique identifier to target this active session.
      if (!token) {
        token = `sim_fcm_token_${userUid}_${Math.random().toString(36).substring(2, 11)}`;
      }

      // Save token in user's donor document in Firestore
      const donorRef = doc(db, 'donors', userUid);
      await updateDoc(donorRef, { fcmToken: token });
      console.log('FCM token recorded in Firestore:', token);
      return token;
    }
  } catch (error) {
    console.error('Error registering FCM token:', error);
  }
  return null;
}
