import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, Injector, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize } from 'rxjs';
import { apiErrorMessage } from '../core/api-error';
import { AppPreferences } from '../core/preferences';
import { TranslatePipe, Translator } from '../core/translate';
import { documentTypes, DocumentsService, type DocumentType, type ImportantDocument } from './documents.service';

@Component({
  selector: 'adne-important-documents',
  imports: [ReactiveFormsModule, TranslatePipe],
  templateUrl: './important-documents.html',
  styleUrl: './important-documents.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ImportantDocuments {
  private readonly injector = inject(Injector);
  private get service(): DocumentsService { return this.injector.get(DocumentsService); }
  private readonly destroyRef = inject(DestroyRef);
  private readonly translator = inject(Translator);
  private readonly preferences = inject(AppPreferences);
  private readonly documents = signal<ImportantDocument[] | null>(null);
  protected readonly types = documentTypes;
  protected readonly typeOptions = Object.keys(documentTypes) as DocumentType[];
  protected readonly query = signal('');
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly notice = signal('');
  protected readonly editing = signal<ImportantDocument | null>(null);
  protected readonly removing = signal<ImportantDocument | null>(null);
  protected readonly form = inject(NonNullableFormBuilder).group({
    title: ['', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(160)]],
    documentType: ['NOTE' as DocumentType, Validators.required],
    content: ['', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(10000)]],
  });
  protected readonly filtered = computed(() => {
    const locale = this.preferences.locale();
    const normalize = (text: string) => text.toLocaleLowerCase(locale).normalize('NFD').replace(/\p{M}/gu, '');
    const query = normalize(this.query().trim());
    return this.documents()?.filter(document =>
      [document.title, document.content, this.translator.text(this.types[document.documentType])]
        .some(text => normalize(text).includes(query))) ?? null;
  });

  protected load(): void {
    if (this.busy() || this.documents()) return;
    this.error.set('');
    this.busy.set(true);
    this.service.list().pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.busy.set(false))).subscribe({
      next: documents => this.documents.set(documents),
      error: error => this.error.set(apiErrorMessage(error, 'No se pudieron cargar los documentos.')),
    });
  }

  protected edit(document?: ImportantDocument): void {
    this.editing.set(document ?? null);
    this.form.reset({ title: document?.title ?? '', documentType: document?.documentType ?? 'NOTE',
      content: document?.content ?? '' });
    this.notice.set('');
    this.error.set('');
  }

  protected save(): void {
    if (this.busy() || !this.documents()) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.busy.set(true);
    this.error.set('');
    this.notice.set('');
    this.service.save(this.form.getRawValue(), this.editing()?.id)
      .pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.busy.set(false))).subscribe({
        next: saved => {
          this.documents.update(documents => [saved, ...documents!.filter(document => document.id !== saved.id)]);
          this.edit();
          this.notice.set('Documento guardado.');
        },
        error: error => this.error.set(apiErrorMessage(error, 'No se pudo guardar el documento.')),
      });
  }

  protected remove(dialog: HTMLDialogElement): void {
    const document = this.removing();
    if (!document || this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    this.notice.set('');
    this.service.delete(document.id).pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.busy.set(false))).subscribe({
      next: () => {
        this.documents.update(documents => documents!.filter(item => item.id !== document.id));
        if (this.editing()?.id === document.id) this.edit();
        this.notice.set('Documento eliminado.');
        dialog.close();
      },
      error: error => this.error.set(apiErrorMessage(error, 'No se pudo eliminar el documento.')),
    });
  }

  protected externalUrl(content: string): string | null {
    try {
      const url = new URL(content);
      if (['http:', 'https:'].includes(url.protocol) && !url.username && !url.password && !/\s/u.test(content)) {
        return url.href;
      }
    } catch {
      // Notes and other plain text can be copied instead.
    }
    return null;
  }

  protected async copy(content: string): Promise<void> {
    this.error.set('');
    this.notice.set('');
    try {
      await navigator.clipboard.writeText(content);
      this.notice.set('Contenido copiado.');
    } catch {
      this.error.set('No se pudo copiar el contenido.');
    }
  }
}
