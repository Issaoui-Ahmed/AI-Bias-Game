'use client';

import React from 'react';
import Image from 'next/image';
import { playRetroSound } from '@/app/lib/sound';

interface DesktopIconProps {
  icon: string;
  label: string;
  style?: React.CSSProperties;
  selected?: boolean;
  onSelect: () => void;
  onDoubleClick: () => void;
}

export default function DesktopIcon({
  icon,
  label,
  style,
  selected = false,
  onSelect,
  onDoubleClick,
}: DesktopIconProps) {
  const isImageIcon = icon.startsWith('/');

  return (
    <button
      type="button"
      className={`desktop-icon ${selected ? 'selected' : ''}`}
      style={style}
      onClick={(e) => {
        e.stopPropagation();
        playRetroSound('ui_click');
        onSelect();
      }}
      onDoubleClick={(e) => {
        e.stopPropagation();
        onDoubleClick();
      }}
      onFocus={onSelect}
      title={label}
    >
      <span className="icon-frame" aria-hidden="true">
        <span className="icon-image">
          {isImageIcon ? (
            <Image
              src={icon}
              alt=""
              width={32}
              height={32}
              draggable={false}
              style={{ objectFit: 'contain', display: 'block' }}
            />
          ) : (
            icon
          )}
        </span>
      </span>
      <span className="icon-label">{label}</span>
    </button>
  );
}
