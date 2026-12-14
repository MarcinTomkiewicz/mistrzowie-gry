import type { Signal } from '@angular/core';
import type { IMenu } from '../../interfaces/i-menu';
import type { CatalogCooperationUnit } from '../catalog-service-parameters';
import type { CatalogPolicy } from '../commercial-catalog';
import type { PluralNumberTranslations } from '../number-format';

export type CommonCtaTranslations = {
  checkDetails: string;
  seeProgram: string;
  learnMore: string;
  seeOffer: string;
  seePricing: string;
  signUp: string;
  sendMessage: string;
  goBack: string;
  goHome: string;
  viewAll: string;
  viewLess: string;
  showMore: string;
  showLess: string;
  showRemainingSessions: string;
  collapse: string;
};

export type CommonActionsTranslations = {
  open: string;
  openPdf: string;
  configure: string;
  download: string;
  accept: string;
  reject: string;
  discardChanges: string;
  close: string;
  cancel: string;
  confirm: string;
  save: string;
  edit: string;
  delete: string;
  copy: string;
  refresh: string;
  retry: string;
  add: string;
  clear: string;
  next: string;
  previous: string;
  nextProfile: string;
  previousProfile: string;
  submit: string;
  ok: string;
  logout: string;
  publish: string;
  archive: string;
  select: string;
  saveDraft: string;
  addItem: string;
  addField: string;
  addRule: string;
  addSection: string;
  preview: string;
  clearDay: string;
  moveItemUp: string;
  moveItemDown: string;
  removeItem: string;
  addPrice: string;
  activate: string;
  deactivate: string;
};

export type CommonValuesTranslations = {
  yes: string;
  no: string;
  notProvided: string;
  notAvailable: string;
  notApplicable: string;
  unlinked: string;
  exact: string;
  minimum: string;
  maximum: string;
  range: string;
  unspecified: string;
  published: string;
  archived: string;
  oneTime: string;
  weekly: string;
  monthly: string;
};

export type CommonLabelsTranslations = {
  document: string;
  field: string;
  sourceTemplate: string;
  page: string;
  documents: string;
  version: string;
  draftVersion: string;
  publishedVersion: string;
  unpublished: string;
  effectiveFrom: string;
  category: string;
  searchDocumentByTitle: string;
  name: string;
  city: string;
  status: string;
  showArchived: string;
  title: string;
  slug: string;
  price: string;
  description: string;
  date: string;
  comment: string;
  role: string;
  firstName: string;
  lastName: string;
  nickname: string;
  phoneNumber: string;
  street: string;
  postalCode: string;
  languages: string;
  facilitationStyles: string;
  totalHours: string;
  hourRanges: string;
  previousMonth: string;
  currentMonth: string;
  key: string;
  shortDescription: string;
  displayOrder: string;
  order: string;
  emailAddress: string;
  password: string;
  useNickname: string;
  age: string;
  publication: string;
  label: string;
  products: string;
  addon: string;
  addons: string;
  includedAddons: string;
  availability: string;
  cards: string;
  table: string;
  duration: string;
  durationMinutes: string;
  meetingCount: string;
  frequency: string;
  cooperationLength: string;
  participants: string;
  facilitatorCount: string;
  tableCount: string;
  participantCount: string;
  event: string;
  session: string;
  forBeginners: string;
  amount: string;
  lead: string;
  sectionHeading: string;
  seo: string;
  seoTitle: string;
  seoDescription: string;
  publishedBy: string;
  publishedAt: string;
  gmProfile: string;
  rejectionReason: string;
  coworker: string;
  locality: string;
  pesel: string;
  basicInfo: string;
  additionalInfo: string;
  chaoticThursday: string;
  inBrief: string;
  brandName: string;
  contactDetails: string;
  rpgSystem: string;
  phone: string;
  email: string;
  from: string;
  to: string;
  fromLowercase: string;
  toLowercase: string;
  hours: string;
  item: string;
  section: string;
  nextOccurrence: string;
  location: string;
  publicPage: string;
  longDescription: string;
  venueName: string;
  venueAddress: string;
  currency: string;
  facebookLink: string;
  timezone: string;
  time: string;
  startTime: string;
  endTime: string;
  cover: string;
  eventDate: string;
  gmCount: string;
  schedule: string;
  day: string;
  week: string;
  semester: string;
  year: string;
  every: string;
  dayOfMonth: string;
  weekday: string;
  weekdays: string;
  gm: string;
  facilitator: string;
  editability: string;
  summary: string;
  start: string;
  end: string;
  participantSignupKind: string;
  signupRequired: string;
  signupKind: string;
  scheduleKind: string;
  recurrenceKind: string;
  interval: string;
  scheduleStart: string;
  scheduleEnd: string;
  excludedDates: string;
  excludedDate: string;
  monthlyNthWeekday: string;
  monthlyDayOfMonth: string;
  first: string;
  second: string;
  third: string;
  fourth: string;
  last: string;
};

