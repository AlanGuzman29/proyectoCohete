import test from 'node:test';
import assert from 'node:assert/strict';
import { SandboxPhysicsEngine, SANDBOX_PRESETS } from '../src/sandbox/sandboxPhysics.js';

function runUntil(engine, maxSteps = 3000, dt = 0.05) {
  for (let i = 0; i < maxSteps && !engine.result; i++) {
    engine.step(dt);
  }
  return engine;
}

test('Sandbox starts immediately without blocking even with incompatible parts and missing pieces', () => {
  const sim = new SandboxPhysicsEngine();
  sim.setConfig({
    variants: ['C', 'A', 'B', 'C', 'A', 'B', 'C', 'A', 'B'],
    fuels: { 0: 'HYDROLOX', 3: 'KEROLOX', 5: 'METLOX' },
    assembled: [true, true, false, true, true, false, true, true, false]
  });
  assert.equal(sim.start(), true);
  assert.equal(sim.started, true);
  assert.equal(sim.isRunning, true);
  assert.ok(sim.events.some(e => e.code === 'COMPATIBILITY_BYPASSED'));
  assert.ok(sim.events.some(e => e.code === 'ASSEMBLY_INCOMPLETE'));
});

test('Electrical overload without regulator triggers short circuit and chain reaction', () => {
  const sim = new SandboxPhysicsEngine();
  const preset = SANDBOX_PRESETS.shortCircuit;
  sim.importScenario({ config: preset.config, params: preset.params });
  sim.start();
  runUntil(sim, 600, 0.05);
  assert.equal(sim.s1.shortCircuit, true);
  assert.ok(sim.events.some(e => e.code === 'ELECTRICAL_SHORT'));
});

test('Closed relief valve and high pressure causes tank overpressure explosion', () => {
  const sim = new SandboxPhysicsEngine();
  const preset = SANDBOX_PRESETS.overpressure;
  sim.importScenario({ config: preset.config, params: preset.params });
  sim.start();
  runUntil(sim, 1500, 0.05);
  assert.ok(sim.result);
  assert.equal(sim.result.reason, 'failure.overpressure');
  assert.equal(sim.hasExploded, true);
});

test('Insufficient TWR causes collapse on the launchpad instead of blocking launch', () => {
  const sim = new SandboxPhysicsEngine();
  sim.setParams({ throttle: 0.15, gravity: 15.0 });
  sim.start();
  runUntil(sim, 400, 0.05);
  assert.ok(sim.result);
  assert.equal(sim.result.reason, 'failure.twr');
  assert.equal(sim.collapsed, true);
});

test('Structural asymmetry and heavy wind degrade integrity and cause structural failure', () => {
  const sim = new SandboxPhysicsEngine();
  const preset = SANDBOX_PRESETS.structuralCollapse;
  sim.importScenario({ config: preset.config, params: preset.params });
  sim.start();
  runUntil(sim, 2000, 0.05);
  assert.ok(sim.result);
  assert.equal(sim.result.reason, 'failure.structure');
});

test('Scenario export and import preserve configuration and physics parameters', () => {
  const sim = new SandboxPhysicsEngine();
  sim.setParams({ gravity: 3.71, windSpeed: -15, electricalLoadA: 210 });
  sim.config.variants[2] = 'C';
  const exported = sim.exportScenario();

  const restored = new SandboxPhysicsEngine();
  restored.importScenario(exported);
  assert.equal(restored.params.gravity, 3.71);
  assert.equal(restored.params.windSpeed, -15);
  assert.equal(restored.params.electricalLoadA, 210);
  assert.equal(restored.config.variants[2], 'C');
});

test('Nominal reusable Sandbox mission lands booster softly on drone ship and achieves LEO orbit', () => {
  const sim = new SandboxPhysicsEngine();
  sim.start();
  runUntil(sim, 30000, 0.05);
  assert.ok(sim.result);
  assert.equal(sim.result.success, true);
  assert.equal(sim.s1.hasLanded, true);
  assert.ok(sim.s1.touchdownVelocity <= 0.15);
  assert.ok(sim.s1.landingError <= 15);
  assert.equal(sim.s2.inOrbit, true);
});

