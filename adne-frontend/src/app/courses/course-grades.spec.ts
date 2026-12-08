import { describe, expect, it } from 'vitest';
import type { Evaluation } from '../core/courses.service';
import { calculateProgress, type GradingGroup, toPoints } from './course-grades';

function evaluation(id: string, totalPoints: number, earnedPoints: number | null): Evaluation {
  return { id, title: id, categoryId: 'category', dueDate: '2026-05-02', totalPoints, earnedPoints };
}

function group(weight: number, expectedCount: number | null, evaluations: Evaluation[]): GradingGroup {
  return { category: { id: 'category', courseId: 'course', name: 'Rubric', weight, expectedCount }, evaluations };
}

describe('Weighted course grades', () => {
  it('uses equal weights for open rubrics and reserves the weight of missing fixed evaluations', () => {
    const open = group(40, null, [evaluation('One', 10, 10), evaluation('Two', 80, null)]);
    const fixed = group(50, 2, [evaluation('Three', 20, 0)]);
    const progress = calculateProgress([open, fixed], 70);
    expect(progress).toMatchObject({ earned: 20, lost: 25, evaluated: 45, pending: 55, needed: 50, passed: false });
    expect(progress.requiredAverage).toBeCloseTo(90.91);
    expect(calculateProgress([group(40, null, [open.evaluations[0]])], 70).earned).toBe(40);
  });

  it('recognizes a passed course and distinguishes when achieving the target is impossible', () => {
    expect(calculateProgress([group(100, 1, [evaluation('One', 80, 56)])], 70))
      .toMatchObject({ passed: true, canPass: true, needed: 0, requiredAverage: 0 });
    expect(calculateProgress([group(100, 1, [evaluation('One', 80, 20)])], 70))
      .toMatchObject({ passed: false, canPass: false, requiredAverage: null });
    expect(calculateProgress([group(80, null, [evaluation('One', 80, 40)])], 70))
      .toMatchObject({ pending: 20, requiredAverage: 150, canPass: false });
  });

  it('converts scores to point cents without floating-point tie errors', () => {
    expect(toPoints(40.3, 'percentage', 25)).toBe(10.08);
    expect(toPoints(100, 'grade', 99_999_999.99)).toBe(99_999_999.99);
    expect(toPoints(0, 'grade', 25)).toBe(0);
  });
});
