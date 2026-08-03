// game.js - Core Game Controller for Neon Ridge
// NOTE: Dependencies are loaded via <script> tags in index.html

class GameController {
  constructor() {
    this.scene = null;
    this.camera = null;
    this.renderer = null;
    
    // Core game states: 'menu', 'playing', 'paused', 'gameover', 'shop'
    this.state = 'menu';
    this.score = 0;
    this.coinsCollectedThisRun = 0;
    this.distanceTraveled = 0;
    
    this.keys = {};
    this.touchXOffset = null; // Normalized value between -1 and 1
    this.touchStartX = 0;
    this.isTouchActive = false;
    
    // Objects
    this.playerMesh = null;
    this.playerOuterMesh = null; // Rotating wireframe
    this.starfield = null;
    this.particles = []; // Particle pool
    this.trailParticles = [];
    
    // Camera follow parameters
    this.camTargetOffset = new THREE.Vector3(0, 3.8, 10.0);
    this.camLookOffset = new THREE.Vector3(0, 0.5, -4.0);
    
    this.lastTime = 0;
    this.speedBlurIntensity = 0;
    this.screenShakeTime = 0;
    this.screenShakeIntensity = 0;
  }

  init() {
    // 1. Initialize Scene, Camera, Renderer
    const container = document.getElementById('game-container');
    const width = container.clientWidth;
    const height = container.clientHeight;

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x0a0a14, 0.0035);

    this.camera = new THREE.PerspectiveCamera(65, width / height, 0.1, 1000);
    this.camera.position.set(0, 5, 0);

    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setClearColor(0x05050f, 1.0);
    container.appendChild(this.renderer.domElement);

