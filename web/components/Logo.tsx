'use client';

import React from 'react';

interface LogoProps {
  width?: number;
  height?: number;
  className?: string;
  variant?: 'full' | 'icon' | 'text';
}

export default function Logo({ 
  width = 200, 
  height = 60, 
  className = '',
  variant = 'full' 
}: LogoProps) {
  const aspectRatio = width / height;
  const iconSize = variant === 'icon' ? Math.min(width, height) : height * 0.7;
  const textSize = height * 0.35;
  
  return (
    <svg
      width={width}
      height={height}
      viewBox="0 0 200 60"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
    >
      {/* Checkmark Icon */}
      <g transform={`translate(${variant === 'icon' ? width / 2 - iconSize / 2 : 0}, ${height / 2 - iconSize / 2})`}>
        {/* Outer circle with subtle gradient */}
        <circle
          cx={iconSize / 2}
          cy={iconSize / 2}
          r={iconSize / 2}
          fill="url(#logoGradient)"
          stroke="#228B22"
          strokeWidth="1.5"
        />
        
        {/* Inner circle for depth */}
        <circle
          cx={iconSize / 2}
          cy={iconSize / 2}
          r={iconSize / 2 - 3}
          fill="none"
          stroke="rgba(255, 255, 255, 0.3)"
          strokeWidth="1"
        />
        
        {/* Checkmark */}
        <path
          d={`M ${iconSize * 0.25} ${iconSize / 2} L ${iconSize * 0.42} ${iconSize * 0.65} L ${iconSize * 0.75} ${iconSize * 0.3}`}
          stroke="white"
          strokeWidth={iconSize * 0.08}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      </g>
      
      {/* Text - only show if variant is 'full' or 'text' */}
      {(variant === 'full' || variant === 'text') && (
        <g transform={`translate(${iconSize + 12}, ${height / 2 - textSize / 2})`}>
          <text
            x="0"
            y={textSize * 0.75}
            fontSize={textSize}
            fontWeight="700"
            fill="#228B22"
            fontFamily="'Helvetica Neue', Helvetica, Arial, sans-serif"
            letterSpacing="-0.02em"
          >
            GO QUALITY
          </text>
          <text
            x="0"
            y={textSize * 1.6}
            fontSize={textSize * 0.45}
            fontWeight="500"
            fill="#6B7280"
            fontFamily="'Helvetica Neue', Helvetica, Arial, sans-serif"
            letterSpacing="0.05em"
          >
            QUALITY INSPECTION AGENT
          </text>
        </g>
      )}
      
      {/* Gradient definition */}
      <defs>
        <linearGradient id="logoGradient" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#228B22" />
          <stop offset="50%" stopColor="#1a6b1a" />
          <stop offset="100%" stopColor="#135013" />
        </linearGradient>
      </defs>
    </svg>
  );
}

