import { useQuery, useMutation } from '@tanstack/react-query';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { useToast } from '@/components/ui/use-toast';
import { Save, HardDrive } from 'lucide-react';
import { api } from '@/lib/api';
import { useState, useEffect } from 'react';

const SettingsPage = () => {
  const { toast } = useToast();
  const [settings, setSettings] = useState({
    max_photo_size: 10485760,
    max_video_size: 104857600,
    auto_sync_enabled: false,
    auto_sync_interval: 3600000,
  });

  const { data: savedSettings, isLoading } = useQuery({
    queryKey: ['settings'],
    queryFn: api.getSettings,
  });

  useEffect(() => {
    if (savedSettings) {
      setSettings(savedSettings);
    }
  }, [savedSettings]);

  const updateSettingsMutation = useMutation({
    mutationFn: api.updateSettings,
    onSuccess: () => {
      toast({
        title: "Settings saved",
        description: "Your settings have been updated successfully.",
      });
    },
    onError: (error) => {
      toast({
        title: "Failed to save settings",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleSave = () => {
    const settingsToSave = {
      max_photo_size: parseInt(settings.max_photo_size),
      max_video_size: parseInt(settings.max_video_size),
      auto_sync_enabled: settings.auto_sync_enabled,
      auto_sync_interval: parseInt(settings.auto_sync_interval),
    };
    updateSettingsMutation.mutate(settingsToSave);
  };

  const formatBytes = (bytes) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const bytesToMB = (bytes) => {
    return (bytes / (1024 * 1024)).toFixed(2);
  };

  const mbToBytes = (mb) => {
    return Math.round(mb * 1024 * 1024);
  };

  const minutesToMs = (minutes) => {
    return minutes * 60 * 1000;
  };

  const msToMinutes = (ms) => {
    return ms / 60000;
  };

  if (isLoading) return <div>Loading settings...</div>;

  return (
    <div className="space-y-6 max-w-2xl">
      <Card>
        <CardHeader>
          <CardTitle>File Size Limits</CardTitle>
          <CardDescription>
            Set maximum file sizes for photos and videos to be synced
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="max-photo-size">Maximum Photo Size (MB)</Label>
            <div className="flex items-center gap-2">
              <Input
                id="max-photo-size"
                type="number"
                min="1"
                max="1000"
                value={bytesToMB(settings.max_photo_size)}
                onChange={(e) => setSettings({
                  ...settings,
                  max_photo_size: mbToBytes(parseFloat(e.target.value) || 0)
                })}
              />
              <span className="text-sm text-muted-foreground">
                {formatBytes(settings.max_photo_size)}
              </span>
            </div>
          </div>
          
          <div className="space-y-2">
            <Label htmlFor="max-video-size">Maximum Video Size (MB)</Label>
            <div className="flex items-center gap-2">
              <Input
                id="max-video-size"
                type="number"
                min="1"
                max="10000"
                value={bytesToMB(settings.max_video_size)}
                onChange={(e) => setSettings({
                  ...settings,
                  max_video_size: mbToBytes(parseFloat(e.target.value) || 0)
                })}
              />
              <span className="text-sm text-muted-foreground">
                {formatBytes(settings.max_video_size)}
              </span>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Auto Sync</CardTitle>
          <CardDescription>
            Configure automatic synchronization with Google Photos
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label htmlFor="auto-sync">Enable Auto Sync</Label>
              <p className="text-sm text-muted-foreground">
                Automatically scan and upload new photos
              </p>
            </div>
            <Switch
              id="auto-sync"
              checked={settings.auto_sync_enabled}
              onCheckedChange={(checked) => setSettings({
                ...settings,
                auto_sync_enabled: checked
              })}
            />
          </div>
          
          {settings.auto_sync_enabled && (
            <div className="space-y-2">
              <Label htmlFor="sync-interval">Sync Interval (minutes)</Label>
              <Input
                id="sync-interval"
                type="number"
                min="5"
                max="1440"
                value={msToMinutes(settings.auto_sync_interval)}
                onChange={(e) => setSettings({
                  ...settings,
                  auto_sync_interval: minutesToMs(parseInt(e.target.value) || 60)
                })}
              />
              <p className="text-sm text-muted-foreground">
                Photos will be synced every {msToMinutes(settings.auto_sync_interval)} minutes
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Storage Information</CardTitle>
          <CardDescription>
            View storage usage and limits
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-2 text-muted-foreground">
            <HardDrive className="h-4 w-4" />
            <span className="text-sm">
              Storage information will be displayed here after the first sync
            </span>
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button
          onClick={handleSave}
          disabled={updateSettingsMutation.isLoading}
        >
          <Save className="mr-2 h-4 w-4" />
          Save Settings
        </Button>
      </div>
    </div>
  );
};

export default SettingsPage;