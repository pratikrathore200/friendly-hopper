// leaderboard.js - Leaderboard logic and mock data for Phase 1

class LeaderboardManager {
  constructor() {
    this.global = [];
    this.friends = [];
    this.weekly = [];
    
    // Default friends (Mock data)
    this.mockFriends = [
      { name: 'ShadowX', isFriend: true },
      { name: 'NeonKing', isFriend: true },
      { name: 'TurboRider', isFriend: true },
      { name: 'CyberPunk', isFriend: true },
      { name: 'VaporDave', isFriend: true },
      { name: 'RetroGal', isFriend: true },
      { name: 'GlitchMaster', isFriend: true }
    ];

    this.initializeMockData();
  }

  initializeMockData() {
    // Generate 100 mock global entries with decreasing scores
    let currentScore = 12500;
    for (let i = 1; i <= 100; i++) {
      // Small random drops to make it look realistic
      currentScore -= Math.floor(Math.random() * 150) + 10;
      
      const isFriend = i % 15 === 0; // Some random global people are friends
      let name = `Player${Math.floor(Math.random() * 9000) + 1000}`;
      
      if (isFriend && this.mockFriends.length > 0) {
          name = this.mockFriends.pop().name;
      }
      
      const entry = {
        name: name,
        score: currentScore,
        isFriend: isFriend,
        rank: i
      };
      
      this.global.push(entry);
    }

    // Weekly is just slightly randomized global
    this.weekly = this.global.map((g, index) => {
        return {
            name: g.name,
            score: Math.floor(g.score * 0.8), // Lower scores since it's weekly
            isFriend: g.isFriend,
            rank: index + 1
        };
    }).sort((a, b) => b.score - a.score);
    // Re-rank
    this.weekly.forEach((w, i) => w.rank = i + 1);

    this.updateFriendsList();
  }

  updateFriendsList() {
    this.friends = this.global.filter(entry => entry.isFriend);
    // Re-rank friends list
    this.friends.forEach((f, i) => f.friendRank = i + 1);
  }

  submitScore(playerName, score) {
    // Add the player's score to the local lists
    const playerEntry = { name: playerName, score: score, isPlayer: true };
    
    // Remove existing player entry if any
    this.global = this.global.filter(e => !e.isPlayer);
    this.global.push(playerEntry);
    this.global.sort((a, b) => b.score - a.score);
    
    // Re-rank
    this.global.forEach((e, i) => e.rank = i + 1);

    // Also update weekly
    this.weekly = this.weekly.filter(e => !e.isPlayer);
    this.weekly.push({ ...playerEntry });
    this.weekly.sort((a, b) => b.score - a.score);
    this.weekly.forEach((e, i) => e.rank = i + 1);
    
    // Update friends
    this.friends = this.friends.filter(e => !e.isPlayer);
    this.friends.push({ ...playerEntry, friendRank: 0 });
    this.friends.sort((a, b) => b.score - a.score);
    this.friends.forEach((e, i) => e.friendRank = i + 1);
  }

  getPlayerRank(score, type = 'global') {
      const list = type === 'weekly' ? this.weekly : this.global;
      let rank = 1;
      for (const entry of list) {
          if (score >= entry.score) {
              return rank;
          }
          rank++;
      }
      return rank;
  }

  getBadge(rank) {
    if (rank >= 1 && rank <= 10) return '🥇'; // Legendary
    if (rank >= 11 && rank <= 50) return '🥈'; // Elite
    if (rank >= 51 && rank <= 100) return '🥉'; // Expert
    return '⭐'; // Rising Star
  }

  getTopGlobal(limit = 10) {
      return this.global.slice(0, limit);
  }

  getTopWeekly(limit = 10) {
      return this.weekly.slice(0, limit);
  }
}

window.gameLeaderboard = new LeaderboardManager();
