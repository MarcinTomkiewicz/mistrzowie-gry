import type { Routes } from '@angular/router';
import type { CommercialCatalogList } from '../components/admin-commercial-catalog/commercial-catalog-list';
import type { CommercialCatalogSettings } from '../components/admin-commercial-catalog/commercial-catalog-settings';

const loadList = () =>
  import('../components/admin-commercial-catalog/commercial-catalog-list').then((m) => m.CommercialCatalogList);
const canLeaveList = (list: CommercialCatalogList) => list.canDeactivate();
const loadSettings = () =>
  import('../components/admin-commercial-catalog/commercial-catalog-settings').then((m) => m.CommercialCatalogSettings);

export const adminCommercialCatalogRoutes: Routes = [{
  path: '',
  loadComponent: () =>
    import('../components/admin-commercial-catalog/commercial-catalog-shell').then((m) => m.CommercialCatalogShell),
  children: [
    { path: '', pathMatch: 'full', redirectTo: 'categories' },
    { path: 'categories', data: { kind: 'category' }, loadComponent: loadList, canDeactivate: [canLeaveList] },
    { path: 'products', data: { kind: 'product' }, loadComponent: loadList, canDeactivate: [canLeaveList] },
    { path: 'addons', data: { kind: 'addon' }, loadComponent: loadList, canDeactivate: [canLeaveList] },
    {
      path: 'settings',
      data: { kind: 'settings' },
      children: [
        { path: '', pathMatch: 'full', data: { area: 'overview' }, loadComponent: loadSettings },
        {
          path: 'settlement-parties',
          data: { area: 'settlement-parties' },
          loadComponent: loadSettings,
          canDeactivate: [(settings: CommercialCatalogSettings) => settings.canDeactivate()],
        },
      ],
    },
  ],
}];
