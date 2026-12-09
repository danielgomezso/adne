import type { Category, Evaluation } from '../core/courses.service';

export interface GradingGroup {
  category: Category;
  evaluations: Evaluation[];
}

export const scoreScales = [
  { value: 'percentage', label: 'Porcentaje (%)' },
  { value: 'grade', label: 'Nota base 100' },
  { value: 'points', label: 'Puntos' },
] as const;

export type ScoreScale = typeof scoreScales[number]['value'];

const epsilon = 1e-9;

export function formatNumber(value: number, locale = 'es-CR'): string {
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(value);
}

export function roundToCents(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function sumWeights(weights: readonly number[]): number {
  return weights.reduce((total, weight) => total + Math.round(weight * 100), 0) / 100;
}

export function evaluationWeight(group: GradingGroup): number {
  const count = group.category.expectedCount ?? group.evaluations.length;
  return count ? group.category.weight / count : 0;
}

export function toPoints(score: number, scale: ScoreScale, totalPoints: number): number {
  if (scale === 'points') return score;
  const scoreHundredths = Math.round(score * 100);
  const totalCents = Math.round(totalPoints * 100);
  return Math.round(scoreHundredths * totalCents / 10_000) / 100;
}

export function fromPoints(points: number, scale: ScoreScale, totalPoints: number): number {
  return scale === 'points' ? points : points / totalPoints * 100;
}

export function formatResult(evaluation: Evaluation, scale: ScoreScale, locale = 'es-CR',
                             pending = 'Pendiente de calificar'): string {
  const { earnedPoints, totalPoints } = evaluation;
  if (earnedPoints === null) return pending;
  const score = formatNumber(fromPoints(earnedPoints, scale, totalPoints), locale);
  if (scale === 'points') return `${score} / ${formatNumber(totalPoints, locale)} pts`;
  return scale === 'percentage' ? `${score} %` : `${score} / 100`;
}

export function calculateProgress(groups: readonly GradingGroup[], passingGrade: number) {
  let earned = 0;
  let evaluated = 0;
  for (const group of groups) {
    const weight = evaluationWeight(group);
    for (const evaluation of group.evaluations) {
      if (evaluation.earnedPoints === null) continue;
      earned += weight * evaluation.earnedPoints / evaluation.totalPoints;
      evaluated += weight;
    }
  }
  const pending = Math.max(0, 100 - evaluated);
  const needed = Math.max(0, passingGrade - earned);
  const passed = needed < epsilon;
  const requiredAverage = passed ? 0 : pending < epsilon ? null : needed / pending * 100;

  return {
    earned, evaluated, pending, lost: Math.max(0, evaluated - earned), needed: passed ? 0 : needed, requiredAverage,
    passed, canPass: requiredAverage !== null && requiredAverage <= 100 + epsilon,
  };
}
