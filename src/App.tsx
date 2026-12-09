import { useState } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { AuthProvider } from './context/AuthContext';
import { OperationsProvider, useOperations } from './context/OperationsContext';
import { Navbar } from './components/layout/Navbar';
import { Footer } from './components/layout/Footer';
import { MobileBottomNav } from './components/layout/MobileBottomNav';
import { MapsHelpModal } from './components/layout/MapsHelpModal';
import { AboutArchitectureModal } from './components/layout/AboutArchitectureModal';
import { ToastContainer } from './components/ui/Primitives';
import { HospitalTourModal } from './components/tour/HospitalTourModal';
import { BookingWizardModal } from './components/booking/BookingWizard';
import { FloatingChatButton } from './components/chat/FloatingChatButton';
import { AiHealthGuide } from './components/chat/AiHealthGuide';
import { GuidedDemoOverlay } from './components/demo/GuidedDemoOverlay';
import { SplitScreenDemo } from './components/ops/SplitScreenDemo';
import { Phase2DemoWalkthrough } from './components/ops/Phase2DemoWalkthrough';
import { WhatsAppInquiryModal } from './components/inquiry/WhatsAppInquiryModal';

import { HomePage } from './pages/HomePage';
import { FinderPage } from './pages/FinderPage';
import { ProviderDirectoryPage } from './pages/ProviderDirectoryPage';
import { DirectoryPage } from './pages/DirectoryPage';
import { HospitalDetailPage } from './pages/HospitalDetailPage';
import { AppointmentsPage } from './pages/AppointmentsPage';
import { RequestsPage } from './pages/RequestsPage';
import { DashboardPage } from './pages/DashboardPage';
import { EmergencyPage } from './pages/EmergencyPage';
import { WelfarePage } from './pages/WelfarePage';
import { RecordsPage } from './pages/RecordsPage';
import { DonorsPage } from './pages/DonorsPage';
import { WellnessExtrasPage } from './pages/WellnessExtrasPage';
import { ProviderPortalPage } from './pages/ProviderPortalPage';
import { VolunteerPortalPage } from './pages/VolunteerPortalPage';
import { CommandCenterPage } from './pages/CommandCenterPage';

function SwasthPuneShell() {
  const {
    page,
    hospitals,
    aboutModalOpen,
    setAboutModalOpen,
    mapsHelpOpen,
    setMapsHelpOpen,
  } = useApp();

  const { splitDemoMode } = useOperations();

  const [bookingTarget, setBookingTarget] = useState<{ hospitalId: string; doctorId?: string } | null>(null);

  const openBooking = (hospitalId: string, doctorId?: string) => {
    setBookingTarget({ hospitalId, doctorId });
  };

  const bookingHospital = bookingTarget
    ? hospitals.find((h) => h.id === bookingTarget.hospitalId) ?? null
    : null;

  return (
    <div className="min-h-screen flex flex-col bg-page text-body">
      <Navbar />

      <main className="flex-1">
        {splitDemoMode ? (
          <SplitScreenDemo />
        ) : (
          <>
            {page === 'home' && <HomePage onOpenBooking={openBooking} />}
            {page === 'finder' && <FinderPage onOpenBooking={openBooking} />}
            {page === 'providers' && <ProviderDirectoryPage onOpenBooking={openBooking} />}
            {page === 'directory' && <DirectoryPage onOpenBooking={openBooking} />}
            {page === 'detail' && <HospitalDetailPage onOpenBooking={openBooking} />}
            {page === 'guide' && <AiHealthGuide />}
            {page === 'appointments' && <AppointmentsPage />}
            {page === 'requests' && <RequestsPage />}
            {page === 'dashboard' && <DashboardPage onOpenBooking={openBooking} />}
            {page === 'emergency' && <EmergencyPage />}
            {page === 'welfare' && <WelfarePage />}
            {page === 'records' && <RecordsPage />}
            {page === 'donors' && <DonorsPage />}
            {page === 'wellness' && <WellnessExtrasPage />}
            {page === 'provider' && <ProviderPortalPage />}
            {page === 'volunteer' && <VolunteerPortalPage />}
            {page === 'command-center' && <CommandCenterPage />}
          </>
        )}
      </main>

      <Footer />
      <MobileBottomNav />
      <FloatingChatButton />
      <GuidedDemoOverlay />
      <Phase2DemoWalkthrough />
      <WhatsAppInquiryModal />
      <ToastContainer />
      <HospitalTourModal />

      {bookingHospital && (
        <BookingWizardModal
          hospital={bookingHospital}
          initialDoctorId={bookingTarget?.doctorId}
          onClose={() => setBookingTarget(null)}
        />
      )}

      <AboutArchitectureModal open={aboutModalOpen} onClose={() => setAboutModalOpen(false)} />
      <MapsHelpModal open={mapsHelpOpen} onClose={() => setMapsHelpOpen(false)} />
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <AuthProvider>
        <OperationsProvider>
          <SwasthPuneShell />
        </OperationsProvider>
      </AuthProvider>
    </AppProvider>
  );
}
