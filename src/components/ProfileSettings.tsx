import { useState, useEffect } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { toast } from "sonner";

interface ProfileSettingsProps {
	onClose: () => void;
}

export function ProfileSettings({ onClose }: ProfileSettingsProps) {
	const currentUser = useQuery(api.users.getCurrentUser);
	const updateProfile = useMutation(api.users.updateProfile);

	const [formData, setFormData] = useState({
		name: "",
		organization: "",
		role: "participant" as "participant" | "host" | "admin",
		department: "",
		walletAddress: "",
	});

	// Initialize form data with current user data
	useEffect(() => {
		if (currentUser?.profile) {
			setFormData({
				name: currentUser.name || "",
				organization: currentUser.profile.organization || "",
				role: currentUser.profile.role || "participant",
				department: currentUser.profile.department || "",
				walletAddress: currentUser.profile.walletAddress || "",
			});
		}
	}, [currentUser]);

	const handleSubmit = async (e: React.FormEvent) => {
		e.preventDefault();

		try {
			await updateProfile(formData);
			toast.success("Profile updated successfully!");
			onClose();
		} catch (error) {
			toast.error("Failed to update profile: " + (error as Error).message);
		}
	};

	return (
		<div className="max-w-2xl mx-auto p-6">
			<div className="bg-gray-800 rounded-lg shadow-lg p-8 relative">
				{/* Close Button */}
				<button
					onClick={onClose}
					className="absolute top-4 right-4 text-gray-400 hover:text-white transition-colors"
				>
					<svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
						<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
					</svg>
				</button>

				<div className="text-center mb-8">
					<h2 className="text-3xl font-bold text-white mb-2">
						Profile Settings
					</h2>
					<p className="text-gray-300">
						Update your profile information
					</p>
				</div>

				<form onSubmit={(e) => void handleSubmit(e)} className="space-y-6">
					<div className="grid grid-cols-1 md:grid-cols-2 gap-6">
						<div>
							<label className="block text-sm font-medium text-gray-300 mb-2">
								Username
							</label>
							<input
								type="text"
								value={formData.name}
								onChange={(e) =>
									setFormData({ ...formData, name: e.target.value })
								}
								className="w-full px-4 py-2 border border-gray-600 bg-gray-700 text-white rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
								placeholder="Your username"
								required
							/>
						</div>

						<div>
							<label className="block text-sm font-medium text-gray-300 mb-2">
								Role
							</label>
							<select
								value={formData.role}
								onChange={(e) =>
									setFormData({ ...formData, role: e.target.value as any })
								}
								className="w-full px-4 py-2 border border-gray-600 bg-gray-700 text-white rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
							>
								<option value="participant">Participant</option>
								<option value="host">Host</option>
								<option value="admin">Admin</option>
							</select>
						</div>

						<div>
							<label className="block text-sm font-medium text-gray-300 mb-2">
								Organization
							</label>
							<input
								type="text"
								value={formData.organization}
								onChange={(e) =>
									setFormData({ ...formData, organization: e.target.value })
								}
								className="w-full px-4 py-2 border border-gray-600 bg-gray-700 text-white rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
								placeholder="Your organization"
								required
							/>
						</div>

						<div>
							<label className="block text-sm font-medium text-gray-300 mb-2">
								Department
							</label>
							<input
								type="text"
								value={formData.department}
								onChange={(e) =>
									setFormData({ ...formData, department: e.target.value })
								}
								className="w-full px-4 py-2 border border-gray-600 bg-gray-700 text-white rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
								placeholder="Your department"
							/>
						</div>
					</div>

					{/* Wallet Information Display */}
					{formData.walletAddress && (
						<div className="bg-gray-700 rounded-lg p-4">
							<label className="block text-sm font-medium text-gray-300 mb-2">
								Connected Wallet
							</label>
							<div className="flex items-center justify-between p-3 bg-gray-600 rounded-lg border border-green-500">
								<div className="flex items-center gap-3">
									<div className="w-8 h-8 bg-green-500 rounded-full flex items-center justify-center">
										<svg
											className="w-4 h-4 text-white"
											fill="currentColor"
											viewBox="0 0 20 20"
										>
											<path
												fillRule="evenodd"
												d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
												clipRule="evenodd"
											/>
										</svg>
									</div>
									<div>
										<p className="text-white font-medium">Wallet Connected & Verified</p>
										<p className="text-sm text-gray-400 font-mono">
											{formData.walletAddress.slice(0, 8)}...
											{formData.walletAddress.slice(-8)}
										</p>
									</div>
								</div>
							</div>
						</div>
					)}

					<div className="flex justify-end pt-6">
						<button
							type="submit"
							className="px-6 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors"
						>
							Save Changes
						</button>
					</div>
				</form>
			</div>
		</div>
	);
}
