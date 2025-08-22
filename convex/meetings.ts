import { v } from "convex/values";
import { query, mutation, action } from "./_generated/server";
import { getAuthUserId } from "@convex-dev/auth/server";
import { internal } from "./_generated/api";

// Create a new meeting
export const createMeeting = mutation({
  args: {
    title: v.string(),
    description: v.optional(v.string()),
    scheduledTime: v.number(),
    duration: v.number(),
    meetingType: v.union(v.literal("public"), v.literal("private"), v.literal("confidential")),
    maxParticipants: v.number(),
    requiresApproval: v.boolean(),
    recordingEnabled: v.boolean(),
    encryptionLevel: v.union(v.literal("standard"), v.literal("enhanced"), v.literal("military")),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");

    // Check if user has host permissions
    const profile = await ctx.db
      .query("profiles")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .unique();

    if (!profile || (profile.role !== "host" && profile.role !== "admin")) {
      throw new Error("Insufficient permissions to create meetings");
    }

    // Generate access code for private meetings
    const accessCode = args.meetingType !== "public" 
      ? Math.random().toString(36).substring(2, 8).toUpperCase()
      : undefined;

    const meetingId = await ctx.db.insert("meetings", {
      ...args,
      hostId: userId,
      status: "scheduled",
      accessCode,
      createdAt: Date.now(),
    });

    // Add host as participant
    await ctx.db.insert("participants", {
      meetingId,
      userId,
      role: "host",
      status: "accepted",
      permissions: {
        canShare: true,
        canRecord: true,
        canChat: true,
        canVote: true,
      },
      invitedAt: Date.now(),
    });

    // Schedule blockchain transaction for meeting creation
    await ctx.scheduler.runAfter(0, internal.blockchain.createMeetingOnChain, {
      meetingId,
      hostId: userId,
    });

    // Log the meeting creation
    await ctx.db.insert("auditLogs", {
      userId,
      action: "meeting_created",
      resource: "meeting",
      resourceId: meetingId,
      success: true,
      timestamp: Date.now(),
    });

    return meetingId;
  },
});

// Get meetings for current user
export const getUserMeetings = query({
  args: {
    status: v.optional(v.union(v.literal("scheduled"), v.literal("active"), v.literal("ended"))),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return [];

    // Get current user's profile to check organization
    const userProfile = await ctx.db
      .query("profiles")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .unique();

    // Get meetings where user is a participant
    const participations = await ctx.db
      .query("participants")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect();

    const participantMeetingIds = participations.map(p => p.meetingId);
    
    // Get organization meetings (if user has an organization)
    let organizationMeetingIds: any[] = [];
    if (userProfile?.organization) {
      // Find all users in the same organization
      const orgUsers = await ctx.db
        .query("profiles")
        .filter((q) => q.eq(q.field("organization"), userProfile.organization))
        .collect();

      const orgUserIds = orgUsers.map(p => p.userId);

      // Get all meetings hosted by organization members
      const orgMeetings = await ctx.db
        .query("meetings")
        .filter((q) => 
          q.and(
            q.or(...orgUserIds.map(id => q.eq(q.field("hostId"), id))),
            q.neq(q.field("meetingType"), "confidential") // Exclude confidential meetings
          )
        )
        .collect();

      organizationMeetingIds = orgMeetings.map(m => m._id);
    }

    // Combine and deduplicate meeting IDs
    const allMeetingIds = [...new Set([...participantMeetingIds, ...organizationMeetingIds])];
    
    const meetings = await Promise.all(
      allMeetingIds.map(async (meetingId) => {
        const meeting = await ctx.db.get(meetingId);
        if (!meeting || !('hostId' in meeting) || !('status' in meeting)) return null; // Ensure it's a meeting object
        
        if (args.status && meeting.status !== args.status) return null;
        
        const host = await ctx.db.get(meeting.hostId);
        const hostProfile = await ctx.db
          .query("profiles")
          .withIndex("by_user", (q) => q.eq("userId", meeting.hostId))
          .unique();
        
        const participantCount = await ctx.db
          .query("participants")
          .withIndex("by_meeting", (q) => q.eq("meetingId", meetingId))
          .collect();

        // Check if user is a participant
        const isParticipant = participantMeetingIds.includes(meetingId);
        
        return {
          ...meeting,
          hostName: (host && 'name' in host) ? (host.name || host.email || "Unknown") : "Unknown",
          hostOrganization: hostProfile?.organization || "Unknown",
          participantCount: participantCount.length,
          isParticipant,
          canJoinDirectly: isParticipant || meeting.meetingType === "public",
        };
      })
    );

    return meetings.filter(Boolean).sort((a, b) => (b!.scheduledTime || 0) - (a!.scheduledTime || 0));
  },
});

