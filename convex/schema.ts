import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import { authTables } from "@convex-dev/auth/server";

const applicationTables = {
  // User profiles with blockchain integration
  profiles: defineTable({
    userId: v.id("users"),
    walletAddress: v.optional(v.string()),
    role: v.union(v.literal("admin"), v.literal("host"), v.literal("participant")),
    organization: v.optional(v.string()),
    department: v.optional(v.string()),
    isVerified: v.boolean(),
    blockchainVerified: v.boolean(),
    createdAt: v.number(),
  }).index("by_user", ["userId"])
    .index("by_wallet", ["walletAddress"])
    .index("by_role", ["role"]),

  // Meeting management
  meetings: defineTable({
    title: v.string(),
    description: v.optional(v.string()),
    hostId: v.id("users"),
    scheduledTime: v.number(),
    duration: v.number(), // in minutes
    status: v.union(
      v.literal("scheduled"),
      v.literal("active"),
      v.literal("ended"),
      v.literal("cancelled")
    ),
    meetingType: v.union(
      v.literal("public"),
      v.literal("private"),
      v.literal("confidential")
    ),
    maxParticipants: v.number(),
    requiresApproval: v.boolean(),
    recordingEnabled: v.boolean(),
    encryptionLevel: v.union(
      v.literal("standard"),
      v.literal("enhanced"),
      v.literal("military")
    ),
    blockchainTxHash: v.optional(v.string()),
    accessCode: v.optional(v.string()),
    createdAt: v.number(),
  }).index("by_host", ["hostId"])
    .index("by_status", ["status"])
    .index("by_scheduled_time", ["scheduledTime"])
    .index("by_type", ["meetingType"]),

  // Meeting participants
  participants: defineTable({
    meetingId: v.id("meetings"),
    userId: v.id("users"),
    role: v.union(
      v.literal("host"),
      v.literal("co-host"),
      v.literal("participant"),
      v.literal("observer")
    ),
    status: v.union(
      v.literal("invited"),
      v.literal("accepted"),
      v.literal("declined"),
      v.literal("in_lobby"),
      v.literal("joined"),
      v.literal("left")
    ),
    joinedAt: v.optional(v.number()),
    leftAt: v.optional(v.number()),
    lobbyJoinedAt: v.optional(v.number()),
    permissions: v.object({
      canShare: v.boolean(),
      canRecord: v.boolean(),
      canChat: v.boolean(),
      canVote: v.boolean(),
    }),
    invitedAt: v.number(),
  }).index("by_meeting", ["meetingId"])
    .index("by_user", ["userId"])
    .index("by_meeting_and_user", ["meetingId", "userId"]),

  // Real-time chat messages
  messages: defineTable({
    meetingId: v.id("meetings"),
    senderId: v.id("users"),
    content: v.string(),
    messageType: v.union(
      v.literal("text"),
      v.literal("file"),
      v.literal("system"),
      v.literal("poll")
    ),
    isEncrypted: v.boolean(),
    timestamp: v.number(),
    replyTo: v.optional(v.id("messages")),
  }).index("by_meeting", ["meetingId"])
    .index("by_timestamp", ["timestamp"]),

  // File sharing
  sharedFiles: defineTable({
    meetingId: v.id("meetings"),
    uploaderId: v.id("users"),
    fileName: v.string(),
    fileSize: v.number(),
    fileType: v.string(),
    storageId: v.id("_storage"),
    ipfsHash: v.optional(v.string()),
    isEncrypted: v.boolean(),
    accessLevel: v.union(
      v.literal("public"),
      v.literal("participants"),
      v.literal("hosts")
    ),
    uploadedAt: v.number(),
  }).index("by_meeting", ["meetingId"])
    .index("by_uploader", ["uploaderId"]),

  // Meeting recordings
  recordings: defineTable({
    meetingId: v.id("meetings"),
    recorderId: v.id("users"),
    title: v.string(),
    duration: v.number(),
    storageId: v.id("_storage"),
    ipfsHash: v.optional(v.string()),
    isEncrypted: v.boolean(),
    transcription: v.optional(v.string()),
    accessLevel: v.union(
      v.literal("host_only"),
      v.literal("participants"),
      v.literal("organization")
    ),
    createdAt: v.number(),
  }).index("by_meeting", ["meetingId"])
    .index("by_recorder", ["recorderId"]),

  // Voting/Polls
  polls: defineTable({
    meetingId: v.id("meetings"),
    creatorId: v.id("users"),
    question: v.string(),
    options: v.array(v.string()),
    allowMultiple: v.boolean(),
    isAnonymous: v.boolean(),
    status: v.union(
      v.literal("active"),
      v.literal("ended")
    ),
    endTime: v.optional(v.number()),
    createdAt: v.number(),
  }).index("by_meeting", ["meetingId"])
    .index("by_creator", ["creatorId"]),

  // Poll votes
  votes: defineTable({
    pollId: v.id("polls"),
    voterId: v.id("users"),
    selectedOptions: v.array(v.number()), // indices of selected options
    timestamp: v.number(),
  }).index("by_poll", ["pollId"])
    .index("by_voter", ["voterId"])
    .index("by_poll_and_voter", ["pollId", "voterId"]),

  // Blockchain transactions log
  blockchainLogs: defineTable({
    transactionHash: v.string(),
    transactionType: v.union(
      v.literal("meeting_creation"),
      v.literal("participant_verification"),
      v.literal("access_grant"),
      v.literal("recording_hash")
    ),
    meetingId: v.optional(v.id("meetings")),
    userId: v.id("users"),
    blockNumber: v.number(),
    gasUsed: v.number(),
    status: v.union(v.literal("pending"), v.literal("confirmed"), v.literal("failed")),
    timestamp: v.number(),
  }).index("by_transaction", ["transactionHash"])
    .index("by_meeting", ["meetingId"])
    .index("by_user", ["userId"]),

  // Security audit logs
  auditLogs: defineTable({
    userId: v.id("users"),
    action: v.string(),
    resource: v.string(),
    resourceId: v.optional(v.string()),
    ipAddress: v.optional(v.string()),
    userAgent: v.optional(v.string()),
    success: v.boolean(),
    details: v.optional(v.string()),
    timestamp: v.number(),
  }).index("by_user", ["userId"])
    .index("by_timestamp", ["timestamp"])
    .index("by_action", ["action"]),

  // Notifications
  notifications: defineTable({
    userId: v.id("users"),
    type: v.union(
      v.literal("meeting_invitation"),
      v.literal("meeting_reminder"),
      v.literal("meeting_started"),
      v.literal("meeting_ended"),
      v.literal("file_shared"),
      v.literal("poll_created")
    ),
    title: v.string(),
    message: v.string(),
    relatedId: v.optional(v.string()), // meeting ID, file ID, etc.
    isRead: v.boolean(),
    createdAt: v.number(),
  }).index("by_user", ["userId"])
    .index("by_type", ["type"])
    .index("by_read_status", ["isRead"]),
};

export default defineSchema({
  ...authTables,
  ...applicationTables,
});