test('Launching with missing parts triggers catastrophic RUD explosion', () => {
  const sim = new SandboxPhysicsEngine();
  sim.setConfig({
    variants: Array(9).fill('A'),
    fuels: { 0: 'KEROLOX', 3: 'HYDROLOX', 5: 'HYDROLOX' },
    assembled: [true, true, false, true, false, true, false, true, true]
  });
  sim.start();
  runUntil(sim, 3000, 0.05);
  assert.ok(sim.result);
  assert.equal(sim.result.success, false);
  assert.equal(sim.hasExploded, true);
});

test('Reusable return without landing legs or grid fins fails explosively', () => {
  const noLegs = new SandboxPhysicsEngine();
  const preset = SANDBOX_PRESETS.noLegsCrash;
  noLegs.importScenario({ config: preset.config, params: preset.params });
  noLegs.start();
  runUntil(noLegs, 30000, 0.05);
  assert.ok(noLegs.result);
  assert.equal(noLegs.result.reason, 'failure.legs');
  assert.equal(noLegs.hasExploded, true);

  const noFins = new SandboxPhysicsEngine();
  noFins.setParams({ hasGridFins: false });
  noFins.reset();
  noFins.start();
  runUntil(noFins, 30000, 0.05);
  assert.ok(noFins.result);
  assert.equal(noFins.result.reason, 'failure.structure');
  assert.equal(noFins.hasExploded, true);
});

test('Booster return keeps smooth upward-biased pitch and monotonic descent without bobbing', () => {
  const sim = new SandboxPhysicsEngine();
  sim.start();
  let enteredLanding = false;
  let minPostFlipPitch = 90;
  let maxLandingVy = -999;

  for (let i = 0; i < 30000 && !sim.result; i++) {
    sim.step(0.05);
    if (sim.isSeparated && !sim.s1.hasLanded) {
      if (sim.s1.flipTime >= 3.2 && sim.s1.phase !== 'BOOSTER_FLIP') {
        minPostFlipPitch = Math.min(minPostFlipPitch, sim.s1.pitch);
      }
      if (sim.s1.phase === 'LANDING_BURN') {
        enteredLanding = true;
        maxLandingVy = Math.max(maxLandingVy, sim.s1.vy);
      } else if (enteredLanding) {
        assert.fail(`Booster bounced out of LANDING_BURN into ${sim.s1.phase}`);
      }
    }
  }

  assert.equal(sim.result?.success, true);
  assert.equal(enteredLanding, true);
  assert.ok(minPostFlipPitch >= 32, `Expected smooth upward-biased return pitch >= 32 deg, got ${minPostFlipPitch}`);
  assert.ok(maxLandingVy <= 1.0, `Expected monotonic descent during landing burn without climbing, max vy=${maxLandingVy}`);
  assert.ok(sim.s1.touchdownVelocity <= 0.15);
});

test('Lunar flyby preset sends stage 2 around the Moon and lands back at Earth base', () => {
  const sim = new SandboxPhysicsEngine();
  const preset = SANDBOX_PRESETS.lunarFlyby;
  sim.importScenario({ config: preset.config, params: preset.params });
  sim.start();

  const seenS2Phases = new Set();
  for (let i = 0; i < 60000 && !sim.result; i++) {
    sim.step(0.05);
    seenS2Phases.add(sim.s2.phase);
  }

  assert.equal(sim.result?.success, true);
  assert.equal(sim.result?.reason, 'mission.lunarSuccess');
  assert.ok(seenS2Phases.has('LUNAR_FLYBY'), `Seen phases: ${[...seenS2Phases].join(',')}`);
  assert.ok(seenS2Phases.has('EARTH_RETURN'));
  assert.ok(seenS2Phases.has('BASE_LANDING'));
  assert.equal(sim.s1.hasLanded, true);
  assert.ok(sim.s1.touchdownVelocity <= 0.15);
  assert.equal(sim.s2.hasLanded, true);
  assert.equal(sim.s2.phase, 'BASE_TOUCHDOWN');
  assert.ok(sim.s2.touchdownVelocity <= 0.5, `Base touchdown velocity too high: ${sim.s2.touchdownVelocity}`);
  assert.ok(Math.hypot(sim.s2.downrange, sim.s2.crossrange) < 150, `Missed base: (${sim.s2.downrange}, ${sim.s2.crossrange})`);
});

