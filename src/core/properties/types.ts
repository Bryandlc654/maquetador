export type ControlType = 'text' | 'textarea' | 'number' | 'color' | 'select' | 'boolean' | 'url' | 'image';

export interface PropertyOption {
  label: string;
  value: string;
}

export interface PropertySchema {
  id: string; // The key in the element's content or style object
  label: string;
  type: ControlType;
  default?: any;
  options?: PropertyOption[]; // for select
  placeholder?: string;
  group?: 'content' | 'style' | 'advanced';
}
