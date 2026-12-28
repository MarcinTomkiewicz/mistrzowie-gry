import { definePreset } from '@primeuix/themes';
import Aura from '@primeuix/themes/aura-compat';

// Aura Compat preserves the PrimeNG 21 control sizes and spacing.
const mg = {
  accent: 'var(--mg-color-secondary)',
  brand: 'var(--mg-color-primary)',
  white: 'var(--mg-color-white)',
  bg: 'var(--mg-color-bg)',
  surface: 'var(--mg-color-bg-surface)',
  border: 'var(--mg-color-border)',
  text: 'var(--mg-color-text)',
  textMuted: 'var(--mg-color-text-muted)',
  ink: 'var(--mg-color-ink)',
  black: 'var(--mg-color-black)',
  info: 'var(--mg-color-info)',
  success: 'var(--mg-color-success)',
  danger: 'var(--mg-color-danger)',
  warn: 'var(--mg-color-warn)',
  arcane: 'var(--mg-color-arcane)',
};

function tint(color: string, percentToWhite: number): string {
  return `color-mix(in srgb, ${color} ${100 - percentToWhite}%, white)`;
}

function shade(color: string, percentToBlack: number): string {
  return `color-mix(in srgb, ${color} ${100 - percentToBlack}%, black)`;
}

const primaryScale = {
  50: tint(mg.accent, 92),
  100: tint(mg.accent, 84),
  200: tint(mg.accent, 72),
  300: tint(mg.accent, 58),
  400: tint(mg.accent, 36),
  500: mg.accent,
  600: shade(mg.accent, 14),
  700: shade(mg.accent, 26),
  800: shade(mg.accent, 40),
  900: shade(mg.accent, 56),
  950: shade(mg.accent, 70),
};

function scheme(light: string, dark: string): string {
  return `light-dark(${light}, ${dark})`;
}

// The global color-scheme follows the MG theme on the document root.
const surfaceScale = {
  0: scheme(mg.surface, mg.text),
  50: scheme(tint(mg.surface, 65), `color-mix(in srgb, ${mg.text} 92%, ${mg.surface})`),
  100: scheme(tint(mg.surface, 52), `color-mix(in srgb, ${mg.text} 84%, ${mg.surface})`),
  200: scheme(tint(mg.surface, 38), `color-mix(in srgb, ${mg.text} 72%, ${mg.surface})`),
  300: scheme(tint(mg.surface, 22), `color-mix(in srgb, ${mg.text} 58%, ${mg.surface})`),
  400: scheme(tint(mg.surface, 10), `color-mix(in srgb, ${mg.text} 36%, ${mg.surface})`),
  500: scheme(mg.surface, `color-mix(in srgb, ${mg.text} 22%, ${mg.surface})`),
  600: scheme(shade(mg.surface, 10), `color-mix(in srgb, ${mg.text} 14%, ${mg.surface})`),
  700: scheme(shade(mg.surface, 22), `color-mix(in srgb, ${mg.text} 10%, ${mg.surface})`),
  800: scheme(shade(mg.surface, 38), `color-mix(in srgb, ${mg.text} 6%, ${mg.surface})`),
  900: scheme(mg.ink, mg.surface),
  950: scheme(mg.black, shade(mg.surface, 18)),
};

export const MgPrimePreset = definePreset(Aura, {
  semantic: {
    // MG uses antique gold on graphite and bronze on paper for interactive accents.
    primary: {
      ...primaryScale,
      color: '{primary.500}',
      contrastColor: scheme(mg.white, mg.ink),
      hoverColor: scheme('{primary.600}', tint(mg.accent, 10)),
      activeColor: scheme('{primary.700}', tint(mg.accent, 18)),
    },
    surface: surfaceScale,
    text: { color: mg.text, hoverColor: mg.text, mutedColor: mg.textMuted },
    content: { borderColor: mg.border },
    highlight: {
      background: `color-mix(in srgb, ${mg.accent} 18%, ${mg.surface})`,
      focusBackground: `color-mix(in srgb, ${mg.accent} 26%, ${mg.surface})`,
      color: mg.text,
      focusColor: mg.text,
    },
    navigation: {
      item: { focusBackground: `color-mix(in srgb, ${mg.brand} 18%, ${mg.surface})` },
    },
    list: {
      option: {
        focusBackground: '{navigation.item.focus.background}',
        selectedFocusBackground: `color-mix(in srgb, ${mg.brand} 26%, ${mg.surface})`,
      },
    },
    formField: {
      background: mg.bg,
      borderColor: mg.border,
      hoverBorderColor: '{primary.color}',
      focusBorderColor: '{primary.color}',
      color: mg.text,
      placeholderColor: mg.textMuted,
    },
    focusRing: {
      width: '2px',
      style: 'solid',
      color: '{primary.color}',
      offset: '2px',
    },
  },
  extend: {
    info: { color: mg.info },
    success: { color: mg.success },
    danger: { color: mg.danger },
    warn: { color: mg.warn },
    help: { color: mg.arcane },
  },
  components: {
    button: {
      root: {
        borderRadius: '10px',
      },
    },
    datatable: {
      // Aura Compat sets body cell weight to the font size and sizes only td.
      bodyCell: { fontSize: '1em', fontWeight: '{typography.font.weight}' },
      columnTitle: { fontSize: '1em' },
      columnFooter: { fontSize: '1em' },
    },
    toggleswitch: {
      root: {
        background: `color-mix(in srgb, ${mg.text} 12%, ${mg.surface})`,
        hoverBackground: `color-mix(in srgb, ${mg.text} 20%, ${mg.surface})`,
        borderColor: `color-mix(in srgb, ${mg.text} 55%, ${mg.surface})`,
        hoverBorderColor: mg.text,
        disabledBackground: 'var(--mg-form-disabled-bg)',
      },
      handle: {
        background: mg.text,
        hoverBackground: mg.text,
        disabledBackground: 'var(--mg-form-disabled-text)',
        checkedBackground: '{primary.contrast.color}',
        checkedHoverBackground: '{primary.contrast.color}',
      },
    },
    togglebutton: {
      root: {
        background: mg.surface,
        hoverBackground: 'var(--mg-form-bg-hover)',
        checkedBackground: mg.surface,
        color: mg.textMuted,
        hoverColor: mg.text,
        checkedColor: '{primary.contrast.color}',
      },
      icon: {
        color: mg.textMuted,
        hoverColor: mg.text,
        checkedColor: '{primary.contrast.color}',
      },
      content: { checkedBackground: '{primary.color}' },
    },
    inputtext: {
      root: {
        borderRadius: '6px',
      },
    },
  },
});
