import React, { useState } from 'react';

type GroupName = 'Law Enforcement' | 'Civil Liberties Union' | 'Tech Industry';

interface GroupData {
    name: GroupName;
    description: string;
    values: {
        safety: number;
        transparency: number;
        fairness: number;
        sustainability: number;
        privacy: number;
    };
    color: string;
}

const groups: GroupData[] = [
    {
        name: 'Law Enforcement',
        description: 'Focused on maintaining order and public safety.',
        values: { safety: 90, transparency: 40, fairness: 60, sustainability: 50, privacy: 30 },
        color: '#0056b3' // Blue
    },
    {
        name: 'Civil Liberties Union',
        description: 'Advocates for individual rights and transparency.',
        values: { safety: 40, transparency: 90, fairness: 85, sustainability: 60, privacy: 95 },
        color: '#28a745' // Green
    },
    {
        name: 'Tech Industry',
        description: ' prioritizing innovation and efficiency.',
        values: { safety: 50, transparency: 30, fairness: 50, sustainability: 80, privacy: 20 },
        color: '#dc3545' // Red
    }
];

const SpiderChart = ({ data, color }: { data: GroupData['values'], color: string }) => {
    const size = 300;
    const center = size / 2;
    const radius = 120;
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
        <svg width="100%" height="100%" viewBox={`0 0 ${size} ${size}`} style={{ overflow: 'visible' }}>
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
                const labelCoords = getCoordinates(115, i);
                return (
                    <g key={axis}>
                        <line x1={center} y1={center} x2={x} y2={y} stroke="#ccc" strokeWidth="1" />
                        <text
                            x={labelCoords.x}
                            y={labelCoords.y}
                            textAnchor="middle"
                            dominantBaseline="middle"
                            fontSize="12"
                            fill="#666"
                            style={{ textTransform: 'capitalize' }}
                        >
                            {axis}
                        </text>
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
};

export default function CivicMap() {
    const [selectedGroup, setSelectedGroup] = useState<GroupData | null>(null);

    return (
        <div style={{ display: 'flex', height: '100%', fontFamily: 'Arial, sans-serif', backgroundColor: '#f9f9f9' }}>
            {/* Sidebar List */}
            <div style={{ width: '250px', borderRight: '1px solid #ddd', backgroundColor: '#fff', padding: '16px' }}>
                <h2 style={{ fontSize: '18px', marginBottom: '16px', borderBottom: '2px solid #333', paddingBottom: '8px' }}>Societal Groups</h2>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {groups.map((group) => (
                        <button
                            key={group.name}
                            onClick={() => setSelectedGroup(group)}
                            style={{
                                textAlign: 'left',
                                padding: '12px',
                                border: '1px solid #ddd',
                                borderRadius: '4px',
                                background: selectedGroup?.name === group.name ? '#f0f7ff' : '#fff',
                                borderColor: selectedGroup?.name === group.name ? '#007bff' : '#ddd',
                                cursor: 'pointer',
                                transition: 'all 0.2s',
                                fontWeight: selectedGroup?.name === group.name ? 'bold' : 'normal'
                            }}
                        >
                            {group.name}
                        </button>
                    ))}
                </div>
            </div>

            {/* Main Content */}
            <div style={{ flex: 1, padding: '24px', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                <h1 style={{ fontSize: '24px', marginBottom: '8px' }}>Civic Values Map</h1>
                <p style={{ color: '#666', marginBottom: '32px' }}>Select a group to view their value profile.</p>

                {selectedGroup ? (
                    <div style={{ width: '100%', maxWidth: '600px', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                        <div style={{ width: '400px', height: '400px', marginBottom: '24px' }}>
                            <SpiderChart data={selectedGroup.values} color={selectedGroup.color} />
                        </div>
                        <div style={{ textAlign: 'center', maxWidth: '500px' }}>
                            <h3 style={{ fontSize: '20px', color: selectedGroup.color, marginBottom: '8px' }}>{selectedGroup.name}</h3>
                            <p style={{ lineHeight: '1.5' }}>{selectedGroup.description}</p>
                        </div>
                    </div>
                ) : (
                    <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#999', flexDirection: 'column' }}>
                        <span style={{ fontSize: '48px', marginBottom: '16px' }}>🗺️</span>
                        <p>No group selected</p>
                    </div>
                )}
            </div>
        </div>
    );
}
