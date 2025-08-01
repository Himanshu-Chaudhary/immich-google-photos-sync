import { Routes, Route } from 'react-router-dom';
import { Toaster } from '@/components/ui/toaster';
import Layout from '@/components/Layout';
import PhotosPage from '@/pages/PhotosPage';
import JobsPage from '@/pages/JobsPage';
import SettingsPage from '@/pages/SettingsPage';

function App() {
  return (
    <>
      <Layout>
        <Routes>
          <Route path="/" element={<PhotosPage />} />
          <Route path="/jobs" element={<JobsPage />} />
          <Route path="/settings" element={<SettingsPage />} />
        </Routes>
      </Layout>
      <Toaster />
    </>
  );
}

export default App;