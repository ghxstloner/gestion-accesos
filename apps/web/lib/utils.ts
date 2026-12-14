import { clsx, type ClassValue } from 'clsx';
import { cx } from '@/utils/cx';

/** Une clases con el tailwind-merge de BoardUI (conoce las utilidades tipográficas compuestas). */
export function cn(...inputs: ClassValue[]) {
  return cx(clsx(inputs));
}