export type CommonCommercialTranslations = {
  addonAvailability: Record<CatalogPolicy['availability'], string>;
  meetingForms: PluralNumberTranslations;
  periodForms: Record<CatalogCooperationUnit, PluralNumberTranslations>;
};

export type CommonDurationUnitTranslations = {
  hours: string;
  minutes: string;
  hoursShort: string;
  minutesShort: string;
};

export type CommonTableTranslations = {
  actions: string;
};

export type CommonNavTranslations = {
  home: string;
  about: string;
  ourTeam: string;
  offer: string;
  individualOffer: string;
  businessOffer: string;
  institutionOffer: string;
  eventOffer: string;
  programs: string;
  join: string;
  chaoticThursdays: string;
  events: string;
  contact: string;
  faq: string;
  pricing: string;
  articles: string;
  blog: string;
  standardsAndLogistics: string;
  editProfile: string;
  coworkerRecords: string;
  eventSignup: string;
  gmProfile: string;
  gmAvailability: string;
  gmSessions: string;
  gmStaffing: string;
  contentAdministration: string;
  commercialCatalog: string;
  staffingManagement: string;
  usersAdministration: string;
  contentManagement: string;
  offersManagement: string;
  eventsManagement: string;
  gmAvailabilityOverview: string;
  workLogOverview: string;
  adminCoworkerRecords: string;
  adminContracts: string;
  usersManagement: string;
  sharedDocuments: string;
  privateDocuments: string;
};

export type CommonSocialTranslations = {
  facebook: string;
  instagram: string;
  discord: string;
};

export type CommonLegalTranslations = {
  privacyPolicy: string;
  terms: string;
  minorProtectionStandards: string;
  minorProtectionStandardsForMinors: string;
  cookies: string;
};

export type CommonAccessibilityTranslations = {
  openMenu: string;
  closeMenu: string;
  skipToContent: string;
  sendMail: string;
  callMe: string;
  toggleTheme: string;
  selectTab: string;
};

export type CommonStatusTranslations = {
  loading: string;
  saving: string;
  sending: string;
  success: string;
  done: string;
  changesSaved: string;
};

export type CommonEmptyTranslations = {
  title: string;
  description: string;
  articles: string;
  noResults: string;
  sourceTemplates: string;
};

export type CommonInfoTranslations = {
  outOfOrder: string;
};

export type CommonErrorsTranslations = {
  generic: string;
  network: string;
  notFound: string;
  forbidden: string;
  unauthorized: string;
  sessionExpired: string;
  accessDenied: string;
  timeout: string;
  server: string;
  internalError: string;
  articleLoadFailed: string;
  articlesLoadFailed: string;
  articleNotFound: string;
  eventsLoadFailed: string;
  concurrentModification: string;
  changesNotSaved: string;
};

export type CommonSeoTranslations = {
  defaultTitle: string;
  defaultDescription: string;
};

export type CommonFormConsentTranslations = {
  label: string;
  required: string;
};

export type CommonFormFileUploadTranslations = {
  pdf: {
    choose: string;
    drop: string;
    formats: string;
    selected: string;
    missingFile: string;
  };
  chooseImage: string;
  dropImage: string;
  imageFormats: string;
  imagePreviewAlt: string;
  cropTitle: string;
  cropConfirm: string;
  cropFrameAriaLabel: string;
  zoomLabel: string;
  cropProcessingLabel: string;
  cropPreviewLabel: string;
  cropPreviewLandscapeLabel: string;
  cropPreviewCircleLabel: string;
  cropPreviewSquareLabel: string;
};

export type CommonFormTranslations = {
  field: {
    kind: string;
    required: string;
    defaultValue: string;
    option: string;
    options: string;
    optionLabel: string;
    addOption: string;
    kinds: Record<'text' | 'multiline' | 'select' | 'checkbox' | 'integer' | 'decimal', string>;
    rules: Record<'minLength' | 'maxLength' | 'min' | 'max' | 'decimalPlaces', string>;
  };
  required: string;
  invalidEmail: string;
  invalidDateTime: string;
  invalidDate: string;
  sameDayTimeRange: string;
  minLength: string;
  maxLength: string;
  invalid: string;
  invalidSummary: string;
  nonNegativeInteger: string;
  positiveInteger: string;
  consent: CommonFormConsentTranslations;
  fileUpload: CommonFormFileUploadTranslations;
};

export type CommonQuestionsTranslations = {
  contact: string;
  sure: string;
};

export type CommonStatusPageTranslations = {
  seoTitle: string;
  seoDescription: string;
  badge: string;
  title: string;
  description: string;
  hint: string;
  imageAlt: string;
};

export type CommonStatusPagesTranslations = {
  notFound: CommonStatusPageTranslations;
  notAuthorized: CommonStatusPageTranslations;
};

export type SessionDialogI18n = {
  actions: Signal<CommonActionsTranslations>;
};

export type CommonNavMenuItem = IMenu & {
  label: string;
  children?: CommonNavMenuItem[];
};
