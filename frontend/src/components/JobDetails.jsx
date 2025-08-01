import { useQuery } from '@tanstack/react-query';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Card, CardContent } from '@/components/ui/card';
import { CheckCircle2, XCircle, Clock, Loader2 } from 'lucide-react';
import { format } from 'date-fns';
import { api } from '@/lib/api';

const JobDetails = ({ job, onClose }) => {
  const { data: jobDetails, isLoading } = useQuery({
    queryKey: ['job', job.id],
    queryFn: () => api.getJob(job.id),
    refetchInterval: job.status === 'active' ? 2000 : false,
  });

  const { data: jobLogs } = useQuery({
    queryKey: ['job', job.id, 'logs'],
    queryFn: () => api.getJobLogs(job.id),
    refetchInterval: job.status === 'active' ? 5000 : false,
  });

  const calculateProgress = () => {
    if (!jobDetails || jobDetails.photosCount === 0) return 0;
    return Math.round((jobDetails.processedCount / jobDetails.photosCount) * 100);
  };

  const getLogIcon = (log) => {
    if (log.startsWith('✓')) return <CheckCircle2 className="h-4 w-4 text-green-500" />;
    if (log.startsWith('✗')) return <XCircle className="h-4 w-4 text-red-500" />;
    return <Clock className="h-4 w-4 text-gray-500" />;
  };

  return (
    <Dialog open={true} onOpenChange={onClose}>
      <DialogContent className="max-w-3xl max-h-[80vh]">
        <DialogHeader>
          <DialogTitle>Job Details #{job.id}</DialogTitle>
        </DialogHeader>
        
        {isLoading ? (
          <div className="text-center py-8">
            <Loader2 className="h-8 w-8 animate-spin mx-auto" />
          </div>
        ) : jobDetails && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <Card>
                <CardContent className="p-4">
                  <div className="space-y-2">
                    <div className="flex justify-between">
                      <span className="text-sm text-muted-foreground">Status</span>
                      <Badge variant={
                        jobDetails.status === 'completed' ? 'success' :
                        jobDetails.status === 'failed' ? 'destructive' :
                        jobDetails.status === 'active' ? 'default' : 'secondary'
                      }>
                        {jobDetails.status}
                      </Badge>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm text-muted-foreground">Type</span>
                      <span className="text-sm font-medium">{jobDetails.type}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm text-muted-foreground">Total Photos</span>
                      <span className="text-sm font-medium">{jobDetails.photosCount}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm text-muted-foreground">Processed</span>
                      <span className="text-sm font-medium">{jobDetails.processedCount}</span>
                    </div>
                    {jobDetails.errorCount > 0 && (
                      <div className="flex justify-between">
                        <span className="text-sm text-muted-foreground">Errors</span>
                        <span className="text-sm font-medium text-red-500">{jobDetails.errorCount}</span>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
              
              <Card>
                <CardContent className="p-4">
                  <div className="space-y-2">
                    <div className="flex justify-between">
                      <span className="text-sm text-muted-foreground">Created</span>
                      <span className="text-sm">
                        {format(new Date(jobDetails.createdAt), 'PPp')}
                      </span>
                    </div>
                    {jobDetails.startedAt && (
                      <div className="flex justify-between">
                        <span className="text-sm text-muted-foreground">Started</span>
                        <span className="text-sm">
                          {format(new Date(jobDetails.startedAt), 'PPp')}
                        </span>
                      </div>
                    )}
                    {jobDetails.completedAt && (
                      <div className="flex justify-between">
                        <span className="text-sm text-muted-foreground">Completed</span>
                        <span className="text-sm">
                          {format(new Date(jobDetails.completedAt), 'PPp')}
                        </span>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            </div>
            
            {(jobDetails.status === 'active' || jobDetails.processedCount > 0) && (
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span>Progress</span>
                  <span>{calculateProgress()}%</span>
                </div>
                <Progress value={calculateProgress()} />
              </div>
            )}
            
            <div className="space-y-2">
              <h3 className="font-medium">Job Logs</h3>
              <ScrollArea className="h-[300px] w-full rounded-md border p-4">
                {jobLogs?.logs.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No logs available</p>
                ) : (
                  <div className="space-y-2">
                    {jobLogs?.logs.map((log, index) => (
                      <div key={index} className="flex items-start gap-2 text-sm">
                        {getLogIcon(log)}
                        <span className="font-mono">{log}</span>
                      </div>
                    ))}
                  </div>
                )}
              </ScrollArea>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default JobDetails;