import { inject, Injectable, Pipe, PipeTransform } from '@angular/core';
import { AppPreferences } from './preferences';
import { messages } from './translations';

@Injectable({ providedIn: 'root' })
export class Translator {
  private readonly preferences = inject(AppPreferences);

  text(source: string | null | undefined, parameters: Record<string, string | number | null | undefined> = {}): string {
    const language = this.preferences.language();
    if (!source) return '';
    const message = (Object.hasOwn(messages, source) ? messages[source][language] : undefined) ?? source;
    return message.replace(/\{(\w+)\}/g, (token, name: string) =>
      Object.hasOwn(parameters, name) ? String(parameters[name] ?? '') : token);
  }
}

@Pipe({ name: 'translate', pure: false })
export class TranslatePipe implements PipeTransform {
  private readonly translator = inject(Translator);

  transform(source: string | null | undefined, parameters?: Record<string, string | number | null | undefined>): string {
    return this.translator.text(source, parameters);
  }
}
