import { useInView } from 'react-intersection-observer';
import { Checkbox } from '@/components/ui/checkbox';
import { Image, Video, MapPin } from 'lucide-react';
import { cn } from '@/lib/utils';

const PhotoCard = ({ photo, isSelected, onSelect, formatBytes }) => {
  const { ref, inView } = useInView({
    triggerOnce: true,
    threshold: 0.1,
  });

  return (
    <div
      ref={ref}
      className={cn(
        "relative group rounded-lg overflow-hidden border-2 transition-all cursor-pointer",
        isSelected ? "border-primary ring-2 ring-primary ring-offset-2" : "border-transparent hover:border-muted-foreground/50"
      )}
      onClick={() => onSelect(photo.id)}
    >
      {inView && (
        <>
          <div className="aspect-square bg-muted">
            <img
              src={photo.thumbnailUrl}
              alt={photo.fileName}
              className="w-full h-full object-cover"
              loading="lazy"
            />
          </div>
          
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity">
            <div className="absolute bottom-0 left-0 right-0 p-3 text-white">
              <p className="text-sm font-medium truncate">{photo.fileName}</p>
              <div className="flex items-center gap-2 text-xs">
                {photo.type === 'VIDEO' ? <Video className="h-3 w-3" /> : <Image className="h-3 w-3" />}
                <span>{formatBytes(photo.fileSize)}</span>
                {photo.location && (
                  <>
                    <MapPin className="h-3 w-3" />
                    <span className="truncate">{photo.location}</span>
                  </>
                )}
              </div>
            </div>
          </div>
          
          <div className="absolute top-2 left-2">
            <Checkbox
              checked={isSelected}
              onCheckedChange={() => onSelect(photo.id)}
              onClick={(e) => e.stopPropagation()}
              className="bg-white/90 border-gray-600"
            />
          </div>
          
          {photo.type === 'VIDEO' && (
            <div className="absolute top-2 right-2">
              <Video className="h-5 w-5 text-white drop-shadow-md" />
            </div>
          )}
        </>
      )}
    </div>
  );
};

const PhotoGrid = ({ photos, selectedPhotos, onPhotoSelect, formatBytes }) => {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
      {photos.map((photo) => (
        <PhotoCard
          key={photo.id}
          photo={photo}
          isSelected={selectedPhotos.has(photo.id)}
          onSelect={onPhotoSelect}
          formatBytes={formatBytes}
        />
      ))}
    </div>
  );
};

export default PhotoGrid;