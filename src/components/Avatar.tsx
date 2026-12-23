import React from 'react';
import { getInitials } from '../utils/formatters';

interface AvatarProps {
  name: string;
  color?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
}

const SIZE_CLASSES: Record<NonNullable<AvatarProps['size']>, string> = {
  xs: 'h-5 w-5 text-[10px]',
  sm: 'h-6 w-6 text-[11px]',
  md: 'h-8 w-8 text-xs',
  lg: 'h-10 w-10 text-sm',
};

export const Avatar: React.FC<AvatarProps> = ({
  name,
  color = '#334155',
  size = 'sm',
}) => {
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-md font-semibold text-white select-none ${SIZE_CLASSES[size]}`}
      style={{ backgroundColor: color }}
      title={name}
      aria-hidden="true"
    >
      {getInitials(name)}
    </span>
  );
};
