import { useState } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "../../convex/_generated/api";
import { toast } from "sonner";

interface PollPanelProps {
  meetingId: string;
}

export function PollPanel({ meetingId }: PollPanelProps) {
  const [showCreatePoll, setShowCreatePoll] = useState(false);
  const [newPoll, setNewPoll] = useState({
    question: "",
    options: ["", ""],
    allowMultiple: false,
    isAnonymous: true,
    duration: 0,
  });

  const polls = useQuery(api.polls.getMeetingPolls, { meetingId: meetingId as any });
  const createPoll = useMutation(api.polls.createPoll);
  const vote = useMutation(api.polls.vote);
  const endPoll = useMutation(api.polls.endPoll);

  const handleCreatePoll = async (e: React.FormEvent) => {
    e.preventDefault();
    
    const validOptions = newPoll.options.filter(opt => opt.trim());
    if (validOptions.length < 2) {
      toast.error("Please provide at least 2 options");
      return;
    }

    try {
      await createPoll({
        meetingId: meetingId as any,
        question: newPoll.question,
        options: validOptions,
        allowMultiple: newPoll.allowMultiple,
        isAnonymous: newPoll.isAnonymous,
        duration: newPoll.duration > 0 ? newPoll.duration : undefined,
      });

      setNewPoll({
        question: "",
        options: ["", ""],
        allowMultiple: false,
        isAnonymous: true,
        duration: 0,
      });
      setShowCreatePoll(false);
      toast.success("Poll created successfully!");
    } catch (error) {
      toast.error("Failed to create poll");
    }
  };

  const handleVote = async (pollId: string, selectedOptions: number[]) => {
    try {
      await vote({ pollId: pollId as any, selectedOptions });
      toast.success("Vote submitted!");
    } catch (error) {
      toast.error("Failed to submit vote");
    }
  };

  const handleEndPoll = async (pollId: string) => {
    try {
      await endPoll({ pollId: pollId as any });
      toast.success("Poll ended");
    } catch (error) {
      toast.error("Failed to end poll");
    }
  };

  const addOption = () => {
    setNewPoll({ ...newPoll, options: [...newPoll.options, ""] });
  };

  const removeOption = (index: number) => {
    if (newPoll.options.length > 2) {
      const newOptions = newPoll.options.filter((_, i) => i !== index);
      setNewPoll({ ...newPoll, options: newOptions });
    }
  };

  const updateOption = (index: number, value: string) => {
    const newOptions = [...newPoll.options];
    newOptions[index] = value;
    setNewPoll({ ...newPoll, options: newOptions });
  };

  return (
    <div className="p-4 h-full flex flex-col">
      {/* Create Poll Button */}
      <div className="mb-4">
        <button
          onClick={() => setShowCreatePoll(!showCreatePoll)}
          className="w-full p-3 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors"
        >
          {showCreatePoll ? "Cancel" : "Create Poll"}
        </button>
      </div>

      {/* Create Poll Form */}
      {showCreatePoll && (
        <div className="mb-4 p-4 bg-gray-50 rounded-lg">
          <form onSubmit={handleCreatePoll} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Question
              </label>
              <input
                type="text"
                required
                value={newPoll.question}
                onChange={(e) => setNewPoll({ ...newPoll, question: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                placeholder="Enter your question"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Options
              </label>
              {newPoll.options.map((option, index) => (
                <div key={index} className="flex gap-2 mb-2">
                  <input
                    type="text"
                    value={option}
                    onChange={(e) => updateOption(index, e.target.value)}
                    className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    placeholder={`Option ${index + 1}`}
                  />
                  {newPoll.options.length > 2 && (
                    <button
                      type="button"
                      onClick={() => removeOption(index)}
                      className="px-2 py-2 text-red-500 hover:text-red-700"
                    >
                      ✕
                    </button>
                  )}
                </div>
              ))}
              <button
                type="button"
                onClick={addOption}
                className="text-sm text-blue-500 hover:text-blue-700"
              >
                + Add Option
              </button>
            </div>

            <div className="space-y-2">
              <div className="flex items-center">
                <input
                  type="checkbox"
                  id="allowMultiple"
                  checked={newPoll.allowMultiple}
                  onChange={(e) => setNewPoll({ ...newPoll, allowMultiple: e.target.checked })}
                  className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                />
                <label htmlFor="allowMultiple" className="ml-2 text-sm text-gray-900">
                  Allow multiple selections
                </label>
              </div>

              <div className="flex items-center">
                <input
                  type="checkbox"
                  id="isAnonymous"
                  checked={newPoll.isAnonymous}
                  onChange={(e) => setNewPoll({ ...newPoll, isAnonymous: e.target.checked })}
                  className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                />
                <label htmlFor="isAnonymous" className="ml-2 text-sm text-gray-900">
                  Anonymous voting
                </label>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Duration (minutes, 0 for unlimited)
              </label>
              <input
                type="number"
                min="0"
                max="60"
                value={newPoll.duration}
                onChange={(e) => setNewPoll({ ...newPoll, duration: parseInt(e.target.value) || 0 })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>

            <button
              type="submit"
              className="w-full px-4 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 transition-colors"
            >
              Create Poll
            </button>
          </form>
        </div>
      )}

      {/* Polls List */}
      <div className="flex-1 overflow-y-auto">
        <h3 className="text-sm font-medium text-gray-900 mb-3">
          Active Polls ({polls?.filter(p => p.status === "active").length || 0})
        </h3>

        {polls?.length === 0 ? (
          <div className="text-center text-gray-500 py-8">
            <div className="text-4xl mb-2">📊</div>
            <p>No polls created yet</p>
          </div>
        ) : (
          <div className="space-y-4">
            {polls?.map((poll) => (
              <PollCard
                key={poll._id}
                poll={poll}
                onVote={(selectedOptions) => handleVote(poll._id, selectedOptions)}
                onEndPoll={() => handleEndPoll(poll._id)}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

interface PollCardProps {
  poll: any;
  onVote: (selectedOptions: number[]) => void;
  onEndPoll: () => void;
}

function PollCard({ poll, onVote, onEndPoll }: PollCardProps) {
  const [selectedOptions, setSelectedOptions] = useState<number[]>(poll.userVote || []);

  const handleOptionToggle = (optionIndex: number) => {
    if (poll.allowMultiple) {
      setSelectedOptions(prev => 
        prev.includes(optionIndex)
          ? prev.filter(i => i !== optionIndex)
          : [...prev, optionIndex]
      );
    } else {
      setSelectedOptions([optionIndex]);
    }
  };

  const handleSubmitVote = () => {
    if (selectedOptions.length > 0) {
      onVote(selectedOptions);
    }
  };

  const hasVoted = poll.userVote && poll.userVote.length > 0;
  const isActive = poll.status === "active";
  const isExpired = poll.endTime && Date.now() > poll.endTime;

  return (
    <div className="bg-white border border-gray-200 rounded-lg p-4">
      <div className="flex justify-between items-start mb-3">
        <h4 className="font-medium text-gray-900">{poll.question}</h4>
        <span className={`px-2 py-1 text-xs rounded-full ${
          isActive && !isExpired ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'
        }`}>
          {isActive && !isExpired ? 'Active' : 'Ended'}
        </span>
      </div>

      <div className="text-sm text-gray-500 mb-3">
        By {poll.creatorName} • {poll.totalVotes} votes
        {poll.endTime && (
          <span> • Ends {new Date(poll.endTime).toLocaleTimeString()}</span>
        )}
      </div>

      <div className="space-y-2 mb-4">
        {poll.options.map((option: string, index: number) => {
          const isSelected = selectedOptions.includes(index);
          const wasVoted = poll.userVote?.includes(index);
          
          return (
            <div key={index} className="flex items-center gap-3">
              <input
                type={poll.allowMultiple ? "checkbox" : "radio"}
                name={`poll-${poll._id}`}
                checked={isSelected}
                onChange={() => handleOptionToggle(index)}
                disabled={!isActive || isExpired || hasVoted}
                className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300"
              />
              <div className="flex-1">
                <div className="flex justify-between items-center">
                  <span className={`text-sm ${wasVoted ? 'font-medium' : ''}`}>
                    {option}
                  </span>
                  {hasVoted && (
                    <span className="text-xs text-gray-500">
                      {Math.round((poll.results?.[index]?.percentage || 0))}%
                    </span>
                  )}
                </div>
                {hasVoted && (
                  <div className="w-full bg-gray-200 rounded-full h-2 mt-1">
                    <div
                      className="bg-blue-500 h-2 rounded-full"
                      style={{ width: `${poll.results?.[index]?.percentage || 0}%` }}
                    ></div>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {isActive && !isExpired && !hasVoted && (
        <div className="flex gap-2">
          <button
            onClick={handleSubmitVote}
            disabled={selectedOptions.length === 0}
            className="flex-1 px-3 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            Vote
          </button>
          <button
            onClick={onEndPoll}
            className="px-3 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors"
          >
            End
          </button>
        </div>
      )}
    </div>
  );
}
