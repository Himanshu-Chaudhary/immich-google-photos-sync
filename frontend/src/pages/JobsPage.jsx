import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { RefreshCw, Clock, CheckCircle2, XCircle, Loader2, FileText } from 'lucide-react';
import { format } from 'date-fns';
import { api } from '@/lib/api';
import JobDetails from '@/components/JobDetails';

const JobsPage = () => {
  const [selectedJob, setSelectedJob] = useState(null);
  const [statusFilter, setStatusFilter] = useState('all');

  const { data: jobsData, isLoading, refetch } = useQuery({
    queryKey: ['jobs', statusFilter],
    queryFn: () => api.getJobs({ 
      status: statusFilter === 'all' ? undefined : statusFilter,
      limit: 50 
    }),
    refetchInterval: 5000,
  });

  const getStatusIcon = (status) => {
    switch (status) {
      case 'pending':
        return <Clock className="h-4 w-4" />;
      case 'active':
        return <Loader2 className="h-4 w-4 animate-spin" />;
      case 'completed':
        return <CheckCircle2 className="h-4 w-4" />;
      case 'failed':
      case 'completed_with_errors':
        return <XCircle className="h-4 w-4" />;
      default:
        return null;
    }
  };

  const getStatusBadgeVariant = (status) => {
    switch (status) {
      case 'pending':
        return 'secondary';
      case 'active':
        return 'default';
      case 'completed':
        return 'success';
      case 'failed':
        return 'destructive';
      case 'completed_with_errors':
        return 'warning';
      default:
        return 'secondary';
    }
  };

  const calculateProgress = (job) => {
    if (job.photosCount === 0) return 0;
    return Math.round((job.processedCount / job.photosCount) * 100);
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Upload Jobs</CardTitle>
              <CardDescription>
                Monitor and manage your photo upload jobs
              </CardDescription>
            </div>
            <Button
              onClick={() => refetch()}
              disabled={isLoading}
              variant="outline"
              size="sm"
            >
              <RefreshCw className={`mr-2 h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <Tabs value={statusFilter} onValueChange={setStatusFilter}>
            <TabsList className="grid w-full grid-cols-5">
              <TabsTrigger value="all">All</TabsTrigger>
              <TabsTrigger value="pending">Pending</TabsTrigger>
              <TabsTrigger value="active">Active</TabsTrigger>
              <TabsTrigger value="completed">Completed</TabsTrigger>
              <TabsTrigger value="failed">Failed</TabsTrigger>
            </TabsList>
            
            <TabsContent value={statusFilter} className="mt-4">
              {isLoading ? (
                <div className="text-center py-8">
                  <Loader2 className="h-8 w-8 animate-spin mx-auto text-muted-foreground" />
                  <p className="mt-2 text-sm text-muted-foreground">Loading jobs...</p>
                </div>
              ) : jobsData?.jobs.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  No jobs found
                </div>
              ) : (
                <div className="space-y-4">
                  {jobsData?.jobs.map((job) => (
                    <Card key={job.id} className="cursor-pointer hover:bg-accent/50 transition-colors"
                          onClick={() => setSelectedJob(job)}>
                      <CardContent className="p-4">
                        <div className="flex items-center justify-between">
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <span className="font-medium">Job #{job.id}</span>
                              <Badge variant={getStatusBadgeVariant(job.status)}>
                                <span className="flex items-center gap-1">
                                  {getStatusIcon(job.status)}
                                  {job.status}
                                </span>
                              </Badge>
                              {job.type === 'auto-sync' && (
                                <Badge variant="outline">Auto Sync</Badge>
                              )}
                            </div>
                            <p className="text-sm text-muted-foreground">
                              {job.photosCount} photos • {job.processedCount} processed
                              {job.errorCount > 0 && ` • ${job.errorCount} errors`}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              Created {format(new Date(job.createdAt), 'PPp')}
                            </p>
                          </div>
                          
                          <div className="flex items-center gap-4">
                            {(job.status === 'active' || job.status === 'pending') && (
                              <div className="w-32">
                                <Progress value={calculateProgress(job)} className="h-2" />
                              </div>
                            )}
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedJob(job);
                              }}
                            >
                              <FileText className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      {selectedJob && (
        <JobDetails
          job={selectedJob}
          onClose={() => setSelectedJob(null)}
        />
      )}
    </div>
  );
};

export default JobsPage;