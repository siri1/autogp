'use client';

interface AvatarInitialsProps {
  name: string;
  photoUrl?: string | null;
  userId?: number;
  size?: 'sm' | 'md' | 'lg';
}

const colorPalette = [
  'bg-blue-500',
  'bg-purple-500',
  'bg-green-500',
  'bg-amber-500',
  'bg-pink-500',
  'bg-cyan-500'
];

function getColorFromUserId(userId?: number): string {
  if (!userId) return colorPalette[0];
  return colorPalette[userId % colorPalette.length];
}

function getInitials(name: string): string {
  return name
    .split(' ')
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() || '')
    .join('')
    .slice(0, 2);
}

function getSizeClasses(size: 'sm' | 'md' | 'lg'): string {
  switch (size) {
    case 'sm':
      return 'w-8 h-8 text-xs';
    case 'md':
      return 'w-16 h-16 text-lg';
    case 'lg':
      return 'w-24 h-24 text-2xl';
    default:
      return 'w-16 h-16 text-lg';
  }
}

export default function AvatarInitials({
  name,
  photoUrl,
  userId,
  size = 'md'
}: AvatarInitialsProps) {
  const initials = getInitials(name);
  const bgColor = getColorFromUserId(userId);
  const sizeClasses = getSizeClasses(size);

  if (photoUrl) {
    return (
      <div className={`${sizeClasses} rounded-full overflow-hidden bg-gray-200`}>
        <img
          src={photoUrl}
          alt={name}
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      className={`${sizeClasses} ${bgColor} rounded-full flex items-center justify-center text-white font-semibold`}
    >
      {initials}
    </div>
  );
}
