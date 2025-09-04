
import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyA-C8DeN_4suqy7wvhS58asXKUAuEp4fvw",
  authDomain: "systemix-bd-barber.firebaseapp.com",
  projectId: "systemix-bd-barber",
  storageBucket: "systemix-bd-barber.firebasestorage.app",
  messagingSenderId: "603785767462",
  appId: "1:603785767462:web:10261da8d132603f1114e7"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export default app;