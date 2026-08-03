import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import { getAuth, signInAnonymously, GoogleAuthProvider, signInWithPopup, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js";
import { getFirestore, doc, setDoc, getDoc, collection, query, orderBy, limit, getDocs } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

// TODO: Replace with your actual Firebase config
const firebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "YOUR_PROJECT_ID.firebaseapp.com",
  projectId: "YOUR_PROJECT_ID",
  storageBucket: "YOUR_PROJECT_ID.appspot.com",
  messagingSenderId: "YOUR_MESSAGING_SENDER_ID",
  appId: "YOUR_APP_ID"
};

let app, auth, db;
try {
  app = initializeApp(firebaseConfig);
  auth = getAuth(app);
  db = getFirestore(app);
} catch (e) {
  console.warn("Firebase config is invalid. Continuing in offline mock mode.");
}

window.gameFirebase = {
  auth,
  db,
  currentUser: null,
  isMock: !app,
  
  init() {
    if (this.isMock) {
      console.log("Firebase mock mode active. Add real API keys to firebase.js to connect.");
      // Skip login screen if in mock mode
      const loginScreen = document.getElementById('login-screen');
      if (loginScreen) loginScreen.classList.add('hidden');
      document.getElementById('main-menu').classList.remove('hidden');
      return;
    }

    onAuthStateChanged(auth, async (user) => {
      if (user) {
        console.log("User logged in:", user.uid);
        this.currentUser = user;
        await this.syncUserData();
        
        // Update UI
        const loginScreen = document.getElementById('login-screen');
        if(loginScreen) loginScreen.classList.add('hidden');
        document.getElementById('main-menu').classList.remove('hidden');
        
        if (window.gameNotifications) window.gameNotifications.show("Cloud Sync Active", "achievement");
      } else {
        console.log("No user logged in.");
        this.currentUser = null;
        
        // Show Login UI
        document.getElementById('main-menu').classList.add('hidden');
        const loginScreen = document.getElementById('login-screen');
        if(loginScreen) loginScreen.classList.remove('hidden');
      }
    });
  },

  async loginGuest() {
    if (this.isMock) return;
    try {
      await signInAnonymously(auth);
    } catch (error) {
      console.error("Guest login failed", error);
      if(window.gameNotifications) window.gameNotifications.show("Guest Login Failed", "challenge");
    }
  },

  async loginGoogle() {
    if (this.isMock) return;
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
    } catch (error) {
      console.error("Google login failed", error);
      if(window.gameNotifications) window.gameNotifications.show("Google Login Failed", "challenge");
    }
  },
  
  async logout() {
      if (this.isMock) return;
      await signOut(auth);
  },

  async syncUserData() {
    if (this.isMock || !this.currentUser) return;
    try {
      const userRef = doc(db, "users", this.currentUser.uid);
      const docSnap = await getDoc(userRef);
      
      if (docSnap.exists()) {
        const data = docSnap.data();
        localStorage.setItem('neon_ridge_coins', data.wallet?.coins || 0);
        localStorage.setItem('neon_ridge_gems', data.wallet?.gems || 0);
        localStorage.setItem('neon_ridge_highscore', data.stats?.highScore || 0);
        if (data.inventory?.unlockedSkins) {
            localStorage.setItem('neon_ridge_unlocked_skins', JSON.stringify(data.inventory.unlockedSkins));
        }
        if (window.gameShop) window.gameShop.loadState();
      } else {
        await this.saveUserData();
      }
    } catch (e) {
      console.error("Sync failed:", e);
    }
  },

  async saveUserData() {
    if (this.isMock || !this.currentUser) return;
    try {
      const userRef = doc(db, "users", this.currentUser.uid);
      const coins = parseInt(localStorage.getItem('neon_ridge_coins') || '0');
      const gems = parseInt(localStorage.getItem('neon_ridge_gems') || '0');
      const highScore = parseInt(localStorage.getItem('neon_ridge_highscore') || '0');
      let unlockedSkins = ['basic_neon'];
      try {
        unlockedSkins = JSON.parse(localStorage.getItem('neon_ridge_unlocked_skins')) || ['basic_neon'];
      } catch(e){}

      await setDoc(userRef, {
        uid: this.currentUser.uid,
        nickname: this.currentUser.displayName || "Guest_" + this.currentUser.uid.substring(0, 5),
        wallet: { coins, gems },
        inventory: { unlockedSkins, multiplierLevel: window.gameShop ? window.gameShop.multiplierLevel : 0 },
        stats: { highScore }
      }, { merge: true });
    } catch (e) {
      console.error("Error saving data:", e);
    }
  },
  
  async submitScore(score) {
      if (this.isMock || !this.currentUser) return;
      try {
          const scoreRef = doc(collection(db, "scores"));
          await setDoc(scoreRef, {
              uid: this.currentUser.uid,
              nickname: this.currentUser.displayName || "Guest_" + this.currentUser.uid.substring(0, 5),
              score: score,
              timestamp: new Date()
          });
      } catch (e) {
          console.error("Error submitting score:", e);
      }
  },
  
  async getTopScores() {
      if (this.isMock) return [];
      try {
          const q = query(collection(db, "scores"), orderBy("score", "desc"), limit(10));
          const querySnapshot = await getDocs(q);
          const results = [];
          querySnapshot.forEach((doc) => {
              results.push(doc.data());
          });
          return results;
      } catch (e) {
          console.error("Error fetching leaderboard", e);
          return [];
      }
  }
};