// Join a meeting
export const joinMeeting = mutation({
  args: {
    meetingId: v.id("meetings"),
    accessCode: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");

    const meeting = await ctx.db.get(args.meetingId);
    if (!meeting) throw new Error("Meeting not found");

    // Check if user is already a participant
    const existingParticipant = await ctx.db
      .query("participants")
      .withIndex("by_meeting_and_user", (q) => 
        q.eq("meetingId", args.meetingId).eq("userId", userId)
      )
      .unique();

    // Check access code for private meetings (only for new participants)
    if (!existingParticipant && meeting.meetingType !== "public" && meeting.accessCode !== args.accessCode) {
      throw new Error("Invalid access code");
    }

    // Check if meeting is active
    if (meeting.status !== "active" && meeting.status !== "scheduled") {
      throw new Error("Meeting is not available");
    }

    if (existingParticipant) {
      // Update status to in_lobby first if meeting requires approval
      const targetStatus = meeting.requiresApproval && existingParticipant.role !== "host" ? "in_lobby" : "joined";
      await ctx.db.patch(existingParticipant._id, {
        status: targetStatus,
        joinedAt: targetStatus === "joined" ? Date.now() : undefined,
        lobbyJoinedAt: targetStatus === "in_lobby" ? Date.now() : undefined,
      });
    } else {
      // Add as new participant
      const targetStatus = meeting.requiresApproval ? "in_lobby" : "joined";
      await ctx.db.insert("participants", {
        meetingId: args.meetingId,
        userId,
        role: "participant",
        status: targetStatus,
        permissions: {
          canShare: false,
          canRecord: false,
          canChat: true,
          canVote: true,
        },
        invitedAt: Date.now(),
        joinedAt: targetStatus === "joined" ? Date.now() : undefined,
        lobbyJoinedAt: targetStatus === "in_lobby" ? Date.now() : undefined,
      });
    }

    // Update meeting status to active if it was scheduled
    if (meeting.status === "scheduled") {
      await ctx.db.patch(args.meetingId, {
        status: "active",
      });
    }

    // Log the join action
    await ctx.db.insert("auditLogs", {
      userId,
      action: "meeting_joined",
      resource: "meeting",
      resourceId: args.meetingId,
      success: true,
      timestamp: Date.now(),
    });

    return { success: true };
  },
});

// Leave a meeting
export const leaveMeeting = mutation({
  args: {
    meetingId: v.id("meetings"),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");

    const participant = await ctx.db
      .query("participants")
      .withIndex("by_meeting_and_user", (q) => 
        q.eq("meetingId", args.meetingId).eq("userId", userId)
      )
      .unique();

    if (!participant) throw new Error("Not a participant in this meeting");

    await ctx.db.patch(participant._id, {
      status: "left",
      leftAt: Date.now(),
    });

    // Log the leave action
    await ctx.db.insert("auditLogs", {
      userId,
      action: "meeting_left",
      resource: "meeting",
      resourceId: args.meetingId,
      success: true,
      timestamp: Date.now(),
    });

    return { success: true };
  },
});

// Get meeting details with participants
export const getMeetingDetails = query({
  args: {
    meetingId: v.id("meetings"),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return null;

    const meeting = await ctx.db.get(args.meetingId);
    if (!meeting) return null;

    // Check if user has access to this meeting
    const participant = await ctx.db
      .query("participants")
      .withIndex("by_meeting_and_user", (q) => 
        q.eq("meetingId", args.meetingId).eq("userId", userId)
      )
      .unique();

    if (!participant && meeting.hostId !== userId) {
      return null; // No access
    }

    const participants = await ctx.db
      .query("participants")
      .withIndex("by_meeting", (q) => q.eq("meetingId", args.meetingId))
      .collect();

    const participantDetails = await Promise.all(
      participants.map(async (p) => {
        const user = await ctx.db.get(p.userId);
        return {
          ...p,
          userName: user?.name || user?.email || "Unknown",
          userEmail: user?.email,
        };
      })
    );

    const host = await ctx.db.get(meeting.hostId);

    return {
      ...meeting,
      hostName: host?.name || host?.email || "Unknown",
      participants: participantDetails,
      currentUserRole: participant?.role || (meeting.hostId === userId ? "host" : null),
    };
  },
});

// Send chat message
export const sendMessage = mutation({
  args: {
    meetingId: v.id("meetings"),
    content: v.string(),
    messageType: v.optional(v.union(v.literal("text"), v.literal("system"))),
    replyTo: v.optional(v.id("messages")),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");

    // Verify user is in the meeting
    const participant = await ctx.db
      .query("participants")
      .withIndex("by_meeting_and_user", (q) => 
        q.eq("meetingId", args.meetingId).eq("userId", userId)
      )
      .unique();

    if (!participant || !participant.permissions.canChat) {
      throw new Error("No permission to send messages");
    }

    const messageId = await ctx.db.insert("messages", {
      meetingId: args.meetingId,
      senderId: userId,
      content: args.content,
      messageType: args.messageType || "text",
      isEncrypted: false, // TODO: Implement encryption
      timestamp: Date.now(),
      replyTo: args.replyTo,
    });

    return messageId;
  },
});

