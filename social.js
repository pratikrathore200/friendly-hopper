// social.js - Social sharing, referrals, and viral loops for Phase 1

class SocialManager {
  constructor() {
    this.referralCode = this.generateReferralCode();
    this.invitedFriends = [];
    this.shares = {
      whatsapp: 0,
      instagram: 0,
      twitter: 0,
    };
    this.referralEarnings = 0; // Total coins earned from referrals
    this.loadState();
  }

  loadState() {
    try {
      const savedShares = localStorage.getItem('neon_ridge_shares');
      if (savedShares) {
        this.shares = JSON.parse(savedShares);
      }
      this.referralEarnings = parseInt(localStorage.getItem('neon_ridge_referral_earnings')) || 0;
      
      const savedCode = localStorage.getItem('neon_ridge_referral_code');
      if (savedCode) {
        this.referralCode = savedCode;
      } else {
        localStorage.setItem('neon_ridge_referral_code', this.referralCode);
      }
    } catch (e) {
      console.warn("Could not load social state.", e);
    }
  }

  saveState() {
    try {
      localStorage.setItem('neon_ridge_shares', JSON.stringify(this.shares));
      localStorage.setItem('neon_ridge_referral_earnings', this.referralEarnings.toString());
    } catch (e) {
      console.warn("Could not save social state.", e);
    }
  }

  generateReferralCode() {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let code = 'NEON_';
    for (let i = 0; i < 6; i++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return code;
  }

  shareScore(platform, score) {
    this.shares[platform]++;
    this.saveState();
    
    const message = `I just scored ${score} in Neon Ridge! Can you beat it? Use my code ${this.referralCode} to play!`;
    
    // Simulate opening the share intent
    console.log(`Sharing to ${platform}: ${message}`);
    
    // In a real app, this would use the Web Share API or platform specific SDKs
    // navigator.share({ title: 'Neon Ridge', text: message, url: window.location.href });
    
    // For Phase 1, we simulate a mock referral success occasionally when sharing
    if (Math.random() > 0.5) { // 50% chance a mock friend "clicks" the link shortly after
        setTimeout(() => {
            this.simulateFriendJoin();
        }, 5000);
    }
    
    return true; // Share triggered
  }

  simulateFriendJoin() {
      // Called when a mock referral completes
      const bonus = 200;
      this.referralEarnings += bonus;
      this.invitedFriends.push(`Friend_${Math.floor(Math.random() * 1000)}`);
      this.saveState();
      
      // We need to notify the game to award these coins
      if (window.gameShop) {
          window.gameShop.addCoins(bonus);
      }
      
      if (window.gameNotifications) {
          window.gameNotifications.show(`A friend joined using your link! +${bonus} Coins!`, 'social');
      }
  }
}

window.gameSocial = new SocialManager();
