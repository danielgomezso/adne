import { ActivatedRoute, Router } from '@angular/router';

export function continueToAccount(router: Router, route: ActivatedRoute): void {
  const destination = route.snapshot.queryParamMap.get('returnUrl');
  const internalProfile = destination && /^\/profile(?:[?#].*)?$/.test(destination);
  void router.navigateByUrl(internalProfile ? destination : '/profile', { replaceUrl: true });
}

export function focusInvalidField(form: HTMLFormElement): void {
  form.querySelector<HTMLInputElement>('input.ng-invalid')?.focus();
}
