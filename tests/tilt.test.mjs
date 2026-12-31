import assert from 'node:assert/strict';
import { test } from 'node:test';
import { TiltControl, projectTilt } from '../js/TiltControl.js';

function device(permission) {
  const host = new EventTarget();
  let time = 0;
  Object.assign(host, {
    DeviceOrientationEvent: { requestPermission: async () => permission },
    isSecureContext: true,
    screen: { orientation: { angle: 0 } },
    performance: { now: () => time },
  });
  return {
    host,
    advance: (ms) => { time += ms; },
    send: (beta, gamma) => host.dispatchEvent(Object.assign(new Event('deviceorientation'), { beta, gamma })),
  };
}

test('Neigung wird auf Hoch- und beide Querformate abgebildet', () => {
  assert.ok(projectTilt(0, 15, 0).x > 0);
  assert.ok(projectTilt(15, 0, 0).y > 0);
  assert.ok(projectTilt(15, 0, 90).x > 0);
  assert.ok(projectTilt(0, -15, 90).y > 0);
  assert.ok(projectTilt(-15, 0, 270).x > 0);
  assert.ok(projectTilt(0, 15, 270).y > 0);
});

test('Kalibrierung, Totzone, Orientierung und Signalausfall bleiben ohne Sprung', async () => {
  const { host, advance, send } = device('granted');
  const tilt = new TiltControl(host);
  await tilt.enable();
  send(35, 0);
  assert.deepEqual(tilt.movement(.2), { ax: 0, ay: 0 });
  send(35, 1);
  assert.equal(tilt.movement(.2).ax, 0);
  send(35, 22);
  const moving = tilt.movement(.2);
  assert.ok(moving.ax > .85 && Math.hypot(moving.ax, moving.ay) <= 1);
  advance(3000);
  assert.ok(tilt.movement(.2).ax > .85, 'Konstante Neigung bleibt ohne weitere Events wirksam');
  tilt.calibrate();
  assert.equal(tilt.status, 'active');
  assert.deepEqual(tilt.movement(.2), { ax: 0, ay: 0 });
  host.screen.orientation.angle = 90;
  assert.deepEqual(tilt.movement(.2), { ax: 0, ay: 0 });
  send(7, -15);
  assert.deepEqual(tilt.movement(.2), { ax: 0, ay: 0 });
  send(25, -15);
  assert.ok(tilt.movement(.2).ax > .8);
  send(null, null);
  assert.deepEqual(tilt.movement(.2), { ax: 0, ay: 0 });
  send(45, 0);
  assert.deepEqual(tilt.movement(.2), { ax: 0, ay: 0 });
  tilt.disable();
  send(75, 0);
  assert.equal(tilt.status, 'off');
});

test('Kein oder verweigerter Sensor blockiert das Spiel nicht', async () => {
  const denied = new TiltControl(device('denied').host);
  await denied.enable();
  assert.equal(denied.status, 'denied');
  const { host, advance, send } = device('granted');
  const silent = new TiltControl(host);
  await silent.enable();
  send(null, null);
  assert.equal(silent.status, 'waiting');
  advance(2500);
  assert.equal(silent.status, 'unavailable');
  assert.deepEqual(silent.movement(.2), { ax: 0, ay: 0 });
  host.isSecureContext = false;
  const insecure = new TiltControl(host);
  await insecure.enable();
  assert.equal(insecure.status, 'unavailable');
});
