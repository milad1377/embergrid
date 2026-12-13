// Embergrid — pointer + keyboard input, translated into logical 1280x800
// coordinates so the rest of the game never thinks about window size.
// Mouse and touch share the pointer events; the keyboard drives a tile cursor
// plus the action hotkeys (1/2/3, U, Esc).

import { BOARD_X, BOARD_Y, COLS, ROWS, TILE, VIEW_H, VIEW_W, inBoard } from './config.js';

export function canvasScale(canvas) {
  const rect = canvas.getBoundingClientRect();
  const scale = Math.min(rect.width / VIEW_W, rect.height / VIEW_H);
  return {
    rect,
    scale,
    offsetX: rect.left + (rect.width - VIEW_W * scale) / 2,
    offsetY: rect.top + (rect.height - VIEW_H * scale) / 2,
  };
}

export function toLogical(canvas, clientX, clientY) {
  const { scale, offsetX, offsetY } = canvasScale(canvas);
  return { x: (clientX - offsetX) / scale, y: (clientY - offsetY) / scale };
}

export function tileAtPoint(point) {
  const x = Math.floor((point.x - BOARD_X) / TILE);
  const y = Math.floor((point.y - BOARD_Y) / TILE);
  return inBoard(x, y) ? { x, y } : null;
}

export function createInput(canvas, handlers) {
  canvas.addEventListener('pointermove', (event) => {
    handlers.onMove(toLogical(canvas, event.clientX, event.clientY));
  });
  canvas.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    handlers.onPress(toLogical(canvas, event.clientX, event.clientY));
  });
  canvas.addEventListener('pointerleave', () => handlers.onLeave());

  window.addEventListener('keydown', (event) => {
    const code = event.code;
    const keys = {
      Digit1: 'attack', Numpad1: 'attack',
      Digit2: 'ability', Numpad2: 'ability',
      Digit3: 'wait', Numpad3: 'wait',
      KeyU: 'undo',
      Escape: 'cancel',
      Enter: 'confirm', Space: 'confirm',
      ArrowUp: 'up', KeyW: 'up',
      ArrowDown: 'down', KeyS: 'down',
      ArrowLeft: 'left', KeyA: 'left',
      ArrowRight: 'right', KeyD: 'right',
    };
    const action = keys[code];
    if (!action) return;
    event.preventDefault();
    if (!event.repeat) handlers.onKey(action);
  });
}

export function clampCursor(cursor) {
  cursor.x = Math.max(0, Math.min(COLS - 1, cursor.x));
  cursor.y = Math.max(0, Math.min(ROWS - 1, cursor.y));
  return cursor;
}
