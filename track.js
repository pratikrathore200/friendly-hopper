// track.js - Procedural Track Generator for Neon Ridge

class TrackManager {
  constructor() {
    this.scene = null;
    this.segments = [];
    this.nextZ = 0; // Tracks start at Z = 0 and go negative
    this.segmentLength = 50;
    this.defaultWidth = 12;
    this.visibleDistance = 500; // How far ahead to generate track
    
    // Materials pool to save performance
    this.materials = {};
    this.geometries = {};
    
    // Track type choices
    this.types = ['normal', 'obstacles', 'moving_obstacles', 'narrow', 'boost', 'elevation_change'];
    this.difficulty = 0; // Increases as player rolls further
  }

  init(scene) {
    this.scene = scene;
    this.initResources();
    this.reset();
  }

  initResources() {
    // Shared materials with neon styling
    this.materials.trackFloor = new THREE.MeshStandardMaterial({
      color: 0x11111a,
      roughness: 0.2,
      metalness: 0.8,
      flatShading: true
    });
    
    this.materials.trackBorder = new THREE.LineBasicMaterial({
      color: 0x00ffff,
      linewidth: 2 // Note: linewidth > 1 usually not supported by WebGL implementations, but we keep it
    });

    this.materials.obstacle = new THREE.MeshStandardMaterial({
      color: 0xff0033,
      emissive: 0xaa0011,
      roughness: 0.1,
      metalness: 0.9
    });

    this.materials.gem = new THREE.MeshStandardMaterial({
      color: 0xffd700,
      emissive: 0x775500,
      roughness: 0.1,
      metalness: 1.0
    });

    this.materials.boost = new THREE.MeshStandardMaterial({
      color: 0x00ff66,
      emissive: 0x006622,
      roughness: 0.4,
      metalness: 0.5
    });

    // Shared geometries
    this.geometries.gem = new THREE.OctahedronGeometry(0.6, 0);
    this.geometries.obstacle = new THREE.BoxGeometry(1, 1, 1); // Will scale on creation
  }

  reset() {
    // Clear existing segments from scene
    this.segments.forEach(seg => this.removeSegmentFromScene(seg));
    this.segments = [];
    this.nextZ = 0;
    this.difficulty = 0;
    
    // Generate initial safe runway (200 units long)
    for (let i = 0; i < 4; i++) {
      this.generateSegment('safe');
    }
  }

  update(playerZ, delta) {
    // Increase difficulty slowly based on distance traveled (negative playerZ)
    this.difficulty = Math.min(1.0, Math.abs(playerZ) / 3000);

    // Remove segments that are behind the player
    while (this.segments.length > 0 && this.segments[0].z - this.segments[0].length / 2 > playerZ + 80) {
      const oldSeg = this.segments.shift();
      this.removeSegmentFromScene(oldSeg);
    }

    // Generate new segments ahead
    while (this.nextZ > playerZ - this.visibleDistance) {
      const rand = Math.random();
      let type = 'normal';
      
      // Determine segment type based on difficulty
      if (this.difficulty > 0.05) {
        if (rand < 0.2) type = 'obstacles';
        else if (rand < 0.35) type = 'moving_obstacles';
        else if (rand < 0.45) type = 'narrow';
        else if (rand < 0.55) type = 'boost';
        else if (rand < 0.65) type = 'elevation_change';
        else if (rand < 0.73) type = 'gap'; // Gaps are created by not generating track for a bit
      }
      
      if (type === 'gap') {
        // Just advance nextZ to create a physical gap (e.g. 15-20 units gap)
        const gapSize = 14 + Math.random() * 8 + this.difficulty * 6;
        this.nextZ -= gapSize;
        // Follow gap with a safe landing zone or a normal segment
        this.generateSegment('landing');
      } else {
        this.generateSegment(type);
      }
    }

    // Update moving obstacles and rotating gems
    this.segments.forEach(seg => {
      // Rotate gems
      seg.gems.forEach(gem => {
        if (gem.mesh) {
          gem.mesh.rotation.y += delta * 2;
          gem.mesh.rotation.x += delta * 0.5;
          // Float up and down slightly
          gem.mesh.position.y = gem.baseY + Math.sin(Date.now() * 0.003 + gem.mesh.position.z) * 0.15;
        }
      });

      // Update moving obstacles
      seg.obstacles.forEach(obs => {
        if (obs.type === 'moving' && obs.mesh) {
          obs.mesh.position.x += obs.speed * obs.dir * delta;
          const limit = (seg.width / 2) - (obs.width / 2) - 0.2;
          if (Math.abs(obs.mesh.position.x) > limit) {
            obs.dir *= -1;
            obs.mesh.position.x = Math.sign(obs.mesh.position.x) * limit;
          }
        }
      });
    });
  }

