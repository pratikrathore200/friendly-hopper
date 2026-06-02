// physics.js - Custom Arcade Physics for Neon Ridge

class PhysicsEngine {
  constructor() {
    this.player = {
      x: 0,
      y: 1.5 + 0.8, // segment top + radius
      z: -10, // Start slightly forward
      radius: 0.8,
      vx: 0,
      vy: 0,
      vz: 0,
      isGrounded: true,
      isJumping: false,
      boostTimer: 0,
      crashed: false,
      crashReason: ''
    };

    // Constants
    this.GRAVITY = -32.0;
    this.JUMP_FORCE = 12.5;
    this.STEER_ACCEL = 55.0;
    this.STEER_DRAG = 8.0;
    this.STEER_SPEED_MAX = 18.0;
    
    this.BASE_FORWARD_SPEED = 24.0;
    this.MAX_FORWARD_SPEED = 50.0;
    this.BOOST_SPEED_MULTIPLIER = 1.6;
    
    this.currentForwardSpeed = this.BASE_FORWARD_SPEED;
  }

  reset() {
    this.player.x = 0;
    this.player.y = 3.0; // Start slightly above the ground
    this.player.z = -10;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.vz = -this.BASE_FORWARD_SPEED;
    this.player.isGrounded = false;
    this.player.isJumping = false;
    this.player.boostTimer = 0;
    this.player.crashed = false;
    this.player.crashReason = '';
    
    this.currentForwardSpeed = this.BASE_FORWARD_SPEED;
  }

