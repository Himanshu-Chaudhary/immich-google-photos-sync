# Immich to Google Photos Sync

A Docker-based application that automatically syncs photos from your Immich server to Google Photos, with configurable file size limits and batch upload management.

## Features

- 📸 **Smart Photo Scanning**: Automatically detects photos in Immich that haven't been uploaded to Google Photos
- 📏 **Size Filtering**: Configure maximum file sizes for photos and videos
- 🔄 **Auto Sync**: Set up automatic synchronization at regular intervals
- 📊 **Job Management**: Track upload progress with detailed logs and status updates
- 🎨 **Modern UI**: Clean, responsive interface with dark mode support
- 🐳 **Docker Ready**: Easy deployment with Docker and Portainer

## Prerequisites

- Docker and Docker Compose
- Immich server with API access
- Google Cloud Console account for API credentials

## Quick Start

### 1. Clone the Repository

```bash
git clone https://github.com/yourusername/immich-google-photos-sync.git
cd immich-google-photos-sync
```

### 2. Configure Environment Variables

Copy the example environment file and update with your credentials:

```bash
cp .env.example .env
```

Edit `.env` with your settings:

```env
# Immich Configuration
IMMICH_API_URL=http://your-immich-server:2283/api
IMMICH_API_KEY=your_immich_api_key

# Google Photos Configuration
GOOGLE_CLIENT_ID=your_google_client_id
GOOGLE_CLIENT_SECRET=your_google_client_secret
GOOGLE_REDIRECT_URI=http://localhost:3000/api/auth/google/callback

# File Size Limits (in bytes)
DEFAULT_MAX_PHOTO_SIZE=10485760    # 10MB
DEFAULT_MAX_VIDEO_SIZE=104857600   # 100MB
```

### 3. Set Up Google Photos API

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project or select existing one
3. Enable the Photos Library API
4. Create OAuth 2.0 credentials
5. Add `http://localhost:3000/api/auth/google/callback` to authorized redirect URIs
6. Copy the Client ID and Client Secret to your `.env` file

### 4. Start the Application

```bash
docker-compose up -d
```

The application will be available at:
- Frontend: http://localhost
- Backend API: http://localhost:3000

## Usage

### Initial Setup

1. Open the application in your browser
2. You'll be prompted to authenticate with Google Photos
3. Click "Authenticate with Google Photos" and follow the OAuth flow
4. Once authenticated, you can start syncing photos

### Scanning Photos

1. Navigate to the Photos page
2. Click "Rescan" to fetch photos from Immich
3. Photos are filtered based on your size settings
4. Select photos individually or use "Select All"
5. Click "Upload X Photos" to create an upload job

### Managing Jobs

1. Go to the Jobs page to monitor upload progress
2. View detailed logs for each job
3. Filter jobs by status (pending, active, completed, failed)
4. Click on any job to see detailed information

### Settings

Configure your sync preferences:
- **Maximum Photo Size**: Set the limit for photo files (in MB)
- **Maximum Video Size**: Set the limit for video files (in MB)
- **Auto Sync**: Enable automatic synchronization
- **Sync Interval**: Set how often to check for new photos (in minutes)

## Architecture

### Tech Stack

- **Backend**: Node.js with Fastify
- **Frontend**: React with Vite
- **Database**: PostgreSQL
- **Queue**: Redis with Bull
- **Container**: Docker with multi-stage builds

### Project Structure

```
immich-google-photos-sync/
├── backend/
│   ├── src/
│   │   ├── api/          # API routes
│   │   ├── services/     # Business logic
│   │   ├── workers/      # Background jobs
│   │   └── db/           # Database setup
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── components/   # React components
│   │   ├── pages/        # Page components
│   │   └── lib/          # Utilities
│   └── package.json
├── docker-compose.yml
└── README.md
```

## Development

### Local Development

1. Install dependencies:
```bash
# Backend
cd backend && npm install

# Frontend
cd frontend && npm install
```

2. Start services:
```bash
# Start database and Redis
docker-compose up db redis

# Start backend
cd backend && npm run dev

# Start frontend
cd frontend && npm run dev
```

### Running Tests

```bash
# Backend tests
cd backend && npm test

# Frontend tests
cd frontend && npm test
```

## Deployment with Portainer

1. In Portainer, create a new stack
2. Copy the contents of `docker-compose.yml`
3. Add your environment variables
4. Deploy the stack

## Troubleshooting

### Common Issues

**Cannot connect to Immich server**
- Verify the IMMICH_API_URL is correct
- Check if the API key is valid
- Ensure the Immich server is accessible from Docker network

**Google Photos authentication fails**
- Verify OAuth credentials are correct
- Check redirect URI matches exactly
- Ensure Photos Library API is enabled

**Upload jobs failing**
- Check job logs for specific errors
- Verify Google Photos quota hasn't been exceeded
- Ensure sufficient disk space for temporary files

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

## License

MIT License - see LICENSE file for details