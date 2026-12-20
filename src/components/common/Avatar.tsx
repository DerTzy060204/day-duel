import { useState } from 'react';
import { colorFor, initialsOf } from '../../lib/demoData';

interface AvatarProps {
  name: string;
  src?: string | null;
  size?: number;
  className?: string;
}

/** Profile photo with a coloured-initials fallback (guests, blocked images, missing avatars). */
export function Avatar({ name, src, size = 32, className = '' }: AvatarProps) {
  const [failed, setFailed] = useState(false);
  const style = { width: size, height: size, fontSize: Math.max(10, size * 0.38) };

  if (src && !failed) {
    return (
      <img
        src={src}
        alt=""
        aria-hidden
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        style={style}
        className={`shrink-0 rounded-full object-cover ${className}`}
      />
    );
  }
  return (
    <span
      aria-hidden
      style={{ ...style, backgroundColor: colorFor(name) }}
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-bold text-white ${className}`}
    >
      {initialsOf(name)}
    </span>
  );
}
