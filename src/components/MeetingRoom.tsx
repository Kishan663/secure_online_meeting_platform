import { useState, useEffect, useRef } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "../../convex/_generated/api";
import { ChatPanel } from "./ChatPanel";
import { ParticipantsPanel } from "./ParticipantsPanel";
import { FilePanel } from "./FilePanel";
import { PollPanel } from "./PollPanel";
import { LobbyPanel } from "./LobbyPanel";
import { Lobby } from "./Lobby";
import { toast } from "sonner";

interface MeetingRoomProps {
  meetingId: string;
  onLeaveMeeting: () => void;
}

export function MeetingRoom({ meetingId, onLeaveMeeting }: MeetingRoomProps) {
  const [activePanel, setActivePanel] = useState<"chat" | "participants" | "files" | "polls" | "lobby">("chat");
  const [isVideoEnabled, setIsVideoEnabled] = useState(true);
  const [isAudioEnabled, setIsAudioEnabled] = useState(true);
  const [isScreenSharing, setIsScreenSharing] = useState(false);

  const videoRef = useRef<HTMLVideoElement>(null);
  const meeting = useQuery(api.meetings.getMeetingDetails, { meetingId: meetingId as any });
  const currentUser = useQuery(api.auth.loggedInUser);
  const leaveMeeting = useMutation(api.meetings.leaveMeeting);
  const lobbyParticipants = useQuery(api.meetings.getLobbyParticipants, { meetingId: meetingId as any });

  useEffect(() => {
    // Initialize video stream
    if (videoRef.current && isVideoEnabled) {
      navigator.mediaDevices.getUserMedia({ video: true, audio: isAudioEnabled })
        .then(stream => {
          if (videoRef.current) {
            videoRef.current.srcObject = stream;
          }
        })
        .catch(() => {
          console.error("Error accessing media devices");
          toast.error("Could not access camera/microphone");
        });
    }
  }, [isVideoEnabled, isAudioEnabled]);

  const handleLeaveMeeting = async () => {
    try {
      await leaveMeeting({ meetingId: meetingId as any });
      onLeaveMeeting();
      toast.success("Left meeting successfully");
    } catch (error) {
      toast.error("Failed to leave meeting");
    }
  };

  const toggleVideo = () => {
    setIsVideoEnabled(!isVideoEnabled);
    if (videoRef.current?.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      const videoTrack = stream.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.enabled = !isVideoEnabled;
      }
    }
  };

  const toggleAudio = () => {
    setIsAudioEnabled(!isAudioEnabled);
    if (videoRef.current?.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      const audioTrack = stream.getAudioTracks()[0];
      if (audioTrack) {
        audioTrack.enabled = !isAudioEnabled;
      }
    }
  };

  const toggleScreenShare = async () => {
    try {
      if (!isScreenSharing) {
        const stream = await navigator.mediaDevices.getDisplayMedia({ video: true });
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
        setIsScreenSharing(true);
      } else {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: isAudioEnabled });
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
        setIsScreenSharing(false);
      }
    } catch {
      toast.error("Screen sharing failed");
    }
  };

  if (!meeting || !currentUser) {
    return (
      <div className="flex justify-center items-center min-h-[400px]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  // Check if current user is in lobby
  const currentParticipant = meeting.participants.find(p => p.userId === currentUser._id);
  const isHost = meeting.hostId === currentUser._id;
  const isCoHost = currentParticipant?.role === "co-host";
  const isInLobby = currentParticipant?.status === "in_lobby";

  // Show lobby interface if participant is waiting for approval
  if (isInLobby && !isHost && !isCoHost) {
    return <Lobby meetingId={meetingId} onLeaveMeeting={onLeaveMeeting} />;
  }

  return (
    <div className="h-screen flex flex-col bg-gray-900">
      {/* Meeting Header */}
      <div className="bg-gray-800 text-white p-4 flex justify-between items-center">
        <div>
          <h1 className="text-xl font-semibold">{meeting.title}</h1>
          <p className="text-gray-300 text-sm">
            Host: {meeting.hostName} • {meeting.participants.length} participants
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="px-3 py-1 bg-green-500 text-white text-xs rounded-full">
            LIVE
          </span>
          <button
            onClick={() => void handleLeaveMeeting()}
            className="px-4 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors"
          >
            Leave
          </button>
        </div>
      </div>

      <div className="flex-1 flex">
        {/* Main Video Area */}
        <div className="flex-1 flex flex-col">
          <div className="flex-1 bg-black relative">
            <video
              ref={videoRef}
              autoPlay
              muted
              className="w-full h-full object-cover"
            />
            
            {/* Video Controls Overlay */}
            <div className="absolute bottom-4 left-1/2 transform -translate-x-1/2 flex gap-4">
              <button
                onClick={toggleVideo}
                className={`p-3 rounded-full ${isVideoEnabled ? 'bg-gray-700 text-white' : 'bg-red-500 text-white'}`}
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  {isVideoEnabled ? (
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
                  ) : (
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728L5.636 5.636m12.728 12.728L18.364 5.636M5.636 18.364l12.728-12.728" />
                  )}
                </svg>
              </button>

              <button
                onClick={toggleAudio}
                className={`p-3 rounded-full ${isAudioEnabled ? 'bg-gray-700 text-white' : 'bg-red-500 text-white'}`}
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  {isAudioEnabled ? (
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
                  ) : (
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
                  )}
                </svg>
              </button>

              <button
                onClick={() => void toggleScreenShare()}
                className={`p-3 rounded-full ${isScreenSharing ? 'bg-blue-500 text-white' : 'bg-gray-700 text-white'}`}
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                </svg>
              </button>
            </div>
          </div>
        </div>

        {/* Side Panel */}
        <div className="w-80 bg-white border-l border-gray-200 flex flex-col">
          {/* Panel Tabs */}
          <div className="flex border-b border-gray-200">
            {[
              { id: "chat", label: "Chat", icon: "💬" },
              { id: "participants", label: "People", icon: "👥" },
              { id: "files", label: "Files", icon: "📁" },
              { id: "polls", label: "Polls", icon: "📊" },
              ...(isHost || isCoHost ? [{ id: "lobby", label: "Lobby", icon: "🚪", count: lobbyParticipants?.length || 0 }] : []),
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActivePanel(tab.id as any)}
                className={`flex-1 p-3 text-sm font-medium border-b-2 transition-colors relative ${
                  activePanel === tab.id
                    ? "border-blue-500 text-blue-600 bg-blue-50"
                    : "border-transparent text-gray-500 hover:text-gray-700"
                }`}
              >
                <span className="mr-1">{tab.icon}</span>
                {tab.label}
                {tab.id === "lobby" && (tab as any).count > 0 && (
                  <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs rounded-full h-5 w-5 flex items-center justify-center">
                    {(tab as any).count}
                  </span>
                )}
              </button>
            ))}
          </div>

          {/* Panel Content */}
          <div className="flex-1 overflow-hidden">
            {activePanel === "chat" && <ChatPanel meetingId={meetingId} />}
            {activePanel === "participants" && <ParticipantsPanel meetingId={meetingId} />}
            {activePanel === "files" && <FilePanel meetingId={meetingId} />}
            {activePanel === "polls" && <PollPanel meetingId={meetingId} />}
            {activePanel === "lobby" && (isHost || isCoHost) && <LobbyPanel meetingId={meetingId} />}
          </div>
        </div>
      </div>
    </div>
  );
}
