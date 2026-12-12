import type { Routes } from '@angular/router';
import type { AdminContracts } from '../components/admin-contract-templates/admin-contracts';
import type { EventCoreEditor } from '../components/admin-events/core-editor/event-core-editor';
import type { EventCoreList } from '../components/admin-events/core-list/event-core-list';

import { ADMIN_CONTRACTS_ROUTE } from '../../core/configs/admin-contract-templates.config';
import { ADMIN_COMMERCIAL_CATALOG_ROUTE } from '../../core/configs/commercial-catalog.config';
import { authGuard } from '../../core/guards/auth.guard';
import { minimumRoleGuard } from '../../core/guards/minimum-role.guard';

const loaders = {
  staffingRealizationBoard: () =>
    import(
      '../components/admin-staffing/staffing-realization-board/staffing-realization-board'
    ).then((m) => m.StaffingRealizationBoard),
  staffingRealizationList: () =>
    import(
      '../components/admin-staffing/staffing-realization-list/staffing-realization-list'
    ).then((m) => m.StaffingRealizationList),
  adminContracts: () =>
    import('../components/admin-contract-templates/admin-contracts').then(
      (m) => m.AdminContracts,
    ),
  staffingRecruitmentPolicyEditor: () =>
    import(
      '../components/admin-staffing/staffing-recruitment-policy-editor/staffing-recruitment-policy-editor'
    ).then((m) => m.StaffingRecruitmentPolicyEditor),
  contentShell: () =>
    import('../components/admin-content-shell/admin-content-shell').then(
      (m) => m.AdminContentShell,
    ),
  userShell: () =>
    import('../components/admin-user-shell/admin-user-shell').then(
      (m) => m.AdminUserShell,
    ),
  contentList: () =>
    import('../components/admin-content-articles/article-list/article-list').then(
      (m) => m.ArticleList,
    ),
  contentEditor: () =>
    import(
      '../components/admin-content-articles/article-editor/article-editor'
    ).then((m) => m.ArticleEditor),
  commercialPageList: () =>
    import(
      '../components/admin-commercial-pages/commercial-page-list/commercial-page-list'
    ).then((m) => m.CommercialPageList),
  commercialConstantList: () =>
    import(
      '../components/admin-commercial-pages/commercial-constant-list/commercial-constant-list'
    ).then((m) => m.CommercialConstantList),
  commercialPageEditor: () =>
    import(
      '../components/admin-commercial-pages/commercial-page-editor/commercial-page-editor'
    ).then((m) => m.CommercialPageEditor),
  commercialPagePreview: () =>
    import(
      '../components/admin-commercial-pages/commercial-page-preview/commercial-page-preview'
    ).then((m) => m.CommercialPagePreview),
  eventList: () =>
    import('../components/admin-events/core-list/event-core-list').then(
      (m) => m.EventCoreList,
    ),
  eventCoreEditor: () =>
    import('../components/admin-events/core-editor/event-core-editor').then(
      (m) => m.EventCoreEditor,
    ),
  eventCoreEditorShell: () =>
    import('../components/admin-events/core-editor/event-core-editor-shell').then((m) => m.EventCoreEditorShell),
  staffingRealizationCoreEditor: () =>
    import(
      '../components/admin-staffing/staffing-realization-core-editor/staffing-realization-core-editor'
    ).then((m) => m.StaffingRealizationCoreEditor),
  staffingRealizationShell: () =>
    import(
      '../components/admin-staffing/staffing-realization-shell/staffing-realization-shell'
    ).then((m) => m.StaffingRealizationShell),
  staffingRealizationScheduleEditor: () =>
    import(
      '../components/admin-staffing/staffing-realization-schedule-editor/staffing-realization-schedule-editor'
    ).then((m) => m.StaffingRealizationScheduleEditor),
  staffingRealizationTravelTermsEditor: () =>
    import(
      '../components/admin-staffing/staffing-realization-travel-terms-editor/staffing-realization-travel-terms-editor'
    ).then((m) => m.StaffingRealizationTravelTermsEditor),
  gmAvailability: () =>
    import(
      '../components/gm-availability-overview/gm-availability-overview'
    ).then((m) => m.GmAvailabilityOverview),
  workLog: () =>
    import('../components/work-log-overview/work-log-overview').then(
      (m) => m.WorkLogOverview,
    ),
  users: () =>
    import('../components/admin-users/admin-users').then((m) => m.AdminUsers),
} as const;

