import { DestroyRef, inject, Injectable, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ValueChangeEvent } from '@angular/forms';
import { defer, EMPTY, filter, finalize, map, Observable, of, Subscription, switchMap, tap } from 'rxjs';

import { ParticipantSignupKind } from '../../../../core/enums/event';
import { createEventGlobalCityControls, createEventGlobalDraftForm, mapEventGlobalCity, mapEventGlobalDraftToPayload } from '../../../../core/factories/event-global-draft-form.factory';
import type {
  AddAdminGlobalEventCityPayload, AddAdminGlobalEventCityResult,
  AdminEffectivePolicyResult, AdminGlobalCalendarResult, AdminGlobalEventCityBlocker,
  CreateAdminGlobalEventPayload, CreateAdminGlobalEventResult,
} from '../../../../core/interfaces/i-admin-global-event';
import type { IAdminEventDetail, IEventCoreDetail } from '../../../../core/interfaces/i-event-admin';
import type { AdminGlobalEventPagePreview } from '../../../../core/interfaces/i-admin-global-event-preview';
import { EventAdmin } from '../../../../core/services/event-admin/event-admin';
import { RpcError } from '../../../../core/types/rpc-error';
import { setControlEnabled } from '../../../../core/utils/form-controls';
import { assertEdgeContract } from '../../../../core/utils/edge-contract';

@Injectable()
export class EventGlobalDraftController {
  private readonly eventAdmin = inject(EventAdmin);
  private readonly destroyRef = inject(DestroyRef);
  private selectionCoreId: string | null = null;
  private editionReadSubscription: Subscription | null = null;
  private requestId: string | null = null;
  private payload: CreateAdminGlobalEventPayload | null = null;
  readonly form = createEventGlobalDraftForm();
  readonly activeStep = signal(1);
  readonly reachedStep = signal(1);
  readonly state = signal<'idle' | 'uncertain' | 'created'>('idle');
  readonly result = signal<CreateAdminGlobalEventResult | null>(null);
  readonly calendar = signal<AdminGlobalCalendarResult | null>(null);
  readonly policy = signal<AdminEffectivePolicyResult | null>(null);
  readonly mainEdition = signal<IAdminEventDetail | null>(null);
  private readonly editionSelection = new FormGroup({ editionId: new FormControl<string | null>(null) });
  readonly editionControl = this.editionSelection.controls.editionId;
  readonly selectedEditionId = toSignal(this.editionSelection.events.pipe(
    filter(event => event instanceof ValueChangeEvent && event.source === this.editionSelection),
    map(() => this.editionControl.value),
  ), { initialValue: this.editionControl.value });
  readonly selectedEdition = signal<IAdminEventDetail | null>(null);
  readonly isReadingEdition = signal(false);
  readonly editionReadError = signal<unknown | null>(null);
  readonly cityForm = new FormGroup(createEventGlobalCityControls());
  readonly cityEditing = signal(false);
  readonly cityBusy = signal(false);
  readonly cityState = signal<'idle' | 'uncertain' | 'created'>('idle');
  readonly isChecking = signal(false);
  private cityCommand: {
    coreId: string; mainEditionId: string; requestId: string; payload: AddAdminGlobalEventCityPayload;
  } | null = null;
  private cityResult: AddAdminGlobalEventCityResult | null = null;

