/**
 * @fileoverview Portable animation & expression controller for Mochi 3D Characters (.glb).
 *
 * Works with any character exported in this pack (mochifuku, mitaran, yukimaru, kororisu)
 * or any custom glTF 2.0 model exposing the standard morph target names:
 *   ["blink", "mouthOpen", "happy", "sleepy", "pout", "squish"]
 *
 * Zero dependencies outside Three.js (passed via scene graph / optional THREE ref for toon shader).
 */

export const EXPRESSIONS = Object.freeze(['normal', 'happy', 'sleepy', 'pout']);
export const MORPH_NAMES = Object.freeze(['blink', 'mouthOpen', 'happy', 'sleepy', 'pout', 'squish']);

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

/**
 * Generates a silky soft-cel warm gradient DataTexture for MeshToonMaterial.
 * Soft transitions between bands prevent harsh pole banding on rounded mochi shapes.
 * @param {typeof import('three')} THREE
 */
export function createWarmToonGradient(THREE) {
  const width = 64;
  const data = new Uint8Array(width * 4);
  const smoothstep = (e0, e1, x) => {
    const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
    return t * t * (3 - 2 * t);
  };
  for (let i = 0; i < width; i++) {
    const u = i / (width - 1);
    // Warm cozy 3-step soft-cel ramp (shadow 0.72 -> mid 0.88 -> lit 1.0)
    const band1 = smoothstep(0.20, 0.34, u);
    const band2 = smoothstep(0.54, 0.68, u);
    const lum = 0.72 + band1 * 0.16 + band2 * 0.12;
    data[i * 4] = Math.min(255, Math.round(lum * 255));
    data[i * 4 + 1] = Math.min(255, Math.round(lum * 252));
    data[i * 4 + 2] = Math.min(255, Math.round(lum * 246));
    data[i * 4 + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, width, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Switches a loaded character's material shading mode between:
 *  - 'toon': warm cozy soft toon shading (default ideal look)
 *  - 'pbr':  original glTF MeshStandardMaterial
 *  - 'wire': wireframe inspection overlay
 *
 * @param {import('three').Object3D} root
 * @param {'toon'|'pbr'|'wire'} mode
 * @param {typeof import('three')} THREE
 * @param {import('three').DataTexture} [gradientMap]
 */
export function applyCharacterShadingMode(root, mode, THREE, gradientMap = null) {
  const grad = gradientMap || createWarmToonGradient(THREE);
  root.traverse((obj) => {
    if (!obj.isMesh) return;
    if (!obj.userData._origMat) {
      obj.userData._origMat = obj.material;
    }
    const orig = obj.userData._origMat;
    if (mode === 'pbr') {
      orig.wireframe = false;
      obj.material = orig;
      return;
    }
    if (mode === 'wire') {
      if (!obj.userData._wireMat) {
        obj.userData._wireMat = orig.clone();
        obj.userData._wireMat.wireframe = true;
      }
      obj.material = obj.userData._wireMat;
      return;
    }
    // 'toon': preserve glossy catchlights/eyes/glaze as glossy standard or cozy toon
    const name = obj.name || '';
    const keepGlossy =
      name.includes('EyeHighlight') ||
      name.includes('Eye_') ||
      name.includes('Glaze') ||
      name.includes('Berry') ||
      name.includes('Strawberry') ||
      name.includes('Butter') ||
      name.includes('Nose');

    if (keepGlossy) {
      orig.wireframe = false;
      obj.material = orig;
      return;
    }

    if (!obj.userData._toonMat) {
      obj.userData._toonMat = new THREE.MeshToonMaterial({
        color: orig.color ? orig.color.clone() : new THREE.Color(0xffffff),
        map: orig.map || null,
        gradientMap: grad,
        emissive: orig.emissive ? orig.emissive.clone() : new THREE.Color(0x000000),
        emissiveIntensity: orig.emissiveIntensity ?? 1,
        side: orig.side,
      });
    }
    obj.material = obj.userData._toonMat;
  });
}

/**
 * Portable real-time controller for blink, mouth-flap (口パクパク),
 * 4 expressions (normal, happy, sleepy, pout), idle breathing, and mochi squish!
 */
export class MochiCharacterController {
  /**
   * @param {import('three').Object3D} root Loaded GLTF scene root
   * @param {object} [options]
   * @param {boolean} [options.autoBlink=true]
   * @param {'off'|'talk'|'chomp'|'mic'} [options.talkMode='off']
   * @param {'normal'|'happy'|'sleepy'|'pout'} [options.expression='normal']
   * @param {number} [options.phaseOffset=0] Phase offset for staggering multiple characters
   */
  constructor(root, options = {}) {
    this.root = root;
    this.morphMeshes = [];
    this.nodes = {
      bodyPivot: null,
      armL: null,
      armR: null,
      earL: null,
      earR: null,
      tail: null,
      accessory: null,
    };

    // Discover standard morph meshes & named rig pivots
    root.traverse((obj) => {
      if (obj.isMesh && obj.morphTargetDictionary && obj.morphTargetInfluences) {
        this.morphMeshes.push(obj);
      }
      switch (obj.name) {
        case 'BodyPivot': this.nodes.bodyPivot = obj; break;
        case 'Arm_L': this.nodes.armL = obj; break;
        case 'Arm_R': this.nodes.armR = obj; break;
        case 'Ear_L': this.nodes.earL = obj; break;
        case 'Ear_R': this.nodes.earR = obj; break;
        case 'Tail': this.nodes.tail = obj; break;
        case 'HeadAccessory': this.nodes.accessory = obj; break;
        default: break;
      }
    });

    // Save initial transforms so procedural secondary motion stays relative
    this._restRot = {};
    this._restPos = {};
    for (const [key, node] of Object.entries(this.nodes)) {
      if (!node) continue;
      this._restRot[key] = node.rotation.clone();
      this._restPos[key] = node.position.clone();
    }

    this.time = options.phaseOffset ?? 0;
    this.expression = options.expression ?? 'normal';
    this.autoBlink = options.autoBlink ?? true;
    this.talkMode = options.talkMode ?? 'off';
    this.idleMotion = true;

    // Smoothed weights
    this.weights = {
      blink: 0,
      mouthOpen: 0,
      happy: 0,
      sleepy: 0,
      pout: 0,
      squish: 0,
    };

    // Manual overrides (null = automatic / controlled by state)
    this.overrides = {
      blink: null,
      mouthOpen: null,
      squish: null,
    };

    // Blink scheduler state
    this._blinkTimer = 1.4 + Math.random() * 2.4;
    this._blinkPhase = -1; // -1 = open, 0..1 = active blink progress
    this._blinkDuration = 0.17;
    this._pendingDoubleBlink = false;

    // Talking / lip-sync state
    this._externalMouthLevel = 0;
    this._talkSyllableSeed = Math.random() * 100;

    // Spring-damped mochi squish impulse state
    this._squishVel = 0;
    this._squishPos = 0;

    // Optional gaze/pointer look target (-1..1)
    this._lookX = 0;
    this._lookY = 0;
    this._smoothLookX = 0;
    this._smoothLookY = 0;
  }

  /** @param {'normal'|'happy'|'sleepy'|'pout'} expr */
  setExpression(expr) {
    if (EXPRESSIONS.includes(expr)) {
      this.expression = expr;
    }
  }

  setAutoBlink(enabled) {
    this.autoBlink = Boolean(enabled);
  }

  /** Trigger a natural single blink immediately. */
  triggerBlink(doubleBlink = false) {
    this._blinkPhase = 0;
    this._pendingDoubleBlink = doubleBlink;
  }

  /** @param {'off'|'talk'|'chomp'|'mic'} mode */
  setTalkMode(mode) {
    this.talkMode = mode;
  }

  /** Convenience toggle for simple talking on/off. */
  setTalking(enabled) {
    this.talkMode = enabled ? 'talk' : 'off';
  }

  /** Feed normalized [0..1] microphone or audio RMS level when talkMode === 'mic'. */
  setExternalMouthLevel(level) {
    this._externalMouthLevel = clamp(level, 0, 1);
  }

  /** Trigger a jelly mochi squish bounce (e.g. on tap/pet). */
  triggerSquish(strength = 0.85) {
    this._squishVel += clamp(strength, 0.2, 1.4) * 9.5;
  }

  /** Manual override sliders (pass null to return to automatic mode). */
  setBlinkOverride(val) {
    this.overrides.blink = val === null ? null : clamp(val, 0, 1);
  }
  setMouthOverride(val) {
    this.overrides.mouthOpen = val === null ? null : clamp(val, 0, 1);
  }
  setSquishOverride(val) {
    this.overrides.squish = val === null ? null : clamp(val, 0, 1);
  }

  setLookTarget(nx, ny) {
    this._lookX = clamp(nx, -1, 1);
    this._lookY = clamp(ny, -1, 1);
  }

  setIdleMotion(enabled) {
    this.idleMotion = Boolean(enabled);
  }

  /**
   * Advances animations, morph targets, and secondary motion by deltaSeconds.
   * @param {number} dt Delta time in seconds
   */
  update(dt) {
    const safeDt = Math.min(Math.max(dt || 0, 0), 0.1);
    this.time += safeDt;

    // 1. Expression morph targets (smooth damping)
    const expRate = 1 - Math.exp(-safeDt * 11);
    const targetHappy = this.expression === 'happy' ? 1 : 0;
    const targetSleepy = this.expression === 'sleepy' ? 1 : 0;
    const targetPout = this.expression === 'pout' ? 1 : 0;

    this.weights.happy += (targetHappy - this.weights.happy) * expRate;
    this.weights.sleepy += (targetSleepy - this.weights.sleepy) * expRate;
    this.weights.pout += (targetPout - this.weights.pout) * expRate;

    // 2. Blink computation (auto-blinks naturally; softens when happy arc eyes are active)
    let targetBlink = 0;
    if (this.overrides.blink !== null) {
      targetBlink = this.overrides.blink;
    } else {
      if (this._blinkPhase >= 0) {
        this._blinkPhase += safeDt / this._blinkDuration;
        if (this._blinkPhase >= 1) {
          this._blinkPhase = -1;
          if (this._pendingDoubleBlink) {
            this._pendingDoubleBlink = false;
            this._blinkTimer = 0.09;
          } else {
            this._blinkTimer =
              this.expression === 'sleepy'
                ? 1.6 + Math.random() * 1.8
                : 2.3 + Math.random() * 3.1;
          }
        } else {
          // Smooth fast-close, gentle-open blink envelope
          const p = this._blinkPhase;
          targetBlink = p < 0.42 ? Math.sin((p / 0.42) * Math.PI * 0.5) : Math.cos(((p - 0.42) / 0.58) * Math.PI * 0.5);
        }
      } else if (this.autoBlink) {
        this._blinkTimer -= safeDt;
        if (this._blinkTimer <= 0) {
          this._blinkPhase = 0;
          this._blinkDuration = this.expression === 'sleepy' ? 0.30 : 0.16;
          this._pendingDoubleBlink = this.expression !== 'sleepy' && Math.random() < 0.18;
        }
      }
      // Don't double-deform eyes when happy smile arc (◠ ◠) is fully active
      targetBlink *= Math.max(0, 1 - this.weights.happy * 1.25);
      // In sleepy mode, scale blink slightly so lids close smoothly without overshooting
      if (this.weights.sleepy > 0.2) {
        targetBlink *= 1 - this.weights.sleepy * 0.25;
      }
    }
    this.weights.blink = clamp(targetBlink, 0, 1);

    // 3. Mouth-flap (口パクパク) computation
    let targetMouth = 0;
    if (this.overrides.mouthOpen !== null) {
      targetMouth = this.overrides.mouthOpen;
    } else if (this.talkMode === 'talk') {
      // Lively organic multi-syllable speech cadence ("パ・ク・パ・ク・おしゃべり")
      const t = this.time + this._talkSyllableSeed;
      const pauseGate = Math.sin(t * 1.35) > -0.62 ? 1 : 0.08;
      const syllable =
        0.52 +
        0.34 * Math.sin(t * 13.2) +
        0.22 * Math.sin(t * 21.7 + 1.1) +
        0.14 * Math.cos(t * 7.8);
      targetMouth = clamp(syllable * pauseGate, 0, 1);
    } else if (this.talkMode === 'chomp') {
      // Cute rhythmic happy chomp ("もぐもぐパクパク")
      const cyc = (Math.sin(this.time * 9.5) + 1) * 0.5;
      targetMouth = Math.pow(cyc, 1.35) * 0.96;
    } else if (this.talkMode === 'mic') {
      targetMouth = this._externalMouthLevel;
    } else if (this.expression === 'happy' && this.idleMotion) {
      // Subtle delighted slight open grin during happy idle
      targetMouth = 0.14 + 0.06 * Math.sin(this.time * 4.2);
    }
    const mouthRate = 1 - Math.exp(-safeDt * 24);
    this.weights.mouthOpen += (targetMouth - this.weights.mouthOpen) * mouthRate;

    // 4. Mochi squish spring physics + gentle breathing
    // Damped harmonic oscillator for super satisfying jelly bounce
    const springK = 125;
    const damping = 9.5;
    const acc = -springK * this._squishPos - damping * this._squishVel;
    this._squishVel += acc * safeDt;
    this._squishPos += this._squishVel * safeDt;
    if (Math.abs(this._squishPos) < 0.0005 && Math.abs(this._squishVel) < 0.0005) {
      this._squishPos = 0;
      this._squishVel = 0;
    }

    let targetSquish = 0;
    if (this.overrides.squish !== null) {
      targetSquish = this.overrides.squish;
    } else {
      const breathSpeed = this.expression === 'sleepy' ? 1.55 : this.expression === 'happy' ? 4.4 : 2.3;
      const breathAmp = this.idleMotion ? (this.expression === 'happy' ? 0.15 : 0.09) : 0;
      const breath = (Math.sin(this.time * breathSpeed) * 0.5 + 0.5) * breathAmp;
      const talkBounce =
        this.talkMode === 'talk' || this.talkMode === 'chomp'
          ? this.weights.mouthOpen * 0.13
          : 0;
      targetSquish = clamp(breath + talkBounce + this._squishPos, 0, 1);
    }
    this.weights.squish = targetSquish;

    // 5. Apply all 6 morph weights cleanly to every morphable mesh
    for (const mesh of this.morphMeshes) {
      const dict = mesh.morphTargetDictionary;
      const inf = mesh.morphTargetInfluences;
      for (const name of MORPH_NAMES) {
        const idx = dict[name];
        if (idx !== undefined) {
          inf[idx] = this.weights[name];
        }
      }
    }

    // 6. Subtle secondary body / limb / tail / ear / accessory motion
    this._updateSecondaryMotion(safeDt);
  }

  _updateSecondaryMotion(dt) {
    const lookRate = 1 - Math.exp(-dt * 7);
    this._smoothLookX += (this._lookX - this._smoothLookX) * lookRate;
    this._smoothLookY += (this._lookY - this._smoothLookY) * lookRate;

    const t = this.time;
    const { bodyPivot, armL, armR, earL, earR, tail, accessory } = this.nodes;

    if (bodyPivot && this._restRot.bodyPivot) {
      const baseR = this._restRot.bodyPivot;
      const baseP = this._restPos.bodyPivot;

      let rx = 0, ry = 0, rz = 0, py = 0;
      if (this.idleMotion) {
        if (this.expression === 'happy') {
          py = Math.max(0, Math.sin(t * 5.2)) * 0.055;
          rz = Math.sin(t * 5.2) * 0.06;
          rx = -0.03;
        } else if (this.expression === 'sleepy') {
          rx = 0.07 + Math.sin(t * 1.4) * 0.045;
          rz = Math.sin(t * 0.9) * 0.075;
        } else if (this.expression === 'pout') {
          ry = -0.22 + Math.sin(t * 2.0) * 0.03;
          rz = 0.06;
          rx = 0.04;
        } else {
          rz = Math.sin(t * 1.7) * 0.028;
          ry = Math.sin(t * 0.95) * 0.035;
        }

        if (this.talkMode === 'talk' || this.talkMode === 'chomp') {
          rx -= this.weights.mouthOpen * 0.055;
          rz += Math.sin(t * 6.4) * 0.03;
        }
      }

      // Gentle pointer gaze follow
      ry += this._smoothLookX * 0.16;
      rx += this._smoothLookY * 0.09;

      // Jelly bounce lift on negative squish phase
      if (this._squishPos < 0) {
        py += -this._squishPos * 0.09;
      }

      bodyPivot.rotation.set(baseR.x + rx, baseR.y + ry, baseR.z + rz);
      bodyPivot.position.set(baseP.x, baseP.y + py, baseP.z);
    }

    if (armL && armR && this._restRot.armL && this._restRot.armR) {
      const rL = this._restRot.armL;
      const rR = this._restRot.armR;
      let flap = 0;
      let lift = 0;
      if (this.idleMotion) {
        if (this.expression === 'happy') {
          flap = Math.sin(t * 10.4) * 0.32 + 0.24;
        } else if (this.expression === 'pout') {
          lift = -0.14;
          flap = Math.sin(t * 2.2) * 0.03;
        } else if (this.expression === 'sleepy') {
          lift = -0.08;
          flap = Math.sin(t * 1.5) * 0.04;
        } else {
          flap = Math.sin(t * 2.3) * 0.09;
        }
        if (this.talkMode === 'talk' || this.talkMode === 'chomp') {
          flap += this.weights.mouthOpen * 0.16;
        }
      }
      armL.rotation.set(rL.x, rL.y, rL.z + flap + lift);
      armR.rotation.set(rR.x, rR.y, rR.z - flap - lift);
    }

    if (tail && this._restRot.tail) {
      const rT = this._restRot.tail;
      const wagSpeed = this.expression === 'happy' ? 9.5 : this.expression === 'sleepy' ? 1.4 : 3.2;
      const wagAmp = !this.idleMotion
        ? 0
        : this.expression === 'happy'
          ? 0.26
          : this.expression === 'pout'
            ? 0.05
            : 0.13;
      tail.rotation.set(
        rT.x + (this.expression === 'happy' ? 0.08 : 0),
        rT.y + Math.sin(t * wagSpeed) * wagAmp,
        rT.z
      );
    }

    if (earL && earR && this._restRot.earL && this._restRot.earR) {
      const rL = this._restRot.earL;
      const rR = this._restRot.earR;
      const droop = this.weights.pout * -0.20 + this.weights.sleepy * -0.14;
      const perk = this.weights.happy * 0.14 + (this.idleMotion ? Math.sin(t * 3.1) * 0.04 : 0);
      earL.rotation.set(rL.x, rL.y, rL.z + droop + perk);
      earR.rotation.set(rR.x, rR.y, rR.z - droop - perk);
    }

    if (accessory && this._restRot.accessory) {
      const rA = this._restRot.accessory;
      const wobble = this.idleMotion ? Math.sin(t * 3.8 - 0.5) * 0.045 : 0;
      const squishWobble = -this._squishVel * 0.015;
      accessory.rotation.set(rA.x + squishWobble, rA.y, rA.z + wobble);
    }
  }
}
