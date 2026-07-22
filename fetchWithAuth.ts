import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs } from 'firebase/firestore';
import { getAuth, signInWithEmailAndPassword, createUserWithEmailAndPassword } from 'firebase/auth';

const firebaseConfig = {
  projectId: "gen-lang-client-0702700039",
  appId: "1:364237670103:web:183b201382b034618d9292",
  apiKey: "AIzaSyDpYwwM48gyWP9JFPBCtAKNZBScFWe3zXw",
  authDomain: "gen-lang-client-0702700039.firebaseapp.com"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app, "ai-studio-fadf3f64-e65a-4227-8817-3c12e99be028");

async function run() {
  try {
    try {
      await signInWithEmailAndPassword(auth, "dummy_agent@example.com", "agent_password123");
    } catch (e) {
      await createUserWithEmailAndPassword(auth, "dummy_agent@example.com", "agent_password123");
    }
    
    const donorsSnapshot = await getDocs(collection(db, 'donors'));
    const donors = donorsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    console.log(JSON.stringify(donors, null, 2));
    process.exit(0);
  } catch (error) {
    console.error('Error fetching donors:', error);
    process.exit(1);
  }
}

run();
