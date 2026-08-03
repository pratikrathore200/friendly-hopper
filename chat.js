// chat.js - Chat MVP logic

class ChatManager {
  constructor() {
    this.messages = [];
    
    // Mock conversations for FTUE
    this.conversations = {
      'ShadowX': [
        { sender: 'ShadowX', text: "bro you're slow 😂", time: Date.now() - 120000, type: 'text' }
      ],
      'RetroGal': [
        { sender: 'RetroGal', text: "gg wp", time: Date.now() - 3600000, type: 'text' }
      ]
    };
  }

  getFriendsList() {
    // Merge from leaderboard if available
    let friends = [];
    if (window.gameLeaderboard) {
       friends = window.gameLeaderboard.friends.map(f => ({
           name: f.name,
           score: f.score,
           isOnline: Math.random() > 0.5 // Random online status for mock
       }));
    }
    return friends;
  }

  getConversation(friendName) {
    if (!this.conversations[friendName]) {
        this.conversations[friendName] = [];
    }
    return this.conversations[friendName];
  }

  sendMessage(friendName, text) {
    const convo = this.getConversation(friendName);
    convo.push({
        sender: 'YOU',
        text: text,
        time: Date.now(),
        type: 'text'
    });
    
    // Simulate a reply
    setTimeout(() => {
        this.receiveMessage(friendName, "I am busy rolling right now. BRB.");
    }, 4000);
  }

  receiveMessage(friendName, text) {
    const convo = this.getConversation(friendName);
    convo.push({
        sender: friendName,
        text: text,
        time: Date.now(),
        type: 'text'
    });
    
    if (window.gameNotifications) {
        window.gameNotifications.show(`New message from ${friendName}`, 'info');
    }
    
    // Trigger UI update if chat is open (to be handled in index.html)
    const event = new CustomEvent('chatUpdated', { detail: { friendName } });
    window.dispatchEvent(event);
  }

  sendChallenge(friendName) {
      if (window.gameLeaderboard && window.gameLeaderboard.global) {
          const myScore = window.gameShop.getHighScore();
          this.sendMessage(friendName, `I challenge you! My high score is ${myScore}. Beat that!`);
          
          if (window.gameNotifications) {
              window.gameNotifications.show(`Challenge sent to ${friendName}!`, 'social');
          }
      }
  }
}

window.gameChat = new ChatManager();
