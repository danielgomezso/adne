import { afterRenderEffect, ChangeDetectionStrategy, Component, ElementRef, input, viewChild } from '@angular/core';
import { BarController, BarElement, CategoryScale, Chart, LinearScale } from 'chart.js';

Chart.register(BarController, BarElement, CategoryScale, LinearScale);

@Component({
  selector: 'adne-course-progress-chart',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: '<canvas #canvas aria-hidden="true"></canvas>',
  styles: [`
    :host {
      display: block;
      position: relative;
      height: 1.25rem;
      margin-block: var(--space-3);
      overflow: hidden;
      border: 1px solid var(--color-control-border);
      border-radius: var(--radius-badge);
    }
  `],
})
export class CourseProgressChart {
  readonly progress = input.required<{ earned: number; lost: number; pending: number }>();
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');

  constructor() {
    afterRenderEffect(onCleanup => {
      const { earned, lost, pending } = this.progress();
      const canvas = this.canvas().nativeElement;
      const context = canvas.getContext('2d');
      if (!context) return;

      const tokens = getComputedStyle(canvas);
      const backgroundColors = ['--color-teal-deep', '--color-teal-mid', '--color-white']
        .map(token => tokens.getPropertyValue(token).trim());
      const chart = new Chart(context, {
        type: 'bar',
        data: {
          labels: ['Progreso'],
          datasets: [earned, lost, pending].map((value, index) => ({
            data: [value],
            backgroundColor: backgroundColors[index],
            barPercentage: 1,
            categoryPercentage: 1,
          })),
        },
        options: {
          indexAxis: 'y',
          maintainAspectRatio: false,
          animation: false,
          events: [],
          scales: {
            x: { display: false, stacked: true, min: 0, max: 100 },
            y: { display: false, stacked: true },
          },
        },
      });
      onCleanup(() => chart.destroy());
    });
  }
}
