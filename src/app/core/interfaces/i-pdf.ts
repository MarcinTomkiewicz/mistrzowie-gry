export interface IPdfPageSurface {
  readonly page: number;
  toPdfPoint(xRatio: number, yRatio: number): IPdfPointerPosition;
  toViewportPoint(x: number, y: number): IPdfPointerPosition;
}

export interface IPdfPreview {
  readonly title: string;
  readonly url: string;
}

export interface IPdfPreviewResult {
  readonly url: string;
  readonly status: 'rendering' | 'rendered' | 'load-failed' | 'render-failed';
}

export interface IPdfPointerPosition {
  readonly x: number;
  readonly y: number;
}

export interface IPdfViewportAnchor {
  readonly contentLeft: number;
  readonly contentTop: number;
  readonly viewportLeft: number;
  readonly viewportTop: number;
}

export interface IPdfPinchGesture {
  readonly anchor: IPdfViewportAnchor;
  readonly distance: number;
  readonly zoom: number;
}
