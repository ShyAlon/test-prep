const shapeNames = { triangle: 'משולש', square: 'ריבוע', circle: 'עיגול', diamond: 'מעוין' };
const directions = ['למעלה', 'למעלה וימינה', 'ימינה', 'למטה וימינה', 'למטה', 'למטה ושמאלה', 'שמאלה', 'למעלה ושמאלה'];
const positions = ['באמצע הצלע העליונה', 'בפינה הימנית העליונה', 'באמצע הצלע הימנית', 'בפינה הימנית התחתונה', 'באמצע הצלע התחתונה', 'בפינה השמאלית התחתונה', 'באמצע הצלע השמאלית', 'בפינה השמאלית העליונה'];
export const normalizeAngle = n => ((n % 360) + 360) % 360;
export const growthShape = (frame, index) => (frame.count + index) % 2 ? frame.first : frame.second;
export function shadedParts(frame) {
  const upper = frame.reverse ? frame.moved : frame.capacity - frame.moved;
  return [upper, frame.capacity - upper];
}

export function describeFrame(frame) {
  switch (frame.kind) {
    case 'number': return `המספר ${frame.value}`;
    case 'arrow': return `חץ ${frame.filled ? 'מלא' : 'חלול'} הפונה ${directions[normalizeAngle(frame.angle) / 45]}`;
    case 'growth': return `${frame.count} צורות באלכסון ${frame.rising ? 'עולה' : 'יורד'} משמאל לימין, לסירוגין ${shapeNames[growthShape(frame, 0)]} ו${shapeNames[growthShape(frame, 1)]}`;
    case 'transfer': {
      const [top, bottom] = shadedParts(frame);
      return `החצי העליון: ${top} מתוך ${frame.capacity} חלקים מושחרים; החצי התחתון: ${bottom} מתוך ${frame.capacity} חלקים מושחרים. ההשחרה מתחילה משמאל בחצי העליון ומימין בחצי התחתון`;
    }
    case 'position': return `נקודה ${positions[frame.position]}`;
    default: return '';
  }
}
export function diagramDescription(frames) {
  return `תיאור התרשים לפי הסדר משמאל לימין:\n${frames.map((f, i) => `${i + 1}. ${describeFrame(f)}`).join('\n')}`;
}