// Get chat messages for a meeting
export const getMessages = query({
  args: {
    meetingId: v.id("meetings"),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return [];

    // Verify user has access to the meeting
    const participant = await ctx.db
      .query("participants")
      .withIndex("by_meeting_and_user", (q) => 
        q.eq("meetingId", args.meetingId).eq("userId", userId)
      )
      .unique();

    if (!participant) return [];

    const messages = await ctx.db
      .query("messages")
      .withIndex("by_meeting", (q) => q.eq("meetingId", args.meetingId))
      .order("desc")
      .take(args.limit || 100);

    const messagesWithSender = await Promise.all(
      messages.map(async (message) => {
        const sender = await ctx.db.get(message.senderId);
        return {
          ...message,
          senderName: sender?.name || sender?.email || "Unknown",
        };
      })
    );

    return messagesWithSender.reverse();
  },
});

// Get lobby participants waiting for approval
export const getLobbyParticipants = query({
  args: {
    meetingId: v.id("meetings"),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return [];

    // Check if user is host or co-host
    const meeting = await ctx.db.get(args.meetingId);
    if (!meeting) return [];

    const userParticipant = await ctx.db
      .query("participants")
      .withIndex("by_meeting_and_user", (q) => 
        q.eq("meetingId", args.meetingId).eq("userId", userId)
      )
      .unique();

    const isHostOrCoHost = meeting.hostId === userId || 
                          (userParticipant && (userParticipant.role === "host" || userParticipant.role === "co-host"));

    if (!isHostOrCoHost) return [];

    // Get participants in lobby
    const lobbyParticipants = await ctx.db
      .query("participants")
      .withIndex("by_meeting", (q) => q.eq("meetingId", args.meetingId))
      .filter((q) => q.eq(q.field("status"), "in_lobby"))
      .collect();

    const participantDetails = await Promise.all(
      lobbyParticipants.map(async (p) => {
        const user = await ctx.db.get(p.userId);
        return {
          ...p,
          userName: user?.name || user?.email || "Unknown",
          userEmail: user?.email,
        };
      })
    );

    return participantDetails;
  },
});

// Approve participant from lobby
export const approveParticipant = mutation({
  args: {
    meetingId: v.id("meetings"),
    participantId: v.id("participants"),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");

    // Check if user is host or co-host
    const meeting = await ctx.db.get(args.meetingId);
    if (!meeting) throw new Error("Meeting not found");

    const userParticipant = await ctx.db
      .query("participants")
      .withIndex("by_meeting_and_user", (q) => 
        q.eq("meetingId", args.meetingId).eq("userId", userId)
      )
      .unique();

    const isHostOrCoHost = meeting.hostId === userId || 
                          (userParticipant && (userParticipant.role === "host" || userParticipant.role === "co-host"));

    if (!isHostOrCoHost) {
      throw new Error("Only hosts and co-hosts can approve participants");
    }

    // Update participant status
    await ctx.db.patch(args.participantId, {
      status: "joined",
      joinedAt: Date.now(),
    });

    // Log the approval action
    await ctx.db.insert("auditLogs", {
      userId,
      action: "participant_approved",
      resource: "meeting",
      resourceId: args.meetingId,
      success: true,
      timestamp: Date.now(),
    });

    return { success: true };
  },
});

// Deny participant from lobby
export const denyParticipant = mutation({
  args: {
    meetingId: v.id("meetings"),
    participantId: v.id("participants"),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");

    // Check if user is host or co-host
    const meeting = await ctx.db.get(args.meetingId);
    if (!meeting) throw new Error("Meeting not found");

    const userParticipant = await ctx.db
      .query("participants")
      .withIndex("by_meeting_and_user", (q) => 
        q.eq("meetingId", args.meetingId).eq("userId", userId)
      )
      .unique();

    const isHostOrCoHost = meeting.hostId === userId || 
                          (userParticipant && (userParticipant.role === "host" || userParticipant.role === "co-host"));

    if (!isHostOrCoHost) {
      throw new Error("Only hosts and co-hosts can deny participants");
    }

    // Remove participant from meeting
    await ctx.db.delete(args.participantId);

    // Log the denial action
    await ctx.db.insert("auditLogs", {
      userId,
      action: "participant_denied",
      resource: "meeting",
      resourceId: args.meetingId,
      success: true,
      timestamp: Date.now(),
    });

    return { success: true };
  },
});
