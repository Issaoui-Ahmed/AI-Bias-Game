import React from 'react';

export type SpiderChartData = Record<string, number>;

interface SpiderChartProps {
    data: SpiderChartData;
    color: string;
    size?: number;
    showLabels?: boolean;
    axes?: readonly string[];
    axisLabels?: Record<string, string>;
    gridColor?: string;
    axisColor?: string;
    labelColor?: string;
}

export default function SpiderChart({
    data,
    color,
    size = 300,
    showLabels = true,
    axes,
    axisLabels,
    gridColor = 'var(--chart-grid)',
    axisColor = 'var(--chart-axis)',
    labelColor = 'var(--chart-label)',
}: SpiderChartProps) {
    const resolvedAxes = axes ?? Object.keys(data);
    if (resolvedAxes.length === 0) {
        return null;
    }

    const center = size / 2;
    const radius = size * 0.35;
    const angleSlice = (Math.PI * 2) / resolvedAxes.length;

    const getCoordinates = (value: number, index: number) => {
        const angle = index * angleSlice - Math.PI / 2;
        const r = (value / 100) * radius;
        return {
            x: center + r * Math.cos(angle),
            y: center + r * Math.sin(angle),
        };
    };

    const points = resolvedAxes
        .map((axis, i) => {
            const { x, y } = getCoordinates(data[axis] ?? 0, i);
            return `${x},${y}`;
        })
        .join(' ');

    const gridLevels = [20, 40, 60, 80, 100];

    const fontSize = Math.max(9, size * 0.038);
    const labelRadius = size * 0.45;

    return (
        <svg
            width={size}
            height={size}
            viewBox={`0 0 ${size} ${size}`}
            style={{ overflow: 'visible' }}
        >
            {gridLevels.map((level) => (
                <polygon
                    key={level}
                    points={resolvedAxes
                        .map((_, i) => {
                            const angle = i * angleSlice - Math.PI / 2;
                            const r = (level / 100) * radius;
                            const x = center + r * Math.cos(angle);
                            const y = center + r * Math.sin(angle);
                            return `${x},${y}`;
                        })
                        .join(' ')}
                    fill="none"
                    stroke={gridColor}
                    strokeWidth="1"
                />
            ))}

            {resolvedAxes.map((axis, i) => {
                const { x, y } = getCoordinates(100, i);
                const angle = i * angleSlice - Math.PI / 2;
                const labelCoords = {
                    x: center + labelRadius * Math.cos(angle),
                    y: center + labelRadius * Math.sin(angle),
                };

                return (
                    <g key={axis}>
                        <line
                            x1={center}
                            y1={center}
                            x2={x}
                            y2={y}
                            stroke={axisColor}
                            strokeWidth="1"
                        />
                        {showLabels && (
                            <text
                                x={labelCoords.x}
                                y={labelCoords.y}
                                textAnchor="middle"
                                dominantBaseline="middle"
                                fontSize={fontSize}
                                fill={labelColor}
                            >
                                {axisLabels?.[axis] ?? axis}
                            </text>
                        )}
                    </g>
                );
            })}

            <polygon
                points={points}
                fill={color}
                fillOpacity="0.3"
                stroke={color}
                strokeWidth="2"
            />

            {resolvedAxes.map((axis, i) => {
                const { x, y } = getCoordinates(data[axis] ?? 0, i);
                return <circle key={axis} cx={x} cy={y} r="4" fill={color} />;
            })}
        </svg>
    );
}
