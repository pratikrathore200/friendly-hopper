// shop.js - Upgrades, skins, and persistent state for Neon Ridge

const SKINS = [
  { id: 'default', name: 'Neon Cyan', cost: 0, color: 0x00ffff, trailColor: 0x00ffff, emissive: 0x004444, glowIntensity: 1.5, type: 'standard' },
  { id: 'ruby', name: 'Ruby Laser', cost: 50, color: 0xff0055, trailColor: 0xff0055, emissive: 0x440011, glowIntensity: 2.0, type: 'laser' },
  { id: 'gold', name: 'Golden Roll', cost: 120, color: 0xffd700, trailColor: 0xffa500, emissive: 0x443300, glowIntensity: 2.0, type: 'luxury' },
  { id: 'violet', name: 'Cyber Violet', cost: 250, color: 0xbd00ff, trailColor: 0xff00ea, emissive: 0x330044, glowIntensity: 2.5, type: 'cyber' },
  { id: 'matrix', name: 'Matrix Digital', cost: 400, color: 0x00ff66, trailColor: 0x00ff00, emissive: 0x004411, glowIntensity: 2.5, type: 'hacker' },
  { id: 'rainbow', name: 'Rainbow Rush', cost: 600, color: 0xffffff, trailColor: 0xffffff, emissive: 0x222222, glowIntensity: 3.0, type: 'chroma', rainbow: true }
];

const MULTIPLIER_UPGRADES = [
  { level: 1, multiplier: 1.0, cost: 0 },
  { level: 2, multiplier: 1.5, cost: 60 },
  { level: 3, multiplier: 2.0, cost: 150 },
  { level: 4, multiplier: 2.5, cost: 300 },
  { level: 5, multiplier: 3.0, cost: 500 }
];

class ShopManager {
  constructor() {
    this.gems = 0;
    this.highScore = 0;
    this.unlockedSkins = ['default'];
    this.activeSkinId = 'default';
    this.multiplierLevel = 1;
    this.loadState();
  }

  loadState() {
    try {
      this.gems = parseInt(localStorage.getItem('neon_ridge_gems')) || 0;
      this.highScore = parseInt(localStorage.getItem('neon_ridge_highscore')) || 0;
      
      const savedSkins = localStorage.getItem('neon_ridge_unlocked_skins');
      if (savedSkins) {
        this.unlockedSkins = JSON.parse(savedSkins);
      }
      
      this.activeSkinId = localStorage.getItem('neon_ridge_active_skin') || 'default';
      this.multiplierLevel = parseInt(localStorage.getItem('neon_ridge_multiplier_level')) || 1;
    } catch (e) {
      console.warn("Could not load from localStorage, using defaults.", e);
    }
  }

  saveState() {
    try {
      localStorage.setItem('neon_ridge_gems', this.gems);
      localStorage.setItem('neon_ridge_highscore', this.highScore);
      localStorage.setItem('neon_ridge_unlocked_skins', JSON.stringify(this.unlockedSkins));
      localStorage.setItem('neon_ridge_active_skin', this.activeSkinId);
      localStorage.setItem('neon_ridge_multiplier_level', this.multiplierLevel);
    } catch (e) {
      console.warn("Could not save to localStorage.", e);
    }
  }

  // Getters
  getGems() {
    return this.gems;
  }

  getHighScore() {
    return this.highScore;
  }

  getSkins() {
    return SKINS;
  }

  getActiveSkin() {
    return SKINS.find(s => s.id === this.activeSkinId) || SKINS[0];
  }

  getMultiplierUpgrade() {
    return MULTIPLIER_UPGRADES.find(u => u.level === this.multiplierLevel) || MULTIPLIER_UPGRADES[0];
  }

  getNextMultiplierUpgrade() {
    return MULTIPLIER_UPGRADES.find(u => u.level === this.multiplierLevel + 1) || null;
  }

  // Setters/Mutators
  addGems(amount) {
    this.gems += amount;
    this.saveState();
  }

  updateHighScore(score) {
    if (score > this.highScore) {
      this.highScore = score;
      this.saveState();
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

  purchaseSkin(skinId) {
    const skin = SKINS.find(s => s.id === skinId);
    if (!skin) return { success: false, message: "Skin does not exist" };
    if (this.unlockedSkins.includes(skinId)) return { success: false, message: "Skin already unlocked" };
    
    if (this.gems >= skin.cost) {
      this.gems -= skin.cost;
      this.unlockedSkins.push(skinId);
      this.activeSkinId = skinId;
      this.saveState();
      return { success: true, message: "Skin purchased successfully!" };
    }
    return { success: false, message: "Not enough gems!" };
  }

  upgradeMultiplier() {
    const nextUpgrade = this.getNextMultiplierUpgrade();
    if (!nextUpgrade) return { success: false, message: "Already at maximum level!" };
    
    if (this.gems >= nextUpgrade.cost) {
      this.gems -= nextUpgrade.cost;
      this.multiplierLevel = nextUpgrade.level;
      this.saveState();
      return { success: true, message: "Multiplier upgraded successfully!" };
    }
    return { success: false, message: "Not enough gems!" };
  }
}

// Export a singleton instance
window.gameShop = new ShopManager();
