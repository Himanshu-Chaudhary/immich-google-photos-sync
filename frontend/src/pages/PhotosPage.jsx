import { useState, useEffect } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Progress } from '@/components/ui/progress';
import { useToast } from '@/components/ui/use-toast';
import { RefreshCw, Upload, CheckCircle2, Image, Video } from 'lucide-react';
import { api } from '@/lib/api';
import PhotoGrid from '@/components/PhotoGrid';
import AuthStatus from '@/components/AuthStatus';

const PhotosPage = () => {
  const [selectedPhotos, setSelectedPhotos] = useState(new Set());
  const { toast } = useToast();

  const { data: authStatus } = useQuery({
    queryKey: ['authStatus'],
    queryFn: api.getAuthStatus,
  });

  const { 
    data: scanData, 
    isLoading: isScanning, 
    refetch: rescan 
  } = useQuery({
    queryKey: ['photos', 'scan'],
    queryFn: api.scanPhotos,
    enabled: authStatus?.authenticated,
  });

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
    if (selectedPhotos.size === scanData?.photos.length) {
      setSelectedPhotos(new Set());
    } else {
      setSelectedPhotos(new Set(scanData?.photos.map(p => p.id)));
    }
  };

  const handlePhotoSelect = (photoId) => {
    const newSelection = new Set(selectedPhotos);
    if (newSelection.has(photoId)) {
      newSelection.delete(photoId);
    } else {
      newSelection.add(photoId);
    }
    setSelectedPhotos(newSelection);
  };

  const handleUpload = () => {
    const photosToUpload = scanData?.photos.filter(p => selectedPhotos.has(p.id));
    createJobMutation.mutate({ photos: photosToUpload });
  };

  const formatBytes = (bytes) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  if (!authStatus?.authenticated) {
    return <AuthStatus />;
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Photo Scanner</CardTitle>
              <CardDescription>
                Scan your Immich library for photos not yet uploaded to Google Photos
              </CardDescription>
            </div>
            <Button 
              onClick={() => rescan()} 
              disabled={isScanning}
              variant="outline"
            >
              <RefreshCw className={`mr-2 h-4 w-4 ${isScanning ? 'animate-spin' : ''}`} />
              Rescan
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {isScanning ? (
            <div className="space-y-4">
              <Progress value={30} className="w-full" />
              <p className="text-sm text-muted-foreground text-center">
                Scanning your Immich library...
              </p>
            </div>
          ) : scanData ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="space-y-1">
                  <p className="text-lg font-medium">
                    {scanData.total} photos ready to upload
                  </p>
                  <p className="text-sm text-muted-foreground">
                    Max sizes: Photos {formatBytes(scanData.settings.maxPhotoSize)}, 
                    Videos {formatBytes(scanData.settings.maxVideoSize)}
                  </p>
                </div>
                <div className="flex items-center gap-4">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleSelectAll}
                  >
                    {selectedPhotos.size === scanData?.photos.length ? 'Deselect All' : 'Select All'}
                  </Button>
                  <Button
                    onClick={handleUpload}
                    disabled={selectedPhotos.size === 0 || createJobMutation.isLoading}
                  >
                    <Upload className="mr-2 h-4 w-4" />
                    Upload {selectedPhotos.size} Photos
                  </Button>
                </div>
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>

      {scanData?.photos && (
        <PhotoGrid
          photos={scanData.photos}
          selectedPhotos={selectedPhotos}
          onPhotoSelect={handlePhotoSelect}
          formatBytes={formatBytes}
        />
      )}
    </div>
  );
};

export default PhotosPage;