    // 2. Lights
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.25);
    this.scene.add(ambientLight);

    // Main direction light that casts shadows and follows player Z
    this.dirLight = new THREE.DirectionalLight(0xffffff, 0.85);
    this.dirLight.position.set(20, 40, 20);
    this.dirLight.castShadow = true;
    this.dirLight.shadow.mapSize.width = 1024;
    this.dirLight.shadow.mapSize.height = 1024;
    this.dirLight.shadow.camera.near = 0.5;
    this.dirLight.shadow.camera.far = 100;
    const d = 15;
    this.dirLight.shadow.camera.left = -d;
    this.dirLight.shadow.camera.right = d;
    this.dirLight.shadow.camera.top = d;
    this.dirLight.shadow.camera.bottom = -d;
    this.scene.add(this.dirLight);

    // Subtle neon overhead grid glow
    this.pointLight = new THREE.PointLight(0x00ffff, 1.5, 40);
    this.pointLight.castShadow = false;
    this.scene.add(this.pointLight);

    // 3. Subsystems
    window.gameTrack.init(this.scene);
    this.createPlayerMesh();
    this.createStarfield();

    // 4. Input Listeners
    this.initInput();

    // 5. Window Resize
    window.addEventListener('resize', () => this.onWindowResize());

    // 6. Start loop
    this.lastTime = performance.now();
    requestAnimationFrame((t) => this.loop(t));

    // Update UI elements from saved shop state
    this.updateUI();
  }

  createPlayerMesh() {
    const activeSkin = window.gameShop.getActiveSkin();
    
    // Group to hold the actual inner ball and outer wireframe
    this.playerGroup = new THREE.Group();
    
    // Inner reflective core
    const coreGeo = new THREE.SphereGeometry(0.8, 32, 32);
    const coreMat = new THREE.MeshStandardMaterial({
      color: activeSkin.color,
      emissive: activeSkin.emissive,
      roughness: 0.15,
      metalness: 0.85,
      flatShading: false
    });
    this.playerMesh = new THREE.Mesh(coreGeo, coreMat);
    this.playerMesh.castShadow = true;
    this.playerMesh.receiveShadow = true;
    this.playerGroup.add(this.playerMesh);

    // Outer rotating energy wireframe
    const outerGeo = new THREE.SphereGeometry(0.83, 12, 12);
    const outerMat = new THREE.MeshBasicMaterial({
      color: activeSkin.trailColor,
      wireframe: true,
      transparent: true,
      opacity: 0.4
    });
    this.playerOuterMesh = new THREE.Mesh(outerGeo, outerMat);
    this.playerGroup.add(this.playerOuterMesh);

    this.scene.add(this.playerGroup);
    
    // Match colors in track borders
    window.gameTrack.updateBordersColor(activeSkin.trailColor);
  }

  updatePlayerSkin() {
    if (this.playerGroup) {
      this.scene.remove(this.playerGroup);
      this.createPlayerMesh();
    }
  }

  createStarfield() {
    const starCount = 2000;
    const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(starCount * 3);
    const colors = new Float32Array(starCount * 3);

    for (let i = 0; i < starCount; i++) {
      // Scatter in a massive hollow cylinder around the track path
      const angle = Math.random() * Math.PI * 2;
      const radius = 90 + Math.random() * 200;
      positions[i * 3] = Math.cos(angle) * radius;
      positions[i * 3 + 1] = Math.sin(angle) * radius + 10; // offset vertically
      positions[i * 3 + 2] = -Math.random() * 1500; // Deep negative Z space

      // Random color variations (cyan, pink, white)
      const rand = Math.random();
      if (rand < 0.3) {
        colors[i * 3] = 0.0; colors[i * 3 + 1] = 1.0; colors[i * 3 + 2] = 1.0; // Cyan
      } else if (rand < 0.6) {
        colors[i * 3] = 1.0; colors[i * 3 + 1] = 0.0; colors[i * 3 + 2] = 0.9; // Pink
      } else {
        colors[i * 3] = 1.0; colors[i * 3 + 1] = 1.0; colors[i * 3 + 2] = 1.0; // White
      }
    }

    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const material = new THREE.PointsMaterial({
      size: 1.2,
      vertexColors: true,
      transparent: true,
      opacity: 0.8,
      sizeAttenuation: true
    });

    this.starfield = new THREE.Points(geometry, material);
    this.scene.add(this.starfield);
  }

  initInput() {
    // Keyboard inputs
    window.addEventListener('keydown', (e) => {
      this.keys[e.code] = true;
      
      // Auto-unlock AudioContext on first input
      if (window.gameAudio) window.gameAudio.resume();

      if (e.code === 'Escape' || e.code === 'KeyP') {
        this.togglePause();
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys[e.code] = false;
    });

    // Touch / Mouse steering logic
    const container = document.getElementById('game-container');
    
    const handleStart = (clientX) => {
      if (this.state !== 'playing') return;
      if (window.gameAudio) window.gameAudio.resume();
      this.touchStartX = clientX;
      this.isTouchActive = true;
    };

    const handleMove = (clientX) => {
      if (!this.isTouchActive) return;
      const deltaX = clientX - this.touchStartX;
      const screenWidth = container.clientWidth;
      // Map drag distance relative to screen width (-1.5 to 1.5 multiplier)
      this.touchXOffset = (deltaX / (screenWidth * 0.25));
      this.touchXOffset = Math.max(-1.0, Math.min(1.0, this.touchXOffset));
    };

    const handleEnd = () => {
      this.isTouchActive = false;
      this.touchXOffset = null;
    };

    // Mouse events
    container.addEventListener('mousedown', (e) => handleStart(e.clientX));
    container.addEventListener('mousemove', (e) => handleMove(e.clientX));
    window.addEventListener('mouseup', handleEnd);

    // Touch events
    container.addEventListener('touchstart', (e) => {
      if (e.touches.length > 0) handleStart(e.touches[0].clientX);
    }, { passive: true });

    container.addEventListener('touchmove', (e) => {
      if (e.touches.length > 0) handleMove(e.touches[0].clientX);
    }, { passive: true });
    
    container.addEventListener('touchend', handleEnd);

    // ============ MOBILE DOUBLE TAP & SWIPE JUMP ============
    let lastTapTime = 0;
    let touchStartY = 0;

    // Double Tap Detection
    container.addEventListener('touchstart', (e) => {
      if (this.state !== 'playing') return;
      
      const currentTime = new Date().getTime();
      const tapLength = currentTime - lastTapTime;
      
      // agar 300ms ke andar dusra tap hua = DOUBLE TAP
      if (tapLength < 300 && tapLength > 0) {
        const p = window.gamePhysics.player;
        if (p.isGrounded && !p.isJumping) {
          p.vy = window.gamePhysics.JUMP_FORCE;
          p.isGrounded = false;
          p.isJumping = true;
          if (window.gameAudio) window.gameAudio.playJump();
        }
      }
      
      lastTapTime = currentTime;
      touchStartY = e.touches[0].clientY;
    }, { passive: true });

    // Upward Swipe Detection
    container.addEventListener('touchmove', (e) => {
      if (this.state !== 'playing') return;
      
      const touchEndY = e.touches[0].clientY;
      const swipeDistance = touchStartY - touchEndY; // negative = down, positive = up
      
      // agar 80px se zyada upar ki taraf swipe = JUMP
      if (swipeDistance > 80) {
        const p = window.gamePhysics.player;
        if (p.isGrounded && !p.isJumping) {
          p.vy = window.gamePhysics.JUMP_FORCE;
          p.isGrounded = false;
          p.isJumping = true;
          if (window.gameAudio) window.gameAudio.playJump();
          touchStartY = touchEndY; // naya starting point
        }
      }
    }, { passive: true });
  }

  onWindowResize() {
    const container = document.getElementById('game-container');
    const width = container.clientWidth;
    const height = container.clientHeight;

    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();

    this.renderer.setSize(width, height);
  }

  // --- Particle Effects ---
  spawnSparkParticles(position, color, count = 15, scaleSpeed = 1.0) {
    for (let i = 0; i < count; i++) {
      const geo = new THREE.BoxGeometry(0.2, 0.2, 0.2);
      const mat = new THREE.MeshBasicMaterial({
        color: color,
        transparent: true,
        opacity: 1.0
      });
      const mesh = new THREE.Mesh(geo, mat);
      
      mesh.position.copy(position);
      
      // Random velocity vector
      const velocity = new THREE.Vector3(
        (Math.random() - 0.5) * 12,
        (Math.random() - 0.2) * 12 + 2, // Upward bias
        (Math.random() - 0.5) * 12
      );

      this.scene.add(mesh);
      this.particles.push({
        mesh: mesh,
        velocity: velocity,
        life: 0.6 + Math.random() * 0.4, // Seconds
        maxLife: 1.0,
        scaleSpeed: scaleSpeed
      });
    }
  }

  spawnTrailParticle() {
    if (!this.playerGroup || this.state !== 'playing') return;
    
    const activeSkin = window.gameShop.getActiveSkin();
    
    // Decimate to prevent overload: spawn particle every frame but alternate colors if rainbow
    let color = activeSkin.trailColor;
    if (activeSkin.rainbow) {
      color = new THREE.Color().setHSL((Date.now() % 3000) / 3000, 1.0, 0.5).getHex();
    }
    
    const geo = new THREE.SphereGeometry(0.35 + Math.random() * 0.15, 8, 8);
    const mat = new THREE.MeshBasicMaterial({
      color: color,
      transparent: true,
      opacity: 0.65
    });
    
    const mesh = new THREE.Mesh(geo, mat);
    // Position slightly behind and under the player
    mesh.position.copy(this.playerGroup.position);
    mesh.position.y -= 0.2;
    mesh.position.z += 0.4;
    
    this.scene.add(mesh);
    this.trailParticles.push({
      mesh: mesh,
      decay: 1.5 + Math.random() * 1.5, // Fades out in X seconds
      life: 0.5
    });
  }

  updateParticles(delta) {
    // 1. Spark Particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= delta;
      
      // Apply gravity to sparks
      p.velocity.y -= 15.0 * delta;
      p.mesh.position.addScaledVector(p.velocity, delta);
      
      // Fade and shrink
      p.mesh.scale.subScalar(p.scaleSpeed * delta);
      p.mesh.material.opacity = p.life;
      
      if (p.life <= 0 || p.mesh.scale.x <= 0) {
        this.scene.remove(p.mesh);
        p.mesh.geometry.dispose();
        p.mesh.material.dispose();
        this.particles.splice(i, 1);
      }
    }

    // 2. Trail Particles
    for (let i = this.trailParticles.length - 1; i >= 0; i--) {
      const tp = this.trailParticles[i];
      tp.life -= delta * tp.decay;
      
      tp.mesh.material.opacity = Math.max(0, tp.life);
      // Shrink size
      tp.mesh.scale.setScalar(tp.life);
      
      // Pull slightly backwards
      tp.mesh.position.z += 1.5 * delta;

      if (tp.life <= 0) {
        this.scene.remove(tp.mesh);
        tp.mesh.geometry.dispose();
        tp.mesh.material.dispose();
        this.trailParticles.splice(i, 1);
      }
    }
  }

  triggerScreenShake(duration, intensity) {
    this.screenShakeTime = duration;
    this.screenShakeIntensity = intensity;
  }

  // --- Game Loop ---
  loop(time) {
    const delta = Math.min((time - this.lastTime) / 1000, 0.1); // Limit large jumps
    this.lastTime = time;

    this.updateState(delta);
    this.render();

    requestAnimationFrame((t) => this.loop(t));
  }

  updateState(delta) {
    const physics = window.gamePhysics;
    const activeSkin = window.gameShop.getActiveSkin();

    // 1. Rainbow color updates
    if (activeSkin.rainbow && this.playerMesh) {
      const hue = (Date.now() % 4000) / 4000;
      const c = new THREE.Color().setHSL(hue, 1.0, 0.5);
      this.playerMesh.material.color.copy(c);
      this.playerMesh.material.emissive.copy(c).multiplyScalar(0.3);
      this.playerOuterMesh.material.color.copy(c);
      window.gameTrack.updateBordersColor(c.getHex());
    }

    if (this.state === 'playing') {
      // Rotate player wireframes based on rolling velocity
      if (this.playerMesh && this.playerOuterMesh) {
        // Roll rotation around horizontal axis
        const rollSpeed = physics.currentForwardSpeed * 0.1;
        this.playerMesh.rotation.x -= rollSpeed * delta;
        this.playerOuterMesh.rotation.y += delta * 1.5;
        this.playerOuterMesh.rotation.z -= delta * 0.8;
      }

      // Physics update
      physics.update(
        delta, 
        this.keys, 
        this.touchXOffset,
        window.gameTrack.difficulty,
        // On Crash
        (reason) => this.onPlayerCrash(reason),
        // On Collect Gem (Now Coin)
        (worldPos) => {
          this.score += 10 * window.gameShop.getTotalCoinMultiplier();
          this.coinsCollectedThisRun++;
          this.spawnSparkParticles(worldPos, 0xffd700, 15, 1.2);
          this.updateHUD();
        },
        // On Collect Speed Boost
        (worldPos) => {
          this.score += 50 * window.gameShop.getTotalCoinMultiplier();
          this.spawnSparkParticles(worldPos, 0x00ff66, 25, 0.8);
          this.triggerScreenShake(0.4, 0.15);
          this.updateHUD();
          
          if (window.gamePhysics.currentForwardSpeed > 200) {
              this.coinsCollectedThisRun += 100; // Speed challenge bonus
              if (window.gameNotifications) window.gameNotifications.show("Speed Bonus! +100 Coins", "reward");
          }
        }
      );

      // Score increases passively by rolling forward (negative Z distance)
      this.distanceTraveled = Math.floor(Math.abs(physics.player.z + 10));
      const baseScore = Math.floor(this.distanceTraveled / 4) + this.coinsCollectedThisRun * 50;
      this.score = Math.floor(baseScore * window.gameShop.getTotalCoinMultiplier());

      // Generate/clean track
      window.gameTrack.update(physics.player.z, delta);

      // Update positions of player meshes
      if (this.playerGroup) {
        this.playerGroup.position.set(physics.player.x, physics.player.y, physics.player.z);
      }

      // Spawning trail particles
      const trailSpawnInterval = physics.player.boostTimer > 0 ? 1 : 2;
      if (Math.random() < 0.65) {
        this.spawnTrailParticle();
      }

      // Speed lighting visual effect
      if (this.pointLight) {
        this.pointLight.position.set(physics.player.x, physics.player.y + 3, physics.player.z - 2);
        
        // Glow stronger on speed boost
        const targetColor = physics.player.boostTimer > 0 ? 0x00ff66 : activeSkin.color;
        this.pointLight.color.setHex(targetColor);
        this.pointLight.intensity = physics.player.boostTimer > 0 ? 2.5 : 1.2;
      }

      // Follow Camera logic
      if (this.camera) {
        const targetCamPos = new THREE.Vector3()
          .copy(physics.player)
          .add(this.camTargetOffset);
        
        // Speed field of view scaling (gives high speed illusion)
        const targetFov = 65 + (physics.currentForwardSpeed - physics.BASE_FORWARD_SPEED) * 0.4;
        this.camera.fov += (targetFov - this.camera.fov) * 0.1;
        this.camera.updateProjectionMatrix();

        // Smooth camera damping (delta independent)
        const lerpFactor = 1.0 - Math.pow(0.001, delta);
        this.camera.position.lerp(targetCamPos, lerpFactor);
        
        // Camera look target slightly ahead of ball
        const lookTarget = new THREE.Vector3()
          .copy(physics.player)
          .add(this.camLookOffset);
        this.camera.lookAt(lookTarget);
      }

      // Update directional light to shadow the track segments near player
      if (this.dirLight) {
        this.dirLight.position.set(physics.player.x + 25, physics.player.y + 45, physics.player.z + 10);
        this.dirLight.target = this.playerGroup;
      }

      this.updateHUD();
    } else if (this.state === 'gameover') {
      // Slowly slow camera down and shift down
      if (this.camera) {
        const lookTarget = new THREE.Vector3(physics.player.x, physics.player.y, physics.player.z);
        this.camera.lookAt(lookTarget);
        this.camera.position.y += (physics.player.y + 2.0 - this.camera.position.y) * delta * 0.5;
        this.camera.position.z += (physics.player.z + 8.0 - this.camera.position.z) * delta * 0.5;
      }
    } else if (this.state === 'menu' || this.state === 'shop') {
      // Idle slow spin of stars and camera angle panning
      if (this.starfield) {
        this.starfield.rotation.y += delta * 0.015;
      }
      if (this.camera) {
        const t = performance.now() * 0.0003;
        this.camera.position.set(Math.sin(t) * 12, 6, Math.cos(t) * 12 - 10);
        this.camera.lookAt(new THREE.Vector3(0, 1.5, -10));
      }
    }

    // Apply Screen Shake
    if (this.screenShakeTime > 0 && this.camera) {
      this.screenShakeTime -= delta;
      const shakeX = (Math.random() - 0.5) * this.screenShakeIntensity;
      const shakeY = (Math.random() - 0.5) * this.screenShakeIntensity;
      const shakeZ = (Math.random() - 0.5) * this.screenShakeIntensity;
      this.camera.position.x += shakeX;
      this.camera.position.y += shakeY;
      this.camera.position.z += shakeZ;
    }

    // 2. Always update particles (even in game over explosion)
    this.updateParticles(delta);
    
    // 3. Stop background movement if crashed
    if (this.state === 'gameover') {
       // Optional: slowly decelerate background elements if needed, but for now we freeze them.
    }
  }

  render() {
    if (this.renderer && this.scene && this.camera) {
      this.renderer.render(this.scene, this.camera);
    }
  }

  // --- State Controllers ---
  startGame() {
    this.state = 'playing';
    this.score = 0;
    this.coinsCollectedThisRun = 0;
    this.distanceTraveled = 0;
    
    // Reset engines
    window.gamePhysics.reset();
    window.gameTrack.reset();
    
    // Clear particles
    this.particles.forEach(p => this.scene.remove(p.mesh));
    this.particles = [];
    this.trailParticles.forEach(p => this.scene.remove(p.mesh));
    this.trailParticles = [];

    // Ensure meshes visible and correctly positioned
    if (this.playerGroup) {
      this.playerGroup.position.set(0, 1.55, -10);
      this.playerMesh.visible = true;
      this.playerOuterMesh.visible = true;
    }
    
    // Snap camera back to start immediately to avoid sweeping from death pos
    this.camera.position.set(0, 6, 0);
    this.camera.lookAt(new THREE.Vector3(0, 1.5, -10));

    this.updateHUD();
    
    // UI hide overlay
    document.getElementById('ui-layer').classList.add('hidden');
    document.getElementById('gameover-screen').classList.add('hidden');
    document.getElementById('shop-screen').classList.add('hidden');
    document.getElementById('hud').classList.remove('hidden');

    if (window.gameAudio) {
      window.gameAudio.startMusic();
    }
  }

  onPlayerCrash(reason) {
    this.state = 'gameover';
    this.triggerScreenShake(0.8, 0.4);
    
    // Explode player ball
    if (this.playerMesh) {
      this.spawnSparkParticles(this.playerGroup.position, window.gameShop.getActiveSkin().trailColor, 80, 0.5);
      this.playerMesh.visible = false;
      this.playerOuterMesh.visible = false;
    }

    if (window.gameAudio) {
      window.gameAudio.stopMusic();
    }
    
    if (window.gameAnalytics) {
        window.gameAnalytics.trackCrash(this.score, this.distanceTraveled);
    }
    
    // Anti-Cheat (Phase 1 MVP)
    // Validate if score is physically possible based on distance
    const maxPossibleScore = (this.distanceTraveled / 4 + this.coinsCollectedThisRun * 50) * window.gameShop.getTotalCoinMultiplier() * 1.5; // giving 50% buffer
    let isCheating = false;
    if (this.score > maxPossibleScore && this.distanceTraveled > 100) {
        isCheating = true;
        console.warn("Anti-cheat: Improbable score detected.", this.score, maxPossibleScore);
        if (window.gameNotifications) window.gameNotifications.show("Suspicious gameplay detected. Score invalidated.", "challenge");
    }

    // Calculate Final Coins
    const distanceCoins = Math.floor(this.distanceTraveled / 100) * 10;
    const bonusCoins = this.coinsCollectedThisRun * 5; // 5 coins per pickup
    this.finalBaseCoins = distanceCoins + bonusCoins;

    // Check highscore
    let isNewHigh = false;
    if (!isCheating) {
        isNewHigh = window.gameShop.updateHighScore(this.score);
    }

    // Show Game Over UI
    setTimeout(() => {
      document.getElementById('final-score').innerText = this.score;
      document.getElementById('final-coins').innerText = `+${this.finalBaseCoins}`;
      
      const hsText = document.getElementById('gameover-highscore');
      if (isNewHigh) {
        hsText.innerText = "New Personal Best! 🔥";
        hsText.style.color = "#00ff66";
      } else {
        hsText.innerText = `High Score: ${window.gameShop.getHighScore()}`;
        hsText.style.color = "rgba(255, 255, 255, 0.7)";
      }

      document.getElementById('gameover-screen').classList.remove('hidden');
      document.getElementById('hud').classList.add('hidden');
      this.updateUI();
      
      // Update Leaderboard display
      if (window.gameLeaderboard) {
          const rank = window.gameLeaderboard.getPlayerRank(this.score);
          const badge = window.gameLeaderboard.getBadge(rank);
          document.getElementById('gameover-rank').innerText = `${badge} Rank #${rank}`;
      }
    }, 1200);
  }

  togglePause() {
    if (this.state !== 'playing' && this.state !== 'paused') return;
    
    if (this.state === 'playing') {
      this.state = 'paused';
      document.getElementById('pause-screen').classList.remove('hidden');
      if (window.gameAudio) window.gameAudio.stopMusic();
    } else {
      this.state = 'playing';
      document.getElementById('pause-screen').classList.add('hidden');
      if (window.gameAudio) window.gameAudio.startMusic();
      this.lastTime = performance.now();
    }
  }

  openShop() {
    this.state = 'shop';
    document.getElementById('ui-layer').classList.add('hidden');
    document.getElementById('gameover-screen').classList.add('hidden');
    document.getElementById('shop-screen').classList.remove('hidden');
    
    this.renderShopList();
  }

  closeShop() {
    this.state = 'menu';
    document.getElementById('shop-screen').classList.add('hidden');
    document.getElementById('main-menu').classList.remove('hidden');
    document.getElementById('ui-layer').classList.remove('hidden');
    this.updateUI();
  }

  // --- UI Interactions ---
  updateUI() {
    const shop = window.gameShop;
    
    // Update global menus high score and gems count
    document.getElementById('menu-highscore').innerText = shop.getHighScore();
    document.getElementById('menu-coins').innerText = shop.getCoins();
    document.getElementById('menu-gems').innerText = shop.getGems();
    document.getElementById('shop-coins').innerText = shop.getCoins();
    document.getElementById('shop-gems').innerText = shop.getGems();
  }

  updateHUD() {
    document.getElementById('hud-score').innerText = this.score;
    document.getElementById('hud-coins').innerText = this.coinsCollectedThisRun;
    
    // Speed display
    const speedKmh = Math.floor(window.gamePhysics.currentForwardSpeed * 4);
    document.getElementById('hud-speed').innerText = `${speedKmh} km/h`;
    
    // Speed Bar visual length
    const speedProgress = Math.min(100, ((window.gamePhysics.currentForwardSpeed - 24) / (50 - 24)) * 100);
    const speedBar = document.getElementById('hud-speed-bar-fill');
    if (speedBar) {
      speedBar.style.width = `${speedProgress}%`;
      // If boosting, make it green, else magenta/blue
      if (window.gamePhysics.player.boostTimer > 0) {
        speedBar.style.background = 'linear-gradient(90deg, #00ff66, #00ffaa)';
      } else {
        speedBar.style.background = 'linear-gradient(90deg, #ff007f, #00ffff)';
      }
    }
  }

  renderShopList() {
    const shop = window.gameShop;
    const listContainer = document.getElementById('skins-list');
    listContainer.innerHTML = '';

    const skins = shop.getSkins();
    const activeSkin = shop.getActiveSkin();
    const unlocked = shop.unlockedSkins;

    skins.forEach(skin => {
      const card = document.createElement('div');
      card.className = `shop-card ${skin.id === activeSkin.id ? 'active' : ''}`;
      
      let glowHex = `#${skin.color.toString(16).padStart(6, '0')}`;
      card.style.borderColor = glowHex;
      card.style.boxShadow = skin.id === activeSkin.id ? `0 0 15px ${glowHex}88, inset 0 0 10px ${glowHex}22` : 'none';

      // Title & category
      let badgeHtml = '';
      if (skin.type !== 'standard') {
        badgeHtml = `<span class="skin-badge" style="background-color: ${glowHex}">${skin.type.toUpperCase()}</span>`;
      }

      // Check buy status
      let actionBtnHtml = '';
      if (unlocked.includes(skin.id)) {
        if (skin.id === activeSkin.id) {
          actionBtnHtml = `<button class="shop-btn selected" disabled>Selected</button>`;
        } else {
          actionBtnHtml = `<button class="shop-btn select" data-id="${skin.id}">Equip</button>`;
        }
      } else {
        actionBtnHtml = `<button class="shop-btn buy" data-id="${skin.id}" data-cost="${skin.cost}">
          <img src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='%23ffd700'%3E%3Cpath d='M12 2L2 22h20L12 2z'/%3E%3C/svg%3E" class="gem-icon-small" /> ${skin.cost}
        </button>`;
      }

      card.innerHTML = `
        <div class="skin-preview-sphere" style="background: radial-gradient(circle at 35% 35%, #fff, ${glowHex} 60%, %23000)"></div>
        <div class="shop-card-info">
          <h3>${skin.name} ${badgeHtml}</h3>
          <p>${skin.rainbow ? 'Cycles rainbow spectrum dynamically' : 'Classic high intensity neon'}</p>
        </div>
        <div class="shop-card-action">
          ${actionBtnHtml}
        </div>
      `;

      listContainer.appendChild(card);
    });

    // Add Shop Upgrades Section (Multiplier Upgrade)
    const upgradesContainer = document.getElementById('upgrades-list');
    if (upgradesContainer) upgradesContainer.innerHTML = '';

    const nextUpgrade = shop.getNextMultiplierUpgrade();
    const currentMult = shop.getMultiplierUpgrade();
    const totalMult = shop.getTotalCoinMultiplier();

    const upgradeCard = document.createElement('div');
    upgradeCard.className = 'shop-card upgrade-card';
    
    let upgradeBtnHtml = '';
    if (nextUpgrade) {
      upgradeBtnHtml = `<button class="shop-btn buy-upgrade" data-cost="${nextUpgrade.cost}">
        <span class="coin-icon-small">🪙</span> ${nextUpgrade.cost}
      </button>`;
    } else {
      upgradeBtnHtml = `<button class="shop-btn selected" disabled>MAX LEVEL</button>`;
    }

    upgradeCard.innerHTML = `
      <div class="upgrade-icon">🚀</div>
      <div class="shop-card-info">
        <h3>Score Multiplier Upgrade <span class="skin-badge level">LV. ${shop.multiplierLevel}/5</span></h3>
        <p>Current Total Multiplier: <strong>${totalMult.toFixed(1)}x</strong> (Includes Premium). ${nextUpgrade ? `Next Level: <strong>${nextUpgrade.multiplier.toFixed(1)}x</strong> base` : 'Maximum multiplier reached!'}</p>
      </div>
      <div class="shop-card-action">
        ${upgradeBtnHtml}
      </div>
    `;
    if (upgradesContainer) upgradesContainer.appendChild(upgradeCard);

    // Bind event listeners to new buttons
    this.bindShopEvents();
  }

  bindShopEvents() {
    const shop = window.gameShop;

    // Equip skin
    document.querySelectorAll('.shop-btn.select').forEach(btn => {
      btn.addEventListener('click', (e) => {
        if (window.gameAudio) window.gameAudio.playClick();
        const id = e.target.getAttribute('data-id');
        shop.selectSkin(id);
        this.updatePlayerSkin();
        this.renderShopList();
        this.updateUI();
      });
    });

    // Purchase skin
    document.querySelectorAll('.shop-btn.buy').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const id = e.currentTarget.getAttribute('data-id');
        const res = shop.purchaseSkin(id);
        if (res.success) {
          if (window.gameAudio) {
            window.gameAudio.playCollect();
            setTimeout(() => window.gameAudio.playJump(), 100);
          }
          this.updatePlayerSkin();
          this.renderShopList();
          this.updateUI();
        } else {
          // Flash gems indicators red
          const gemsCounters = document.querySelectorAll('.gems-indicator');
          gemsCounters.forEach(cnt => {
            cnt.classList.add('error-shake');
            setTimeout(() => cnt.classList.remove('error-shake'), 500);
          });
          if (window.gameAudio) window.gameAudio.playClick();
        }
      });
    });

    // Buy Upgrade
    const upgradeBtn = document.querySelector('.shop-btn.buy-upgrade');
    if (upgradeBtn) {
      upgradeBtn.addEventListener('click', () => {
        const res = shop.upgradeMultiplier();
        if (res.success) {
          if (window.gameAudio) {
            window.gameAudio.playCollect();
            setTimeout(() => window.gameAudio.playJump(), 100);
          }
          this.renderShopList();
          this.updateUI();
        } else {
          const gemsCounters = document.querySelectorAll('.gems-indicator');
          gemsCounters.forEach(cnt => {
            cnt.classList.add('error-shake');
            setTimeout(() => cnt.classList.remove('error-shake'), 500);
          });
          if (window.gameAudio) window.gameAudio.playClick();
        }
      });
    }
  }
}

// Instantiate controller
window.gameController = new GameController();
if (document.readyState === 'complete' || document.readyState === 'interactive') {
  window.gameController.init();
} else {
  window.addEventListener('DOMContentLoaded', () => {
    window.gameController.init();
  });
}
