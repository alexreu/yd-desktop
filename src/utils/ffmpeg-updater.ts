export const updateFFmpeg = async (): Promise<void> => {
  try {
    await window.electronAPI.updateFFmpeg();
    // Wait for the update to complete
    await new Promise((resolve) => setTimeout(resolve, 1000));
    // Reload the application
    window.location.reload();
  } catch (error) {
    console.error("Failed to update FFmpeg:", error);
    throw error;
  }
};
