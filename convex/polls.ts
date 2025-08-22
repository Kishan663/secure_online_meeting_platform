import { v } from "convex/values";
import { query, mutation } from "./_generated/server";
import { getAuthUserId } from "@convex-dev/auth/server";

// Create a poll in a meeting
export const createPoll = mutation({
  args: {
    meetingId: v.id("meetings"),
    question: v.string(),
    options: v.array(v.string()),
    allowMultiple: v.boolean(),
    isAnonymous: v.boolean(),
    duration: v.optional(v.number()), // in minutes
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");

    // Verify user is in the meeting and has permission
    const participant = await ctx.db
      .query("participants")
      .withIndex("by_meeting_and_user", (q) => 
        q.eq("meetingId", args.meetingId).eq("userId", userId)
      )
      .unique();

    if (!participant || (!participant.permissions.canVote && participant.role !== "host")) {
      throw new Error("No permission to create polls");
    }

    const endTime = args.duration ? Date.now() + (args.duration * 60 * 1000) : undefined;

    const pollId = await ctx.db.insert("polls", {
      meetingId: args.meetingId,
      creatorId: userId,
      question: args.question,
      options: args.options,
      allowMultiple: args.allowMultiple,
      isAnonymous: args.isAnonymous,
      status: "active",
      endTime,
      createdAt: Date.now(),
    });

    // Notify all participants about the new poll
    const participants = await ctx.db
      .query("participants")
      .withIndex("by_meeting", (q) => q.eq("meetingId", args.meetingId))
      .collect();

    for (const p of participants) {
      if (p.userId !== userId) {
        await ctx.db.insert("notifications", {
          userId: p.userId,
          type: "poll_created",
          title: "New Poll Created",
          message: `Vote on: ${args.question}`,
          relatedId: pollId,
          isRead: false,
          createdAt: Date.now(),
        });
      }
    }

    return pollId;
  },
});

// Vote on a poll
export const vote = mutation({
  args: {
    pollId: v.id("polls"),
    selectedOptions: v.array(v.number()),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");

    const poll = await ctx.db.get(args.pollId);
    if (!poll) throw new Error("Poll not found");

    if (poll.status !== "active") {
      throw new Error("Poll is not active");
    }

    if (poll.endTime && Date.now() > poll.endTime) {
      throw new Error("Poll has ended");
    }

    // Verify user is in the meeting
    const participant = await ctx.db
      .query("participants")
      .withIndex("by_meeting_and_user", (q) => 
        q.eq("meetingId", poll.meetingId).eq("userId", userId)
      )
      .unique();

    if (!participant || !participant.permissions.canVote) {
      throw new Error("No permission to vote");
    }

    // Check if user already voted
    const existingVote = await ctx.db
      .query("votes")
      .withIndex("by_poll_and_voter", (q) => 
        q.eq("pollId", args.pollId).eq("voterId", userId)
      )
      .unique();

    if (existingVote) {
      // Update existing vote
      await ctx.db.patch(existingVote._id, {
        selectedOptions: args.selectedOptions,
        timestamp: Date.now(),
      });
    } else {
      // Create new vote
      await ctx.db.insert("votes", {
        pollId: args.pollId,
        voterId: userId,
        selectedOptions: args.selectedOptions,
        timestamp: Date.now(),
      });
    }

    return { success: true };
  },
});

// Get poll results
export const getPollResults = query({
  args: {
    pollId: v.id("polls"),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return null;

    const poll = await ctx.db.get(args.pollId);
    if (!poll) return null;

    // Verify user has access to the meeting
    const participant = await ctx.db
      .query("participants")
      .withIndex("by_meeting_and_user", (q) => 
        q.eq("meetingId", poll.meetingId).eq("userId", userId)
      )
      .unique();

    if (!participant) return null;

    const votes = await ctx.db
      .query("votes")
      .withIndex("by_poll", (q) => q.eq("pollId", args.pollId))
      .collect();

    // Calculate results
    const results = poll.options.map((option, index) => {
      const count = votes.filter(vote => vote.selectedOptions.includes(index)).length;
      return {
        option,
        count,
        percentage: votes.length > 0 ? (count / votes.length) * 100 : 0,
      };
    });

    const creator = await ctx.db.get(poll.creatorId);
    const userVote = votes.find(vote => vote.voterId === userId);

    return {
      ...poll,
      creatorName: creator?.name || creator?.email || "Unknown",
      results,
      totalVotes: votes.length,
      userVote: userVote?.selectedOptions || null,
    };
  },
});

// Get active polls for a meeting
export const getMeetingPolls = query({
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

    const polls = await ctx.db
      .query("polls")
      .withIndex("by_meeting", (q) => q.eq("meetingId", args.meetingId))
      .collect();

    const pollsWithResults = await Promise.all(
      polls.map(async (poll) => {
        const votes = await ctx.db
          .query("votes")
          .withIndex("by_poll", (q) => q.eq("pollId", poll._id))
          .collect();

        const creator = await ctx.db.get(poll.creatorId);
        const userVote = votes.find(vote => vote.voterId === userId);

        return {
          ...poll,
          creatorName: creator?.name || creator?.email || "Unknown",
          totalVotes: votes.length,
          userVote: userVote?.selectedOptions || null,
        };
      })
    );

    return pollsWithResults.sort((a, b) => b.createdAt - a.createdAt);
  },
});

// End a poll
export const endPoll = mutation({
  args: {
    pollId: v.id("polls"),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");

    const poll = await ctx.db.get(args.pollId);
    if (!poll) throw new Error("Poll not found");

    // Only creator or meeting host can end the poll
    const meeting = await ctx.db.get(poll.meetingId);
    if (!meeting) throw new Error("Meeting not found");

    if (poll.creatorId !== userId && meeting.hostId !== userId) {
      throw new Error("No permission to end this poll");
    }

    await ctx.db.patch(args.pollId, {
      status: "ended",
    });

    return { success: true };
  },
});
