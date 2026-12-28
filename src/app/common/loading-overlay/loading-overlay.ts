import { NgOptimizedImage } from '@angular/common';
import { Component, input, ChangeDetectionStrategy } from '@angular/core';

@Component({
  selector: 'app-loading-overlay',
  standalone: true,
  imports: [NgOptimizedImage],
  templateUrl: './loading-overlay.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './loading-overlay.scss',
})
export class LoadingOverlay {
  readonly visible = input(false);
  readonly label = input('');

  readonly logoSrc = '/logo/logoMG-transparent.png';
}
