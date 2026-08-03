// analytics.js - Telemetry and event tracking

class AnalyticsManager {
  constructor() {
    this.events = [];
    this.sessionStart = Date.now();
    
    // Aggregated metrics
    this.metrics = {
        sessions: 0,
        totalTimeSeconds: 0,
        revenue: { coins: 0, premiumGems: 0 },
        adWatches: 0,
        crashes: 0
    };
    
    this.loadState();
    this.logEvent('session_start');
    this.metrics.sessions++;
    
    // Save on unload
    window.addEventListener('beforeunload', () => {
        const sessionLength = Math.floor((Date.now() - this.sessionStart) / 1000);
        this.metrics.totalTimeSeconds += sessionLength;
        this.logEvent('session_end', { lengthSeconds: sessionLength });
        this.saveState();
    });
  }

  loadState() {
      try {
          const storedEvents = localStorage.getItem('neon_ridge_analytics_events');
          if (storedEvents) {
              this.events = JSON.parse(storedEvents);
          }
          
          const storedMetrics = localStorage.getItem('neon_ridge_analytics_metrics');
          if (storedMetrics) {
              this.metrics = JSON.parse(storedMetrics);
          }
      } catch (e) {
          console.warn('Failed to load analytics', e);
      }
  }

  saveState() {
      try {
          // Keep only last 1000 events to prevent massive localStorage
          if (this.events.length > 1000) {
              this.events = this.events.slice(this.events.length - 1000);
          }
          localStorage.setItem('neon_ridge_analytics_events', JSON.stringify(this.events));
          localStorage.setItem('neon_ridge_analytics_metrics', JSON.stringify(this.metrics));
      } catch (e) {
          console.warn('Failed to save analytics', e);
      }
  }

  logEvent(eventName, params = {}) {
      const event = {
          event: eventName,
          timestamp: Date.now(),
          params: params
      };
      this.events.push(event);
      console.log(`[Analytics] ${eventName}`, params);
      this.saveState();
  }

  trackRevenue(currency, amount, source) {
      this.logEvent('revenue_gained', { currency, amount, source });
      if (currency === 'coins') {
          this.metrics.revenue.coins += amount;
      } else if (currency === 'gems') {
          this.metrics.revenue.premiumGems += amount;
      }
  }
  
  trackPurchase(itemType, itemId, currency, cost) {
      this.logEvent('item_purchased', { itemType, itemId, currency, cost });
  }

  trackAdWatched(placement) {
      this.logEvent('ad_watched', { placement });
      this.metrics.adWatches++;
  }

  trackCrash(score, distance) {
      this.logEvent('game_crash', { score, distance });
      this.metrics.crashes++;
  }

  exportData() {
      const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify({
          metrics: this.metrics,
          events: this.events
      }, null, 2));
      const downloadAnchorNode = document.createElement('a');
      downloadAnchorNode.setAttribute("href",     dataStr);
      downloadAnchorNode.setAttribute("download", "neon_ridge_analytics.json");
      document.body.appendChild(downloadAnchorNode); // required for firefox
      downloadAnchorNode.click();
      downloadAnchorNode.remove();
  }
}

window.gameAnalytics = new AnalyticsManager();
