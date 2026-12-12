import type { TemplateRef } from '@angular/core';
import type { ButtonSeverity } from 'primeng/types/button';

export type PopupTargetEvent = Pick<Event, 'currentTarget'>;

export type BasePopupOptions = {
  message: string;
  acceptLabel: string;
  icon?: string;
  acceptIcon?: string;
  accept?: () => void;
};

export type DecisionPopupOptions = BasePopupOptions & {
  rejectLabel: string;
  reject?: () => void;
  acceptSeverity?: ButtonSeverity;
};

export type ModalDecisionPopupOptions = Omit<DecisionPopupOptions, 'accept' | 'reject' | 'icon'> & {
  header: string;
  position?: 'top' | 'center';
  rejectIcon?: string;
  messageTemplate?: TemplateRef<unknown>;
};
