import { questionCategory, questionTypes } from './training-phases.js';
import { allFixedTests as fixedTests } from './practice-catalog.js';
const PRACTICE_TITLE = 'אימון מתחדש';
export const countCorrect = (attempt) => attempt.answers.filter((answer) => answer.correct).length;
const dateFormat = new Intl.DateTimeFormat('he-IL', { dateStyle: 'medium', timeStyle: 'short' });
export const formatDate = (timestamp) => dateFormat.format(timestamp);

export const attemptTitle = attempt => fixedTests.find(test => test.id === attempt?.testId)?.title ?? `${PRACTICE_TITLE}${attempt?.phase === 'b' ? ' · שלב ב׳' : ''}`;

export function questionType(question) {
  return questionTypes[questionCategory(question)].label;
}

export function questionTypeIcon(question) {
  return questionTypes[questionCategory(question)].icon;
}
