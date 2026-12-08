import { Routes } from '@angular/router';
import { authGuard } from './auth.guard';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'login' },
  { path: 'login', loadComponent: () => import('@features/auth/presentation/login/login').then((page) => page.LoginPage) },
  { path: 'sign-up', loadComponent: () => import('@features/auth/presentation/sign-up/sign-up').then((page) => page.SignUpPage) },
  { path: 'forgetpassword', loadComponent: () => import('@features/auth/presentation/forget-password/forget-password').then((page) => page.ForgetPasswordPage) },
  { path: 'password-change', loadComponent: () => import('@features/profile/presentation/password-change/password-change').then((page) => page.PasswordChangePage) },
  { path: 'contact-us', loadComponent: () => import('@features/common/presentation/contact-us/contact-us').then((page) => page.ContactUsPage) },
  {
    path: 'admin',
    loadComponent: () => import('@features/admin/presentation/admin/admin').then((page) => page.AdminPage),
    canActivate: [authGuard],
    data: { title: 'Administration', roles: [3] },
  },
  {
    path: 'manager-home',
    loadComponent: () => import('@features/employee/presentation/manager-home/manager-home').then((page) => page.ManagerHomePage),
    canActivate: [authGuard],
    data: { title: 'Manager Home', roles: [2] },
  },
  {
    path: 'employee-home',
    loadComponent: () => import('@features/employee/presentation/employee-home/employee-home').then((page) => page.EmployeeHomePage),
    canActivate: [authGuard],
    data: { title: 'Employee Home', roles: [1] },
  },
  {
    path: 'menubar',
    loadComponent: () => import('@features/common/presentation/menubar/menubar').then((page) => page.MenubarPage),
    canActivate: [authGuard],
    data: { title: 'Menu', roles: [2] },
  },
  {
    path: 'add-employees',
    loadComponent: () => import('@features/employee/presentation/add-employees/add-employees').then((page) => page.AddEmployeesPage),
    canActivate: [authGuard],
    data: { title: 'Manage Voters', roles: [2] },
  },
  {
    path: 'create-voting-ballot',
    loadComponent: () => import('@features/ballot/presentation/create-voting-ballot/create-voting-ballot').then((page) => page.CreateVotingBallotPage),
    canActivate: [authGuard],
    data: { title: 'Create Ballot', roles: [2] },
  },
  {
    path: 'voting',
    loadComponent: () => import('@features/ballot/presentation/voting/voting').then((page) => page.VotingPage),
    canActivate: [authGuard],
    data: { title: 'Vote', roles: [1] },
  },
  {
    path: 'results',
    loadComponent: () => import('@features/ballot/presentation/results/results').then((page) => page.ResultsPage),
    canActivate: [authGuard],
    data: { title: 'Results', roles: [1, 2] },
  },
  {
    path: 'edit-profile',
    loadComponent: () => import('@features/profile/presentation/edit-profile/edit-profile').then((page) => page.EditProfilePage),
    canActivate: [authGuard],
    data: { title: 'Edit Profile', roles: [1, 2, 3] },
  },
  {
    path: 'confirm-user',
    loadComponent: () => import('@features/common/presentation/confirm-user/confirm-user').then((page) => page.ConfirmUserPage),
    canActivate: [authGuard],
    data: { title: 'Confirm Users', roles: [2] },
  },
  { path: '**', redirectTo: 'login' },
];
