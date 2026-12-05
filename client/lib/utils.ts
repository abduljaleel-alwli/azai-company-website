import React from "react";
import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const preventNonNumericInput = (e: React.KeyboardEvent<HTMLInputElement>) => {
  const isNumber = e.key.length === 1 && e.key >= '0' && e.key <= '9';
  if (
    !isNumber &&
    !['Backspace', 'ArrowLeft', 'ArrowRight', 'Delete', 'Tab', 'Enter'].includes(e.key) &&
    !e.ctrlKey &&
    !e.metaKey
  ) {
    e.preventDefault();
  }
};

export const preventNonNumericDecimalInput = (e: React.KeyboardEvent<HTMLInputElement>) => {
  const isNumberOrDot = e.key.length === 1 && ((e.key >= '0' && e.key <= '9') || e.key === '.');
  if (
    !isNumberOrDot &&
    !['Backspace', 'ArrowLeft', 'ArrowRight', 'Delete', 'Tab', 'Enter'].includes(e.key) &&
    !e.ctrlKey &&
    !e.metaKey
  ) {
    e.preventDefault();
  }
  // Prevent more than one dot
  if (e.key === '.' && e.currentTarget.value.includes('.')) {
    e.preventDefault();
  }
};

export const preventNonNumericPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
  const paste = e.clipboardData.getData('text');
  let hasNonNumeric = false;
  for (let i = 0; i < paste.length; i++) {
    if (paste[i] < '0' || paste[i] > '9') {
      hasNonNumeric = true;
      break;
    }
  }
  if (hasNonNumeric) {
    e.preventDefault();
  }
};

export const preventNonNumericDecimalPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
  const paste = e.clipboardData.getData('text');
  let hasNonNumericOrDot = false;
  for (let i = 0; i < paste.length; i++) {
    if ((paste[i] < '0' || paste[i] > '9') && paste[i] !== '.') {
      hasNonNumericOrDot = true;
      break;
    }
  }
  if (hasNonNumericOrDot) {
    e.preventDefault();
  }
};

export function normalizeImageUrl(url?: string | null): string {
  if (!url || typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (
    trimmed.startsWith('http://') || 
    trimmed.startsWith('https://') || 
    trimmed.startsWith('data:') || 
    trimmed.startsWith('blob:')
  ) {
    return trimmed;
  }
  if (trimmed.startsWith('/')) {
    return trimmed;
  }
  return `/${trimmed}`;
}

