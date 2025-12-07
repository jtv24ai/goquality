'use client';

import React from 'react';

interface CheckmarkIconProps {
  size?: number;
  className?: string;
  variant?: 'filled' | 'outline' | 'simple';
  color?: 'primary' | 'white' | 'success';
}

export default function CheckmarkIcon({ 
  size = 24, 
  className = '',
  variant = 'filled',
  color = 'primary'
}: CheckmarkIconProps) {
  const colorMap = {
    primary: '#228B22',
    white: '#ffffff',
    success: '#22c55e',
  };

  const fillColor = colorMap[color];

  if (variant === 'simple') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={className}
      >
        <path
          d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41L9 16.17z"
          fill={fillColor}
        />
      </svg>
    );
  }

  if (variant === 'outline') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={className}
      >
        <circle
          cx="12"
          cy="12"
          r="10"
          stroke={fillColor}
          strokeWidth="2"
          fill="none"
        />
        <path
          d="M8 12l2 2 4-4"
          stroke={fillColor}
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      </svg>
    );
  }

  // Filled variant (default)
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
    >
      <defs>
        <linearGradient id={`checkGradient-${size}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={color === 'primary' ? '#228B22' : fillColor} />
          <stop offset="50%" stopColor={color === 'primary' ? '#1a6b1a' : fillColor} />
          <stop offset="100%" stopColor={color === 'primary' ? '#135013' : fillColor} />
        </linearGradient>
      </defs>
      <circle
        cx="12"
        cy="12"
        r="11"
        fill={color === 'primary' ? 'url(#checkGradient-' + size + ')' : fillColor}
        stroke={color === 'primary' ? '#228B22' : fillColor}
        strokeWidth="1"
      />
      <path
        d="M7 12l3 3 7-7"
        stroke="white"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </svg>
  );
}



