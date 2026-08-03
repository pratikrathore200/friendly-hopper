// onboarding.js - First Time User Experience

class OnboardingManager {
  constructor() {
    this.hasSeenTutorial = false;
    this.currentStep = 0;
    this.steps = [
      {
        title: "WELCOME TO NEON RIDGE",
        text: "Steer with A/D or ←/→. Jump with SPACEBAR. Survive as long as you can on the cyber grid.",
        highlight: "game-container"
      },
      {
        title: "EARN COINS",
        text: "You earn 10 🪙 Coins for every 100m traveled. Use coins to buy upgrades and score multipliers!",
        highlight: "hud-score" // We'll show this in the center
      },
      {
        title: "PREMIUM GEMS",
        text: "💎 Gems are used to buy exclusive Cosmetics. You can buy them in the shop or win them in tournaments.",
        highlight: "menu-gems"
      },
      {
        title: "INVITE FRIENDS",
        text: "Share your code to earn +200 Coins for every friend who joins. Climb the leaderboard together!",
        highlight: "none"
      }
    ];

    this.loadState();
  }

  loadState() {
    this.hasSeenTutorial = localStorage.getItem('neon_ridge_ftue_complete') === 'true';
  }

  completeTutorial() {
    this.hasSeenTutorial = true;
    localStorage.setItem('neon_ridge_ftue_complete', 'true');
    this.hideOverlay();
  }

  startTutorial() {
    if (this.hasSeenTutorial) return;
    this.currentStep = 0;
    this.renderStep();
  }

  renderStep() {
    let overlay = document.getElementById('ftue-overlay');
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.id = 'ftue-overlay';
      overlay.className = 'ui-layer flex-center';
      overlay.style.background = 'rgba(0, 0, 0, 0.85)';
      overlay.style.zIndex = '1000';
      document.body.appendChild(overlay);
    }

    const step = this.steps[this.currentStep];
    
    overlay.innerHTML = `
      <div class="menu-card glass-panel text-center" style="max-width: 400px;">
        <h2 class="glow-text-cyan">${step.title}</h2>
        <p class="margin-top-md" style="font-size: 16px; line-height: 1.5;">${step.text}</p>
        
        <div class="tutorial-dots margin-top-md" style="display: flex; justify-content: center; gap: 8px;">
          ${this.steps.map((_, i) => `<div style="width: 10px; height: 10px; border-radius: 50%; background: ${i === this.currentStep ? '#00ffff' : '#555'};"></div>`).join('')}
        </div>

        <div class="menu-actions margin-top-md">
          <button class="btn btn-primary" id="ftue-next-btn">${this.currentStep === this.steps.length - 1 ? "LET'S ROLL" : "NEXT"}</button>
        </div>
      </div>
    `;

    document.getElementById('ftue-next-btn').onclick = () => {
        if (window.gameAudio) window.gameAudio.playClick();
        this.nextStep();
    };
  }

  nextStep() {
    this.currentStep++;
    if (this.currentStep >= this.steps.length) {
      this.completeTutorial();
    } else {
      this.renderStep();
    }
  }

  hideOverlay() {
    const overlay = document.getElementById('ftue-overlay');
    if (overlay) {
      overlay.remove();
    }
  }
}

window.gameOnboarding = new OnboardingManager();
