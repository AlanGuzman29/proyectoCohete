/**
 * Gestor de efectos visuales 3D realistas para Modo Sandbox en Babylon.js:
 * - Chispas eléctricas por cortocircuito o fricción estructural
 * - Fugas de vapor criogénico por sobrepresión
 * - Humo negro denso por sobrecalentamiento
 * - Escombros 3D con física balística (gravedad, rotación y rebote en plataforma/suelo)
 */
export class SandboxEffectsManager {
  constructor(scene) {
    this.scene = scene;
    this.debris = [];
    this.sparkSys = null;
    this.vaporSys = null;
    this.smokeSys = null;
    this.emitterNode = new BABYLON.TransformNode('SandboxFXEmitter', scene);
    this.initParticleSystems();
  }

  createSoftTexture(name, innerColor, outerColor) {
    const tex = new BABYLON.DynamicTexture(name, 64, this.scene, false);
    const ctx = tex.getContext();
    const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    grad.addColorStop(0, innerColor);
    grad.addColorStop(1, outerColor);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
    tex.hasAlpha = true;
    tex.update();
    return tex;
  }

  initParticleSystems() {
    if (!this.scene || !window.BABYLON) return;

    const sparkTex = this.createSoftTexture('SandboxSparkTex', 'rgba(255,245,180,1)', 'rgba(255,120,0,0)');
    this.sparkSys = new BABYLON.ParticleSystem('SandboxSparks', 300, this.scene);
    this.sparkSys.particleTexture = sparkTex;
    this.sparkSys.emitter = this.emitterNode;
    this.sparkSys.minSize = 0.25;
    this.sparkSys.maxSize = 0.75;
    this.sparkSys.minLifeTime = 0.25;
    this.sparkSys.maxLifeTime = 0.7;
    this.sparkSys.color1 = new BABYLON.Color4(1, 0.85, 0.3, 1);
    this.sparkSys.color2 = new BABYLON.Color4(0.4, 0.8, 1, 1);
    this.sparkSys.colorDead = new BABYLON.Color4(1, 0.3, 0, 0);
    this.sparkSys.direction1 = new BABYLON.Vector3(-8, 4, -8);
    this.sparkSys.direction2 = new BABYLON.Vector3(8, 12, 8);
    this.sparkSys.gravity = new BABYLON.Vector3(0, -18, 0);
    this.sparkSys.emitRate = 0;
    this.sparkSys.start();

    const vaporTex = this.createSoftTexture('SandboxVaporTex', 'rgba(235,248,255,0.85)', 'rgba(200,225,255,0)');
    this.vaporSys = new BABYLON.ParticleSystem('SandboxVapor', 350, this.scene);
    this.vaporSys.particleTexture = vaporTex;
    this.vaporSys.emitter = this.emitterNode;
    this.vaporSys.minSize = 0.9;
    this.vaporSys.maxSize = 3.2;
    this.vaporSys.minLifeTime = 0.6;
    this.vaporSys.maxLifeTime = 1.6;
    this.vaporSys.color1 = new BABYLON.Color4(0.9, 0.96, 1, 0.7);
    this.vaporSys.colorDead = new BABYLON.Color4(0.8, 0.9, 1, 0);
    this.vaporSys.direction1 = new BABYLON.Vector3(-6, -1, -6);
    this.vaporSys.direction2 = new BABYLON.Vector3(6, 4, 6);
    this.vaporSys.emitRate = 0;
    this.vaporSys.start();

    const smokeTex = this.createSoftTexture('SandboxSmokeTex', 'rgba(45,45,52,0.85)', 'rgba(20,20,25,0)');
    this.smokeSys = new BABYLON.ParticleSystem('SandboxDarkSmoke', 400, this.scene);
    this.smokeSys.particleTexture = smokeTex;
    this.smokeSys.emitter = this.emitterNode;
    this.smokeSys.minSize = 1.8;
    this.smokeSys.maxSize = 5.5;
    this.smokeSys.minLifeTime = 1.2;
    this.smokeSys.maxLifeTime = 2.8;
    this.smokeSys.color1 = new BABYLON.Color4(0.22, 0.2, 0.2, 0.85);
    this.smokeSys.color2 = new BABYLON.Color4(0.95, 0.4, 0.1, 0.6);
    this.smokeSys.colorDead = new BABYLON.Color4(0.1, 0.1, 0.12, 0);
    this.smokeSys.direction1 = new BABYLON.Vector3(-3, 5, -3);
    this.smokeSys.direction2 = new BABYLON.Vector3(3, 14, 3);
    this.smokeSys.emitRate = 0;
    this.smokeSys.start();
  }

