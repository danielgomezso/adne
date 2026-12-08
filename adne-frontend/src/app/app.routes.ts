import type { Routes } from '@angular/router';
import { authGuard, guestGuard } from './core/auth.guard';
import { AccessLayout } from './layout/access-layout';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
  {
    path: '', component: AccessLayout, children: [
      { path: 'login', title: 'Iniciar sesión · ADNE', canActivate: [guestGuard],
        loadComponent: () => import('./auth/login').then(page => page.LoginPage) },
      { path: 'register', title: 'Crear cuenta · ADNE', canActivate: [guestGuard],
        loadComponent: () => import('./auth/register').then(page => page.RegisterPage) },
    ],
  },
  { path: 'dashboard', title: 'Inicio · ADNE', canActivate: [authGuard],
    loadComponent: () => import('./dashboard/dashboard').then(page => page.DashboardPage) },
  { path: 'profile', title: 'Mi perfil · ADNE', canActivate: [authGuard],
    loadComponent: () => import('./profile/profile').then(page => page.ProfilePage) },
  { path: '**', redirectTo: 'dashboard' },
];
