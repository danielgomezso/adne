import type { Routes } from '@angular/router';
import { authGuard, guestGuard } from './core/auth.guard';
import { AccessLayout } from './layout/access-layout';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
  {
    path: '', component: AccessLayout, children: [
      { path: 'login', title: 'Iniciar sesión', canActivate: [guestGuard],
        loadComponent: () => import('./auth/login').then(page => page.LoginPage) },
      { path: 'register', title: 'Crear cuenta', canActivate: [guestGuard],
        loadComponent: () => import('./auth/register').then(page => page.RegisterPage) },
    ],
  },
  { path: 'dashboard', title: 'Inicio', canActivate: [authGuard],
    loadComponent: () => import('./dashboard/dashboard').then(page => page.DashboardPage) },
  { path: 'careers', title: 'Carreras y Plan de Estudios', canActivate: [authGuard],
    loadComponent: () => import('./careers/careers').then(page => page.CareersPage) },
  { path: 'courses', title: 'Cursos y Calificaciones', canActivate: [authGuard],
    loadComponent: () => import('./courses/courses').then(page => page.CoursesPage) },
  { path: 'schedule', title: 'Horarios', canActivate: [authGuard],
    loadComponent: () => import('./schedule/schedule').then(page => page.SchedulePage) },
  { path: 'profile', title: 'Mi perfil', canActivate: [authGuard],
    loadComponent: () => import('./profile/profile').then(page => page.ProfilePage) },
  { path: '**', redirectTo: 'dashboard' },
];
