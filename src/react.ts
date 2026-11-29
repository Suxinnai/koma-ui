import type { DetailedHTMLProps, HTMLAttributes } from 'react';
import type { KomaImageErrorDetail, KomaImageLoadDetail, KomaMenuSelectDetail, TableSort } from './index.js';

/** Import this module for types, and register components before rendering them. Requires React 19+. */
export type KomaTagName = Extract<keyof HTMLElementTagNameMap, `koma-${string}`>;

type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type WritableDataKeys<T> = {
  [K in keyof T]-?: T[K] extends (...args: never[]) => unknown ? never
    : Equal<Pick<T, K>, { -readonly [P in K]: T[P] }> extends true ? K : never;
}[keyof T];
type ElementProperties<E extends HTMLElement> = Partial<Pick<E, Exclude<WritableDataKeys<E>, keyof HTMLElement>>>;

type TextAttribute = 'label' | 'name' | 'helper' | 'error' | 'type' | 'variant' | 'size' | 'motion'
  | 'heading' | 'description' | 'placeholder' | 'pattern' | 'autocomplete' | 'inputmode' | 'unit'
  | 'src' | 'alt' | 'fit' | 'fallback' | 'href' | 'target' | 'rel' | 'download' | 'for' | 'text'
  | 'caption' | 'row-key' | 'loading-label' | 'empty-label' | 'close-label' | 'summary-label'
  | 'confirm-label' | 'cancel-label' | 'orientation' | 'direction' | 'wrap' | 'align' | 'justify'
  | 'gap' | 'min-width' | 'placement';
type NumberAttribute = 'min' | 'max' | 'step' | 'minlength' | 'maxlength' | 'rows' | 'columns'
  | 'lines' | 'level' | 'width' | 'height' | 'page' | 'page-size' | 'total' | 'selected' | 'value';
type BooleanAttribute = 'disabled' | 'required' | 'checked' | 'readonly' | 'multiple' | 'open'
  | 'dismissible' | 'dot' | 'inline' | 'removable' | 'animated' | 'counter' | 'danger' | 'error-summary';
type KomaAttributes = Partial<Record<TextAttribute, string> & Record<NumberAttribute, string | number>
  & Record<BooleanAttribute, boolean>> & { loading?: boolean | 'lazy' | 'eager' };

type InputTag = 'koma-input' | 'koma-textarea' | 'koma-number-input' | 'koma-select' | 'koma-radio'
  | 'koma-checkbox' | 'koma-switch' | 'koma-slider' | 'koma-rating' | 'koma-date-picker'
  | 'koma-time-picker' | 'koma-upload';
type ChangeTag = 'koma-accordion' | 'koma-pagination' | 'koma-tabs' | 'koma-tree';
type ChangeDetail<Tag extends KomaTagName> = Tag extends 'koma-checkbox' | 'koma-switch'
  ? { checked: boolean; value: string }
  : Tag extends 'koma-upload' ? { files: readonly File[] }
  : Tag extends 'koma-accordion' ? { values: string[] }
  : Tag extends 'koma-pagination' ? { page: number; pageSize: number; total: number }
  : Tag extends 'koma-tabs' ? { index: number; value: string; label: string }
  : HTMLElementTagNameMap[Tag] extends { value: infer V } ? { value: V } : never;

interface AdditionalEvents {
  'koma-alert': { dismiss: undefined };
  'koma-dialog': { cancel: undefined; close: { returnValue: string } };
  'koma-drawer': { cancel: undefined; close: { returnValue: string } };
  'koma-popover': { toggle: { open: boolean } };
  'koma-dropdown': { toggle: { open: boolean }; select: KomaMenuSelectDetail };
  'koma-popconfirm': { toggle: { open: boolean }; confirm: undefined; cancel: undefined };
  'koma-menu': { select: KomaMenuSelectDetail };
  'koma-table': { sort: TableSort };
  'koma-tree': { expand: { values: string[] } };
  'koma-tag': { close: undefined };
  'koma-image': { load: KomaImageLoadDetail; error: KomaImageErrorDetail };
  'koma-progress': { complete: undefined };
}
type EventDetails<Tag extends KomaTagName> = (Tag extends InputTag
  ? { input: ChangeDetail<Tag>; change: ChangeDetail<Tag> }
  : Tag extends ChangeTag ? { change: ChangeDetail<Tag> } : {})
  & (Tag extends keyof AdditionalEvents ? AdditionalEvents[Tag] : {});

/** These are native DOM events, not React SyntheticEvents; event names remain lowercase. */
export type KomaEventProps<Tag extends KomaTagName> = {
  [Name in keyof EventDetails<Tag> as `on${Name & string}`]?: (event: CustomEvent<EventDetails<Tag>[Name]>
    & { readonly currentTarget: HTMLElementTagNameMap[Tag] }) => void;
};

export type KomaReactProps<Tag extends KomaTagName> =
  Omit<DetailedHTMLProps<HTMLAttributes<HTMLElementTagNameMap[Tag]>, HTMLElementTagNameMap[Tag]>, keyof KomaAttributes>
  & Omit<KomaAttributes, keyof ElementProperties<HTMLElementTagNameMap[Tag]>>
  & ElementProperties<HTMLElementTagNameMap[Tag]>
  & KomaEventProps<Tag>;

type KomaIntrinsicElements = { [Tag in KomaTagName]: KomaReactProps<Tag> };

declare module 'react' {
  namespace JSX {
    interface IntrinsicElements extends KomaIntrinsicElements {}
  }
}
