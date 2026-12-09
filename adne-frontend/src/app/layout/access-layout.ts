import { TranslatePipe } from '../core/translate';
import { Settings } from './settings';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { HealthService } from '../core/health.service';

@Component({
  selector: 'adne-access-layout',
  imports: [TranslatePipe, Settings, RouterLink, RouterOutlet],
  templateUrl: './access-layout.html',
  styleUrl: './access-layout.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AccessLayout {
  protected readonly health = inject(HealthService);
}
