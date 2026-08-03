// shop.js - Upgrades, skins, and persistent state for Neon Ridge (Phase 1 Refined)

const SKINS = [
  // Free / Coin Skins
  { id: 'default', name: 'Neon Magenta', currency: 'coins', cost: 0, color: 0xff00ff, trailColor: 0xff00ff, emissive: 0x440044, glowIntensity: 1.5, type: 'standard' },
  { id: 'gold', name: 'Golden Chrome', currency: 'coins', cost: 2500, color: 0xffd700, trailColor: 0xffa500, emissive: 0x443300, glowIntensity: 2.0, type: 'luxury' },
  { id: 'ruby', name: 'Ruby Laser', currency: 'coins', cost: 5000, color: 0xff0055, trailColor: 0xff0055, emissive: 0x440011, glowIntensity: 2.0, type: 'laser' },
  
  // Premium Gem Skins
  { id: 'cyber_blue', name: 'Cyber Blue', currency: 'gems', cost: 50, color: 0x00d4ff, trailColor: 0x00d4ff, emissive: 0x002244, glowIntensity: 2.5, type: 'cyber' },
  { id: 'electric_green', name: 'Electric Green', currency: 'gems', cost: 50, color: 0x00ff00, trailColor: 0x00ff00, emissive: 0x004400, glowIntensity: 2.5, type: 'hacker' },
  { id: 'diamond_white', name: 'Diamond White', currency: 'gems', cost: 100, color: 0xffffff, trailColor: 0xeeeeff, emissive: 0x444444, glowIntensity: 3.0, type: 'luxury' },
  { id: 'rainbow', name: 'Holographic Rainbow', currency: 'gems', cost: 150, color: 0xffffff, trailColor: 0xffffff, emissive: 0x222222, glowIntensity: 3.0, type: 'chroma', rainbow: true },
  { id: 'alien', name: 'Alien Pulsing', currency: 'gems', cost: 200, color: 0xbd00ff, trailColor: 0x00ffea, emissive: 0x330044, glowIntensity: 2.5, type: 'alien' },
  
  // Limited Offer
  { id: 'void', name: 'Cosmic Void', currency: 'gems', cost: 125, originalCost: 250, color: 0x110033, trailColor: 0x3300ff, emissive: 0x000011, glowIntensity: 3.5, type: 'limited', isSale: true }
];

const TRACK_THEMES = [
  { id: 'neon_city', name: 'Neon City', currency: 'coins', cost: 0, fogColor: 0x0a0a14, gridColor: 0x00ffff },
  { id: 'cyberpunk', name: 'Cyberpunk Metropolis', currency: 'gems', cost: 75, fogColor: 0x1a0524, gridColor: 0xff0055 },
  { id: 'matrix', name: 'Matrix Code', currency: 'gems', cost: 100, fogColor: 0x001100, gridColor: 0x00ff00 }
];

const MULTIPLIER_UPGRADES = [
  { level: 1, multiplier: 1.0, cost: 0 },
  { level: 2, multiplier: 1.2, cost: 2000 },
  { level: 3, multiplier: 1.5, cost: 5000 },
  { level: 4, multiplier: 2.0, cost: 12000 },
  { level: 5, multiplier: 3.0, cost: 30000 }
];

const PREMIUM_TIERS = {
  NONE: { multiplier: 1.0 },
  STARTER: { multiplier: 1.5, cost: 49 },
  PRO: { multiplier: 2.0, cost: 99 },
  ELITE: { multiplier: 3.0, cost: 199 }
};

class ShopManager {
  constructor() {
    this.coins = 0;
    this.gems = 0; // Premium currency
    this.highScore = 0;
    
    this.unlockedSkins = ['default'];
    this.activeSkinId = 'default';
    
    this.unlockedThemes = ['neon_city'];
    this.activeThemeId = 'neon_city';
    
    this.multiplierLevel = 1;
    this.premiumTier = 'NONE';
    
    this.loginStreak = 0;
    this.lastLoginDate = null;

    this.loadState();
    this.checkDailyLogin();
  }

