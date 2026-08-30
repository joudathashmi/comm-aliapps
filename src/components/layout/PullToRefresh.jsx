import React from "react";
import { useQueryClient } from "@tanstack/react-query";
import { RefreshCw } from "lucide-react";

export default function PullToRefresh({ children }) {
  const queryClient = useQueryClient();
  const [isPulling, setIsPulling] = React.useState(false);
  const [pullDistance, setPullDistance] = React.useState(0);
  const [isRefreshing, setIsRefreshing] = React.useState(false);
  
  const touchStartY = React.useRef(0);
  const scrollContainer = React.useRef(null);
  
  const maxPullDistance = 80;
  const refreshThreshold = 60;

  const handleTouchStart = (e) => {
    if (scrollContainer.current?.scrollTop === 0) {
      touchStartY.current = e.touches[0].clientY;
    }
  };

  const handleTouchMove = (e) => {
    if (scrollContainer.current?.scrollTop === 0 && !isRefreshing) {
      const touchY = e.touches[0].clientY;
      const distance = touchY - touchStartY.current;
      
      if (distance > 0 && distance < maxPullDistance) {
        setIsPulling(true);
        setPullDistance(distance);
        e.preventDefault();
      }
    }
  };

  const handleTouchEnd = async () => {
    if (isPulling && pullDistance > refreshThreshold) {
      setIsRefreshing(true);
      
      // Invalidate all queries to trigger refresh
      await queryClient.invalidateQueries();
      
      setTimeout(() => {
        setIsRefreshing(false);
        setIsPulling(false);
        setPullDistance(0);
      }, 1000);
    } else {
      setIsPulling(false);
      setPullDistance(0);
    }
  };

  const rotation = Math.min((pullDistance / refreshThreshold) * 360, 360);

  return (
    <div 
      ref={scrollContainer}
      className="flex-1 relative"
      style={{ overflow: 'visible' }}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
    >
      {/* Pull Indicator */}
      {(isPulling || isRefreshing) && (
        <div 
          className="absolute top-0 left-0 right-0 flex items-center justify-center transition-all z-50"
          style={{ 
            height: `${pullDistance}px`,
            opacity: pullDistance / refreshThreshold,
          }}
        >
          <div 
            className={`w-10 h-10 rounded-full flex items-center justify-center ${
              isRefreshing ? 'bg-teal-500' : 'bg-gray-300 dark:bg-gray-600'
            }`}
          >
            <RefreshCw 
              className={`w-5 h-5 text-white ${isRefreshing ? 'animate-spin' : ''}`}
              style={{ transform: `rotate(${rotation}deg)` }}
            />
          </div>
        </div>
      )}
      
      {/* Content */}
      <div style={{ transform: `translateY(${isPulling ? pullDistance : 0}px)`, transition: isPulling ? 'none' : 'transform 0.3s' }}>
        {children}
      </div>
    </div>
  );
}