  generateSegment(type) {
    const length = this.segmentLength;
    let width = this.defaultWidth;
    let height = 1.5;
    let y = 0;
    
    // Determine Y coordinate based on previous segment
    if (this.segments.length > 0) {
      const prev = this.segments[this.segments.length - 1];
      y = prev.y;
    }

    // Adapt dimensions based on type
    if (type === 'narrow') {
      width = 4.5 + Math.random() * 2;
    } else if (type === 'elevation_change') {
      // Step up or step down (between -3 and +3 units)
      const step = (Math.random() > 0.5 ? 1 : -1) * (2 + Math.random() * 2);
      y += step;
    }

    const z = this.nextZ - length / 2;
    
    // Create segment group
    const group = new THREE.Group();
    group.position.set(0, y, z);
    
    // 1. Create Floor Mesh
    const floorGeo = new THREE.BoxGeometry(width, height, length);
    const floorMesh = new THREE.Mesh(floorGeo, this.materials.trackFloor);
    floorMesh.receiveShadow = true;
    group.add(floorMesh);

    // 2. Create Neon Border Lines (visual highlight)
    // We add neon glowing edges along the top borders of the segment
    const borderGeo = new THREE.BufferGeometry();
    const halfW = width / 2;
    const halfL = length / 2;
    const topY = height / 2 + 0.02; // Slightly above floor to avoid z-fighting
    
    const borderVertices = new Float32Array([
      // Left border line
      -halfW, topY, -halfL,
      -halfW, topY, halfL,
      // Right border line
      halfW, topY, -halfL,
      halfW, topY, halfL
    ]);
    borderGeo.setAttribute('position', new THREE.BufferAttribute(borderVertices, 3));
    
    // Use active skin's trail color or standard neon color
    const borderColor = window.gameShop ? window.gameShop.getActiveSkin().trailColor : 0x00ffff;
    const borderMat = new THREE.LineBasicMaterial({ color: borderColor });
    const borders = new THREE.LineSegments(borderGeo, borderMat);
    group.add(borders);

    const segment = {
      group: group,
      type: type,
      x: 0,
      y: y,
      z: z,
      width: width,
      height: height,
      length: length,
      obstacles: [],
      gems: [],
      boosts: []
    };

    // Add elements (obstacles, gems, boosts) based on type
    if (type === 'obstacles') {
      this.addStationaryObstacles(segment);
    } else if (type === 'moving_obstacles') {
      this.addMovingObstacles(segment);
    } else if (type === 'boost') {
      this.addBoostPads(segment);
    } else if (type === 'normal') {
      // Normal segments have simple gem arrangements
      this.addGemsPattern(segment);
    } else if (type === 'narrow' || type === 'elevation_change' || type === 'landing') {
      // Add a couple of gems for guidance
      this.addGemsAlongCenter(segment, 2);
    }

    this.scene.add(group);
    this.segments.push(segment);
    
    // Advance nextZ
    this.nextZ -= length;
  }

