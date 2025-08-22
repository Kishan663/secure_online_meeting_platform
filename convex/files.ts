import { v } from "convex/values";
import { query, mutation } from "./_generated/server";
import { getAuthUserId } from "@convex-dev/auth/server";

// Generate upload URL for file sharing
export const generateUploadUrl = mutation({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");

    return await ctx.storage.generateUploadUrl();
  },
});

// Share a file in a meeting
export const shareFile = mutation({
  args: {
    meetingId: v.id("meetings"),
    fileName: v.string(),
    fileSize: v.number(),
    fileType: v.string(),
    storageId: v.id("_storage"),
    accessLevel: v.union(v.literal("public"), v.literal("participants"), v.literal("hosts")),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");

    // Verify user is in the meeting and has permission to share
    const participant = await ctx.db
      .query("participants")
      .withIndex("by_meeting_and_user", (q) => 
        q.eq("meetingId", args.meetingId).eq("userId", userId)
      )
      .unique();

    if (!participant || !participant.permissions.canShare) {
      throw new Error("No permission to share files");
    }

    const fileId = await ctx.db.insert("sharedFiles", {
      meetingId: args.meetingId,
      uploaderId: userId,
      fileName: args.fileName,
      fileSize: args.fileSize,
      fileType: args.fileType,
      storageId: args.storageId,
      accessLevel: args.accessLevel,
      isEncrypted: false, // TODO: Implement encryption
      uploadedAt: Date.now(),
    });

    // Create notification for participants
    const participants = await ctx.db
      .query("participants")
      .withIndex("by_meeting", (q) => q.eq("meetingId", args.meetingId))
      .collect();

    for (const p of participants) {
      if (p.userId !== userId) {
        await ctx.db.insert("notifications", {
          userId: p.userId,
          type: "file_shared",
          title: "New File Shared",
          message: `${args.fileName} has been shared in the meeting`,
          relatedId: fileId,
          isRead: false,
          createdAt: Date.now(),
        });
      }
    }

    // Log the file share
    await ctx.db.insert("auditLogs", {
      userId,
      action: "file_shared",
      resource: "file",
      resourceId: fileId,
      success: true,
      details: `Shared file: ${args.fileName}`,
      timestamp: Date.now(),
    });

    return fileId;
  },
});

// Get shared files for a meeting
export const getMeetingFiles = query({
  args: {
    meetingId: v.id("meetings"),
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

    const files = await ctx.db
      .query("sharedFiles")
      .withIndex("by_meeting", (q) => q.eq("meetingId", args.meetingId))
      .collect();

    const filesWithUrls = await Promise.all(
      files.map(async (file) => {
        const url = await ctx.storage.getUrl(file.storageId);
        const uploader = await ctx.db.get(file.uploaderId);
        
        return {
          ...file,
          url,
          uploaderName: uploader?.name || uploader?.email || "Unknown",
        };
      })
    );

    return filesWithUrls.sort((a, b) => b.uploadedAt - a.uploadedAt);
  },
});

// Delete a shared file
export const deleteFile = mutation({
  args: {
    fileId: v.id("sharedFiles"),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");

    const file = await ctx.db.get(args.fileId);
    if (!file) throw new Error("File not found");

    // Check if user is the uploader or meeting host
    const meeting = await ctx.db.get(file.meetingId);
    if (!meeting) throw new Error("Meeting not found");

    if (file.uploaderId !== userId && meeting.hostId !== userId) {
      throw new Error("No permission to delete this file");
    }

    await ctx.db.delete(args.fileId);

    // Log the file deletion
    await ctx.db.insert("auditLogs", {
      userId,
      action: "file_deleted",
      resource: "file",
      resourceId: args.fileId,
      success: true,
      details: `Deleted file: ${file.fileName}`,
      timestamp: Date.now(),
    });

    return { success: true };
  },
});
