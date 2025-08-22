import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";

interface ParticipantsPanelProps {
  meetingId: string;
}

export function ParticipantsPanel({ meetingId }: ParticipantsPanelProps) {
  const meeting = useQuery(api.meetings.getMeetingDetails, { meetingId: meetingId as any });

  if (!meeting) {
    return (
      <div className="flex justify-center items-center h-32">
        <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  const getRoleColor = (role: string) => {
    switch (role) {
      case "host":
        return "bg-red-100 text-red-800";
      case "co-host":
        return "bg-orange-100 text-orange-800";
      case "observer":
        return "bg-gray-100 text-gray-800";
      default:
        return "bg-blue-100 text-blue-800";
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "joined":
        return "bg-green-500";
      case "left":
        return "bg-gray-400";
      default:
        return "bg-yellow-500";
    }
  };

  return (
    <div className="p-4">
      <div className="mb-4">
        <h3 className="text-lg font-semibold text-gray-900">
          Participants ({meeting.participants.length})
        </h3>
      </div>

      <div className="space-y-3">
        {meeting.participants.map((participant) => (
          <div key={participant._id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
            <div className="flex items-center gap-3">
              <div className="relative">
                <div className="w-10 h-10 bg-blue-500 rounded-full flex items-center justify-center text-white font-medium">
                  {participant.userName?.charAt(0).toUpperCase() || "?"}
                </div>
                <div className={`absolute -bottom-1 -right-1 w-4 h-4 rounded-full border-2 border-white ${getStatusColor(participant.status)}`}></div>
              </div>
              <div>
                <div className="font-medium text-gray-900">
                  {participant.userName || "Unknown User"}
                </div>
                <div className="text-sm text-gray-500">
                  {participant.userEmail}
                </div>
              </div>
            </div>
            <div className="flex flex-col items-end gap-1">
              <span className={`px-2 py-1 text-xs rounded-full ${getRoleColor(participant.role)}`}>
                {participant.role}
              </span>
              {participant.joinedAt && (
                <span className="text-xs text-gray-500">
                  Joined {new Date(participant.joinedAt).toLocaleTimeString()}
                </span>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Permissions Info */}
      <div className="mt-6 p-3 bg-blue-50 rounded-lg">
        <h4 className="text-sm font-medium text-blue-900 mb-2">Your Permissions</h4>
        <div className="space-y-1 text-sm text-blue-800">
          {meeting.participants.find(p => p.userId === meeting.hostId)?.permissions && (
            <>
              <div>✓ Can share files</div>
              <div>✓ Can record meeting</div>
              <div>✓ Can chat</div>
              <div>✓ Can vote in polls</div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
