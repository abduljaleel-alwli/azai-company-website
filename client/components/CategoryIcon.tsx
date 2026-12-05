import React from 'react';
import { Package } from 'lucide-react';
import { cn } from '@client/lib/utils';

interface CategoryIconProps {
  iconString?: string | null;
  className?: string;
  fallbackClassName?: string;
}

export const CategoryIcon: React.FC<CategoryIconProps> = ({ iconString, className, fallbackClassName }) => {
  if (!iconString) {
    return <Package className={cn(className, fallbackClassName)} />;
  }

  // If it's a URL (http, https) or an absolute path (/images/...) - assume it's an image
  if (iconString.startsWith('http') || iconString.startsWith('/')) {
    return (
      <img 
        src={iconString} 
        alt="Category Icon" 
        className={cn("object-contain", className)} 
        onError={(e) => {
          // If image fails to load, fallback to an icon temporarily
          e.currentTarget.style.display = 'none';
        }}
      />
    );
  }

  // Ensure FontAwesome prefix if it's missing (helps admin interface and shop displays)
  let finalClass = iconString;
  if (!iconString.includes('fa-') && !iconString.includes('fas')) {
     finalClass = `fa-solid fa-${iconString}`;
  } else if (iconString.startsWith('fa-') && !iconString.includes('fa-solid') && !iconString.includes('fa-regular') && !iconString.includes('fab') && !iconString.includes('fas')) {
    // If they typed "fa-bolt" without "fa-solid"
     finalClass = `fa-solid ${iconString}`;
  }

  return <i className={cn(finalClass, className)}></i>;
};
