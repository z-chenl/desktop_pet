// All dimensions are in the same 240 × 240 stage as the paws.
export interface Key {
  id: string;
  x: number;
  y: number;
}
type Cap = Key & { width: number; color: string };

// The keyboard faces the cat. Lay each row out from the viewer's right to
// left, widening the rows towards the front lip of the case.
const rows = [
  ['Ctrl', 'Alt', 'Space', 'ArrowLeft', 'ArrowDown', 'ArrowRight'],
  ['Shift', ...'ZXCVBNM,./', 'ArrowUp'],
  [...'ASDFGHJKL', ';', "'", 'Enter'],
  ['Tab', ...'QWERTYUIOP', '[', ']'],
  ['Escape', ...'1234567890', 'Backspace'],
];
const units: Record<string, number> = {
  Ctrl: 1.6,
  Alt: 1.3,
  Space: 6.25,
  Shift: 1.8,
  A: 1.55,
  Enter: 1.7,
  Tab: 1.4,
  Backspace: 1.85,
};
const center = 148;
const pitch = 5.35;

function keyColor(id: string) {
  if (id === 'Escape' || id === 'Enter') return '#efb252';
  return id.length === 1 || id === 'Space' ? '#fffaf0' : '#e6dac4';
}

const caps: Cap[] = rows.flatMap((row, i) => {
  const width = 130 + i * 2.5;
  const unit = width / row.reduce((sum, id) => sum + (units[id] ?? 1), 0);
  let edge = center + width / 2;
  return row.map((id) => {
    const w = (units[id] ?? 1) * unit;
    edge -= w;
    return { id, x: edge + w / 2, y: 176 + i * pitch, width: w, color: keyColor(id) };
  });
});
export const keys: readonly Key[] = caps;

const codeAliases = new Map([
  ['ShiftLeft', 'Shift'],
  ['ShiftRight', 'Shift'],
  ['ControlLeft', 'Ctrl'],
  ['ControlRight', 'Ctrl'],
  ['AltLeft', 'Alt'],
  ['AltRight', 'Alt'],
  ['BracketLeft', '['],
  ['BracketRight', ']'],
  ['Semicolon', ';'],
  ['Quote', "'"],
  ['Comma', ','],
  ['Period', '.'],
  ['Slash', '/'],
  ['NumpadEnter', 'Enter'],
]);

export function isCap(id: unknown): id is string {
  return typeof id === 'string' && caps.some((k) => k.id === id);
}

// Called only by the focused note editor. Map physical positions to the
// illustration, independent of IME output, case and pasted text.
export function noteCap(code: string) {
  const id = /^(Key[A-Z]|Digit[0-9]|Numpad[0-9])$/.test(code)
    ? code.slice(-1)
    : (codeAliases.get(code) ?? code);
  return isCap(id) ? id : undefined;
}

// Small diagonal shear gives the oval mouse its angle. Apply the inverse
// when testing a click so there is no invisible rectangular hit box.
const tilt = 0.27;
const rx = 10.3;
const ry = 10;

export function hitDesk(x: number, y: number, mx: number, my: number): string | undefined {
  const dy = y - my;
  if (((x - mx + tilt * dy) / rx) ** 2 + (dy / ry) ** 2 <= 1) return 'mouse';
  // The hairline space between caps is split between the two adjacent keys.
  return caps.find((k) => Math.abs(y - k.y) <= pitch / 2 && Math.abs(x - k.x) <= k.width / 2)?.id;
}

