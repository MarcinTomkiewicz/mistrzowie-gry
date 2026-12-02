import {
  DestroyRef,
  ErrorHandler,
  Injectable,
  TransferState,
  computed,
  inject,
  makeStateKey,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { isActive, NavigationStart, Router } from '@angular/router';
import {
  Subject, Subscription, catchError, filter, map, merge, of, shareReplay, startWith, switchMap, tap,
} from 'rxjs';

import { EVENT_KEYS } from '../../configs/events.config';
import { MENU_CONFIG } from '../../configs/menu.config';
import { SOCIAL_LINKS } from '../../configs/social.config';
import { LEGAL_LINKS } from '../../configs/legal.config';

import { IMenu } from '../../interfaces/i-menu';
import { ISocialLink } from '../../interfaces/i-socials';
import { ILegalLink } from '../../interfaces/i-legal';
import { EventRead } from '../../reads/events/event-read';
import { resolvePublicEventPage } from '../../reads/events/public-event-page.contract';
import type { PublicCommercialPageNavItem } from '../../types/commercial-page';
import type { PublicEventPageResult } from '../../types/public-event-page';
import { CommercialPageRead } from '../commercial-page-read/commercial-page-read';
import { Platform } from '../platform/platform';

const PUBLIC_COMMERCIAL_NAV_STATE = makeStateKey<PublicCommercialPageNavItem[]>(
  'public-commercial-page-nav',
);
type ChaoticThursdaysPageResult = PublicEventPageResult | { kind: 'grouped-rpc' };
const CHAOTIC_THURSDAYS_PAGE_STATE = makeStateKey<ChaoticThursdaysPageResult | null>('chaotic-thursdays-public-page');

@Injectable({ providedIn: 'root' })
export class Navigation {
  private readonly pages = inject(CommercialPageRead);
  private readonly events = inject(EventRead);
  private readonly router = inject(Router);
  private readonly platform = inject(Platform);
  private readonly transferState = inject(TransferState);
  private readonly errorHandler = inject(ErrorHandler);
  private readonly chaoticThursdaysRefresh = new Subject<void>();
  private publicNavRequest: Subscription | null = null;
  /* ========= BASE DATA ========= */

  private readonly menuSource = signal<IMenu[]>(MENU_CONFIG);
  private readonly socialSource = signal<ISocialLink[]>(SOCIAL_LINKS);
  private readonly legalSource = signal<ILegalLink[]>(LEGAL_LINKS);

  readonly chaoticThursdaysPage = merge(
    this.pageNavigationStarts(),
    this.chaoticThursdaysRefresh,
  ).pipe(
    startWith(null),
    switchMap(() => this.readChaoticThursdaysPage()),
    shareReplay({ bufferSize: 1, refCount: true }),
  );
  private readonly chaoticThursdaysVisible = toSignal(
    this.chaoticThursdaysPage.pipe(
      filter(state => state.kind !== 'loading'),
      map(state => state.kind === 'ready'),
    ),
    { initialValue: false },
  );

  /* ========= PUBLIC SIGNALS ========= */

  /** pełne menu (navbar) */
  readonly navbar = computed(() => {
    const menu = this.menuSource();
    return this.chaoticThursdaysVisible() ? menu : menu.filter(item => item.labelKey !== 'nav.chaoticThursdays');
  });

  /** elementy footera (kontrolowane flagą footer) */
  readonly footer = computed<IMenu[]>(() => {
    const out: IMenu[] = [];

    const walk = (items: IMenu[]) => {
      for (const item of items) {
        if (item.footer && item.path && !item.disabled) {
          out.push(item);
        }

        if (item.children?.length) {
          walk(item.children);
        }
      }
    };

    walk(this.navbar());
    return out;
  });

  /** social links */
  readonly social = computed(() => this.socialSource());

  /** legal links */
  readonly legal = computed(() => this.legalSource());

  constructor() {
    inject(DestroyRef).onDestroy(() => this.publicNavRequest?.unsubscribe());

    if (
      this.platform.isBrowser &&
      this.transferState.hasKey(PUBLIC_COMMERCIAL_NAV_STATE)
    ) {
      this.applyCommercialPages(this.transferState.get(PUBLIC_COMMERCIAL_NAV_STATE, []));
      this.transferState.remove(PUBLIC_COMMERCIAL_NAV_STATE);
    } else {
      this.refreshCommercialPages();
    }
  }

  refreshCommercialPages(): void {
    this.publicNavRequest?.unsubscribe();
    this.publicNavRequest = this.pages.getList().subscribe({
      next: (pages) => {
        this.applyCommercialPages(pages);
        if (!this.platform.isBrowser) {
          this.transferState.set(PUBLIC_COMMERCIAL_NAV_STATE, pages);
        }
      },
      error: (error: unknown) => {
        this.setOfferChildren(
          MENU_CONFIG.find((item) => item.labelKey === 'nav.offer')?.children,
        );
        this.errorHandler.handleError(error);
      },
    });
  }

  refreshChaoticThursdaysPage(): void {
    this.chaoticThursdaysRefresh.next();
  }

  private pageNavigationStarts() {
    let initialNavigationId = (this.router.currentNavigation() ?? this.router.lastSuccessfulNavigation())?.id;
    return this.router.events.pipe(
      filter(event => event instanceof NavigationStart),
      filter(({ id, url }) => {
        initialNavigationId ??= id;
        // The bootstrap read covers initial redirects until a page has been activated.
        return id !== initialNavigationId && this.router.lastSuccessfulNavigation() !== null &&
          !isActive(url, this.router, {
            paths: 'exact', matrixParams: 'exact', queryParams: 'ignored', fragment: 'ignored',
          })();
      }),
    );
  }

  private readChaoticThursdaysPage() {
    if (this.platform.isBrowser) {
      const transferred = this.transferState.get(CHAOTIC_THURSDAYS_PAGE_STATE, null);
      this.transferState.remove(CHAOTIC_THURSDAYS_PAGE_STATE);
      if (transferred !== null) return of(transferred);
    }

    return this.events.getPublicPage(EVENT_KEYS.chaoticThursdays).pipe(
      map(resolvePublicEventPage),
      catchError((error: unknown) => {
        this.errorHandler.handleError(error);
        return of<ChaoticThursdaysPageResult>({ kind: 'grouped-rpc' });
      }),
      tap(result => {
        if (!this.platform.isBrowser) this.transferState.set(CHAOTIC_THURSDAYS_PAGE_STATE, result);
      }),
      startWith({ kind: 'loading' } as const),
    );
  }

  private applyCommercialPages(pages: PublicCommercialPageNavItem[]): void {
    this.setOfferChildren(pages.map((page) => ({
      label: page.menuLabel ?? page.heading,
      path: `/offer/${page.slug}`,
      footer: true,
    })));
  }

  private setOfferChildren(children: IMenu[] | undefined): void {
    this.menuSource.update((menu) => menu.map((item) =>
      item.labelKey === 'nav.offer' ? { ...item, children } : item,
    ));
  }
}
