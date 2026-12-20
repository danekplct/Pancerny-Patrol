import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  calculateAccuracy,
  formatPowerUpLabel,
  readStoredHighScore,
  selectPlaneKind,
  writeStoredHighScore,
} from '../src/game/helpers.ts';

test('celność: bez oddanych strzałów wynik to 0%', () => {
  assert.equal(calculateAccuracy(0, 0), 0);
});

test('celność: zaokrągla wynik do pełnych procentów', () => {
  assert.equal(calculateAccuracy(2, 3), 67);
  assert.equal(calculateAccuracy(0, 5), 0);
});

test('celność: nie przekracza 100% przy wielu trafieniach', () => {
  assert.equal(calculateAccuracy(5, 3), 100);
});

test('etykiety ulepszeń i brak aktywnego ulepszenia', () => {
  assert.equal(formatPowerUpLabel('rapid'), 'Szybki ogień');
  assert.equal(formatPowerUpLabel('triple'), 'Potrójne działo');
  assert.equal(formatPowerUpLabel('repair'), 'Naprawa');
  assert.equal(formatPowerUpLabel(null), '');
});

test('pierwsza fala zawiera wyłącznie samoloty zwiadowcze', () => {
  for (const roll of [0, 0.45, 0.46, 0.72, 0.73, 0.99]) {
    assert.equal(selectPlaneKind(1, roll), 'scout');
  }
});

test('druga fala wprowadza odrzutowce, ale nie bombowce', () => {
  assert.equal(selectPlaneKind(2, 0.45), 'scout');
  assert.equal(selectPlaneKind(2, 0.46), 'jet');
  assert.equal(selectPlaneKind(2, 0.99), 'jet');
});

test('od trzeciej fali pojawiają się także bombowce', () => {
  assert.equal(selectPlaneKind(3, 0.45), 'scout');
  assert.equal(selectPlaneKind(3, 0.72), 'jet');
  assert.equal(selectPlaneKind(3, 0.73), 'bomber');
  assert.equal(selectPlaneKind(10, 0.99), 'bomber');
});

test('rekord można zapisać i odczytać z pamięci przeglądarki', () => {
  const values = new Map<string, string>();
  const storage = {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); },
  };

  assert.equal(readStoredHighScore(storage), 0);
  writeStoredHighScore(1234, storage);
  assert.equal(values.get('pancerny_patrol_high_score_v1'), '1234');
  assert.equal(readStoredHighScore(storage), 1234);
});

test('nieprawidłowy lub ujemny zapis rekordu zwraca 0', () => {
  for (const raw of [null, '', 'abc', '-10', '0']) {
    assert.equal(readStoredHighScore({ getItem: () => raw }), 0);
  }
});

test('niedostępna pamięć przeglądarki nie zatrzymuje gry', () => {
  assert.equal(readStoredHighScore({
    getItem: () => { throw new Error('Storage unavailable'); },
  }), 0);
  assert.doesNotThrow(() => writeStoredHighScore(100, {
    setItem: () => { throw new Error('Storage unavailable'); },
  }));
});
