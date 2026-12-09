import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { AppPreferences, languages } from '../core/preferences';
import { TranslatePipe } from '../core/translate';

@Component({
  selector: 'adne-settings',
  imports: [TranslatePipe],
  templateUrl: './settings.html',
  styleUrl: './settings.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Settings {
  protected readonly preferences = inject(AppPreferences);
  protected readonly languages = languages;
}
