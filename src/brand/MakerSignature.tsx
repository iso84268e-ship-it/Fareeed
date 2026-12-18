import React from 'react';

export interface MakerSignatureProps {
  size?: 'sm' | 'md' | 'lg';
  animate?: boolean;
  label?: string;
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<MakerSignatureProps['size']>, string> = {
  sm: 'text-sm',
  md: 'text-lg',
  lg: 'text-2xl',
};

export const MakerSignature: React.FC<MakerSignatureProps> = ({
  size = 'md',
  animate = false,
  label = 'بقلم إسلام رمضان',
  className = '',
}) => {
  return (
    <div className={`inline-flex flex-col items-center gap-1 select-none ${className}`}>
      <span
        className={`font-signature leading-relaxed text-[var(--primary)] ${SIZE_CLASSES[size]} ${
          animate ? 'animate-pen-write' : ''
        }`}
      >
        {label}
      </span>
      <svg
        viewBox="0 0 180 12"
        fill="none"
        aria-hidden="true"
        className={`h-2.5 text-[var(--gold)] ${
          size === 'sm' ? 'w-24' : size === 'lg' ? 'w-44' : 'w-32'
        }`}
      >
        <path
          d="M172 4 C132 9, 64 10, 8 4"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          className={animate ? 'animate-pen-flourish' : ''}
        />
      </svg>
    </div>
  );
};
