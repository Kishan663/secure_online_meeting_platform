import { Authenticated, Unauthenticated, useQuery } from "convex/react";
import { api } from "../convex/_generated/api";
import { SignInForm } from "./SignInForm";
import { Toaster } from "sonner";
import { Dashboard } from "./components/Dashboard";
import { MeetingRoom } from "./components/MeetingRoom";
import { ProfileDropdown } from "./components/ProfileDropdown";
import { ProfileSetup } from "./components/ProfileSetup";
import { useState } from "react";

export default function App() {
  const [currentView, setCurrentView] = useState<"dashboard" | "meeting">("dashboard");
  const [currentMeetingId, setCurrentMeetingId] = useState<string | null>(null);
  const [showProfileSetup, setShowProfileSetup] = useState(false);

  const joinMeeting = (meetingId: string) => {
    setCurrentMeetingId(meetingId);
    setCurrentView("meeting");
  };

  const leaveMeeting = () => {
    setCurrentMeetingId(null);
    setCurrentView("dashboard");
  };

  const openProfileSetup = () => {
    setShowProfileSetup(true);
  };

  const closeProfileSetup = () => {
    setShowProfileSetup(false);
  };

  return (
    <div className="min-h-screen flex flex-col bg-gray-900">
      <header className="sticky top-0 z-10 bg-gray-800 backdrop-blur-sm h-16 flex justify-between items-center border-b shadow-sm px-4">
        <div className="flex items-center gap-4">
          <h2 className="text-xl font-semibold text-white">SecureMeet</h2>
          <Authenticated>
            {currentView === "meeting" && (
              <button
                onClick={leaveMeeting}
                className="px-4 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors"
              >
                Leave Meeting
              </button>
            )}
          </Authenticated>
        </div>
        <div className="flex items-center gap-4">
          <Authenticated>
            <NotificationBell />
            <ProfileDropdown onProfileClick={openProfileSetup} />
          </Authenticated>
        </div>
      </header>
      
      <main className="flex-1">
        <Content 
          currentView={currentView}
          currentMeetingId={currentMeetingId}
          onJoinMeeting={joinMeeting}
          onLeaveMeeting={leaveMeeting}
        />
      </main>
      
      {/* Profile Setup Modal */}
      {showProfileSetup && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-gray-900 rounded-lg max-w-4xl w-full mx-4 max-h-[90vh] overflow-y-auto">
            <ProfileSetup onComplete={closeProfileSetup} />
          </div>
        </div>
      )}
      
      <Toaster />
    </div>
  );
}

function Content({ 
  currentView, 
  currentMeetingId, 
  onJoinMeeting, 
  onLeaveMeeting 
}: {
  currentView: "dashboard" | "meeting";
  currentMeetingId: string | null;
  onJoinMeeting: (meetingId: string) => void;
  onLeaveMeeting: () => void;
}) {
  const loggedInUser = useQuery(api.auth.loggedInUser);

  if (loggedInUser === undefined) {
    return (
      <div className="flex justify-center items-center min-h-[400px]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="flex flex-col">
      <Authenticated>
        {currentView === "dashboard" ? (
          <Dashboard onJoinMeeting={onJoinMeeting} />
        ) : currentMeetingId ? (
          <MeetingRoom meetingId={currentMeetingId} onLeaveMeeting={onLeaveMeeting} />
        ) : null}
      </Authenticated>

      <Unauthenticated>
        <div className="flex items-center justify-center min-h-[600px] p-8">
          <div className="w-full max-w-md mx-auto">
            <div className="text-center mb-8">
              <h1 className="text-5xl font-bold text-primary mb-4">SecureMeet</h1>
              <p className="text-xl text-secondary">
                Blockchain-secured online meetings with end-to-end encryption
              </p>
              <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-4 text-sm text-gray-600">
                <div className="flex items-center justify-center gap-2">
                  <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                  <span>End-to-End Encryption</span>
                </div>
                <div className="flex items-center justify-center gap-2">
                  <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
                  <span>Blockchain Verified</span>
                </div>
                <div className="flex items-center justify-center gap-2">
                  <div className="w-2 h-2 bg-purple-500 rounded-full"></div>
                  <span>RBAC Security</span>
                </div>
              </div>
            </div>
            <SignInForm />
          </div>
        </div>
      </Unauthenticated>
    </div>
  );
}

function NotificationBell() {
  const notifications = useQuery(api.users.getNotifications, { limit: 5 });
  const unreadCount = notifications?.filter(n => !n.isRead).length || 0;

  return (
    <div className="relative">
      <button className="p-2 text-gray-600 hover:text-gray-800 relative">
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-5 5v-5zM12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z" />
        </svg>
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs rounded-full h-5 w-5 flex items-center justify-center">
            {unreadCount}
          </span>
        )}
      </button>
    </div>
  );
}