  triggerBurst(type, worldPos) {
    if (!this.scene) return;
    this.emitterNode.position.copyFrom(worldPos);
    if (type === 'sparks' && this.sparkSys) {
      this.sparkSys.manualEmitCount = 65;
    } else if (type === 'vaporLeak' && this.vaporSys) {
      this.vaporSys.manualEmitCount = 80;
    } else if (type === 'smoke' && this.smokeSys) {
      this.smokeSys.manualEmitCount = 90;
    } else if (type === 'explosion' || type === 'collapse') {
      this.spawnDebris(worldPos, type === 'explosion' ? 18 : 10, type === 'explosion' ? 28 : 8);
      if (this.sparkSys) this.sparkSys.manualEmitCount = type === 'explosion' ? 180 : 60;
      if (this.smokeSys) this.smokeSys.manualEmitCount = 180;
    }
  }

  spawnDebris(origin, count = 14, impulse = 22) {
    const mat = new BABYLON.StandardMaterial(`DebrisMat_${Date.now()}`, this.scene);
    mat.diffuseColor = new BABYLON.Color3(0.35, 0.38, 0.42);
    mat.emissiveColor = new BABYLON.Color3(0.35, 0.12, 0.02);

    for (let i = 0; i < count; i++) {
      const isPlate = i % 2 === 0;
      const mesh = isPlate
        ? BABYLON.MeshBuilder.CreateBox(`Debris_${Date.now()}_${i}`, { width: 1.4, height: 0.35, depth: 1.8 }, this.scene)
        : BABYLON.MeshBuilder.CreateCylinder(`Debris_${Date.now()}_${i}`, { height: 2.2, diameter: 0.9, tessellation: 8 }, this.scene);
      mesh.position.copyFrom(origin).addInPlace(new BABYLON.Vector3(
        (Math.random() - 0.5) * 4,
        Math.random() * 6,
        (Math.random() - 0.5) * 4
      ));
      mesh.material = mat;
      this.debris.push({
        mesh,
        vx: (Math.random() - 0.5) * impulse * 1.4,
        vy: Math.random() * impulse + 4,
        vz: (Math.random() - 0.5) * impulse * 1.4,
        rx: (Math.random() - 0.5) * 8,
        ry: (Math.random() - 0.5) * 8,
        rz: (Math.random() - 0.5) * 8,
        life: 9.0
      });
    }
  }

  update(dt, physics, rocketWorldPos) {
    if (!this.scene) return;
    if (rocketWorldPos) {
      this.emitterNode.position.copyFrom(rocketWorldPos);
    }

    const s1 = physics.s1;
    if (this.sparkSys) {
      this.sparkSys.emitRate = s1.shortCircuit && !physics.result ? 45 : 0;
    }
    if (this.vaporSys) {
      this.vaporSys.emitRate = s1.leakRate > 0 && !physics.result ? 55 : 0;
    }
    if (this.smokeSys) {
      this.smokeSys.emitRate = s1.overheated && !physics.result ? 65 : 0;
    }

    // Actualizar física de escombros 3D (gravedad real y rebote en suelo y=0)
    const g = Math.max(0.5, physics.params.gravity) * 0.25;
    for (let i = this.debris.length - 1; i >= 0; i--) {
      const d = this.debris[i];
      d.vy -= g * dt * 2.5;
      d.mesh.position.x += d.vx * dt;
      d.mesh.position.y += d.vy * dt;
      d.mesh.position.z += d.vz * dt;
      d.mesh.rotation.x += d.rx * dt;
      d.mesh.rotation.y += d.ry * dt;
      d.mesh.rotation.z += d.rz * dt;

      if (d.mesh.position.y < 0.2) {
        d.mesh.position.y = 0.2;
        d.vy = Math.abs(d.vy) * 0.35;
        d.vx *= 0.72;
        d.vz *= 0.72;
        d.rx *= 0.6;
        d.ry *= 0.6;
        d.rz *= 0.6;
      }

      d.life -= dt;
      if (d.life <= 0) {
        d.mesh.dispose();
        this.debris.splice(i, 1);
      }
    }
  }

  clear() {
    this.debris.forEach(d => d.mesh.dispose());
    this.debris = [];
    if (this.sparkSys) { this.sparkSys.emitRate = 0; this.sparkSys.reset(); }
    if (this.vaporSys) { this.vaporSys.emitRate = 0; this.vaporSys.reset(); }
    if (this.smokeSys) { this.smokeSys.emitRate = 0; this.smokeSys.reset(); }
  }
}
