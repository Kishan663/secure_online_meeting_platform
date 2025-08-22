import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { toast } from "sonner";

interface CreateMeetingModalProps {
  onClose: () => void;
  onMeetingCreated: (meetingId: string) => void;
}

export function CreateMeetingModal({ onClose, onMeetingCreated }: CreateMeetingModalProps) {
  const [createdMeetingId, setCreatedMeetingId] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    title: "",
    description: "",
    scheduledTime: "",
    duration: 60,
    meetingType: "private" as "public" | "private" | "confidential",
    maxParticipants: 10,
    requiresApproval: false,
    recordingEnabled: false,
    encryptionLevel: "standard" as "standard" | "enhanced" | "military",
  });

  const createMeeting = useMutation(api.meetings.createMeeting);
  const meetingDetails = useQuery(
    api.meetings.getMeetingDetails, 
    createdMeetingId ? { meetingId: createdMeetingId as any } : "skip"
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    try {
      const scheduledTime = new Date(formData.scheduledTime).getTime();
      
      const meetingId = await createMeeting({
        ...formData,
        scheduledTime,
      });
      
      toast.success("Meeting created successfully!");
      
      // If it's a private or confidential meeting, show the access code
      if (formData.meetingType !== "public") {
        setCreatedMeetingId(meetingId);
      } else {
        onMeetingCreated(meetingId);
      }
    } catch (error) {
      toast.error("Failed to create meeting: " + (error as Error).message);
    }
  };

  const copyAccessCode = () => {
    if (meetingDetails?.accessCode) {
      void navigator.clipboard.writeText(meetingDetails.accessCode);
      toast.success("Access code copied to clipboard!");
    }
  };

  const copyMeetingLink = () => {
    const meetingUrl = `${window.location.origin}/meeting/${createdMeetingId}`;
    void navigator.clipboard.writeText(meetingUrl);
    toast.success("Meeting link copied to clipboard!");
  };

  // Show success view with access code for private meetings
  if (createdMeetingId && meetingDetails) {
    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
        <div className="bg-gray-800 rounded-lg p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto">
          <div className="text-center mb-6">
            <div className="w-16 h-16 bg-green-500 rounded-full flex items-center justify-center mx-auto mb-4">
              <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <h2 className="text-2xl font-bold text-white mb-2">Meeting Created Successfully!</h2>
            <p className="text-gray-300">Your meeting has been scheduled and is ready to go.</p>
          </div>

          <div className="bg-gray-700 rounded-lg p-6 mb-6">
            <h3 className="text-lg font-semibold text-white mb-4">{meetingDetails.title}</h3>
            
            <div className="space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-400">Meeting ID:</span>
                <span className="text-white font-mono">{createdMeetingId}</span>
              </div>
              
              <div className="flex justify-between">
                <span className="text-gray-400">Scheduled Time:</span>
                <span className="text-white">{new Date(meetingDetails.scheduledTime).toLocaleString()}</span>
              </div>
              
              <div className="flex justify-between">
                <span className="text-gray-400">Duration:</span>
                <span className="text-white">{meetingDetails.duration} minutes</span>
              </div>
              
              <div className="flex justify-between">
                <span className="text-gray-400">Meeting Type:</span>
                <span className="text-white capitalize">{meetingDetails.meetingType}</span>
              </div>
            </div>
          </div>

          {/* Access Code Section for Private Meetings */}
          {meetingDetails.accessCode && (
            <div className="bg-blue-900 border border-blue-700 rounded-lg p-6 mb-6">
              <div className="flex items-center mb-3">
                <svg className="w-5 h-5 text-blue-400 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                </svg>
                <h4 className="font-semibold text-blue-200">Access Code Required</h4>
              </div>
              
              <p className="text-blue-300 text-sm mb-4">
                Share this access code with participants so they can join your private meeting:
              </p>
              
              <div className="flex items-center gap-3">
                <div className="flex-1 bg-gray-800 rounded-lg p-4 border border-gray-600">
                  <div className="text-center">
                    <div className="text-2xl font-bold text-white font-mono tracking-widest">
                      {meetingDetails.accessCode}
                    </div>
                    <div className="text-xs text-gray-400 mt-1">Access Code</div>
                  </div>
                </div>
                
                <button
                  onClick={copyAccessCode}
                  className="px-4 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors flex items-center gap-2"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                  </svg>
                  Copy
                </button>
              </div>
            </div>
          )}

          {/* Meeting Link Section */}
          <div className="bg-gray-700 rounded-lg p-4 mb-6">
            <h4 className="font-semibold text-white mb-3">Meeting Link</h4>
            <div className="flex items-center gap-3">
              <div className="flex-1 bg-gray-800 rounded-lg p-3 border border-gray-600">
                <div className="text-sm text-gray-300 font-mono break-all">
                  {`${window.location.origin}/meeting/${createdMeetingId}`}
                </div>
              </div>
              
              <button
                onClick={copyMeetingLink}
                className="px-4 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors flex items-center gap-2"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                </svg>
                Copy Link
              </button>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex justify-end gap-4">
            <button
              onClick={onClose}
              className="px-6 py-2 border border-gray-600 text-gray-300 rounded-lg hover:bg-gray-700 transition-colors"
            >
              Close
            </button>
            <button
              onClick={() => onMeetingCreated(createdMeetingId)}
              className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
            >
              Go to Meeting
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-2xl font-bold text-gray-900">Create New Meeting</h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Meeting Title *
            </label>
            <input
              type="text"
              required
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              placeholder="Enter meeting title"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Description
            </label>
            <textarea
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              rows={3}
              placeholder="Meeting description (optional)"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Scheduled Time *
              </label>
              <input
                type="datetime-local"
                required
                value={formData.scheduledTime}
                onChange={(e) => setFormData({ ...formData, scheduledTime: e.target.value })}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Duration (minutes)
              </label>
              <input
                type="number"
                min="15"
                max="480"
                value={formData.duration}
                onChange={(e) => setFormData({ ...formData, duration: parseInt(e.target.value) })}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Meeting Type
              </label>
              <select
                value={formData.meetingType}
                onChange={(e) => setFormData({ ...formData, meetingType: e.target.value as any })}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="public">Public</option>
                <option value="private">Private</option>
                <option value="confidential">Confidential</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Max Participants
              </label>
              <input
                type="number"
                min="2"
                max="100"
                value={formData.maxParticipants}
                onChange={(e) => setFormData({ ...formData, maxParticipants: parseInt(e.target.value) })}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Encryption Level
            </label>
            <select
              value={formData.encryptionLevel}
              onChange={(e) => setFormData({ ...formData, encryptionLevel: e.target.value as any })}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="standard">Standard Encryption</option>
              <option value="enhanced">Enhanced Encryption</option>
              <option value="military">Military-Grade Encryption</option>
            </select>
          </div>

          <div className="space-y-3">
            <div className="flex items-center">
              <input
                type="checkbox"
                id="requiresApproval"
                checked={formData.requiresApproval}
                onChange={(e) => setFormData({ ...formData, requiresApproval: e.target.checked })}
                className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
              />
              <label htmlFor="requiresApproval" className="ml-2 block text-sm text-gray-900">
                Require host approval for participants
              </label>
            </div>

            <div className="flex items-center">
              <input
                type="checkbox"
                id="recordingEnabled"
                checked={formData.recordingEnabled}
                onChange={(e) => setFormData({ ...formData, recordingEnabled: e.target.checked })}
                className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
              />
              <label htmlFor="recordingEnabled" className="ml-2 block text-sm text-gray-900">
                Enable meeting recording
              </label>
            </div>
          </div>

          <div className="flex justify-end gap-4 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="px-6 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-6 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors"
            >
              Create Meeting
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
