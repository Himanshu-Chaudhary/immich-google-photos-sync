import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { api } from '@/lib/api';

const AuthStatus = () => {
  const [isAuthenticating, setIsAuthenticating] = useState(false);

  const { data: authUrl } = useQuery({
    queryKey: ['googleAuthUrl'],
    queryFn: api.getGoogleAuthUrl,
  });

  const handleAuthenticate = () => {
    if (authUrl?.authUrl) {
      setIsAuthenticating(true);
      const authWindow = window.open(authUrl.authUrl, 'google-auth', 'width=600,height=700');
      
      const messageHandler = (event) => {
        if (event.data?.type === 'AUTH_SUCCESS') {
          authWindow?.close();
          setIsAuthenticating(false);
          window.location.reload();
        } else if (event.data?.type === 'AUTH_ERROR') {
          authWindow?.close();
          setIsAuthenticating(false);
        }
      };

      window.addEventListener('message', messageHandler);
      
      const checkClosed = setInterval(() => {
        if (authWindow?.closed) {
          clearInterval(checkClosed);
          window.removeEventListener('message', messageHandler);
          setIsAuthenticating(false);
        }
      }, 1000);
    }
  };

  return (
    <Card className="max-w-2xl mx-auto mt-8">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <AlertCircle className="h-5 w-5 text-yellow-500" />
          Google Photos Authentication Required
        </CardTitle>
        <CardDescription>
          To sync your photos, you need to authenticate with Google Photos first.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="bg-muted p-4 rounded-lg">
          <h3 className="font-medium mb-2">What happens when you authenticate:</h3>
          <ul className="list-disc list-inside space-y-1 text-sm text-muted-foreground">
            <li>You'll be redirected to Google to sign in</li>
            <li>Grant permission to upload photos to your Google Photos library</li>
            <li>Your authentication will be stored securely</li>
            <li>You can revoke access anytime from your Google account settings</li>
          </ul>
        </div>
        
        <Button 
          onClick={handleAuthenticate} 
          disabled={isAuthenticating}
          className="w-full"
        >
          {isAuthenticating ? 'Authenticating...' : 'Authenticate with Google Photos'}
        </Button>
      </CardContent>
    </Card>
  );
};

export default AuthStatus;