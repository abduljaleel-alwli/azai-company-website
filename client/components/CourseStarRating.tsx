import React from 'react';
import { Star } from 'lucide-react';

interface CourseStarRatingProps {
  rating?: number;
  reviewsCount?: number;
  showCount?: boolean;
  singleStar?: boolean;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}

export const CourseStarRating: React.FC<CourseStarRatingProps> = ({
  rating = 0,
  reviewsCount = 0,
  showCount = true,
  singleStar = false,
  className = '',
  size = 'sm',
}) => {
  const stars = [1, 2, 3, 4, 5];
  const starSize = size === 'lg' ? 'w-5 h-5' : size === 'md' ? 'w-4 h-4' : 'w-3.5 h-3.5';

  return (
    <div 
      className={`inline-flex items-center gap-1.5 ${className}`}
      title={reviewsCount > 0 ? `تقييم الدورة: ${rating.toFixed(1)} من 5 بناءً على ${reviewsCount} تقييم` : `تقييم الدورة: ${rating > 0 ? rating.toFixed(1) : 'جديد'}`}
    >
      <div className="flex items-center gap-0.5" dir="ltr">
        {singleStar ? (
          <Star className={`${starSize} fill-amber-400 text-amber-500 transition-colors`} />
        ) : (
          stars.map((starIndex) => {
            const isFilled = rating >= starIndex;
            const isHalf = !isFilled && rating >= starIndex - 0.5;

            return (
              <Star
                key={starIndex}
                className={`${starSize} transition-colors ${
                  isFilled
                    ? 'fill-amber-400 text-amber-500'
                    : isHalf
                    ? 'fill-amber-300 text-amber-400'
                    : 'fill-stone-200 text-stone-300'
                }`}
              />
            );
          })
        )}
      </div>

      <span className="text-xs font-bold text-[#3E2723] font-mono leading-none">
        {rating > 0 ? rating.toFixed(1) : 'جديد'}
      </span>

      {showCount && reviewsCount > 0 && (
        <span className="text-[11px] text-[#8D6E63] font-normal leading-none">
          ({reviewsCount})
        </span>
      )}
    </div>
  );
};
