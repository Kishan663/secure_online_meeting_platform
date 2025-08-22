import { v } from "convex/values";
import { query, mutation } from "./_generated/server";
import { getAuthUserId } from "@convex-dev/auth/server";

// Get current user profile
export const getCurrentUser = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return null;

    const user = await ctx.db.get(userId);
    if (!user) return null;

    const profile = await ctx.db
      .query("profiles")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .unique();

    return {
      ...user,
      profile,
    };
  },
});

// Create or update user profile
export const updateProfile = mutation({
  args: {
    name: v.optional(v.string()),
    walletAddress: v.optional(v.string()),
    role: v.optional(v.union(v.literal("admin"), v.literal("host"), v.literal("participant"))),
    organization: v.optional(v.string()),
    department: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");

    // Update user name if provided
    if (args.name !== undefined) {
      await ctx.db.patch(userId, {
        name: args.name,
      });
    }

    // Handle profile data (excluding name)
    const profileArgs = {
      walletAddress: args.walletAddress,
      role: args.role,
      organization: args.organization,
      department: args.department,
    };

    const existingProfile = await ctx.db
      .query("profiles")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .unique();

    if (existingProfile) {
      await ctx.db.patch(existingProfile._id, {
        ...profileArgs,
        blockchainVerified: args.walletAddress ? false : existingProfile.blockchainVerified,
      });
    } else {
      await ctx.db.insert("profiles", {
        userId,
        role: (args.role as "admin" | "host" | "participant") || "participant",
        isVerified: false,
        blockchainVerified: false,
        createdAt: Date.now(),
        walletAddress: args.walletAddress,
        organization: args.organization,
        department: args.department,
      });
    }

    // Log the profile update
    await ctx.db.insert("auditLogs", {
      userId,
      action: "profile_update",
      resource: "profile",
      success: true,
      timestamp: Date.now(),
    });
  },
});

// Verify blockchain identity
export const verifyBlockchainIdentity = mutation({
  args: {
    walletAddress: v.string(),
    signature: v.string(),
    message: v.string(),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");

    // In a real implementation, you would verify the signature here
    // For now, we'll simulate the verification
    const isValidSignature = args.signature.length > 0;

    if (!isValidSignature) {
      throw new Error("Invalid signature");
    }

    const profile = await ctx.db
      .query("profiles")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .unique();

    if (profile) {
      await ctx.db.patch(profile._id, {
        walletAddress: args.walletAddress,
        blockchainVerified: true,
        isVerified: true,
      });
    }

    // Log the verification
    await ctx.db.insert("auditLogs", {
      userId,
      action: "blockchain_verification",
      resource: "identity",
      success: true,
      details: `Verified wallet: ${args.walletAddress}`,
      timestamp: Date.now(),
    });

    return { success: true };
  },
});

// Get user notifications
export const getNotifications = query({
  args: {
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return [];

    return await ctx.db
      .query("notifications")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .order("desc")
      .take(args.limit || 50);
  },
});

// Mark notification as read
export const markNotificationRead = mutation({
  args: {
    notificationId: v.id("notifications"),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");

    const notification = await ctx.db.get(args.notificationId);
    if (!notification || notification.userId !== userId) {
      throw new Error("Notification not found");
    }

    await ctx.db.patch(args.notificationId, {
      isRead: true,
    });
  },
});