const adminGuards = [authGuard, minimumRoleGuard('admin')];
const managementGuards = [
  authGuard,
  minimumRoleGuard('customer_manager'),
];

const adminChildren: Routes = [
  {
    path: ADMIN_COMMERCIAL_CATALOG_ROUTE,
    loadChildren: () =>
      import('./admin-commercial-catalog-routes').then((m) => m.adminCommercialCatalogRoutes),
  },
  {
    path: ADMIN_CONTRACTS_ROUTE,
    loadComponent: loaders.adminContracts,
    canDeactivate: [(contracts: AdminContracts) => contracts.canDeactivate()],
  },
  {
    path: 'content/offers/constants',
    loadComponent: loaders.commercialConstantList,
  },
  {
    path: 'content/offers/:id/edit',
    loadComponent: loaders.commercialPageEditor,
  },
  {
    path: 'content/offers/:id/preview',
    loadComponent: loaders.commercialPagePreview,
  },
  {
    path: '',
    loadComponent: loaders.eventCoreEditorShell,
    children: [
      {
        path: 'content/events/new',
        loadComponent: loaders.eventCoreEditor,
        canDeactivate: [(editor: EventCoreEditor, _route, _state, nextState) => editor.canDeactivate(nextState)],
      },
      {
        path: 'content/events/:coreId/edit',
        loadComponent: loaders.eventCoreEditor,
        canDeactivate: [(editor: EventCoreEditor, _route, _state, nextState) => editor.canDeactivate(nextState)],
      },
    ],
  },
  {
    path: 'content/:id/edit',
    loadComponent: loaders.contentEditor,
  },
  {
    path: 'staffing/new',
    loadComponent: loaders.staffingRealizationCoreEditor,
  },
  {
    path: 'staffing',
    pathMatch: 'full',
    loadComponent: loaders.staffingRealizationList,
  },
  {
    path: 'staffing/:realizationId',
    loadComponent: loaders.staffingRealizationShell,
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'edit' },
      {
        path: 'board',
        loadComponent: loaders.staffingRealizationBoard,
      },
      {
        path: 'recruitment-policy',
        loadComponent: loaders.staffingRecruitmentPolicyEditor,
      },
      {
        path: 'edit',
        loadComponent: loaders.staffingRealizationCoreEditor,
      },
      {
        path: 'schedule',
        loadComponent: loaders.staffingRealizationScheduleEditor,
      },
      {
        path: 'travel-terms',
        loadComponent: loaders.staffingRealizationTravelTermsEditor,
      },
    ],
  },
  {
    path: 'content',
    loadComponent: loaders.contentShell,
    children: [
      { path: '', pathMatch: 'full', loadComponent: loaders.contentList },
      {
        path: 'offers',
        pathMatch: 'full',
        loadComponent: loaders.commercialPageList,
      },
      {
        path: 'events',
        pathMatch: 'full',
        loadComponent: loaders.eventList,
        canDeactivate: [(list: EventCoreList) => list.canDeactivate()],
      },
    ],
  },
  {
    path: 'coworkers',
    loadChildren: () =>
      import('./admin-coworker-routes').then((m) => m.adminCoworkerRoutes),
  },
];

export const adminRoutes: Routes = [
  {
    path: '',
    canActivate: adminGuards,
    children: adminChildren,
  },
];

export const authAdminRoutes: Routes = [
  {
    path: 'users',
    loadComponent: loaders.userShell,
    canActivate: managementGuards,
    children: [
      { path: '', pathMatch: 'full', loadComponent: loaders.users },
      { path: 'availability', loadComponent: loaders.gmAvailability },
      { path: 'work-log', loadComponent: loaders.workLog },
    ],
  },
];
