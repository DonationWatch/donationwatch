import { useEffect, useState } from "react";

const COPIED_RESET_MS = 2000;

/**
 * Copies text to the clipboard. `copied` stays true for a short time after a
 * successful copy; `copy` resolves to whether the copy worked.
 */
export const useCopyToClipboard = () => {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timeout = setTimeout(() => setCopied(false), COPIED_RESET_MS);
    return () => clearTimeout(timeout);
  }, [copied]);

  const copy = async (text: string): Promise<boolean> => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      return true;
    } catch (e) {
      console.error("Failed to copy to clipboard", e);
      return false;
    }
  };

  return { copied, copy };
};
