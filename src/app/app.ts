import { Component, inject, ChangeDetectionStrategy } from '@angular/core';

import { DeployUpdate } from './core/services/deploy-update/deploy-update';
import { NotificationFacade } from './core/facades/notifications/notification-facade';
import { AppShell } from './public/components/app-shell/app-shell';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [AppShell],
  templateUrl: './app.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './app.scss',
})
export class App {
  private readonly deployUpdate = inject(DeployUpdate);
  private readonly notifications = inject(NotificationFacade);
}
