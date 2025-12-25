import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyDRW7T8dT95GRmHWo2GNU6PaULT0CMQDM",
  authDomain: "splitmate-d0971.firebaseapp.com",
  projectId: "splitmate-d0971",
  storageBucket: "splitmate-d0971.appspot.com",
  messagingSenderId: "331494689304",
  appId: "1:331494689304:web:5be504e5c702521cac916d"
};

export const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
