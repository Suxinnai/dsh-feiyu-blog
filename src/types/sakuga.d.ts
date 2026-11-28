export interface SakugaButtonElement extends HTMLElement {
  disabled: boolean;
  impact(): void;
  done(): void;
}

export interface SakugaInputElement extends HTMLElement {
  value: string;
  disabled: boolean;
}

export interface SakugaTabsElement extends HTMLElement {
  selected: number;
  value: string;
  go(index: number, quiet?: boolean): void;
}

export interface SakugaProgressElement extends HTMLElement {
  value: number;
  done: boolean;
  set(n: number, instant?: boolean): void;
  reset(): void;
}

export interface SakugaToastElement extends HTMLElement {
  open: boolean;
  show(text?: string): void;
  hide(): void;
}

export interface SakugaCheckboxElement extends HTMLElement {
  checked: boolean;
  disabled: boolean;
  value: string;
}

export interface SakugaRatingElement extends HTMLElement {
  value: number;
}

declare global {
  interface Window {
    SakugaFX?: {
      version: number;
      P: {
        fill: string;
        shade: string;
        line: string;
        accent: string;
        ink: string;
        sfx: [string, string];
      };
      puff?: (x: number, y: number, opts?: Record<string, unknown>) => void;
      burst?: (x: number, y: number, opts?: Record<string, unknown>) => void;
      shards?: (x: number, y: number, opts?: Record<string, unknown>) => void;
      ticks?: (x: number, y: number, opts?: Record<string, unknown>) => void;
      kira?: (x: number, y: number, opts?: Record<string, unknown>) => void;
      sfx?: (name: string, x: number, y: number, opts?: Record<string, unknown>) => void;
      at?: (el: Element, fx?: number, fy?: number) => { x: number; y: number; w: number; h: number };
      hollow?: () => Record<string, unknown>;
      dotted?: () => Record<string, unknown>;
    };
    showSakugaToast?: (message: string) => void;
    __sakugaCanvas?: HTMLCanvasElement | null;
    __animeThemeInit?: boolean;
  }

  namespace React {
    namespace JSX {
      interface IntrinsicElements {
        'sakuga-button': React.DetailedHTMLProps<
          React.HTMLAttributes<SakugaButtonElement> & {
            variant?: 'primary' | 'secondary';
            type?: 'button' | 'submit';
            disabled?: boolean;
          },
          SakugaButtonElement
        >;
        'sakuga-input': React.DetailedHTMLProps<
          React.HTMLAttributes<SakugaInputElement> & {
            value?: string;
            placeholder?: string;
            label?: string;
            type?: string;
            name?: string;
            disabled?: boolean;
          },
          SakugaInputElement
        >;
        'sakuga-tabs': React.DetailedHTMLProps<
          React.HTMLAttributes<SakugaTabsElement> & {
            label?: string;
            selected?: number | string;
          },
          SakugaTabsElement
        >;
        'sakuga-progress': React.DetailedHTMLProps<
          React.HTMLAttributes<SakugaProgressElement> & {
            label?: string;
            value?: number | string;
            demo?: boolean;
          },
          SakugaProgressElement
        >;
        'sakuga-toast': React.DetailedHTMLProps<
          React.HTMLAttributes<SakugaToastElement> & {
            message?: string;
            duration?: number | string;
          },
          SakugaToastElement
        >;
        'sakuga-tooltip': React.DetailedHTMLProps<
          React.HTMLAttributes<HTMLElement> & {
            text?: string;
          },
          HTMLElement
        >;
        'sakuga-checkbox': React.DetailedHTMLProps<
          React.HTMLAttributes<SakugaCheckboxElement> & {
            checked?: boolean;
            disabled?: boolean;
            name?: string;
            value?: string;
          },
          SakugaCheckboxElement
        >;
        'sakuga-rating': React.DetailedHTMLProps<
          React.HTMLAttributes<SakugaRatingElement> & {
            label?: string;
            value?: number | string;
          },
          SakugaRatingElement
        >;
      }
    }
  }
}
