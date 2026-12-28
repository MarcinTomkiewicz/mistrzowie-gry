import { Component, computed, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { RouterOutlet } from '@angular/router';
import { provideTranslocoScope } from '@jsverse/transloco';
import { ButtonModule } from 'primeng/button';
import { SelectModule } from 'primeng/select';

import { buildSiteUrl } from '../../../core/config/site';
import { ADMIN_COMMERCIAL_CATALOG_PATH, readCatalogListView, type CatalogListView } from '../../../core/configs/commercial-catalog.config';
import { CommercialCatalogFacade } from '../../../core/facades/commercial-catalog/commercial-catalog-facade';
import { createCommonNavI18n } from '../../../core/translations/common.i18n';
import type { RouteTabDefinition } from '../../../core/types/route-tab';
import { RouteTabShell } from '../../common/route-tab-shell/route-tab-shell';
import { CatalogPublication } from './catalog-publication';
import { catalogOptions, createCommercialCatalogI18n } from './commercial-catalog.i18n';

@Component({
  selector: 'app-commercial-catalog-shell',
  imports: [ReactiveFormsModule, RouterOutlet, RouteTabShell, ButtonModule, SelectModule, CatalogPublication],
  providers: [provideTranslocoScope('adminCommercialCatalog', 'commercialPages', 'common'), CommercialCatalogFacade],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <app-route-tab-shell [heading]="nav().commercialCatalog"
      [seoTitle]="nav().commercialCatalog" [canonicalUrl]="pageUrl" [tabs]="tabs()">
      @let copy = i18n.copy();
      <div class="flex-col-start-stretch gap-md min-w-0 w-100">
        @if (activeView() !== 'settings' && copy.snapshot && state().status !== 'error') {
          <div class="mg-form--compact flex-wrap gap-xs w-100"
            [class]="showVersions() ? 'flex-row-between-center' : 'flex-row-end-center'">
            @if (showVersions()) {
              <p-select size="small" class="w-px-250 max-w-full w-100-sm" [formControl]="versionControl"
                [ariaLabel]="copy.snapshot" [options]="versionOptions()" optionLabel="label" optionValue="value" appendTo="body" />
            }
            <div class="flex-row-end-center flex-wrap gap-xs">
              <p-button type="button" size="small" severity="secondary" [outlined]="true" icon="pi pi-cycle"
                [label]="i18n.actions().refresh" [disabled]="saving() || state().status === 'loading'" (onClick)="load()" />
              @if (showVersions() && state().status === 'ready' && version() === 'draft') {
                <p-button type="button" size="small" severity="success" icon="pi pi-send" [label]="copy.publishCatalog"
                  [disabled]="saving()" (onClick)="publicationOpen.set(true)" />
              }
            </div>
          </div>
        }
        @if (copy.snapshot && copy.chargeModes) {
          <router-outlet #outlet="outlet" (activate)="activateTab(outlet.activatedRouteData['view'])" />
        }
      </div>
    </app-route-tab-shell>
    @if (publicationOpen()) {
      <app-catalog-publication (closed)="publicationOpen.set(false)" />
    }
  `,
})
export class CommercialCatalogShell {
  private readonly facade = inject(CommercialCatalogFacade);
  protected readonly i18n = createCommercialCatalogI18n();
  protected readonly nav = createCommonNavI18n();
  protected readonly pageUrl = buildSiteUrl(ADMIN_COMMERCIAL_CATALOG_PATH);
  protected readonly state = this.facade.state;
  protected readonly saving = this.facade.saving;
  protected readonly version = this.facade.version;
  protected readonly versionControl = this.facade.versionControl;
  protected readonly publicationOpen = signal(false);
  protected readonly activeView = signal<CatalogListView | 'settings' | null>(null);
  protected readonly showVersions = computed(() => {
    const view = this.activeView();
    return view === 'products' || view === 'addons' || view === 'logistics';
  });
  protected readonly versionOptions = computed(() => catalogOptions(this.i18n.copy().versions));
  protected readonly tabs = computed<readonly RouteTabDefinition[]>(() => {
    const { categories, addonClassifications, settings } = this.i18n.copy();
    const { logistics } = addonClassifications;
    const { products, addons } = this.i18n.labels();
    if (!categories || !products || !addons || !logistics || !settings) return [];
    return [
      { id: 'categories', label: categories, icon: 'pi pi-lockers', path: `${ADMIN_COMMERCIAL_CATALOG_PATH}/categories` },
      { id: 'products', label: products, icon: 'pi pi-shop-bag', path: `${ADMIN_COMMERCIAL_CATALOG_PATH}/products` },
      { id: 'addons', label: addons, icon: 'pi pi-chest', path: `${ADMIN_COMMERCIAL_CATALOG_PATH}/addons` },
      { id: 'logistics', label: logistics, icon: 'pi pi-trireme', path: `${ADMIN_COMMERCIAL_CATALOG_PATH}/logistics` },
      { id: 'settings', label: settings, icon: 'pi pi-settings', path: `${ADMIN_COMMERCIAL_CATALOG_PATH}/settings` },
    ];
  });

  constructor() {
    this.load();
  }

  protected activateTab(view: unknown): void {
    this.activeView.set(view === 'settings' ? view : readCatalogListView(view));
    if ((view === 'categories' || view === 'settings') && this.versionControl.value !== 'draft') {
      this.versionControl.setValue('draft');
    }
  }

  protected load(): void {
    this.facade.load();
  }
}