  removeSegmentFromScene(segment) {
    if (!segment) return;
    this.scene.remove(segment.group);
    
    // Traverse group and dispose geometries and materials of custom created meshes (if any)
    segment.group.traverse(child => {
      if (child.isMesh || child.isLine || child.isLineSegments) {
        // Only dispose geometries we created dynamically
        if (child.geometry && child.geometry !== this.geometries.gem && child.geometry !== this.geometries.obstacle) {
          child.geometry.dispose();
        }
        // Dispose dynamic materials (like border lines)
        if (child.material && child.material !== this.materials.trackFloor && child.material !== this.materials.obstacle && child.material !== this.materials.gem && child.material !== this.materials.boost && child.material !== this.materials.trackBorder) {
          child.material.dispose();
        }
      }
    });
  }

  // Element Spawning Helpers
  addStationaryObstacles(segment) {
    const halfL = segment.length / 2;
    const topY = segment.height / 2;
    
    // Spawn 1 to 3 blocks along the segment
    const count = Math.random() > 0.6 ? 2 : 1;
    const zSpacing = segment.length / (count + 1);

    for (let i = 0; i < count; i++) {
      const zRel = -halfL + zSpacing * (i + 1);
      
      // Determine size and position
      // Width ranges from 2.5 to 4.5
      const obsW = 2.5 + Math.random() * 2;
      const obsH = 2.5 + Math.random() * 1.5;
      const obsL = 2.0;
      
      // Place randomly on left, center, or right
      let xPos = 0;
      const lane = Math.floor(Math.random() * 3); // 0: left, 1: center, 2: right
      const borderLimit = (segment.width / 2) - (obsW / 2) - 0.5;
      
      if (lane === 0) xPos = -borderLimit;
      else if (lane === 2) xPos = borderLimit;
      else xPos = 0;

      const geo = new THREE.BoxGeometry(obsW, obsH, obsL);
      const mesh = new THREE.Mesh(geo, this.materials.obstacle);
      mesh.position.set(xPos, topY + obsH / 2, zRel);
      mesh.castShadow = true;
      segment.group.add(mesh);

      segment.obstacles.push({
        mesh: mesh,
        type: 'stationary',
        width: obsW,
        height: obsH,
        length: obsL,
        // Store world coordinates cache for physics
        getBox: () => {
          return new THREE.Box3().setFromObject(mesh);
        }
      });
      
      // Place a gem just before or after the obstacle as a reward!
      const gemZRel = zRel + (Math.random() > 0.5 ? 4 : -4);
      this.addSingleGem(segment, -xPos, topY + 0.8, gemZRel); // Opposite lane
    }
  }

  addMovingObstacles(segment) {
    const halfL = segment.length / 2;
    const topY = segment.height / 2;
    
    const count = 1; // Normally 1 is enough for moving obstacle to avoid frustration
    const zSpacing = segment.length / 2;
    
    const obsW = 3.0;
    const obsH = 2.5;
    const obsL = 2.0;
    
    const zRel = -halfL + zSpacing;
    const geo = new THREE.BoxGeometry(obsW, obsH, obsL);
    const mesh = new THREE.Mesh(geo, this.materials.obstacle);
    mesh.position.set(0, topY + obsH / 2, zRel);
    mesh.castShadow = true;
    segment.group.add(mesh);

    segment.obstacles.push({
      mesh: mesh,
      type: 'moving',
      width: obsW,
      height: obsH,
      length: obsL,
      speed: 3 + this.difficulty * 5 + Math.random() * 2, // Speeds up with difficulty
      dir: Math.random() > 0.5 ? 1 : -1,
      getBox: () => {
        return new THREE.Box3().setFromObject(mesh);
      }
    });

    // Add gems on both sides
    this.addSingleGem(segment, -segment.width/3, topY + 0.8, zRel - 5);
    this.addSingleGem(segment, segment.width/3, topY + 0.8, zRel + 5);
  }

