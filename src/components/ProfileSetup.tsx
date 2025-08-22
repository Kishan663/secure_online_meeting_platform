import { useState, useEffect } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { toast } from "sonner";

interface ProfileSetupProps {
	onComplete: () => void;
}

export function ProfileSetup({ onComplete }: ProfileSetupProps) {
	const currentUser = useQuery(api.users.getCurrentUser);
	const updateProfile = useMutation(api.users.updateProfile);
	const verifyBlockchain = useMutation(api.users.verifyBlockchainIdentity);

	const [formData, setFormData] = useState({
		walletAddress: currentUser?.profile?.walletAddress || "",
		role: currentUser?.profile?.role || "participant",
		organization: currentUser?.profile?.organization || "",
		department: currentUser?.profile?.department || "",
	});

	const [isVerifying, setIsVerifying] = useState(false);
	const [walletConnected, setWalletConnected] = useState(false);
	const [isBlockchainVerified, setIsBlockchainVerified] = useState(false);

	// Initialize verification state based on current user
	useEffect(() => {
		if (currentUser?.profile?.blockchainVerified) {
			setIsBlockchainVerified(true);
		}
	}, [currentUser?.profile?.blockchainVerified]);

	// Check if wallet is available
	const getProvider = () => {
		if ("solana" in window) {
			const provider = (window as any).solana;
			if (provider.isPhantom) {
				return provider;
			}
		}
		return null;
	};

	const connectWallet = async () => {
		try {
			const provider = getProvider();
			if (!provider) {
				toast.error("Please install Phantom wallet extension first");
				window.open("https://phantom.app/", "_blank");
				return;
			}

			const response = await provider.connect();
			const walletAddress = response.publicKey.toString();

			setFormData({ ...formData, walletAddress });
			setWalletConnected(true);
			toast.success("Wallet connected successfully!");
		} catch (error) {
			toast.error("Failed to connect wallet: " + (error as Error).message);
		}
	};

	const disconnectWallet = () => {
		setFormData({ ...formData, walletAddress: "" });
		setWalletConnected(false);
		setIsBlockchainVerified(false);
		toast.info("Wallet disconnected");
	};

	const handleSubmit = async (e: React.FormEvent) => {
		e.preventDefault();

		// Check if wallet is connected
		if (!formData.walletAddress) {
			toast.error("Please connect your wallet to complete signup");
			return;
		}

		// Check if wallet is verified
		if (!isBlockchainVerified && !currentUser?.profile?.blockchainVerified) {
			toast.error("Please verify your wallet by signing the message");
			return;
		}

		try {
			await updateProfile(formData);
			toast.success("Account created successfully!");
			onComplete();
		} catch (error) {
			toast.error("Failed to create account: " + (error as Error).message);
		}
	};

	const handleBlockchainVerification = async () => {
		if (!formData.walletAddress) {
			toast.error("Please connect your wallet first");
			return;
		}

		setIsVerifying(true);
		try {
			const provider = getProvider();
			if (!provider) {
				toast.error("Phantom wallet not found");
				return;
			}

			// Check if the connected wallet matches the form data
			if (provider.publicKey?.toString() !== formData.walletAddress) {
				toast.error("Connected wallet doesn't match the entered address");
				return;
			}

			// Create a verification message
			const message = `Verify identity for SecureMeet\nWallet: ${formData.walletAddress}\nTimestamp: ${Date.now()}`;
			const encodedMessage = new TextEncoder().encode(message);

			// Request signature from wallet
			const signatureResponse = await provider.signMessage(
				encodedMessage,
				"utf8"
			);
			const signature = Array.from(signatureResponse.signature as Uint8Array)
				.map((b: number) => b.toString(16).padStart(2, "0"))
				.join("");

			// Verify with backend
			await verifyBlockchain({
				walletAddress: formData.walletAddress,
				signature,
				message,
			});

			setIsBlockchainVerified(true);
			toast.success("Blockchain identity verified!");
		} catch (error) {
			if ((error as Error).message.includes("User rejected")) {
				toast.error("Verification cancelled by user");
			} else {
				toast.error("Verification failed: " + (error as Error).message);
			}
		} finally {
			setIsVerifying(false);
		}
	};

	return (
		<div className="max-w-2xl mx-auto p-6">
			<div className="bg-gray-800 rounded-lg shadow-lg p-8">
				<div className="text-center mb-8">
					<h2 className="text-3xl font-bold text-white mb-2">
						Create Your Account
					</h2>
					<p className="text-gray-300">
						Connect your Solana wallet and verify your identity to join SecureMeet
					</p>
				</div>

				{/* Wallet Connection Status */}
				{!walletConnected && (
					<div className="mb-6 p-4 bg-yellow-500/10 border border-yellow-500/20 rounded-lg">
						<div className="flex items-center space-x-2">
							<svg className="w-5 h-5 text-yellow-500" fill="currentColor" viewBox="0 0 20 20">
								<path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
							</svg>
							<span className="text-yellow-500 font-medium">Wallet Connection Required</span>
						</div>
						<p className="text-yellow-300 text-sm mt-1">
							You must connect and verify your Solana wallet to create an account
						</p>
					</div>
				)}

				<form onSubmit={(e) => void handleSubmit(e)} className="space-y-6">
					<div className="grid grid-cols-1 md:grid-cols-2 gap-6">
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
							/>
						</div>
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

					<div>
						<label className="block text-sm font-medium text-gray-300 mb-2">
							Solana Wallet Address
						</label>

						{!formData.walletAddress ? (
							<div className="space-y-3">
								<button
									type="button"
									onClick={() => void connectWallet()}
									className="w-full px-4 py-3 bg-gradient-to-r from-purple-500 to-purple-600 text-white rounded-lg hover:from-purple-600 hover:to-purple-700 transition-all flex items-center justify-center gap-2"
								>
									<svg
										className="w-5 h-5"
										fill="currentColor"
										viewBox="0 0 20 20"
									>
										<path
											fillRule="evenodd"
											d="M17.778 8.222c-4.296-4.296-11.26-4.296-15.556 0A1 1 0 01.808 6.808c5.076-5.077 13.308-5.077 18.384 0a1 1 0 01-1.414 1.414zM14.95 11.05a7 7 0 00-9.9 0 1 1 0 01-1.414-1.414 9 9 0 0112.728 0 1 1 0 01-1.414 1.414zM12.12 13.88a3 3 0 00-4.242 0 1 1 0 01-1.415-1.415 5 5 0 017.072 0 1 1 0 01-1.415 1.415zM9 16a1 1 0 011-1h.01a1 1 0 110 2H10a1 1 0 01-1-1z"
											clipRule="evenodd"
										/>
									</svg>
									Connect Phantom Wallet
								</button>
								<p className="text-sm text-gray-400 text-center">
									You need to connect your Solana wallet to verify your identity
								</p>
							</div>
						) : (
							<div className="space-y-3">
								<div className="flex items-center justify-between p-3 bg-gray-700 rounded-lg border border-green-500">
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
											<p className="text-white font-medium">Wallet Connected</p>
											<p className="text-sm text-gray-400 font-mono">
												{formData.walletAddress.slice(0, 8)}...
												{formData.walletAddress.slice(-8)}
											</p>
										</div>
									</div>
									<button
										type="button"
										onClick={disconnectWallet}
										className="px-3 py-1 text-sm text-gray-400 hover:text-white transition-colors"
									>
										Disconnect
									</button>
								</div>

								<button
									type="button"
									onClick={() => void handleBlockchainVerification()}
									disabled={isVerifying || !formData.walletAddress || isBlockchainVerified || currentUser?.profile?.blockchainVerified}
									className={`w-full px-4 py-2 text-white rounded-lg disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2 ${
										isBlockchainVerified || currentUser?.profile?.blockchainVerified
											? 'bg-green-500 hover:bg-green-600'
											: 'bg-purple-500 hover:bg-purple-600'
									}`}
								>
									{isVerifying ? (
										<>
											<div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
											Verifying...
										</>
									) : isBlockchainVerified || currentUser?.profile?.blockchainVerified ? (
										<>
											<svg
												className="w-4 h-4"
												fill="currentColor"
												viewBox="0 0 20 20"
											>
												<path
													fillRule="evenodd"
													d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
													clipRule="evenodd"
												/>
											</svg>
											Verified
										</>
									) : (
										<>
											<svg
												className="w-4 h-4"
												fill="none"
												stroke="currentColor"
												viewBox="0 0 24 24"
											>
												<path
													strokeLinecap="round"
													strokeLinejoin="round"
													strokeWidth={2}
													d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
												/>
											</svg>
											Sign Message to Verify
										</>
									)}
								</button>
							</div>
						)}

						<p className="text-sm text-gray-400 mt-2">
							🔒 Your wallet signature proves ownership without exposing private
							keys
						</p>
					</div>

					{(isBlockchainVerified || currentUser?.profile?.blockchainVerified) && (
						<div className="bg-green-500/10 border border-green-500/20 rounded-lg p-4">
							<div className="flex items-center">
								<div className="w-5 h-5 bg-green-500 rounded-full flex items-center justify-center mr-3">
									<svg
										className="w-3 h-3 text-white"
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
									<h4 className="text-sm font-medium text-green-400">
										Blockchain Verified
									</h4>
									<p className="text-sm text-green-300">
										Your identity has been verified on the blockchain
									</p>
								</div>
							</div>
						</div>
					)}

					<div className="flex justify-end pt-6">
						<button
							type="submit"
							disabled={!formData.walletAddress || (!isBlockchainVerified && !currentUser?.profile?.blockchainVerified)}
							className="px-6 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
						>
							Sign Up
						</button>
					</div>
				</form>
			</div>
		</div>
	);
}
