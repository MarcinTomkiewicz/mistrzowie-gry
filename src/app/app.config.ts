import {
  ApplicationConfig,
  isDevMode,
  provideBrowserGlobalErrorListeners,
  provideZonelessChangeDetection,
} from '@angular/core';
import { provideRouter, withInMemoryScrolling, withRouterConfig } from '@angular/router';
import { providePrimeNG } from 'primeng/config';
import { MgPrimePreset } from './primeng/mg-primeng.preset';

import { routes } from './app.routes';
import { provideClientHydration, withNoIncrementalHydration } from '@angular/platform-browser';
import { provideHttpClient } from '@angular/common/http';
import { provideTransloco } from '@jsverse/transloco';
import { TranslocoHttpLoader } from './core/loaders/transloco.loader';
import { SUPABASE_CONFIG } from './core/configs/supabase.config';
import { environment } from '../env/environment';
import { ConfirmationService, MessageService } from 'primeng/api';
import { provideImageKitLoader } from '@angular/common';
import { actions, empty, primeNg } from '../../public/assets/i18n/pl/common.json';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideZonelessChangeDetection(),
    provideRouter(
      routes,
      withRouterConfig({ paramsInheritanceStrategy: 'emptyOnly' }),
      withInMemoryScrolling({
        scrollPositionRestoration: 'enabled',
        anchorScrolling: 'enabled',
      }),
    ),
    provideClientHydration(withNoIncrementalHydration()),
    provideHttpClient(),
    provideTransloco({
      config: {
        availableLangs: ['pl'],
        defaultLang: 'pl',
        reRenderOnLangChange: false,
        prodMode: !isDevMode(),
      },
      loader: TranslocoHttpLoader,
    }),
    providePrimeNG({
      license: environment.primeUiLicense,
      translation: {
        ...primeNg,
        clear: actions.clear,
        emptyMessage: empty.title,
        emptyFilterMessage: empty.noResults,
        emptySearchMessage: empty.noResults,
      },
      theme: {
        preset: MgPrimePreset,
        options: {
          darkModeSelector: 'html:not([data-theme="light"])',
          cssLayer: {
            name: 'primeng',
            order: 'app-styles, primeng',
          },
        },
      },
    }),
    {
      provide: SUPABASE_CONFIG,
      useValue: environment.supabase,
    },
    ...provideImageKitLoader('https://ik.imagekit.io/ialsnkfw5g'),
    MessageService,
    ConfirmationService,
  ],
};
