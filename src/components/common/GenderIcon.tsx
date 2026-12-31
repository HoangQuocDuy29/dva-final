import React from 'react';

export interface GenderIconProps {
  gender: 'MALE' | 'FEMALE';
  className?: string;
}

/**
 * Crisp inline SVG Mars (Male) / Venus (Female) icon.
 * Replaces Unicode ♂ / ♀ characters that suffer from baseline misalignment on iOS Safari / Instagram WebView.
 */
export const GenderIcon: React.FC<GenderIconProps> = ({ gender, className = 'w-3.5 h-3.5' }) => {
  if (gender === 'FEMALE') {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className={`shrink-0 ${className}`}
      >
        <circle cx="12" cy="9" r="5.5" />
        <path d="M12 14.5V21" />
        <path d="M9 18h6" />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      <circle cx="10" cy="14" r="5.5" />
      <path d="M19 5l-5.1 5.1" />
      <path d="M14.5 5H19v4.5" />
    </svg>
  );
};