  addBoostPads(segment) {
    const halfL = segment.length / 2;
    const topY = segment.height / 2 + 0.05; // Placed slightly on top of the floor
    
    // Create arrow shapes
    const boostW = 2.0;
    const boostL = 3.0;
    const geo = new THREE.BoxGeometry(boostW, 0.1, boostL);
    
    const zRel = 0; // Place in the center of the track segment
    // Randomize lane
    const xPos = (Math.random() - 0.5) * (segment.width - boostW - 1);
    
    const mesh = new THREE.Mesh(geo, this.materials.boost);
    mesh.position.set(xPos, topY, zRel);
    segment.group.add(mesh);

    // Save as boost pad
    segment.boosts.push({
      mesh: mesh,
      width: boostW,
      length: boostL,
      x: xPos,
      z: segment.z + zRel,
      collected: false,
      getBox: () => {
        return new THREE.Box3().setFromObject(mesh);
      }
    });

    // Place gems leading directly out of the boost pad
    for (let j = 1; j <= 3; j++) {
      this.addSingleGem(segment, xPos, topY + 0.8, zRel - j * 4);
    }
  }

  addGemsAlongCenter(segment, count) {
    const halfL = segment.length / 2;
    const topY = segment.height / 2;
    const zSpacing = segment.length / (count + 1);

    for (let i = 0; i < count; i++) {
      const zRel = -halfL + zSpacing * (i + 1);
      this.addSingleGem(segment, 0, topY + 0.8, zRel);
    }
  }

  addGemsPattern(segment) {
    const halfL = segment.length / 2;
    const topY = segment.height / 2;
    const pattern = Math.floor(Math.random() * 3); // 0: wave, 1: diagonal, 2: straight

    if (pattern === 0) {
      // Sine wave gems pattern
      const count = 4;
      const zSpacing = segment.length / (count + 1);
      for (let i = 0; i < count; i++) {
        const zRel = -halfL + zSpacing * (i + 1);
        const xPos = Math.sin(i * 1.5) * (segment.width / 3);
        this.addSingleGem(segment, xPos, topY + 0.8, zRel);
      }
    } else if (pattern === 1) {
      // Diagonal line
      const count = 3;
      const zSpacing = segment.length / (count + 1);
      const startX = (Math.random() - 0.5) * (segment.width / 2);
      for (let i = 0; i < count; i++) {
        const zRel = -halfL + zSpacing * (i + 1);
        const xPos = startX + (i - 1) * (segment.width / 4);
        // Ensure within track bounds
        const clampedX = Math.max(-segment.width/2 + 1, Math.min(segment.width/2 - 1, xPos));
        this.addSingleGem(segment, clampedX, topY + 0.8, zRel);
      }
    } else {
      // Just 3 straight gems down center/side
      const count = 3;
      const zSpacing = segment.length / (count + 1);
      const laneX = (Math.random() > 0.5 ? 1 : -1) * (Math.random() > 0.5 ? segment.width / 3 : 0);
      for (let i = 0; i < count; i++) {
        const zRel = -halfL + zSpacing * (i + 1);
        this.addSingleGem(segment, laneX, topY + 0.8, zRel);
      }
    }
  }

  addSingleGem(segment, xRel, yRel, zRel) {
    // Clone gem material to update color based on active skin if needed
    const mesh = new THREE.Mesh(this.geometries.gem, this.materials.gem);
    mesh.position.set(xRel, yRel, zRel);
    mesh.castShadow = true;
    segment.group.add(mesh);

    segment.gems.push({
      mesh: mesh,
      x: xRel,
      y: yRel,
      z: segment.z + zRel,
      baseY: yRel,
      collected: false,
      radius: 0.6,
      getSphere: () => {
        const worldPos = new THREE.Vector3();
        mesh.getWorldPosition(worldPos);
        return { center: worldPos, radius: 0.6 };
      }
    });
  }

  updateBordersColor(colorHex) {
    // Dynamically updates track materials color to match active skin
    if (this.materials.trackBorder) {
      this.materials.trackBorder.color.setHex(colorHex);
    }
    
    // Refresh lines on existing segments
    this.segments.forEach(seg => {
      seg.group.traverse(child => {
        if (child.isLineSegments) {
          child.material.color.setHex(colorHex);
        }
      });
    });
  }
}

// Export a singleton instance
window.gameTrack = new TrackManager();
