import test from 'node:test';
import assert from 'node:assert/strict';
import { createInput, createArah } from './input.js';

const arah = (k, t) => { const { x, z } = k.read(t); return [x, z]; };

test('panah = lari biasa, Command (Mac) / Ctrl (Windows) / Shift = lari cepat', () => {
  for (const [mac, key, salah] of [[true, 'Meta', 'Control'], [false, 'Control', 'Meta']]) {
    const k = createInput(mac);
    k.down('ArrowRight', 'ArrowRight', false, 0);
    assert.equal(k.read(1).sprint, false);
    k.down('', salah, false, 2); assert.equal(k.read(3).sprint, false);
    k.down('', key, false, 4); assert.equal(k.read(5).sprint, true);
    k.up('', key, 6); assert.equal(k.read(7).sprint, false);
    k.down('', 'Shift', false, 8); assert.equal(k.read(9).sprint, true);
  }
});

test('panah ditahan lalu Command: tetap berlari walau ulangan otomatis tidak ada', () => {
  const k = createInput(true);
  k.down('ArrowRight', 'ArrowRight', false, 0); k.down('ArrowRight', 'ArrowRight', true, 500);
  k.down('', 'Meta', false, 600);
  assert.deepEqual(arah(k, 5000), [1, 0]);
});

test('macOS tidak mengabarkan panah yang dilepas saat Command ditekan: pemain tetap berhenti', () => {
  const k = createInput(true);
  k.down('', 'Meta', false, 0); k.down('ArrowRight', 'ArrowRight', false, 10);
  for (let t = 500; t <= 1500; t += 80) k.down('ArrowRight', 'ArrowRight', true, t);
  assert.deepEqual(arah(k, 1560), [1, 0]);
  assert.deepEqual(arah(k, 1800), [0, 0]); // dilepas tanpa kabar
});

test('ganti arah saat Command tanpa kabar pelepasan: arah baru menang, arah berlawanan langsung', () => {
  const k = createInput(true);
  k.down('ArrowRight', 'ArrowRight', false, 0); k.down('', 'Meta', false, 100);
  k.down('ArrowUp', 'ArrowUp', false, 1000);
  assert.deepEqual(arah(k, 1100), [1, -1]);
  assert.deepEqual(arah(k, 1400), [0, -1]);
  k.down('ArrowDown', 'ArrowDown', false, 1500);
  assert.deepEqual(arah(k, 1501), [0, 1]);
  k.up('', 'Meta', 1600); k.up('ArrowDown', 'ArrowDown', 1700);
  assert.deepEqual(arah(k, 1701), [0, 0]);
});

test('kalau browser mengabarkan pelepasan, lari cepat menyerong tidak diganggu', () => {
  const k = createInput(true);
  k.down('', 'Meta', false, 0); k.down('ArrowUp', 'ArrowUp', false, 10); k.up('ArrowUp', 'ArrowUp', 50);
  k.down('ArrowRight', 'ArrowRight', false, 60); k.down('ArrowUp', 'ArrowUp', false, 70);
  assert.deepEqual(arah(k, 9000), [1, -1]);
});

test('tekel dan pukul berlaku sekali per tekanan, dan bisa sambil lari cepat', () => {
  const k = createInput(true);
  k.down('', 'Meta', false, 0);
  assert.equal(k.down('KeyZ', 'z', false, 1), true);
  k.down('KeyZ', 'z', true, 2);
  assert.equal(k.read(3).tackle, true);
  assert.equal(k.read(4).tackle, undefined);
});

test('tombol bola dimainkan saat dilepas: ketukan = otomatis, ditahan = tenaga', () => {
  const k = createInput(true);
  for (const [code, type] of [['KeyV', 'kick'], ['Space', 'kick'], ['KeyF', 'curl'], ['KeyG', 'drive'], ['KeyC', 'pass'], ['KeyB', 'lob']]) {
    assert.equal(k.down(code, '', false, 0), true);
    const now = k.read(50); assert.equal(now[type], undefined); assert.equal(now.hold.type, type); assert.equal(!!now.ganti, type === 'pass');
    k.up(code, '', 90); assert.equal(k.read(91)[type], true, `${type} diketuk`); assert.equal(k.read(92).hold, undefined);
    k.down(code, '', false, 1000); assert.ok(Math.abs(k.read(1450).hold.power - 0.5) < 0.01);
    k.up(code, '', 1450); assert.ok(Math.abs(k.read(1451)[type] - 0.5) < 0.01, `${type} separuh`);
    k.down(code, '', false, 3000); assert.equal(k.read(4000).hold.power, 1); assert.equal(k.read(4400)[type], 1, 'terlalu lama ditahan: dimainkan sendiri');
    k.up(code, '', 4500); assert.equal(k.read(4501)[type], undefined);
  }
});