export function drawDesk(
  c: CanvasRenderingContext2D,
  mx: number,
  my: number,
  mouseLeft: number,
  mouseRight: number,
  pressures: ReadonlyMap<string, number>,
) {
  c.save();
  c.fillStyle = '#302724';
  c.beginPath();
  c.moveTo(81, 173);
  c.lineTo(215, 173);
  c.quadraticCurveTo(218, 173, 218.7, 176);
  c.lineTo(224, 201);
  c.lineTo(224, 204);
  c.quadraticCurveTo(224, 207, 221, 207);
  c.lineTo(75, 207);
  c.quadraticCurveTo(72, 207, 72, 204);
  c.lineTo(72, 201);
  c.lineTo(77.3, 176);
  c.quadraticCurveTo(78, 173, 81, 173);
  c.fill();
  for (const key of caps) {
    const d = pressures.get(key.id) ?? 0;
    const width = key.width - 0.9;
    const height = pitch - 0.35;
    c.beginPath();
    c.roundRect(key.x - width / 2, key.y - height / 2 + d, width, height, 0.95);
    c.fillStyle = key.color;
    c.fill();
    if (d > 0) {
      c.save();
      c.globalAlpha *= d;
      c.fillStyle = '#ffad1b';
      c.fill();
      c.restore();
    }
  }
  c.translate(mx, my);
  c.transform(1, 0, -tilt, 1, 0, 0);
  c.strokeStyle = '#4a362c';
  c.lineWidth = 1.15;
  c.beginPath();
  c.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  c.fillStyle = '#fffaf0';
  c.fill();
  if (mouseLeft || mouseRight) {
    // Split in the mouse's sheared coordinate system. The paw covers most
    // of its back, so carry the highlight to the exposed front lip.
    c.save();
    c.clip();
    c.fillStyle = '#ffac17';
    const alpha = c.globalAlpha;
    c.globalAlpha = alpha * mouseLeft;
    c.fillRect(-rx, -ry, rx, ry * 2);
    c.globalAlpha = alpha * mouseRight;
    c.fillRect(0, -ry, rx, ry * 2);
    c.restore();
  }
  c.stroke();
  c.lineWidth = 0.85 + 0.35 * Math.max(mouseLeft, mouseRight);
  c.beginPath();
  c.moveTo(0, 0);
  c.lineTo(0, ry);
  c.stroke();
  c.fillStyle = '#f8b743';
  c.beginPath();
  c.roundRect(-1.2, -1.5, 2.4, 5, 1.2);
  c.fill();
  c.stroke();
  c.restore();
}

const labels: Record<string, string> = {
  ArrowUp: '↑',
  ArrowLeft: '←',
  ArrowDown: '↓',
  ArrowRight: '→',
  Shift: '⇧',
  Space: '␣',
  Backspace: '⌫',
  Escape: 'Esc',
  Enter: '↵',
};

export function drawTags(c: CanvasRenderingContext2D, tags: readonly { key: Key; age: number }[]) {
  if (!tags.length) return;
  const count: [number, number] = [0, 0];
  const visible = tags
    .filter(({ age }) => age >= 0 && age < 520)
    .sort((a, b) => a.age - b.age)
    .filter(({ key }) => ++count[key.x < center ? 0 : 1] <= 3);
  c.save();
  c.font = 'bold 12.5px system-ui, sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  for (const { key, age } of visible.reverse()) {
    const text = labels[key.id] ?? key.id;
    const width = Math.max(20, c.measureText(text).width + 9);
    const t = age / 520;
    const d = (key.x - center) / 70;
    const x = Math.min(237 - width / 2, key.x + d * 10 * t);
    const y = key.y - 17 - 36 * t * (1.3 - 0.3 * t);
    c.save();
    c.translate(x, y);
    const scale = 1 - 0.28 * (1 - Math.min(1, age / 65)) ** 2;
    c.scale(scale, scale);
    c.globalAlpha *= Math.min(1, (1 - t) * 2);
    c.beginPath();
    c.roundRect(-width / 2, -9, width, 18, 5);
    c.fillStyle = 'rgba(255, 252, 245, 0.91)';
    c.fill();
    c.strokeStyle = 'rgba(101, 68, 44, 0.25)';
    c.lineWidth = 0.8;
    c.stroke();
    c.fillStyle = '#34251d';
    c.fillText(text, 0, 0.6);
    c.restore();
  }
  c.restore();
}
