import { useEffect, useState } from 'react';
import { userApi } from '@/services/userApi';
import { initials } from '@/utils/format';

const SIZES = {
  sm: 'h-8 w-8 text-[11px]',
  md: 'h-9 w-9 text-xs',
  lg: 'h-20 w-20 text-2xl',
};

/**
 * The authenticated user's avatar. Shows the uploaded photo when one exists
 * and falls back to initials when there is none (or the image cannot load).
 * One implementation is shared by every role header/dropdown.
 */
export default function UserAvatar({ user, size = 'md', shape = 'circle', className = '', alt }) {
  const [imageUrl, setImageUrl] = useState('');
  const hasAvatar = Boolean(user?.hasAvatar);
  const version = user?.avatarUpdatedAt ?? '';
  const dimensions = SIZES[size] ?? SIZES.md;
  const rounding = shape === 'square' ? 'rounded-lg' : 'rounded-full';
  const fallback = initials(user?.fullName) || 'IU';

  useEffect(() => {
    if (!hasAvatar) return undefined;

    let cancelled = false;
    let objectUrl = '';
    userApi
      .fetchAvatarBlob(version)
      .then((blob) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        setImageUrl(objectUrl);
      })
      .catch(() => {
        if (!cancelled) setImageUrl('');
      });

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [hasAvatar, version]);

  if (hasAvatar && imageUrl) {
    return (
      <img
        src={imageUrl}
        alt={alt ?? `${user?.fullName ?? 'User'} profile photo`}
        onError={() => setImageUrl('')}
        className={`${dimensions} ${rounding} shrink-0 object-cover ring-1 ring-[#0b533b]/15 ${className}`}
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className={`${dimensions} ${rounding} flex shrink-0 items-center justify-center bg-inu-700 font-bold text-white ${className}`}
    >
      {fallback}
    </span>
  );
}