test('Command ditahan dan pelepasan tombol tidak dikabarkan: ketukan dan tahanan tetap dimainkan, pemain tetap berlari', () => {
  const k = createInput(true);
  k.down('', 'Meta', false, 0); k.down('ArrowRight', 'ArrowRight', false, 10);
  for (let t = 430; t <= 1000; t += 90) k.down('ArrowRight', 'ArrowRight', true, t);
  k.down('KeyV', 'v', false, 1040); // ketukan, dilepas tanpa kabar
  assert.equal(k.read(1300).kick, undefined);
  const a = k.read(1560); assert.equal(a.kick, true); assert.equal(a.x, 1, 'panah yang masih ditahan tidak dianggap lepas');
  k.down('KeyC', 'c', false, 2000); for (let t = 2420; t <= 2600; t += 90) k.down('KeyC', 'c', true, t); // ditahan 0,6 detik
  assert.equal(k.read(2700).pass, undefined);
  const b = k.read(2850); assert.ok(b.pass > 0.6 && b.pass < 0.75, `tenaga ${b.pass}`);
  k.down('KeyB', 'b', false, 4000); k.down('ArrowUp', 'ArrowUp', false, 4450); // membidik di tengah tahanan: dimainkan ke arah baru
  const c = k.read(4451); assert.ok(Math.abs(c.lob - 0.5) < 0.01); assert.equal(c.z, -1);
  k.down('KeyV', 'v', false, 6000); k.up('', 'Meta', 6100); k.up('KeyV', 'v', 6540); // Command dilepas dulu: pelepasan tombolnya terlihat lagi
  assert.ok(k.read(6541).kick);
});

test('terobosan bertenaga, tendangan terbang sekali tekan, dan Command+R tetap memuat ulang saat diam', () => {
  const k = createInput(true);
  assert.equal(k.down('KeyE', 'e', false, 0), true); assert.equal(k.read(450).hold.type, 'through'); k.up('KeyE', 'e', 450); assert.equal(k.read(451).through, 0.5);
  assert.equal(k.down('KeyR', 'r', false, 500), true); assert.equal(k.read(501).fly, true); assert.equal(k.read(502).fly, undefined);
  k.down('', 'Meta', false, 600); assert.equal(k.down('KeyR', 'r', false, 610), false); assert.equal(k.read(611).fly, undefined);
  k.down('ArrowRight', 'ArrowRight', false, 620); assert.equal(k.down('KeyR', 'r', false, 630), true); assert.equal(k.read(631).fly, true);
});

test('membanting, gerak tipu, rainbow flick, dan jurus kampung; garis miring tidak dipakai', () => {
  const k = createInput(true);
  assert.equal(k.down('KeyY', 'y', false, 0), true); assert.equal(k.read(1).slam, true); assert.equal(k.read(2).slam, undefined);
  assert.equal(k.down('Digit4', '4', false, 3), true); assert.equal(k.down('Digit4', '4', true, 3), true); assert.equal(k.read(3.5).tangkis, true); assert.equal(k.read(3.6).tangkis, undefined); assert.equal(k.down('Slash', '/', false, 4), false); assert.equal(k.read(5).jurus, undefined);
  assert.equal(k.down('Digit1', '1', false, 6), true); assert.equal(k.read(7).pelangi, true); assert.equal(k.read(7).pelangi, undefined);
  k.down('Enter', 'Enter', false, 8); k.down('Enter', 'Enter', true, 9); assert.equal(k.read(10).jurus, true); assert.equal(k.read(11).jurus, undefined);
  assert.equal(k.down('KeyQ', 'q', false, 12), true); assert.equal(k.read(13).gocek, true); assert.equal(k.read(14).gocek, undefined);
  k.down('', 'Meta', false, 15); assert.equal(k.down('KeyQ', 'q', false, 16), false); k.down('ArrowUp', 'ArrowUp', false, 17); assert.equal(k.down('KeyQ', 'q', false, 18), true);
});
test('arah dari mata pemain: maju mengikuti pandangan, samping dan mundur terkunci saat ditekan', () => {
  const arah = createArah(), dekat = ([x, z], a) => assert.ok(Math.hypot(x - Math.cos(a), z - Math.sin(a)) < 1e-9, `${x} ${z}`);
  assert.deepEqual(arah(0, 0, 1), [0, 0]); dekat(arah(0, -1, 0.5), 0.5); dekat(arah(0, -1, 0.9), 0.9); dekat(arah(1, 0, 0.9), 0.9 + Math.PI / 2); dekat(arah(1, 0, 1.4), 0.9 + Math.PI / 2);
  dekat(arah(1, -1, 1.4), 1.4 + Math.PI / 4); dekat(arah(0, 1, 2), 2 + Math.PI); dekat(arah(0, 1, 3), 2 + Math.PI);
});
test('lari cepat ditekan dua kali = tenaga ekstra; ditahan atau berjauhan tidak', () => {
  const k = createInput(false); k.down('ControlLeft', 'Control', false, 0); k.up('ControlLeft', 'Control', 80); assert.ok(!k.read(90).ekstra); k.down('ControlLeft', 'Control', false, 200); assert.ok(k.read(210).ekstra); assert.ok(!k.read(220).ekstra);
  k.down('ControlLeft', 'Control', true, 300); k.up('ControlLeft', 'Control', 900); k.down('ControlLeft', 'Control', false, 1800); assert.ok(!k.read(1810).ekstra);
  k.clear(); k.stik(0, -1, true, 3000); k.stik(0, -1, false, 3100); k.stik(0, -1, true, 3200); assert.ok(k.read(3210).ekstra);
});
