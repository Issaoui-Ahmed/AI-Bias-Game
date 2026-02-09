'use client';

import React from 'react';

interface DesktopIconProps {
  icon: string;
  label: string;
  selected?: boolean;
  onSelect: () => void;
  onDoubleClick: () => void;
}

export default function DesktopIcon({
  icon,
  label,
  selected = false,
  onSelect,
  onDoubleClick,
}: DesktopIconProps) {
  return (
    <div
      className={`desktop-icon ${selected ? 'selected' : ''}`}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
      onDoubleClick={onDoubleClick}
    >
      <div className="icon-image" style={{ fontSize: '32px', lineHeight: '32px' }}>
        {icon}
      </div>
      <span className="icon-label">{label}</span>
    </div>
  );
}
