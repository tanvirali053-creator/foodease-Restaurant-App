import { useState } from 'react';
import { Coffee, Flame, UtensilsCrossed } from 'lucide-react';

interface DishVisualProps {
  imageUrl?: string;
  name: string;
  category: string;
  className?: string;
}

export function DishVisual({ imageUrl, name, category, className = 'h-48 w-full' }: DishVisualProps) {
  const [imgFailed, setImgFailed] = useState(false);

  if (imageUrl && !imgFailed) {
    return (
      <div className={`relative overflow-hidden bg-[#ECE6D8] ${className}`}>
        <img
          src={imageUrl}
          alt={name}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
        />
      </div>
    );
  }

  const isDrink = category === 'Drinks';
  const isWok = category === 'Chinese Food';

  return (
    <div
      className={`relative flex flex-col items-center justify-center overflow-hidden bg-[#174C3C] text-[#F7F3E9] ${className}`}
      aria-label={name}
    >
      <svg
        viewBox="0 0 240 160"
        className="h-full w-full opacity-90"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <rect width="240" height="160" fill="#174C3C" />
        <circle cx="120" cy="80" r="56" stroke="#D6A85F" strokeOpacity="0.35" strokeWidth="1.5" />
        <circle cx="120" cy="80" r="44" fill="#F7F3E9" fillOpacity="0.07" stroke="#F7F3E9" strokeOpacity="0.2" />
        <path
          d="M52 128C76 112 164 112 188 128"
          stroke="#D6A85F"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center px-4 text-center">
        <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-full border border-[#D6A85F]/40 bg-[#10372B] text-[#D6A85F]">
          {isDrink ? (
            <Coffee className="h-5 w-5" />
          ) : isWok ? (
            <Flame className="h-5 w-5" />
          ) : (
            <UtensilsCrossed className="h-5 w-5" />
          )}
        </div>
        <span className="font-display text-sm font-medium tracking-tight text-[#F7F3E9] line-clamp-1">
          {name}
        </span>
        <span className="mt-0.5 text-[11px] text-[#D6A85F]">{category}</span>
      </div>
    </div>
  );
}
