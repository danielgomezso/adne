import { effect, inject, Injectable, signal } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterStateSnapshot, TitleStrategy } from '@angular/router';
import { Translator } from './translate';

@Injectable()
export class LocalizedTitle extends TitleStrategy {
  private readonly title = inject(Title);
  private readonly translator = inject(Translator);
  private readonly source = signal<string | undefined>(undefined);

  constructor() {
    super();
    effect(() => {
      const source = this.source();
      this.title.setTitle(source ? this.translator.text(source) + ' · ADNE' : 'ADNE');
    });
  }

  override updateTitle(snapshot: RouterStateSnapshot): void {
    this.source.set(this.buildTitle(snapshot));
  }
}
