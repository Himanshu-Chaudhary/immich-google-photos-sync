import { useState, useEffect, useCallback, useRef } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { useToast } from '@/components/ui/use-toast';
import { RefreshCw, Upload, Image, Video, HardDrive, Filter, CheckSquare, Square, Loader2, FileImage, FileVideo } from 'lucide-react';
import { api } from '@/lib/api';
import { useInView } from 'react-intersection-observer';
import { cn } from '@/lib/utils';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';

const PhotosPage = () => {
  const [selectedPhotos, setSelectedPhotos] = useState(new Set());
  const [scanProgress, setScanProgress] = useState(null);
  const [photos, setPhotos] = useState([]);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [filterType, setFilterType] = useState('all'); // all, photos, videos
  const [sizeFilter, setSizeFilter] = useState('all'); // all, small, medium, large
  const [lastSelectedIndex, setLastSelectedIndex] = useState(null);
  const { toast } = useToast();
  const { ref: loadMoreRef, inView } = useInView();
  const eventSourceRef = useRef(null);

  const { data: authStatus } = useQuery({
    queryKey: ['authStatus'],
    queryFn: api.getAuthStatus,
  });

  const { 
    data: scanData, 
    isLoading: isScanning, 
    refetch: rescan,
    isRefetching 
  } = useQuery({
    queryKey: ['photos', 'scan'],
    queryFn: api.scanPhotos,
    enabled: false,
    onSuccess: (data) => {
      setPhotos(data.photos || []);
      setHasMore(data.hasMore || false);
    }
  });

  // Setup SSE for scan progress
  const startScanWithProgress = useCallback(() => {
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
    }

    setScanProgress({ status: 'connecting', message: 'Connecting to server...' });
    
    eventSourceRef.current = new EventSource('/api/photos/scan-progress');
    
    eventSourceRef.current.onmessage = (event) => {
      const data = JSON.parse(event.data);
      setScanProgress(data);
    };

    eventSourceRef.current.onerror = () => {
      eventSourceRef.current?.close();
      setScanProgress(null);
    };

    // Start the actual scan
    rescan();
  }, [rescan]);

  // Cleanup SSE on unmount
  useEffect(() => {
    return () => {
      eventSourceRef.current?.close();
    };
  }, []);

  // Load more photos on scroll
  useEffect(() => {
    if (inView && hasMore && !loadingMore && photos.length > 0) {
      loadMorePhotos();
    }
  }, [inView, hasMore, loadingMore]);

  const loadMorePhotos = async () => {
    setLoadingMore(true);
    try {
      const response = await api.loadMorePhotos(photos.length);
      setPhotos(prev => [...prev, ...response.photos]);
      setHasMore(response.hasMore);
    } catch (error) {
      toast({
        title: "Failed to load more photos",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setLoadingMore(false);
    }
  };

  const createJobMutation = useMutation({
    mutationFn: api.createJob,
    onSuccess: (data) => {
      toast({
        title: "Upload job created",
        description: `Job ${data.id} created with ${data.photosCount} photos`,
      });
      setSelectedPhotos(new Set());
      rescan();
    },
    onError: (error) => {
      toast({
        title: "Failed to create job",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleSelectAll = () => {
    if (selectedPhotos.size === photos.length) {
      setSelectedPhotos(new Set());
    } else {
      setSelectedPhotos(new Set(photos.map(p => p.id)));
    }
  };

  const handlePhotoSelect = (photoId, event) => {
    const photoIndex = filteredPhotos.findIndex(p => p.id === photoId);
    
    if (event?.shiftKey && lastSelectedIndex !== null) {
      // Shift+click for range selection
      const start = Math.min(lastSelectedIndex, photoIndex);
      const end = Math.max(lastSelectedIndex, photoIndex);
      const newSelection = new Set(selectedPhotos);
      
      for (let i = start; i <= end; i++) {
        newSelection.add(filteredPhotos[i].id);
      }
      setSelectedPhotos(newSelection);
    } else {
      // Normal click
      const newSelection = new Set(selectedPhotos);
      if (newSelection.has(photoId)) {
        newSelection.delete(photoId);
      } else {
        newSelection.add(photoId);
      }
      setSelectedPhotos(newSelection);
      setLastSelectedIndex(photoIndex);
    }
  };

  const handleUpload = () => {
    const photosToUpload = photos.filter(p => selectedPhotos.has(p.id));
    createJobMutation.mutate({ photos: photosToUpload });
  };

  const formatBytes = (bytes) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const formatNumber = (num) => {
    return new Intl.NumberFormat().format(num);
  };

  const isLoading = isScanning || isRefetching;

  // Filter photos based on type and size
  const filteredPhotos = photos.filter(photo => {
    // Type filter
    if (filterType === 'photos' && photo.type !== 'IMAGE') return false;
    if (filterType === 'videos' && photo.type !== 'VIDEO') return false;
    
    // Size filter
    const size = photo.fileSize;
    if (sizeFilter === 'small' && size > 5 * 1024 * 1024) return false; // < 5MB
    if (sizeFilter === 'medium' && (size <= 5 * 1024 * 1024 || size > 20 * 1024 * 1024)) return false; // 5-20MB
    if (sizeFilter === 'large' && size <= 20 * 1024 * 1024) return false; // > 20MB
    
    return true;
  });

  const handleSelectAllFiltered = () => {
    if (selectedPhotos.size === filteredPhotos.length) {
      setSelectedPhotos(new Set());
    } else {
      setSelectedPhotos(new Set(filteredPhotos.map(p => p.id)));
    }
  };

  const handleSelectByType = (type) => {
    const typePhotos = photos.filter(p => type === 'all' || p.type === type);
    setSelectedPhotos(new Set(typePhotos.map(p => p.id)));
  };

  return (
    <div className="space-y-6">
      {/* Statistics Dashboard */}
      {scanData?.statistics && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Total Immich Assets</p>
                  <p className="text-2xl font-bold">{formatNumber(scanData.statistics.totalImmichAssets)}</p>
                </div>
                <HardDrive className="h-8 w-8 text-muted-foreground" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Already Uploaded</p>
                  <p className="text-2xl font-bold">{formatNumber(scanData.statistics.uploadedCount)}</p>
                </div>
                <CheckSquare className="h-8 w-8 text-green-600" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">New Photos/Videos</p>
                  <p className="text-2xl font-bold text-blue-600">
                    {formatNumber(scanData.statistics.newPhotosCount + scanData.statistics.newVideosCount)}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    {scanData.statistics.newPhotosCount} photos, {scanData.statistics.newVideosCount} videos
                  </p>
                </div>
                <div className="flex gap-1">
                  <Image className="h-6 w-6 text-blue-600" />
                  <Video className="h-6 w-6 text-purple-600" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Total Size</p>
                  <p className="text-2xl font-bold">{formatBytes(scanData.statistics.newTotalSize)}</p>
                  {scanData.statistics.filteredBySize > 0 && (
                    <p className="text-xs text-orange-600 mt-1">
                      {scanData.statistics.filteredBySize} filtered by size
                    </p>
                  )}
                </div>
                <Filter className="h-8 w-8 text-muted-foreground" />
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Scan Controls */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Photo Scanner</CardTitle>
              <CardDescription>
                Scan your Immich library for new photos to sync with Google Photos
              </CardDescription>
            </div>
            <Button 
              onClick={startScanWithProgress} 
              disabled={isLoading}
              variant={scanData ? "outline" : "default"}
            >
              <RefreshCw className={cn("mr-2 h-4 w-4", isLoading && "animate-spin")} />
              {scanData ? 'Rescan' : 'Start Scan'}
            </Button>
          </div>
        </CardHeader>
        
        {(isLoading || scanProgress) && (
          <CardContent>
            <div className="space-y-4">
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span>{scanProgress?.message || 'Scanning your Immich library...'}</span>
                  {scanProgress?.scanned && (
                    <span className="text-muted-foreground">
                      {scanProgress.scanned} scanned
                    </span>
                  )}
                </div>
                <Progress 
                  value={scanProgress?.status === 'complete' ? 100 : 50} 
                  className="w-full" 
                />
              </div>
              {scanProgress?.found !== undefined && (
                <div className="text-sm text-muted-foreground">
                  Found {scanProgress.found} new photos
                  {scanProgress.filtered > 0 && ` (${scanProgress.filtered} filtered by size)`}
                </div>
              )}
            </div>
          </CardContent>
        )}
      </Card>

      {/* Photo Grid */}
      {photos.length > 0 && (
        <Card>
          <CardHeader>
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>New Photos</CardTitle>
                  <CardDescription>
                    {selectedPhotos.size} of {filteredPhotos.length} selected ({scanData?.total || 0} total)
                  </CardDescription>
                </div>
                <Button
                  onClick={handleUpload}
                  disabled={selectedPhotos.size === 0 || createJobMutation.isLoading || !authStatus?.authenticated}
                >
                  <Upload className="mr-2 h-4 w-4" />
                  Upload {selectedPhotos.size} Items
                </Button>
              </div>
              
              {/* Filter and Selection Controls */}
              <div className="flex flex-wrap items-center gap-4">
                <div className="flex items-center gap-2">
                  <Label>Type:</Label>
                  <Select value={filterType} onValueChange={setFilterType}>
                    <SelectTrigger className="w-32">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All</SelectItem>
                      <SelectItem value="photos">Photos Only</SelectItem>
                      <SelectItem value="videos">Videos Only</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                
                <div className="flex items-center gap-2">
                  <Label>Size:</Label>
                  <Select value={sizeFilter} onValueChange={setSizeFilter}>
                    <SelectTrigger className="w-32">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Sizes</SelectItem>
                      <SelectItem value="small">&lt; 5MB</SelectItem>
                      <SelectItem value="medium">5-20MB</SelectItem>
                      <SelectItem value="large">&gt; 20MB</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                
                <div className="flex items-center gap-2 ml-auto">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleSelectAllFiltered}
                  >
                    {selectedPhotos.size === filteredPhotos.length && filteredPhotos.length > 0 ? (
                      <>
                        <Square className="mr-2 h-4 w-4" />
                        Deselect All
                      </>
                    ) : (
                      <>
                        <CheckSquare className="mr-2 h-4 w-4" />
                        Select All Visible
                      </>
                    )}
                  </Button>
                  
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleSelectByType('IMAGE')}
                  >
                    <FileImage className="mr-2 h-4 w-4" />
                    Select Photos
                  </Button>
                  
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleSelectByType('VIDEO')}
                  >
                    <FileVideo className="mr-2 h-4 w-4" />
                    Select Videos
                  </Button>
                </div>
              </div>
              
              <div className="text-sm text-muted-foreground">
                Showing {filteredPhotos.length} items • Hold Shift and click to select a range
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
              {filteredPhotos.map((photo) => (
                <PhotoCard
                  key={photo.id}
                  photo={photo}
                  isSelected={selectedPhotos.has(photo.id)}
                  onSelect={(event) => handlePhotoSelect(photo.id, event)}
                  formatBytes={formatBytes}
                />
              ))}
            </div>
            
            {/* Load more trigger */}
            {hasMore && (
              <div ref={loadMoreRef} className="flex justify-center mt-8">
                {loadingMore && (
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Loading more photos...
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Empty state */}
      {!isLoading && !scanData && (
        <Card>
          <CardContent className="text-center py-12">
            <HardDrive className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
            <h3 className="text-lg font-semibold mb-2">No Scan Results</h3>
            <p className="text-muted-foreground mb-4">
              Click "Start Scan" to analyze your Immich library
            </p>
            <Button onClick={startScanWithProgress}>
              <RefreshCw className="mr-2 h-4 w-4" />
              Start Scan
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

// Optimized photo card component
const PhotoCard = ({ photo, isSelected, onSelect, formatBytes }) => {
  const [imageLoaded, setImageLoaded] = useState(false);
  const { ref, inView } = useInView({
    triggerOnce: true,
    threshold: 0.1,
  });

  return (
    <div
      ref={ref}
      className={cn(
        "relative group rounded-lg overflow-hidden border-2 transition-all cursor-pointer aspect-square",
        isSelected ? "border-primary ring-2 ring-primary ring-offset-2" : "border-transparent hover:border-muted-foreground/50"
      )}
      onClick={(e) => {
        e.preventDefault();
        onSelect(e);
      }}
    >
      {inView && (
        <>
          <div className="absolute inset-0 bg-muted">
            {!imageLoaded && (
              <div className="flex items-center justify-center h-full">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            )}
            <img
              src={photo.thumbnailUrl}
              alt={photo.fileName}
              className={cn(
                "w-full h-full object-cover transition-opacity",
                imageLoaded ? "opacity-100" : "opacity-0"
              )}
              loading="lazy"
              onLoad={() => setImageLoaded(true)}
            />
          </div>
          
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent">
            <div className="absolute bottom-0 left-0 right-0 p-2 text-white">
              <p className="text-xs font-medium truncate">{photo.fileName}</p>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1 text-xs">
                  {photo.type === 'VIDEO' ? <Video className="h-3 w-3" /> : <Image className="h-3 w-3" />}
                </div>
                <span className="text-xs font-semibold bg-black/50 px-1.5 py-0.5 rounded">
                  {formatBytes(photo.fileSize)}
                </span>
              </div>
            </div>
          </div>
          
          <div className="absolute top-2 left-2">
            <div className={cn(
              "w-5 h-5 rounded border-2 bg-white/90 transition-colors",
              isSelected ? "bg-primary border-primary" : "border-gray-600"
            )}>
              {isSelected && (
                <svg className="w-full h-full text-white" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                </svg>
              )}
            </div>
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

export default PhotosPage;