import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'adne-login-dinosaur',
  template: `
    <div class="track" aria-hidden="true">
      <div class="walker">
        <svg viewBox="0 0 64 44">
          <path class="body" d="M2 21 17 27Q22 20 31 21l5-8V7q0-5 5-5h16q5 0 5 5v9H48v7l-7 10H21Q10 33 2 21Z"/>
          <path class="leg rear" d="M22 30h7l-2 8h5v4H21v-5Z"/>
          <path class="leg front" d="M34 30h7l-2 8h5v4H33v-5Z"/>
          <path class="accent" d="M42 22h7v4h-5v4h-4v-6Z"/>
          <circle class="accent" cx="54" cy="8" r="2"/>
        </svg>
      </div>
    </div>
  `,
  styles: `
    :host { display: block; margin-top: clamp(1.25rem, 5vh, 3.25rem); }
    .track { position: relative; height: 2.25rem; border-bottom: 1px solid var(--color-control-border); overflow: hidden; }
    .walker { position: absolute; inset: auto auto -1px 0; width: 2.75rem; animation: walk 14s linear infinite; }
    svg { display: block; width: 100%; }
    .body, .leg { fill: var(--color-teal-deep); stroke: var(--color-teal-mid); stroke-width: 1.2; }
    .accent { fill: var(--color-teal-mid); }
    .leg { transform-box: fill-box; transform-origin: center top; animation: step .44s ease-in-out infinite alternate; }
    .front { animation-delay: -.44s; }
    @keyframes walk {
      0% { left: 0; transform: scaleX(1); }
      49.99% { left: calc(100% - 2.75rem); transform: scaleX(1); }
      50% { left: calc(100% - 2.75rem); transform: scaleX(-1); }
      99.99% { left: 0; transform: scaleX(-1); }
      100% { left: 0; transform: scaleX(1); }
    }
    @keyframes step { from { transform: rotate(-22deg); } to { transform: rotate(19deg); } }
    @media (prefers-reduced-motion: reduce) {
      .walker, .leg { animation: none; }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LoginDinosaur {}
