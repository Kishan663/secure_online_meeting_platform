import { useQuery, useMutation } from "convex/react";
import { api } from "../../convex/_generated/api";
import { toast } from "sonner";

interface LobbyPanelProps {
  meetingId: string;
}

export function LobbyPanel({ meetingId }: LobbyPanelProps) {
  const lobbyParticipants = useQuery(api.meetings.getLobbyParticipants, { meetingId: meetingId as any });
  const approveParticipant = useMutation(api.meetings.approveParticipant);
  const denyParticipant = useMutation(api.meetings.denyParticipant);

  const handleApprove = async (participantId: string) => {
    try {
      await approveParticipant({ 
        meetingId: meetingId as any, 
        participantId: participantId as any 
      });
      toast.success("Participant approved and admitted to meeting");
    } catch (error) {
      toast.error("Failed to approve participant: " + (error as Error).message);
    }
  };

  const handleDeny = async (participantId: string) => {
    try {
      await denyParticipant({ 
        meetingId: meetingId as any, 
        participantId: participantId as any 
      });
      toast.success("Participant denied access");
    } catch (error) {
      toast.error("Failed to deny participant: " + (error as Error).message);
    }
  };

  if (!lobbyParticipants) {
    return (
      <div className="p-4 text-center">
        <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-500 mx-auto"></div>
      </div>
    );
  }

  if (lobbyParticipants.length === 0) {
    return (
      <div className="p-4 text-center">
        <div className="text-gray-500 mb-2">
          <svg className="w-12 h-12 mx-auto mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197m13.5-8.5a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0z" />
          </svg>
        </div>
        <p className="text-gray-600 text-sm">No participants waiting in lobby</p>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col">
      <div className="p-4 border-b border-gray-200">
        <h3 className="text-lg font-semibold text-gray-900 mb-1">Lobby</h3>
        <p className="text-sm text-gray-600">
          {lobbyParticipants.length} participant{lobbyParticipants.length !== 1 ? 's' : ''} waiting for approval
        </p>
      </div>

      <div className="flex-1 overflow-y-auto">
        <div className="space-y-2 p-4">
          {lobbyParticipants.map((participant) => (
            <div
              key={participant._id}
              className="bg-yellow-50 border border-yellow-200 rounded-lg p-4"
            >
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center mb-2">
                    <div className="w-8 h-8 bg-yellow-100 rounded-full flex items-center justify-center mr-3">
                      <svg className="w-4 h-4 text-yellow-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                      </svg>
                    </div>
                    <div>
                      <h4 className="font-medium text-gray-900">{participant.userName}</h4>
                      {participant.userEmail && (
                        <p className="text-sm text-gray-600">{participant.userEmail}</p>
                      )}
                    </div>
                  </div>
                  
                  <div className="flex items-center text-xs text-gray-500 mb-3">
                    <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    Waiting since: {new Date(participant.lobbyJoinedAt || 0).toLocaleTimeString()}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => void handleApprove(participant._id)}
                      className="flex items-center px-3 py-1.5 bg-green-500 text-white rounded-md hover:bg-green-600 transition-colors text-sm"
                    >
                      <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                      </svg>
                      Admit
                    </button>
                    
                    <button
                      onClick={() => void handleDeny(participant._id)}
                      className="flex items-center px-3 py-1.5 bg-red-500 text-white rounded-md hover:bg-red-600 transition-colors text-sm"
                    >
                      <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                      Deny
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Quick Actions */}
      <div className="p-4 border-t border-gray-200 bg-gray-50">
        <div className="flex gap-2">
          <button
            onClick={() => {
              lobbyParticipants.forEach(participant => {
                void handleApprove(participant._id);
              });
            }}
            disabled={lobbyParticipants.length === 0}
            className="flex-1 px-3 py-2 bg-green-500 text-white rounded-md hover:bg-green-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors text-sm"
          >
            Admit All
          </button>
          
          <button
            onClick={() => {
              lobbyParticipants.forEach(participant => {
                void handleDeny(participant._id);
              });
            }}
            disabled={lobbyParticipants.length === 0}
            className="flex-1 px-3 py-2 bg-red-500 text-white rounded-md hover:bg-red-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors text-sm"
          >
            Deny All
          </button>
        </div>
      </div>
    </div>
  );
}
