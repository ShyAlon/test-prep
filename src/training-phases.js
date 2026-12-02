export const trainingPhases = {
  a: { name: 'שלב א׳', description: 'חשבון והבנת הנקרא' },
  b: { name: 'שלב ב׳', description: 'חשיבה מילולית, כמותית וצורנית · כיתה ב׳' },
};

// Stable keys are saved in telemetry; labels are shared by quiz, review and reports.
export const questionTypes = {
  math: { label: 'חשבון', icon: '🧮', reportLabel: 'Math' },
  reading: { label: 'הבנת הנקרא', icon: '📖', reportLabel: 'Reading comprehension' },
  verbal: { label: 'חשיבה מילולית', icon: '🧩', reportLabel: 'Verbal reasoning' },
  quantitative: { label: 'חשיבה כמותית', icon: '🧩', reportLabel: 'Quantitative reasoning' },
  figural: { label: 'חשיבה צורנית', icon: '🧩', reportLabel: 'Figural reasoning' },
  unknown: { label: 'תרגול כללי', icon: '🧩', reportLabel: 'Unknown' },
};
export const stageBDomainIds = ['verbal', 'quantitative', 'figural'];
export const stageBDomains = {
  all: 'כל התחומים',
  ...Object.fromEntries(stageBDomainIds.map(id => [id, questionTypes[id].label])),
};
export const validTrainingPhase = value => value === 'b' ? 'b' : 'a';

export function questionCategory(question) {
  if (question?.phase === 'b') return stageBDomainIds.includes(question.category) ? question.category : 'unknown';
  if (question?.passageText || question?.passage) return 'reading';
  return question?.origin === 'generated' ? 'math' : 'unknown';
}
