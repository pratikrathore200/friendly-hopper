// notifications.js - In-game and Browser notifications logic

class NotificationManager {
  constructor() {
    this.notificationsEnabled = false;
    this.queue = [];
    this.container = null;
    
    this.initDOM();
    this.checkBrowserPermissions();
    
    // Simulate some timed events
    this.scheduleMockEvents();
  }

  initDOM() {
    // Create a container for in-game toast notifications
    this.container = document.createElement('div');
    this.container.id = 'notification-container';
    this.container.style.position = 'fixed';
    this.container.style.top = '20px';
    this.container.style.right = '20px';
    this.container.style.zIndex = '999999';
    this.container.style.display = 'flex';
    this.container.style.flexDirection = 'column';
    this.container.style.gap = '10px';
    document.body.appendChild(this.container);
  }

  checkBrowserPermissions() {
    if (!("Notification" in window)) {
      console.log("This browser does not support desktop notification");
    } else if (Notification.permission === "granted") {
      this.notificationsEnabled = true;
    } else if (Notification.permission !== "denied") {
      // Don't request immediately, maybe on button click later
    }
  }

  requestPermission() {
    if (!("Notification" in window)) return;
    Notification.requestPermission().then((permission) => {
      if (permission === "granted") {
        this.notificationsEnabled = true;
        this.show("Push notifications enabled!", "system");
      }
    });
  }

  show(message, type = 'info', duration = 4000) {
    // 1. Show in-game toast
    this.createToast(message, type, duration);
    
    // 2. If backgrounded, show browser notification
    if (this.notificationsEnabled && document.visibilityState !== 'visible') {
      new Notification("Neon Ridge", { body: message });
    }
  }

  createToast(message, type, duration) {
    const toast = document.createElement('div');
    toast.className = `toast-notification type-${type}`;
    
    // Styling the toast directly here for simplicity, though CSS class is better
    toast.style.background = 'rgba(10, 10, 20, 0.9)';
    toast.style.border = `1px solid ${this.getColorForType(type)}`;
    toast.style.boxShadow = `0 0 10px ${this.getColorForType(type)}55`;
    toast.style.color = '#fff';
    toast.style.padding = '12px 20px';
    toast.style.borderRadius = '8px';
    toast.style.fontFamily = "'Outfit', sans-serif";
    toast.style.fontSize = '14px';
    toast.style.opacity = '0';
    toast.style.transform = 'translateX(50px)';
    toast.style.transition = 'all 0.3s ease';
    
    toast.innerText = message;
    
    this.container.appendChild(toast);
    
    // Animate in
    setTimeout(() => {
        toast.style.opacity = '1';
        toast.style.transform = 'translateX(0)';
    }, 10);
    
    // Animate out
    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateX(50px)';
        setTimeout(() => {
            if (this.container.contains(toast)) {
                this.container.removeChild(toast);
            }
        }, 300);
    }, duration);
  }

  getColorForType(type) {
      switch(type) {
          case 'social': return '#00ff66'; // Green
          case 'challenge': return '#ff0055'; // Red
          case 'reward': return '#ffd700'; // Gold
          case 'system': return '#00ffff'; // Cyan
          default: return '#ffffff';
      }
  }

  scheduleMockEvents() {
      // Simulate a friend challenge after 30 seconds of play
      setTimeout(() => {
          this.show("ShadowX just beat your score! Challenge them back?", "challenge", 6000);
      }, 30000);
      
      // Simulate a limited offer
      setTimeout(() => {
          this.show("Cyber Violet skin is 50% off for the next hour! 💎", "system", 5000);
      }, 90000);
  }
}

window.gameNotifications = new NotificationManager();
