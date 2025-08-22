import { useEffect } from "react";
import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { toast } from "sonner";

interface LobbyProps {
  meetingId: string;
  onLeaveMeeting: () => void;
}

export function Lobby({ meetingId, onLeaveMeeting }: LobbyProps) {
  const meeting = useQuery(api.meetings.getMeetingDetails, { meetingId: meetingId as any });
  const currentUser = useQuery(api.auth.loggedInUser);

  useEffect(() => {
    // Check if user has been approved and redirect to meeting
    if (meeting && currentUser) {
      const participant = meeting.participants.find(p => p.userId === currentUser._id);
      if (participant?.status === "joined") {
        toast.success("You have been approved to join the meeting!");
        // Trigger a page refresh or state update to enter the meeting room
        window.location.reload();
      } else if (participant?.status === "left" || !participant) {
        // User was denied or removed
        toast.error("Access denied or removed from meeting");
        onLeaveMeeting();
      }
    }
  }, [meeting, currentUser, onLeaveMeeting]);

  if (!meeting || !currentUser) {
    return (
      <div className="flex justify-center items-center min-h-[400px]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-900 flex items-center justify-center">
      <div className="max-w-md w-full mx-4">
        <div className="bg-gray-800 rounded-lg shadow-lg p-8 text-center">
          {/* Waiting Animation */}
          <div className="mb-6">
            <div className="relative w-20 h-20 mx-auto">
              <div className="absolute inset-0 border-4 border-blue-200 rounded-full"></div>
              <div className="absolute inset-0 border-4 border-blue-500 rounded-full border-t-transparent animate-spin"></div>
            </div>
          </div>

          {/* Meeting Info */}
          <div className="mb-6">
            <h1 className="text-2xl font-bold text-white mb-2">
              {meeting.title}
            </h1>
            <p className="text-gray-300 text-sm mb-4">
              Host: {meeting.hostName}
            </p>
            <div className="bg-yellow-100 border border-yellow-400 text-yellow-800 px-4 py-3 rounded-lg">
              <div className="flex items-center justify-center mb-2">
                <svg className="w-5 h-5 mr-2" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                </svg>
                <span className="font-medium">Waiting for Host Approval</span>
              </div>
              <p className="text-sm">
                You're in the lobby. The host will admit you to the meeting shortly.
              </p>
            </div>
          </div>

          {/* Waiting Status */}
          <div className="mb-6">
            <p className="text-gray-400 text-sm mb-2">
              Joined lobby at: {new Date().toLocaleTimeString()}
            </p>
            <div className="flex items-center justify-center text-blue-400">
              <div className="flex space-x-1">
                <div className="w-2 h-2 bg-blue-400 rounded-full animate-bounce"></div>
                <div className="w-2 h-2 bg-blue-400 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
                <div className="w-2 h-2 bg-blue-400 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
              </div>
              <span className="ml-2 text-sm">Waiting for approval...</span>
            </div>
          </div>

          {/* Participant Count */}
          <div className="mb-6 p-4 bg-gray-700 rounded-lg">
            <div className="flex items-center justify-center text-gray-300">
              <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197m13.5-8.5a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0z" />
              </svg>
              <span className="text-sm">
                {meeting.participants.filter(p => p.status === "joined").length} participants in meeting
              </span>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="space-y-3">
            <button
              onClick={() => {
                toast.info("Meeting link copied to clipboard");
                void navigator.clipboard.writeText(window.location.href);
              }}
              className="w-full px-4 py-2 bg-gray-700 text-gray-300 rounded-lg hover:bg-gray-600 transition-colors"
            >
              Copy Meeting Link
            </button>
            
            <button
              onClick={onLeaveMeeting}
              className="w-full px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
            >
              Leave Lobby
            </button>
          </div>

          {/* Tips */}
          <div className="mt-6 text-left">
            <h3 className="text-sm font-medium text-gray-300 mb-2">💡 While you wait:</h3>
            <ul className="text-xs text-gray-400 space-y-1">
              <li>• Make sure your camera and microphone are working</li>
              <li>• Check your internet connection</li>
              <li>• Prepare any materials you might need</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
