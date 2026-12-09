import { TranslatePipe } from '../core/translate';
import { Settings } from './settings';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../core/auth.service';

@Component({
  selector: 'adne-academic-header',
  imports: [TranslatePipe, Settings, RouterLink, RouterLinkActive],
  templateUrl: './academic-header.html',
  styleUrl: './academic-header.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AcademicHeader {
  protected readonly auth = inject(AuthService);
}
