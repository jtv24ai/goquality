'use client';

import { useMemo } from 'react';

interface ChartData {
  label: string;
  value: number;
  color?: string;
}

interface SimpleChartProps {
  data: ChartData[];
  type?: 'bar' | 'line' | 'pie';
  height?: number;
  showValues?: boolean;
}

export default function SimpleChart({ 
  data, 
  type = 'bar', 
  height = 200,
  showValues = true,
}: SimpleChartProps) {
  const maxValue = useMemo(() => {
    return Math.max(...data.map(d => d.value), 1);
  }, [data]);

  if (data.length === 0) {
    return (
      <div style={{
        height,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: '#666',
      }}>
        No data available
      </div>
    );
  }

  if (type === 'bar') {
    return (
      <div style={{ height, padding: '1rem' }}>
        <div style={{
          display: 'flex',
          alignItems: 'flex-end',
          height: '100%',
          gap: '0.5rem',
        }}>
          {data.map((item, index) => {
            const barHeight = (item.value / maxValue) * 100;
            return (
              <div
                key={index}
                style={{
                  flex: 1,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  height: '100%',
                }}
              >
                <div style={{
                  width: '100%',
                  backgroundColor: item.color || '#007AFF',
                  height: `${barHeight}%`,
                  borderRadius: '4px 4px 0 0',
                  display: 'flex',
                  alignItems: 'flex-start',
                  justifyContent: 'center',
                  paddingTop: '0.25rem',
                  color: 'white',
                  fontSize: '0.75rem',
                  minHeight: '20px',
                }}>
                  {showValues && item.value > 0 && item.value}
                </div>
                <div style={{
                  marginTop: '0.5rem',
                  fontSize: '0.75rem',
                  textAlign: 'center',
                  color: '#666',
                  wordBreak: 'break-word',
                }}>
                  {item.label}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  if (type === 'line') {
    const points = data.map((item, index) => {
      const x = (index / (data.length - 1 || 1)) * 100;
      const y = 100 - (item.value / maxValue) * 100;
      return { x, y, label: item.label, value: item.value };
    });

    const pathData = points.map((p, i) => 
      `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`
    ).join(' ');

    return (
      <div style={{ height, padding: '1rem', position: 'relative' }}>
        <svg width="100%" height="100%" style={{ overflow: 'visible' }}>
          {/* Grid lines */}
          {[0, 25, 50, 75, 100].map(y => (
            <line
              key={y}
              x1="0"
              y1={`${y}%`}
              x2="100%"
              y2={`${y}%`}
              stroke="#e0e0e0"
              strokeWidth="1"
            />
          ))}
          {/* Line */}
          <path
            d={pathData}
            fill="none"
            stroke="#007AFF"
            strokeWidth="2"
          />
          {/* Points */}
          {points.map((point, index) => (
            <g key={index}>
              <circle
                cx={`${point.x}%`}
                cy={`${point.y}%`}
                r="4"
                fill="#007AFF"
              />
              <text
                x={`${point.x}%`}
                y={`${point.y - 10}%`}
                textAnchor="middle"
                fontSize="10"
                fill="#666"
              >
                {point.value}
              </text>
            </g>
          ))}
        </svg>
        {/* X-axis labels */}
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          marginTop: '0.5rem',
          fontSize: '0.75rem',
          color: '#666',
        }}>
          {data.map((item, index) => (
            <span key={index} style={{ flex: 1, textAlign: 'center' }}>
              {item.label}
            </span>
          ))}
        </div>
      </div>
    );
  }

  // Pie chart
  const total = data.reduce((sum, item) => sum + item.value, 0);
  let currentAngle = -90; // Start at top

  return (
    <div style={{ height, padding: '1rem', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <svg width={height - 40} height={height - 40} viewBox="0 0 200 200">
        {data.map((item, index) => {
          const percentage = (item.value / total) * 100;
          const angle = (percentage / 100) * 360;
          const startAngle = currentAngle;
          const endAngle = currentAngle + angle;
          currentAngle = endAngle;

          const startAngleRad = (startAngle * Math.PI) / 180;
          const endAngleRad = (endAngle * Math.PI) / 180;

          const x1 = 100 + 80 * Math.cos(startAngleRad);
          const y1 = 100 + 80 * Math.sin(startAngleRad);
          const x2 = 100 + 80 * Math.cos(endAngleRad);
          const y2 = 100 + 80 * Math.sin(endAngleRad);

          const largeArc = angle > 180 ? 1 : 0;

          const pathData = [
            `M 100 100`,
            `L ${x1} ${y1}`,
            `A 80 80 0 ${largeArc} 1 ${x2} ${y2}`,
            `Z`,
          ].join(' ');

          return (
            <path
              key={index}
              d={pathData}
              fill={item.color || `hsl(${(index * 360) / data.length}, 70%, 50%)`}
              stroke="#fff"
              strokeWidth="2"
            />
          );
        })}
      </svg>
      <div style={{ marginLeft: '1rem' }}>
        {data.map((item, index) => (
          <div key={index} style={{ display: 'flex', alignItems: 'center', marginBottom: '0.5rem' }}>
            <div style={{
              width: '12px',
              height: '12px',
              backgroundColor: item.color || `hsl(${(index * 360) / data.length}, 70%, 50%)`,
              marginRight: '0.5rem',
              borderRadius: '2px',
            }} />
            <span style={{ fontSize: '0.875rem' }}>
              {item.label}: {item.value} ({((item.value / total) * 100).toFixed(1)}%)
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

