import { ActivatedRoute, Router } from '@angular/router';

export function continueToAccount(router: Router, route: ActivatedRoute): void {
  const destination = route.snapshot.queryParamMap.get('returnUrl');
  const accountPath = destination && /^\/(dashboard|careers|courses|schedule|profile)(?:[?#].*)?$/.test(destination);
  void router.navigateByUrl(accountPath ? destination : '/dashboard', { replaceUrl: true });
}

export function focusInvalidField(form: HTMLFormElement): void {
  form.querySelector<HTMLInputElement>('input.ng-invalid')?.focus();
}