  update(delta, keys, touchXOffset, difficulty, onCrash, onCollectGem, onCollectBoost) {
    if (this.player.crashed) return;

    const p = this.player;

    // --- 1. Horizontal Movement (Steering) ---
    let steerDir = 0;
    if (keys['ArrowLeft'] || keys['KeyA']) {
      steerDir = -1;
    } else if (keys['ArrowRight'] || keys['KeyD']) {
      steerDir = 1;
    } else if (touchXOffset !== null) {
      // Touch/mouse steering based on horizontal swipe/drag delta
      // touchXOffset is normalized between -1 and 1
      const targetXSpeed = touchXOffset * this.STEER_SPEED_MAX;
      p.vx += (targetXSpeed - p.vx) * 0.15; // Smooth interpolation
    }

    if (steerDir !== 0) {
      p.vx += steerDir * this.STEER_ACCEL * delta;
      // Clamp steer speed
      p.vx = Math.max(-this.STEER_SPEED_MAX, Math.min(this.STEER_SPEED_MAX, p.vx));
    } else if (touchXOffset === null) {
      // Apply drag when not steering
      p.vx -= p.vx * this.STEER_DRAG * delta;
      if (Math.abs(p.vx) < 0.1) p.vx = 0;
    }

    // --- 2. Vertical Movement & Jump ---
    if ((keys['Space'] || keys['KeyW'] || keys['ArrowUp']) && p.isGrounded && !p.isJumping) {
      p.vy = this.JUMP_FORCE;
      p.isGrounded = false;
      p.isJumping = true;
      if (window.gameAudio) window.gameAudio.playJump();
    }

    // Apply gravity
    if (!p.isGrounded) {
      p.vy += this.GRAVITY * delta;
      // Terminal velocity downward
      if (p.vy < -35) p.vy = -35;
    }

    // --- 3. Forward Speed & Boosts ---
    if (p.boostTimer > 0) {
      p.boostTimer -= delta;
      // Target boosted speed
      const targetSpeed = (this.BASE_FORWARD_SPEED + (this.MAX_FORWARD_SPEED - this.BASE_FORWARD_SPEED) * difficulty) * this.BOOST_SPEED_MULTIPLIER;
      p.vz += ( -targetSpeed - p.vz ) * 0.1; // Smooth interpolate to boost speed
    } else {
      // Standard forward speed increases with difficulty
      const targetSpeed = this.BASE_FORWARD_SPEED + (this.MAX_FORWARD_SPEED - this.BASE_FORWARD_SPEED) * difficulty;
      p.vz += ( -targetSpeed - p.vz ) * 0.05;
    }
    
    this.currentForwardSpeed = Math.abs(p.vz);

    // --- 4. Apply Velocities to Position ---
    p.x += p.vx * delta;
    p.y += p.vy * delta;
    p.z += p.vz * delta;

    // --- 5. Collision Checks & Gravity Landing ---
    const segments = window.gameTrack.segments;
    let foundGrounded = false;
    let currentFloorY = -999;
    
    // Check if player is falling off the bottom plane
    if (p.y < -12.0) {
      p.crashed = true;
      p.crashReason = 'fall';
      if (window.gameAudio) window.gameAudio.playCrash();
      onCrash(p.crashReason);
      return;
    }

    // Sphere representation of player
    const playerSphere = new THREE.Sphere(new THREE.Vector3(p.x, p.y, p.z), p.radius);

    for (let i = 0; i < segments.length; i++) {
      const seg = segments[i];
      const halfL = seg.length / 2;
      const halfW = seg.width / 2;
      const topY = seg.y + seg.height / 2;

      // Check if player Z overlaps this segment
      if (p.z >= seg.z - halfL && p.z <= seg.z + halfL) {
        
        // --- 5a. Track Landing Check ---
        // Check if player is horizontally within the track borders
        if (p.x >= -halfW && p.x <= halfW) {
          
          // Check if player is landing on the top of the track
          // The landing window is if the player's bottom edge is close to or just below the top of the floor
          // and the player is moving downwards (vy <= 0.01)
          if (p.y - p.radius <= topY + 0.1 && p.y - p.radius >= topY - 1.2 && p.vy <= 0.05) {
            currentFloorY = topY;
            foundGrounded = true;
          }
        }

        // --- 5b. Obstacle Collisions ---
        for (let j = 0; j < seg.obstacles.length; j++) {
          const obs = seg.obstacles[j];
          const obsBox = obs.getBox();
          
          if (obsBox.intersectsSphere(playerSphere)) {
            p.crashed = true;
            p.crashReason = 'obstacle';
            if (window.gameAudio) window.gameAudio.playCrash();
            onCrash(p.crashReason);
            return;
          }
        }

        // --- 5c. Gems Collisions ---
        for (let j = 0; j < seg.gems.length; j++) {
          const gem = seg.gems[j];
          if (!gem.collected && gem.mesh) {
            const gemSphere = gem.getSphere();
            const dist = playerSphere.center.distanceTo(gemSphere.center);
            
            if (dist < p.radius + gemSphere.radius) {
              gem.collected = true;
              gem.mesh.visible = false;
              if (window.gameAudio) window.gameAudio.playCollect();
              onCollectGem(gem.mesh.parent.position.clone().add(gem.mesh.position));
            }
          }
        }

        // --- 5d. Speed Boost Collisions ---
        for (let j = 0; j < seg.boosts.length; j++) {
          const boost = seg.boosts[j];
          if (!boost.collected && boost.mesh) {
            const boostBox = boost.getBox();
            
            if (boostBox.intersectsSphere(playerSphere)) {
              boost.collected = true;
              p.boostTimer = 1.2; // 1.2 seconds boost
              if (window.gameAudio) {
                window.gameAudio.playCollect();
                // Play extra high jump note for boost feedback
                setTimeout(() => window.gameAudio.playJump(), 100);
              }
              onCollectBoost(boost.mesh.parent.position.clone().add(boost.mesh.position));
            }
          }
        }
      }
    }

    if (foundGrounded) {
      p.y = currentFloorY + p.radius;
      p.vy = 0;
      p.isGrounded = true;
      p.isJumping = false;
    } else {
      p.isGrounded = false;
    }
  }
}

// Export a singleton instance
window.gamePhysics = new PhysicsEngine();
