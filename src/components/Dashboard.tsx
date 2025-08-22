import { useState } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "../../convex/_generated/api";
import { CreateMeetingModal } from "./CreateMeetingModal";
import { JoinMeetingModal } from "./JoinMeetingModal";
import { ProfileSetup } from "./ProfileSetup";
import { toast } from "sonner";

interface DashboardProps {
  onJoinMeeting: (meetingId: string) => void;
}

export function Dashboard({ onJoinMeeting }: DashboardProps) {
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showJoinModal, setShowJoinModal] = useState(false);
  const [showProfileSetup, setShowProfileSetup] = useState(false);
  
  const currentUser = useQuery(api.users.getCurrentUser);
  const meetings = useQuery(api.meetings.getUserMeetings, {});
  const joinMeeting = useMutation(api.meetings.joinMeeting);

  const handleJoinMeeting = async (meetingId: string, accessCode?: string) => {
    try {
      await joinMeeting({ meetingId: meetingId as any, accessCode });
      onJoinMeeting(meetingId);
      toast.success("Joined meeting successfully");
    } catch (error) {
      toast.error("Failed to join meeting: " + (error as Error).message);
    }
  };

  const handleRequestToJoin = (meeting: any) => {
    // For organization meetings that the user is not a participant of
    if (!meeting.isParticipant) {
      if (meeting.meetingType === "public") {
        // Can join public meetings directly
        void handleJoinMeeting(meeting._id);
      } else {
        // Need access code for private meetings
        const accessCode = prompt(`Enter access code for "${meeting.title}":`);
        if (accessCode) {
          void handleJoinMeeting(meeting._id, accessCode);
        }
      }
    } else {
      // Direct join for participants
      void handleJoinMeeting(meeting._id);
    }
  };

  if (!currentUser?.profile) {
    return <ProfileSetup onComplete={() => setShowProfileSetup(false)} />;
  }

  const upcomingMeetings = meetings?.filter(m => m?.status === "scheduled") || [];
  const activeMeetings = meetings?.filter(m => m?.status === "active") || [];
  const pastMeetings = meetings?.filter(m => m?.status === "ended") || [];

  // Helper function to check if a meeting should be available to join
  const isMeetingJoinable = (meeting: any) => {
    if (!meeting?.scheduledTime) return false;
    const now = Date.now();
    const meetingTime = meeting.scheduledTime;
    const joinWindow = 10 * 60 * 1000; // 10 minutes before scheduled time
    return now >= (meetingTime - joinWindow);
  };

  return (
    <div className="max-w-7xl mx-auto p-6">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-white mb-2">
          Welcome back, {currentUser.name || currentUser.email}
        </h1>
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <div className={`w-3 h-3 rounded-full ${currentUser.profile.blockchainVerified ? 'bg-green-500' : 'bg-yellow-500'}`}></div>
            <span className="text-sm text-gray-300">
              {currentUser.profile.blockchainVerified ? 'Blockchain Verified' : 'Verification Pending'}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-blue-500"></div>
            <span className="text-sm text-gray-300 capitalize">
              {currentUser.profile.role} Access
            </span>
          </div>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        <button
          onClick={() => setShowCreateModal(true)}
          className="p-6 bg-gradient-to-r from-blue-500 to-blue-600 text-white rounded-xl hover:from-blue-600 hover:to-blue-700 transition-all shadow-lg"
        >
          <div className="text-center">
            <div className="w-12 h-12 bg-white/20 rounded-full flex items-center justify-center mx-auto mb-3">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
            </div>
            <h3 className="text-lg font-semibold mb-1">Create Meeting</h3>
            <p className="text-blue-100 text-sm">Start a new secure meeting</p>
          </div>
        </button>

        <button
          onClick={() => setShowJoinModal(true)}
          className="p-6 bg-gradient-to-r from-green-500 to-green-600 text-white rounded-xl hover:from-green-600 hover:to-green-700 transition-all shadow-lg"
        >
          <div className="text-center">
            <div className="w-12 h-12 bg-white/20 rounded-full flex items-center justify-center mx-auto mb-3">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 16l-4-4m0 0l4-4m-4 4h14m-5 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h7a3 3 0 013 3v1" />
              </svg>
            </div>
            <h3 className="text-lg font-semibold mb-1">Join Meeting</h3>
            <p className="text-green-100 text-sm">Enter with meeting ID</p>
          </div>
        </button>

        <button
          onClick={() => setShowProfileSetup(true)}
          className="p-6 bg-gradient-to-r from-purple-500 to-purple-600 text-white rounded-xl hover:from-purple-600 hover:to-purple-700 transition-all shadow-lg"
        >
          <div className="text-center">
            <div className="w-12 h-12 bg-white/20 rounded-full flex items-center justify-center mx-auto mb-3">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
              </svg>
            </div>
            <h3 className="text-lg font-semibold mb-1">Profile</h3>
            <p className="text-purple-100 text-sm">Manage your settings</p>
          </div>
        </button>
      </div>

      {/* Active Meetings */}
      {activeMeetings.length > 0 && (
        <div className="mb-8">
          <h2 className="text-xl font-semibold text-white mb-4">Active Meetings</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {activeMeetings.map((meeting) => (
              <div key={meeting?._id} className="bg-gray-800 rounded-lg shadow-md p-6 border-l-4 border-green-500">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-semibold text-white">{meeting?.title}</h3>
                  <div className="flex flex-col items-end gap-1">
                    <span className="px-2 py-1 bg-green-100 text-green-800 text-xs rounded-full">
                      LIVE
                    </span>
                    {!meeting?.isParticipant && (
                      <span className="px-2 py-1 bg-blue-100 text-blue-800 text-xs rounded-full">
                        {meeting?.hostOrganization}
                      </span>
                    )}
                  </div>
                </div>
                <p className="text-gray-300 text-sm mb-3">{meeting?.description}</p>
                <div className="flex items-center justify-between">
                  <div className="text-sm text-gray-400">
                    <div>Host: {meeting?.hostName}</div>
                    <div>{meeting?.participantCount} participants</div>
                  </div>
                  <button
                    onClick={() => handleRequestToJoin(meeting)}
                    className="px-4 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 transition-colors"
                  >
                    {meeting?.isParticipant ? "Join" : "Request Join"}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Upcoming Meetings */}
      {upcomingMeetings.length > 0 && (
        <div className="mb-8">
          <h2 className="text-xl font-semibold text-white mb-4">Upcoming Meetings</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {upcomingMeetings.map((meeting) => {
              const canJoin = isMeetingJoinable(meeting);
              const timeUntilMeeting = meeting?.scheduledTime ? meeting.scheduledTime - Date.now() : 0;
              const isStartingSoon = timeUntilMeeting <= 10 * 60 * 1000 && timeUntilMeeting > 0; // 10 minutes
              
              return (
                <div key={meeting?._id} className={`bg-gray-800 rounded-lg shadow-md p-6 border-l-4 ${canJoin ? 'border-green-500' : 'border-blue-500'}`}>
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="font-semibold text-white">{meeting?.title}</h3>
                    <div className="flex flex-col items-end gap-1">
                      <span className={`px-2 py-1 text-xs rounded-full ${
                        canJoin 
                          ? 'bg-green-100 text-green-800' 
                          : isStartingSoon 
                            ? 'bg-yellow-100 text-yellow-800'
                            : 'bg-blue-100 text-blue-800'
                      }`}>
                        {canJoin ? 'READY TO JOIN' : isStartingSoon ? 'STARTING SOON' : 'SCHEDULED'}
                      </span>
                      {!meeting?.isParticipant && (
                        <span className="px-2 py-1 bg-purple-100 text-purple-800 text-xs rounded-full">
                          {meeting?.hostOrganization}
                        </span>
                      )}
                    </div>
                  </div>
                  <p className="text-gray-300 text-sm mb-3">{meeting?.description}</p>
                  <div className="text-sm text-gray-400 mb-3">
                    <div>Host: {meeting?.hostName}</div>
                    <div>Time: {new Date(meeting?.scheduledTime || 0).toLocaleString()}</div>
                    <div>Duration: {meeting?.duration} minutes</div>
                    {!meeting?.isParticipant && (
                      <div className="text-purple-300 font-medium">Organization Meeting</div>
                    )}
                  </div>
                  {canJoin && (
                    <div className="flex justify-end">
                      <button
                        onClick={() => handleRequestToJoin(meeting)}
                        className="px-4 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 transition-colors"
                      >
                        {meeting?.isParticipant ? "Join Meeting" : "Request Join"}
                      </button>
                    </div>
                  )}
                  {isStartingSoon && !canJoin && (
                    <div className="flex justify-end">
                      <div className="px-4 py-2 bg-yellow-100 text-yellow-800 rounded-lg text-sm">
                        Available in {Math.ceil(timeUntilMeeting / 60000)} min
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Recent Meetings */}
      {pastMeetings.length > 0 && (
        <div>
          <h2 className="text-xl font-semibold text-white mb-4">Recent Meetings</h2>
          <div className="bg-gray-800 rounded-lg shadow-md overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-700">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-300 uppercase tracking-wider">
                      Meeting
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-300 uppercase tracking-wider">
                      Host
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-300 uppercase tracking-wider">
                      Date
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-300 uppercase tracking-wider">
                      Duration
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-300 uppercase tracking-wider">
                      Participants
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-gray-800 divide-y divide-gray-700">
                  {pastMeetings.slice(0, 10).map((meeting) => (
                    <tr key={meeting?._id} className="hover:bg-gray-700">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm font-medium text-white">{meeting?.title}</div>
                        <div className="text-sm text-gray-400">{meeting?.description}</div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-300">
                        {meeting?.hostName}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-400">
                        {new Date(meeting?.scheduledTime || 0).toLocaleDateString()}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-400">
                        {meeting?.duration} min
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-400">
                        {meeting?.participantCount}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Modals */}
      {showCreateModal && (
        <CreateMeetingModal
          onClose={() => setShowCreateModal(false)}
          onMeetingCreated={(meetingId) => {
            setShowCreateModal(false);
            onJoinMeeting(meetingId);
          }}
        />
      )}

      {showJoinModal && (
        <JoinMeetingModal
          onClose={() => setShowJoinModal(false)}
          onJoinMeeting={(meetingId, accessCode) => void handleJoinMeeting(meetingId, accessCode)}
        />
      )}

      {showProfileSetup && (
        <ProfileSetup onComplete={() => setShowProfileSetup(false)} />
      )}
    </div>
  );
}
