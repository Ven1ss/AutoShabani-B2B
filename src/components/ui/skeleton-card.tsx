import { Skeleton } from "@/components/ui/skeleton";
import { Card } from "@/components/ui/card";

export function ProductCardSkeleton() {
  return (
    <Card className="shadow-card overflow-hidden animate-pulse">
      <div className="flex flex-row items-stretch">
        {/* Image skeleton */}
        <div className="w-24 h-24 sm:w-32 sm:h-32 flex-shrink-0 bg-muted" />

        {/* Content skeleton */}
        <div className="flex-1 p-3 sm:p-4 min-w-0">
          <Skeleton className="h-4 w-3/4 mb-2" />
          <Skeleton className="h-3 w-1/2 mb-2" />
          <Skeleton className="h-3 w-1/3 mb-2" />
          <Skeleton className="h-5 w-16 rounded-full" />
        </div>

        {/* Price & actions skeleton */}
        <div className="flex flex-col items-center justify-center p-3 sm:p-4 border-l bg-muted/30 min-w-[100px] sm:min-w-[120px]">
          <Skeleton className="h-6 w-16 mb-2" />
          <Skeleton className="h-3 w-12 mb-3" />
          <div className="flex items-center gap-1 mb-2">
            <Skeleton className="h-7 w-7 rounded" />
            <Skeleton className="h-7 w-10 rounded" />
            <Skeleton className="h-7 w-7 rounded" />
          </div>
          <Skeleton className="h-8 w-full rounded" />
        </div>
      </div>
    </Card>
  );
}

export function ProductGridSkeleton() {
  return (
    <Card className="h-full flex flex-col shadow-card overflow-hidden animate-pulse">
      {/* Image skeleton */}
      <div className="aspect-square shrink-0 bg-muted" />
      
      {/* Content skeleton */}
      <div className="p-3 flex flex-1 flex-col">
        <Skeleton className="h-4 w-3/4 mb-2 min-h-[2.75rem]" />
        <Skeleton className="h-3 w-1/2 mb-2" />
        <Skeleton className="h-3 w-1/3 mb-2" />
        <Skeleton className="h-3 w-2/5 mb-2" />
        <div className="mt-auto pt-2">
          <Skeleton className="h-5 w-16 rounded-full mb-2" />
          <Skeleton className="h-6 w-20 mb-2" />
          <div className="flex items-center gap-1 mb-2">
            <Skeleton className="h-7 w-7 rounded" />
            <Skeleton className="h-7 w-10 rounded" />
            <Skeleton className="h-7 w-7 rounded" />
          </div>
          <Skeleton className="h-8 w-full rounded" />
        </div>
      </div>
    </Card>
  );
}

export function ProductSkeletonList({ count = 6 }: { count?: number }) {
  return (
    <div className="space-y-3">
      {Array.from({ length: count }).map((_, i) => (
        <ProductCardSkeleton key={i} />
      ))}
    </div>
  );
}

export function ProductSkeletonGrid({ count = 6 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 items-stretch">
      {Array.from({ length: count }).map((_, i) => (
        <ProductGridSkeleton key={i} />
      ))}
    </div>
  );
}