  loadState() {
    try {
      this.coins = parseInt(localStorage.getItem('neon_ridge_coins')) || 0;
      this.gems = parseInt(localStorage.getItem('neon_ridge_premium_gems')) || 0;
      this.highScore = parseInt(localStorage.getItem('neon_ridge_highscore')) || 0;
      
      const savedSkins = localStorage.getItem('neon_ridge_unlocked_skins');
      if (savedSkins) this.unlockedSkins = JSON.parse(savedSkins);
      
      const savedThemes = localStorage.getItem('neon_ridge_unlocked_themes');
      if (savedThemes) this.unlockedThemes = JSON.parse(savedThemes);
      
      this.activeSkinId = localStorage.getItem('neon_ridge_active_skin') || 'default';
      this.activeThemeId = localStorage.getItem('neon_ridge_active_theme') || 'neon_city';
      
      this.multiplierLevel = parseInt(localStorage.getItem('neon_ridge_multiplier_level')) || 1;
      this.premiumTier = localStorage.getItem('neon_ridge_premium_tier') || 'NONE';
      
      this.loginStreak = parseInt(localStorage.getItem('neon_ridge_streak')) || 0;
      this.lastLoginDate = localStorage.getItem('neon_ridge_last_login');
    } catch (e) {
      console.warn("Could not load from localStorage, using defaults.", e);
    }
  }

  saveState() {
    try {
      localStorage.setItem('neon_ridge_coins', this.coins);
      localStorage.setItem('neon_ridge_premium_gems', this.gems);
      localStorage.setItem('neon_ridge_highscore', this.highScore);
      localStorage.setItem('neon_ridge_unlocked_skins', JSON.stringify(this.unlockedSkins));
      localStorage.setItem('neon_ridge_unlocked_themes', JSON.stringify(this.unlockedThemes));
      localStorage.setItem('neon_ridge_active_skin', this.activeSkinId);
      localStorage.setItem('neon_ridge_active_theme', this.activeThemeId);
      localStorage.setItem('neon_ridge_multiplier_level', this.multiplierLevel);
      localStorage.setItem('neon_ridge_premium_tier', this.premiumTier);
      localStorage.setItem('neon_ridge_streak', this.loginStreak);
      if (this.lastLoginDate) localStorage.setItem('neon_ridge_last_login', this.lastLoginDate);
    } catch (e) {
      console.warn("Could not save to localStorage.", e);
    }
  }

  checkDailyLogin() {
      const today = new Date().toDateString();
      if (this.lastLoginDate !== today) {
          // New day!
          if (this.lastLoginDate === new Date(Date.now() - 86400000).toDateString()) {
              this.loginStreak++;
          } else if (this.lastLoginDate !== null) {
              this.loginStreak = 1; // broken streak
          } else {
              this.loginStreak = 1; // first time
          }
          this.lastLoginDate = today;
          
          // Reward logic
          let rewardCoins = 0;
          if (this.loginStreak === 1) rewardCoins = 100;
          else if (this.loginStreak === 2) rewardCoins = 150;
          else if (this.loginStreak === 3) rewardCoins = 200;
          else if (this.loginStreak === 4) rewardCoins = 300;
          else if (this.loginStreak === 5) rewardCoins = 500;
          else if (this.loginStreak === 6) { rewardCoins = 1000; this.addGems(10); } // 10 free gems on day 6
          else if (this.loginStreak >= 7) { rewardCoins = 2000; this.addGems(25); this.loginStreak = 0; } // reset
          
          this.addCoins(rewardCoins);
          
          if (window.gameNotifications) {
              window.gameNotifications.show(`Daily Streak Day ${this.loginStreak || 7}! +${rewardCoins} Coins`, 'reward');
          }
          this.saveState();
      }
  }

  // --- Getters ---
  getCoins() { return this.coins; }
  getGems() { return this.gems; }
  getHighScore() { return this.highScore; }
  getSkins() { return SKINS; }
  getThemes() { return TRACK_THEMES; }
  getActiveSkin() { return SKINS.find(s => s.id === this.activeSkinId) || SKINS[0]; }
  getActiveTheme() { return TRACK_THEMES.find(t => t.id === this.activeThemeId) || TRACK_THEMES[0]; }
  
