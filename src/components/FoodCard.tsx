import { Heart, Plus, Star } from 'lucide-react';
import { useCart } from '../context/CartContext';
import type { FoodItem } from '../types';
import { DishVisual } from './DishVisual';

interface FoodCardProps {
  food: FoodItem;
  isFavorite: boolean;
  onSelect: (food: FoodItem) => void;
  onToggleFavorite: (foodId: string) => void;
}

export function FoodCard({ food, isFavorite, onSelect, onToggleFavorite }: FoodCardProps) {
  const { addItem } = useCart();

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-[#252525]/10 bg-white transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
      <div className="relative">
        <button
          type="button"
          onClick={() => onSelect(food)}
          className="block w-full text-left focus-visible:outline-none"
          aria-label={`View details for ${food.name}`}
        >
          <DishVisual
            imageUrl={food.imageUrl}
            name={food.name}
            category={food.category}
            className="aspect-[4/3] w-full"
          />
        </button>

        <button
          type="button"
          onClick={() => onToggleFavorite(food.id)}
          aria-label={isFavorite ? `Remove ${food.name} from favorites` : `Save ${food.name} to favorites`}
          className="absolute right-3 top-3 flex h-10 w-10 items-center justify-center rounded-full bg-white/90 text-[#252525] shadow-xs backdrop-blur-xs transition-colors hover:bg-white hover:text-[#174C3C]"
        >
          <Heart className={`h-4 w-4 ${isFavorite ? 'fill-[#174C3C] text-[#174C3C]' : ''}`} />
        </button>
      </div>

      <div className="flex flex-1 flex-col justify-between p-5">
        <div>
          <div className="flex items-center gap-2 text-xs text-[#252525]/60">
            <span className="font-medium text-[#174C3C]">{food.category}</span>
            <span aria-hidden="true">·</span>
            <span>{food.prepTimeMinutes} min</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 tabular-nums">
              <Star className="h-3.5 w-3.5 fill-[#D6A85F] text-[#D6A85F]" />
              {food.ratingAvg.toFixed(1)}
            </span>
          </div>

          <button
            type="button"
            onClick={() => onSelect(food)}
            className="mt-1.5 block text-left font-display text-lg font-semibold leading-snug text-[#252525] transition-colors group-hover:text-[#174C3C]"
          >
            {food.name}
          </button>

          <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-[#252525]/70">
            {food.description}
          </p>
        </div>

        <div className="mt-5 flex items-center justify-between border-t border-[#252525]/8 pt-4">
          <div>
            <span className="font-mono text-base font-semibold tabular-nums text-[#252525]">
              ${food.price.toFixed(2)}
            </span>
            {!food.available && (
              <span className="ml-2 text-xs font-medium text-red-700">Sold out</span>
            )}
          </div>

          <button
            type="button"
            disabled={!food.available}
            onClick={() => addItem(food, 1)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#174C3C] px-3.5 py-2 text-xs font-semibold text-[#F7F3E9] transition-colors hover:bg-[#10372B] disabled:cursor-not-allowed disabled:bg-[#252525]/20 disabled:text-[#252525]/50 whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            {food.available ? 'Add to Bag' : 'Unavailable'}
          </button>
        </div>
      </div>
    </article>
  );
}