test('Wrong fuel in any stage triggers RUD explosion even with open relief valve', () => {
  for (const [stageSlot, badFuel] of [[0, 'METLOX'], [3, 'KEROLOX'], [5, 'METLOX']]) {
    const sim = new SandboxPhysicsEngine();
    sim.setConfig({
      variants: Array(9).fill('A'),
      fuels: { 0: 'KEROLOX', 3: 'HYDROLOX', 5: 'HYDROLOX', [stageSlot]: badFuel },
      fuelLoads: { 0: 1, 3: 1, 5: 1 },
      assembled: Array(9).fill(true)
    });
    sim.start();
    runUntil(sim, 600, 0.05);
    assert.ok(sim.result, `Expected fuel mismatch on slot ${stageSlot} to fail`);
    assert.equal(sim.hasExploded, true);
    assert.equal(sim.result.reason, 'failure.overpressure');
  }
});

test('Dry ignition with 0% fuel and missing a single part warn in preflight and explode on launch', () => {
  const noFuel = new SandboxPhysicsEngine();
  noFuel.setConfig({
    variants: Array(9).fill('A'),
    fuels: { 0: 'KEROLOX', 3: 'HYDROLOX', 5: 'HYDROLOX' },
    fuelLoads: { 0: 0, 3: 1, 5: 1 },
    assembled: Array(9).fill(true)
  });
  assert.ok(noFuel.preflightWarnings().some(w => w.code === 'NO_FUEL_0'));
  noFuel.start();
  runUntil(noFuel, 400, 0.05);
  assert.equal(noFuel.hasExploded, true);
  assert.equal(noFuel.result?.reason, 'failure.noFuel');

  const missingOne = new SandboxPhysicsEngine();
  missingOne.setConfig({
    variants: Array(9).fill('A'),
    fuels: { 0: 'KEROLOX', 3: 'HYDROLOX', 5: 'HYDROLOX' },
    fuelLoads: { 0: 1, 3: 1, 5: 1 },
    assembled: [true, true, true, true, false, true, true, true, true]
  });
  assert.ok(missingOne.preflightWarnings().some(w => w.code === 'MISSING_PARTS'));
  assert.ok(missingOne.preflightWarnings([4]).some(w => w.code === 'LOOSE_PARTS'));
  missingOne.start();
  runUntil(missingOne, 400, 0.05);
  assert.equal(missingOne.hasExploded, true);
});

test('Families B and C both complete LEO and Lunar missions cleanly when fueled properly', () => {
  for (const fam of ['B', 'C']) {
    const fuels = fam === 'B' ? { 0: 'METLOX', 3: 'METLOX', 5: 'METLOX' } : { 0: 'HYDROLOX', 3: 'HYDROLOX', 5: 'HYDROLOX' };
    for (const missionMode of ['leo', 'lunar']) {
      const sim = new SandboxPhysicsEngine();
      sim.setConfig({ variants: Array(9).fill(fam), fuels, fuelLoads: { 0: 1, 3: 1, 5: 1 }, assembled: Array(9).fill(true) });
      sim.setParams({ missionMode });
      sim.reset();
      sim.start();
      runUntil(sim, 40000, 0.05);
      assert.equal(sim.result?.success, true, `Family ${fam} ${missionMode} failed: ${sim.result?.message}`);
      assert.equal(sim.s1.hasLanded, true);
      assert.ok(sim.s1.touchdownVelocity <= 0.15);
      assert.ok(sim.s1.landingError <= 15);
    }
  }
});
