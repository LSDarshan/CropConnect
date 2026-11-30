interface CropIllustrationProps {
  cropName: string;
  imageUrl?: string | null;
  className?: string;
}

function pickPalette(cropName: string): { bg: string; accent: string; stem: string } {
  const lower = cropName.toLowerCase();
  if (lower.includes('tomato') || lower.includes('ಟೊಮೇಟೊ') || lower.includes('टमाटर')) {
    return { bg: '#FEF2F2', accent: '#DC2626', stem: '#15803D' };
  }
  if (lower.includes('onion') || lower.includes('ಈರುಳ್ಳಿ') || lower.includes('प्याज')) {
    return { bg: '#FAF5FF', accent: '#9333EA', stem: '#16A34A' };
  }
  if (lower.includes('potato') || lower.includes('ಆಲೂ') || lower.includes('आलू')) {
    return { bg: '#FEFCE8', accent: '#B45309', stem: '#15803D' };
  }
  if (lower.includes('ragi') || lower.includes('ರಾಗಿ') || lower.includes('रागी')) {
    return { bg: '#FFF7ED', accent: '#9A3412', stem: '#166534' };
  }
  if (lower.includes('cotton') || lower.includes('ಹತ್ತಿ') || lower.includes('कपास')) {
    return { bg: '#F8FAFC', accent: '#475569', stem: '#15803D' };
  }
  if (lower.includes('sunflower') || lower.includes('mustard') || lower.includes('maize')) {
    return { bg: '#FEFCE8', accent: '#CA8A04', stem: '#15803D' };
  }
  return { bg: '#F0FDF4', accent: '#15803D', stem: '#14532D' };
}

export function CropIllustration({ cropName, imageUrl, className = '' }: CropIllustrationProps) {
  if (imageUrl) {
    return (
      <img
        src={imageUrl}
        alt={cropName}
        referrerPolicy="no-referrer"
        className={`h-full w-full object-cover ${className}`}
      />
    );
  }

  const palette = pickPalette(cropName);

  return (
    <div
      style={{ backgroundColor: palette.bg }}
      className={`flex h-full w-full items-center justify-center ${className}`}
      aria-hidden="true"
    >
      <svg viewBox="0 0 120 90" className="h-20 w-28" fill="none">
        <ellipse cx="60" cy="76" rx="34" ry="6" fill={palette.stem} fillOpacity="0.12" />
        <path
          d="M60 72V34"
          stroke={palette.stem}
          strokeWidth="3.5"
          strokeLinecap="round"
        />
        <path
          d="M60 56C46 56 38 46 38 35C49 35 58 43 60 56Z"
          fill={palette.stem}
          fillOpacity="0.82"
        />
        <path
          d="M60 48C74 48 82 38 82 27C71 27 62 35 60 48Z"
          fill={palette.stem}
        />
        <circle cx="60" cy="28" r="13" fill={palette.accent} fillOpacity="0.9" />
        <circle cx="56" cy="24" r="3" fill="#FFFFFF" fillOpacity="0.45" />
      </svg>
    </div>
  );
}
