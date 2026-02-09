import React from 'react';

export interface SpiderChartData {
    safety: number;
    transparency: number;
    fairness: number;
    sustainability: number;
    privacy: number;
}

interface SpiderChartProps {
    data: SpiderChartData;
    color: string;
    size?: number;
    showLabels?: boolean;
}

export default function SpiderChart({ data, color, size = 300, showLabels = true }: SpiderChartProps) {
    const center = size / 2;
    const radius = size * 0.4; // 40% of size to leave room for labels
    const axes = ['safety', 'transparency', 'fairness', 'sustainability', 'privacy'] as const;
    const angleSlice = (Math.PI * 2) / axes.length;

    // Helper to calculate coordinates
    const getCoordinates = (value: number, index: number) => {
        const angle = index * angleSlice - Math.PI / 2; // Start from top
        const r = (value / 100) * radius;
        return {
            x: center + r * Math.cos(angle),
            y: center + r * Math.sin(angle)
        };
    };

    // Generate polygon points for data
    const points = axes.map((axis, i) => {
        const { x, y } = getCoordinates(data[axis], i);
        return `${x},${y}`;
    }).join(' ');

    // Generate grid lines (20%, 40%, 60%, 80%, 100%)
    const gridLevels = [20, 40, 60, 80, 100];

    return (
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ overflow: 'visible' }}>
            {/* Grid */}
            {gridLevels.map((level) => (
                <polygon
                    key={level}
                    points={axes.map((_, i) => {
                        const { x, y } = getCoordinates(level, i);
                        return `${x},${y}`;
                    }).join(' ')}
                    fill="none"
                    stroke="#e0e0e0"
                    strokeWidth="1"
                />
            ))}

            {/* Axes */}
            {axes.map((axis, i) => {
                const { x, y } = getCoordinates(100, i);
                const labelCoords = getCoordinates(120, i);
                return (
                    <g key={axis}>
                        <line x1={center} y1={center} x2={x} y2={y} stroke="#ccc" strokeWidth="1" />
                        {showLabels && (
                            <text
                                x={labelCoords.x}
                                y={labelCoords.y}
                                textAnchor="middle"
                                dominantBaseline="middle"
                                fontSize={size * 0.04}
                                fill="#666"
                                style={{ textTransform: 'capitalize' }}
                            >
                                {axis}
                            </text>
                        )}
                    </g>
                );
            })}

            {/* Data Polygon */}
            <polygon points={points} fill={color} fillOpacity="0.3" stroke={color} strokeWidth="2" />

            {/* Data Points */}
            {axes.map((axis, i) => {
                const { x, y } = getCoordinates(data[axis], i);
                return <circle key={i} cx={x} cy={y} r="4" fill={color} />;
            })}
        </svg>
    );
}
