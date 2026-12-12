// Firebase web config for Apps Praktikum (not a secret: it only names the project;
// access is protected by Firestore security rules in ../firestore.rules).
// Set to null to run without login (data stays on the device only).
export default {
  apiKey: "AIzaSyBXVaZoa-mnv4u_2I6ojZTpREaprafsBWM",
  authDomain: "apps-praktikum.firebaseapp.com",
  projectId: "apps-praktikum",
  storageBucket: "apps-praktikum.firebasestorage.app",
  messagingSenderId: "722841493880",
  appId: "1:722841493880:web:ccfe0b75ac64af4987688d",
  // Admin account (lecturer). When set, only student accounts the admin creates can log in,
  // and firestore.rules must use the same email in place of ADMIN_EMAIL.
  adminEmail: "nuranis403@gmail.com",
};
