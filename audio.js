// audio.js - Procedural Web Audio Synth for Neon Ridge

class AudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.sfxGain = null;
    this.musicGain = null;
    
    this.isMuted = false;
    this.musicVolume = 0.25;
    this.sfxVolume = 0.6;
    
    // Music state
    this.isPlayingMusic = false;
    this.musicTimer = null;
    this.tempo = 125; // BPM
    this.stepTime = 60 / this.tempo / 2; // Eighth notes
    this.currentStep = 0;
    
    // Scale: minor pentatonic in A (A, C, D, E, G)
    this.scale = [110.00, 130.81, 146.83, 164.81, 196.00, 220.00, 261.63, 293.66, 329.63, 392.00];
    // Bassline notes (A1, A1, C2, C2, G1, G1, D2, D2)
    this.bassNotes = [55.00, 55.00, 65.41, 65.41, 49.00, 49.00, 73.42, 73.42];
  }

  init() {
    if (this.ctx) return;
    
    // Initialize Web Audio
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AudioContextClass();
    
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.setValueAtTime(1.0, this.ctx.currentTime);
    this.masterGain.connect(this.ctx.destination);
    
    this.sfxGain = this.ctx.createGain();
    this.sfxGain.gain.setValueAtTime(this.sfxVolume, this.ctx.currentTime);
    this.sfxGain.connect(this.masterGain);
    
    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.setValueAtTime(this.musicVolume, this.ctx.currentTime);
    this.musicGain.connect(this.masterGain);
  }

  resume() {
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  // SFX: Play jump sound
  playJump() {
    this.init();
    this.resume();
    if (this.isMuted) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(150, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(600, this.ctx.currentTime + 0.15);
    
    gain.gain.setValueAtTime(0.3, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.18);
    
    osc.connect(gain);
    gain.connect(this.sfxGain);
    
    osc.start();
    osc.stop(this.ctx.currentTime + 0.2);
  }

  // SFX: Play gem collection sound
  playCollect() {
    this.init();
    this.resume();
    if (this.isMuted) return;

    const now = this.ctx.currentTime;
    
    // First high note
    const osc1 = this.ctx.createOscillator();
    const gain1 = this.ctx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(880, now); // A5
    osc1.frequency.setValueAtTime(1318.51, now + 0.08); // E6
    
    gain1.gain.setValueAtTime(0.15, now);
    gain1.gain.exponentialRampToValueAtTime(0.01, now + 0.25);
    
    osc1.connect(gain1);
    gain1.connect(this.sfxGain);
    
    osc1.start();
    osc1.stop(now + 0.3);
  }

  // SFX: Play crash/explosion sound
  playCrash() {
    this.init();
    this.resume();
    if (this.isMuted) return;

    const now = this.ctx.currentTime;
    const duration = 1.2;
    
    // White noise buffer
    const bufferSize = this.ctx.sampleRate * duration;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    
    // Filter noise to sound like explosion
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(800, now);
    filter.frequency.exponentialRampToValueAtTime(10, now + duration);
    
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.8, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + duration);
    
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    
    // Sub bass rumble for extra weight
    const subOsc = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    subOsc.type = 'sine';
    subOsc.frequency.setValueAtTime(100, now);
    subOsc.frequency.exponentialRampToValueAtTime(20, now + 0.4);
    subGain.gain.setValueAtTime(0.5, now);
    subGain.gain.exponentialRampToValueAtTime(0.01, now + 0.4);
    
    subOsc.connect(subGain);
    subGain.connect(this.sfxGain);
    
    noise.start(now);
    subOsc.start(now);
    
    noise.stop(now + duration);
    subOsc.stop(now + 0.5);
  }

  // SFX: Menu click sound
  playClick() {
    this.init();
    this.resume();
    if (this.isMuted) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    
    osc.type = 'sine';
    osc.frequency.setValueAtTime(600, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(300, this.ctx.currentTime + 0.05);
    
    gain.gain.setValueAtTime(0.15, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.06);
    
    osc.connect(gain);
    gain.connect(this.sfxGain);
    
    osc.start();
    osc.stop(this.ctx.currentTime + 0.07);
  }

  // Procedural Synthwave Music Loop
  startMusic() {
    this.init();
    this.resume();
    if (this.isPlayingMusic) return;
    
    this.isPlayingMusic = true;
    this.currentStep = 0;
    
    const scheduleNext = () => {
      if (!this.isPlayingMusic) return;
      
      const now = this.ctx.currentTime;
      this.playMusicStep(this.currentStep, now);
      
      this.currentStep = (this.currentStep + 1) % 16;
      this.musicTimer = setTimeout(scheduleNext, this.stepTime * 1000);
    };
    
    scheduleNext();
  }

  stopMusic() {
    this.isPlayingMusic = false;
    if (this.musicTimer) {
      clearTimeout(this.musicTimer);
      this.musicTimer = null;
    }
  }

  playMusicStep(step, time) {
    if (this.isMuted) return;
    
    // 1. Kick Drum on steps 0, 4, 8, 12
    if (step % 4 === 0) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.frequency.setValueAtTime(150, time);
      osc.frequency.exponentialRampToValueAtTime(45, time + 0.12);
      
      gain.gain.setValueAtTime(0.4, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.15);
      
      osc.connect(gain);
      gain.connect(this.musicGain);
      osc.start(time);
      osc.stop(time + 0.16);
    }
    
    // 2. Snare / Hi-Hat on steps 2, 6, 10, 14
    if (step % 4 === 2) {
      // Noise burst for snare
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(180, time);
      gain.gain.setValueAtTime(0.08, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.08);
      osc.connect(gain);
      gain.connect(this.musicGain);
      osc.start(time);
      osc.stop(time + 0.1);
    } else if (step % 2 === 1) {
      // Short hi-hat noise burst on odd steps
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(4000, time);
      gain.gain.setValueAtTime(0.02, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.03);
      osc.connect(gain);
      gain.connect(this.musicGain);
      osc.start(time);
      osc.stop(time + 0.04);
    }

    // 3. Bassline on eighth notes (every step)
    // The bassline repeats A1, A1, C2, C2, G1, G1, D2, D2
    const bassIndex = Math.floor(step / 2) % this.bassNotes.length;
    const bassFreq = this.bassNotes[bassIndex];
    
    const bassOsc = this.ctx.createOscillator();
    const bassFilter = this.ctx.createBiquadFilter();
    const bassGain = this.ctx.createGain();
    
    bassOsc.type = 'sawtooth';
    bassOsc.frequency.setValueAtTime(bassFreq, time);
    
    bassFilter.type = 'lowpass';
    bassFilter.frequency.setValueAtTime(180, time);
    
    // Slap filter envelope
    bassFilter.frequency.exponentialRampToValueAtTime(80, time + this.stepTime * 0.8);
    
    // Slightly longer bass on on-beats
    const noteLen = (step % 2 === 0) ? this.stepTime * 0.8 : this.stepTime * 0.5;
    
    bassGain.gain.setValueAtTime(0.12, time);
    bassGain.gain.exponentialRampToValueAtTime(0.001, time + noteLen);
    
    bassOsc.connect(bassFilter);
    bassFilter.connect(bassGain);
    bassGain.connect(this.musicGain);
    
    bassOsc.start(time);
    bassOsc.stop(time + noteLen);

    // 4. Arpeggiator Lead Synth (played only on certain steps to make it less repetitive)
    // Plays a fast neon arpeggio in the key of A minor pentatonic
    const leadPatterns = [
      [5, 7, 8, 7, 5, 8, 7, 5], // Lead sequence 1
      [7, 8, 9, 8, 7, 9, 8, 7]  // Lead sequence 2
    ];
    
    const isPlayingLead = (Math.floor(step / 16) % 2 === 0); // Alternate bars
    
    if (isPlayingLead && (step % 2 === 0)) {
      const pattern = leadPatterns[Math.floor(step / 32) % leadPatterns.length];
      const scaleIndex = pattern[Math.floor(step / 2) % pattern.length];
      const leadFreq = this.scale[scaleIndex];
      
      const leadOsc = this.ctx.createOscillator();
      const leadGain = this.ctx.createGain();
      const leadDelay = this.ctx.createDelay();
      const delayGain = this.ctx.createGain();
      
      leadOsc.type = 'triangle';
      leadOsc.frequency.setValueAtTime(leadFreq, time);
      
      leadGain.gain.setValueAtTime(0.05, time);
      leadGain.gain.exponentialRampToValueAtTime(0.001, time + this.stepTime * 1.5);
      
      // Delay effect for depth
      leadDelay.delayTime.setValueAtTime(this.stepTime * 0.75, time);
      delayGain.gain.setValueAtTime(0.2, time);
      
      leadOsc.connect(leadGain);
      
      // Connect delay
      leadGain.connect(leadDelay);
      leadDelay.connect(delayGain);
      delayGain.connect(this.musicGain);
      
      leadGain.connect(this.musicGain);
      
      leadOsc.start(time);
      leadOsc.stop(time + this.stepTime * 1.6);
    }
  }

  toggleMute() {
    this.isMuted = !this.isMuted;
    if (this.masterGain) {
      this.masterGain.gain.setValueAtTime(this.isMuted ? 0 : 1, this.ctx.currentTime);
    }
    return this.isMuted;
  }
}

// Export a singleton instance
window.gameAudio = new AudioEngine();