  getMultiplierUpgrade() {
    return MULTIPLIER_UPGRADES.find(u => u.level === this.multiplierLevel) || MULTIPLIER_UPGRADES[0];
  }
  getNextMultiplierUpgrade() {
    return MULTIPLIER_UPGRADES.find(u => u.level === this.multiplierLevel + 1) || null;
  }
  
  getTotalCoinMultiplier() {
      const upgradeMult = this.getMultiplierUpgrade().multiplier;
      const premiumMult = PREMIUM_TIERS[this.premiumTier].multiplier;
      return upgradeMult * premiumMult;
  }

  // --- Setters ---
  addCoins(amount) {
    this.coins += amount;
    this.saveState();
    if (window.gameAnalytics) window.gameAnalytics.trackRevenue('coins', amount, 'gameplay');
  }
  
  addGems(amount) {
    this.gems += amount;
    this.saveState();
    if (window.gameAnalytics) window.gameAnalytics.trackRevenue('gems', amount, 'reward');
  }

  updateHighScore(score) {
    if (score > this.highScore) {
      this.highScore = score;
      this.saveState();
      if (window.gameLeaderboard) window.gameLeaderboard.submitScore("YOU", score);
      return true;
    }
    return false;
  }

  selectSkin(skinId) {
    if (this.unlockedSkins.includes(skinId)) {
      this.activeSkinId = skinId;
      this.saveState();
      return true;
    }
    return false;
  }
  
  selectTheme(themeId) {
      if (this.unlockedThemes.includes(themeId)) {
          this.activeThemeId = themeId;
          this.saveState();
          return true;
      }
      return false;
  }

  purchaseItem(itemList, unlockList, itemId, setActiveIdCb) {
      const item = itemList.find(i => i.id === itemId);
      if (!item) return { success: false, message: "Item not found" };
      if (unlockList.includes(itemId)) return { success: false, message: "Already unlocked" };
      
      if (item.currency === 'coins') {
          if (this.coins >= item.cost) {
              this.coins -= item.cost;
              unlockList.push(itemId);
              setActiveIdCb(itemId);
              this.saveState();
              if (window.gameAnalytics) window.gameAnalytics.trackPurchase(item.type, itemId, 'coins', item.cost);
              return { success: true };
          }
      } else if (item.currency === 'gems') {
          if (this.gems >= item.cost) {
              this.gems -= item.cost;
              unlockList.push(itemId);
              setActiveIdCb(itemId);
              this.saveState();
              if (window.gameAnalytics) window.gameAnalytics.trackPurchase(item.type, itemId, 'gems', item.cost);
              return { success: true };
          }
      }
      return { success: false, message: `Not enough ${item.currency}!` };
  }

  purchaseSkin(skinId) {
      return this.purchaseItem(SKINS, this.unlockedSkins, skinId, (id) => this.activeSkinId = id);
  }

  purchaseTheme(themeId) {
      return this.purchaseItem(TRACK_THEMES, this.unlockedThemes, themeId, (id) => this.activeThemeId = id);
  }

  upgradeMultiplier() {
    const nextUpgrade = this.getNextMultiplierUpgrade();
    if (!nextUpgrade) return { success: false, message: "MAX LEVEL!" };
    
    if (this.coins >= nextUpgrade.cost) {
      this.coins -= nextUpgrade.cost;
      this.multiplierLevel = nextUpgrade.level;
      this.saveState();
      if (window.gameAnalytics) window.gameAnalytics.trackPurchase('upgrade', 'multiplier', 'coins', nextUpgrade.cost);
      return { success: true, message: "Upgraded successfully!" };
    }
    return { success: false, message: "Not enough coins!" };
  }
  
  // Mock Premium Subscription
  subscribePremium(tier) {
      if (PREMIUM_TIERS[tier]) {
          this.premiumTier = tier;
          this.saveState();
          if (window.gameAnalytics) window.gameAnalytics.trackPurchase('subscription', tier, 'fiat', PREMIUM_TIERS[tier].cost);
          return true;
      }
      return false;
  }
}

window.gameShop = new ShopManager();