  constructor() {
    this.editionSelection.events.pipe(
      filter(event => event instanceof ValueChangeEvent && event.source === this.editionControl),
      takeUntilDestroyed(),
    ).subscribe(() => {
      const editionId = this.editionControl.value;
      if (this.editionControl.disabled || !editionId || !this.selectEdition(editionId)) {
        const accepted = this.selectedEditionId();
        this.editionControl.setValue(accepted, { emitEvent: false });
        // The select writes its view value after invoking the form callback.
        queueMicrotask(() => {
          if (!this.destroyRef.destroyed && this.editionControl.value === accepted) {
            this.editionControl.setValue(accepted, { emitEvent: false, onlySelf: true });
          }
        });
      }
    });
    this.form.controls.priceAmount.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.syncPolicyControls());
    this.form.controls.participantSignupKind.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.syncPolicyControls());
  }

  reset(): void {
    this.selectionCoreId = null;
    this.resetEditionSelection();
    this.requestId = null;
    this.payload = null;
    this.result.set(null);
    this.state.set('idle');
    this.activeStep.set(1);
    this.reachedStep.set(1);
    this.calendar.set(null);
    this.policy.set(null);
    this.mainEdition.set(null);
    this.isChecking.set(false);
    this.cityBusy.set(false);
    this.resetCity();
    const fresh = createEventGlobalDraftForm();
    this.form.setControl('schedule', fresh.controls.schedule, { emitEvent: false });
    this.form.setControl('timeBlocks', fresh.controls.timeBlocks, { emitEvent: false });
    this.form.setControl('dateTimeBlocks', fresh.controls.dateTimeBlocks, { emitEvent: false });
    this.form.setControl('mainCityDateTimeBlocks', fresh.controls.mainCityDateTimeBlocks, { emitEvent: false });
    this.form.reset(fresh.getRawValue(), { emitEvent: false });
    this.form.enable({ emitEvent: false });
    this.syncPolicyControls();
  }

  readCore(coreId: string): Observable<IEventCoreDetail | null> {
    return defer(() => {
      this.mainEdition.set(null);
      return this.eventAdmin.getCoreDetail(coreId).pipe(switchMap((core) => {
        if (core === null) {
          if (this.cityCommand?.coreId === coreId) throw new Error('[EVENT_GLOBAL_DRAFT] Added city Core readback is missing.');
          this.resetEditionSelection();
          this.calendar.set(null);
          this.policy.set(null);
          return of(null);
        }
        if (core.id !== coreId) {
          throw new Error('[EVENT_GLOBAL_DRAFT] Inconsistent Core readback.');
        }
        return this.readGlobalCalendar(core);
      }));
    });
  }

  private readGlobalCalendar(core: IEventCoreDetail): Observable<IEventCoreDetail> {
    return this.eventAdmin.getGlobalCalendar(core.id).pipe(switchMap((calendar) => {
      const createdHere = this.result()?.coreId === core.id;
      const cityCommand = this.cityCommand?.coreId === core.id ? this.cityCommand : null;
      if (calendar.coreId !== core.id || calendar.calendarLifecycle !== 'global' ||
        (createdHere && calendar.mainEditionId !== this.result()?.mainEditionId) ||
        (cityCommand && calendar.mainEditionId !== cityCommand.mainEditionId)) {
        throw new Error('[EVENT_GLOBAL_DRAFT] Inconsistent global calendar readback.');
      }
      if (!calendar.cities.some((city) => city.editionId === calendar.mainEditionId && city.isMain)) {
        throw new Error('[EVENT_GLOBAL_DRAFT] Global calendar main city is missing.');
      }
      return this.eventAdmin.getEffectivePolicy(core.id).pipe(tap((policy) => {
        if (policy.coreId !== core.id || policy.lifecycle !== 'global' || policy.mainEditionId !== calendar.mainEditionId ||
          !policy.editions.some((edition) => edition.editionId === calendar.mainEditionId && edition.isMain)) {
          throw new Error('[EVENT_GLOBAL_DRAFT] Inconsistent global policy readback.');
        }
        const editionId = cityCommand ? this.cityResult?.editionId : null;
        if (editionId && (!core.editions.some(edition => edition.id === editionId) ||
          !calendar.cities.some(city => city.editionId === editionId) ||
          !policy.editions.some(edition => edition.editionId === editionId))) {
          throw new Error('[EVENT_GLOBAL_DRAFT] Added city readback is missing.');
        }
        this.calendar.set(calendar);
        this.policy.set(policy);
      }), switchMap(() => this.eventAdmin.getEditionDetail(calendar.mainEditionId)), map(edition => {
        if (!edition || edition.id !== calendar.mainEditionId || edition.eventCoreId !== core.id) {
          throw new Error('[EVENT_GLOBAL_DRAFT] Inconsistent main Edition readback.');
        }
        this.mainEdition.set(edition);
        this.syncEditionSelection(calendar, edition);
        return core;
      }));
    }));
  }

  selectEdition(editionId: string): boolean {
    const calendar = this.calendar();
    const city = calendar?.cities.find(row => row.editionId === editionId);
    if (!calendar || calendar.calendarLifecycle !== 'global' || calendar.coreId !== this.selectionCoreId || !city) return false;
    this.editionReadSubscription?.unsubscribe();
    this.editionSelection.setValue({ editionId });
    this.selectedEdition.set(null);
    this.editionReadError.set(null);
    this.isReadingEdition.set(true);
    this.editionReadSubscription = this.eventAdmin.getEditionDetail(editionId).pipe(
      map(edition => {
        assertEdgeContract(edition !== null && edition.id === editionId && edition.eventCoreId === calendar.coreId &&
          edition.city === city.city && edition.slug === city.slug && edition.timezone === city.timezone,
        'globalSelectedEdition', 'the selected saved Edition belonging to the current Core');
        return edition;
      }),
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.isReadingEdition.set(false)),
    ).subscribe({
      next: edition => this.selectedEdition.set(edition),
      error: (error: unknown) => this.editionReadError.set(error),
    });
    return true;
  }

  private resetEditionSelection(): void {
    this.editionReadSubscription?.unsubscribe();
    this.editionReadSubscription = null;
    this.editionSelection.reset();
    this.selectedEdition.set(null);
    this.isReadingEdition.set(false);
    this.editionReadError.set(null);
  }

  syncEditionSelection(calendar: AdminGlobalCalendarResult, mainEdition: IAdminEventDetail): void {
    if (this.selectionCoreId !== calendar.coreId) this.resetEditionSelection();
    this.selectionCoreId = calendar.coreId;
    const selectedId = this.selectedEditionId();
    if (selectedId !== null && selectedId !== mainEdition.id && calendar.cities.some(city => city.editionId === selectedId)) {
      this.selectEdition(selectedId);
      return;
    }
    this.resetEditionSelection();
    this.editionSelection.setValue({ editionId: mainEdition.id });
    this.selectedEdition.set(mainEdition);
  }

  create(): Observable<IEventCoreDetail> {
    return defer(() => {
      const result = this.result();
      if (result) return of(result);
      this.requestId ??= crypto.randomUUID();
      this.payload ??= mapEventGlobalDraftToPayload(this.form);
      this.form.disable({ emitEvent: false });
      return this.eventAdmin.createGlobalEvent(this.requestId, this.payload).pipe(tap({
        next: (saved) => {
          this.result.set(saved);
          this.state.set('created');
        },
        error: (error: unknown) => {
          if (this.state() !== 'uncertain' && error instanceof RpcError &&
            ['42501', '22023', '22P02', '22007', '23503', '23514'].includes(error.code)) {
            this.payload = null;
            this.form.enable({ emitEvent: false });
            this.syncPolicyControls();
          } else {
            this.state.set('uncertain');
          }
        },
      }));
    }).pipe(
      switchMap((result) => this.readCore(result.coreId)),
      map((core) => {
        if (!core || core.archived) throw new Error('[EVENT_GLOBAL_DRAFT] Created Core readback is missing or archived.');
        return core;
      }),
    );
  }

  addCityBlocker(core: IEventCoreDetail): AdminGlobalEventCityBlocker | null {
    if (core.archived) return 'protectedDates';
    if (this.isChecking()) return 'checking';
    const calendar = this.calendar();
    if (!calendar || calendar.coreId !== core.id || calendar.calendarLifecycle !== 'global' ||
      !calendar.cities.some(city => city.editionId === calendar.mainEditionId && city.isMain)) return 'calendar';
    if (core.isActive) return 'coreActive';
    if (core.hasPublicPage) return 'corePublic';
    if (calendar.cities.some(city => city.isActive)) return 'activeCity';
    if (calendar.globalDates.some(date => date.cityOccurrences.some(city => city.protected || city.publishedAt))) return 'protectedDates';
    if (calendar.globalDates.some(date => date.cityOccurrences.some(city =>
      city.occurrenceStatus !== null && city.occurrenceStatus !== 'planned'))) return 'occurrenceStatus';
    if (calendar.globalDates.some(date => date.status !== 'scheduled' && date.status !== 'cancelled')) return 'calendarStatus';
    if (!calendar.globalDates.some(date => date.status === 'scheduled')) return 'noScheduledDates';
    return null;
  }

  openCity(core: IEventCoreDetail): void {
    if (this.cityEditing() || this.addCityBlocker(core) !== null) return;
    this.cityEditing.set(true);
  }

  closeCity(): void {
    if (this.cityBusy() || this.cityState() !== 'idle') return;
    this.resetCity();
  }

  addCity(core: IEventCoreDetail): Observable<IEventCoreDetail> {
    return defer(() => {
      if (this.isChecking() || this.cityBusy() || !this.cityEditing()) return EMPTY;
      if (this.cityState() === 'idle' && (this.addCityBlocker(core) !== null || this.cityForm.invalid)) return EMPTY;
      const calendar = this.calendar();
      if (!calendar) return EMPTY;
      this.cityCommand ??= {
        coreId: core.id, mainEditionId: calendar.mainEditionId, requestId: crypto.randomUUID(),
        payload: mapEventGlobalCity(this.cityForm.controls),
      };
      const command = this.cityCommand;
      this.cityForm.disable({ emitEvent: false });
      this.cityBusy.set(true);
      const write = this.cityResult ? of(this.cityResult)
        : this.eventAdmin.addGlobalEventCity(command.coreId, command.requestId, command.payload).pipe(
          tap(saved => {
            if ((!saved.created && !saved.replayed) || saved.coreId !== command.coreId || !saved.editionId) {
              throw new Error('[EVENT_GLOBAL_DRAFT] Inconsistent added city confirmation.');
            }
            this.cityResult = saved;
            this.cityState.set('created');
          }),
          tap({ error: (error: unknown) => {
            if (this.cityState() === 'idle' && error instanceof RpcError &&
              ['42501', '22023', '22P02', '22007', '23503', '23505', '23514', '40001', 'P0002'].includes(error.code)) {
              this.cityCommand = null;
              this.cityForm.enable({ emitEvent: false });
            } else {
              this.cityState.set('uncertain');
            }
          } }),
        );
      return write.pipe(
        switchMap(() => this.readCore(command.coreId)),
        map(loaded => {
          if (!loaded || loaded.archived) throw new Error('[EVENT_GLOBAL_DRAFT] Added city Core readback is missing or archived.');
          this.resetCity();
          return loaded;
        }),
        finalize(() => this.cityBusy.set(false)),
      );
    });
  }

  checkErrors(coreId: string): Observable<AdminGlobalEventPagePreview> {
    return defer(() => {
      const calendar = this.calendar();
      if (this.isChecking() || this.cityEditing() || this.cityBusy() ||
        calendar?.coreId !== coreId || calendar.calendarLifecycle !== 'global') return EMPTY;
      this.isChecking.set(true);
      // EventAdmin validates preview results; RPC exceptions propagate unchanged.
      return this.eventAdmin.previewGlobalEventPage(coreId).pipe(
        finalize(() => this.isChecking.set(false)),
      );
    });
  }

  private resetCity(): void {
    this.cityCommand = null;
    this.cityResult = null;
    this.cityForm.enable({ emitEvent: false });
    this.cityForm.reset();
    this.cityState.set('idle');
    this.cityEditing.set(false);
  }

  private syncPolicyControls(): void {
    const controls = this.form.controls;
    setControlEnabled(controls.priceBasis, controls.priceAmount.value !== null);
    const wholeEvent = controls.participantSignupKind.value !== ParticipantSignupKind.ProgramItem;
    const sessions = controls.participantSignupKind.value !== ParticipantSignupKind.WholeEvent;
    if (!sessions) controls.sessionCapacityCeiling.setValue(null, { emitEvent: false });
    setControlEnabled(controls.sessionCapacityCeiling, sessions);
    if (!wholeEvent) controls.wholeEventCapacity.setValue(null, { emitEvent: false });
    setControlEnabled(controls.wholeEventCapacity, wholeEvent);
  }
}
