/**
 * Canonical microcopy dictionary for DocTools.
 *
 * Rules (see mem://project/branding):
 *  - No em-dashes; use pipes (|) or hyphens (-).
 *  - Sentence case for UI (not Title Case), except product/brand names.
 *  - Verbs first for actions: "Convert PDF", "Download file".
 *  - Reassure privacy: files processed locally in the browser.
 */

export const microcopy = {
  actions: {
    upload: "Upload file",
    uploadMultiple: "Upload files",
    download: "Download",
    downloadAll: "Download all",
    process: "Process",
    convert: "Convert",
    reset: "Start over",
    cancel: "Cancel",
    retry: "Try again",
    copy: "Copy",
    copied: "Copied to clipboard",
    share: "Share",
    save: "Save changes",
    delete: "Delete",
    remove: "Remove",
  },
  empty: {
    noResults: {
      title: "No results",
      description: "Try adjusting your filters or search terms.",
    },
    noFiles: {
      title: "No files yet",
      description: "Upload a file to get started. Everything runs in your browser.",
    },
    noHistory: {
      title: "Nothing here yet",
      description: "Your recent activity will appear here.",
    },
  },
  errors: {
    generic: {
      title: "Something went wrong",
      description: "The action could not be completed. Try again or reload the page.",
    },
    fileType: {
      title: "Unsupported file type",
      description: "Choose a file that matches the accepted formats listed above.",
    },
    fileSize: {
      title: "File too large",
      description: "Reduce the file size or try splitting it into smaller parts.",
    },
    network: {
      title: "Connection issue",
      description: "Check your internet connection and try again.",
    },
  },
  privacy: {
    inline: "Processed locally in your browser. Files never leave your device.",
    short: "Runs in your browser.",
  },
  loading: {
    default: "Loading...",
    processing: "Processing your file...",
    uploading: "Uploading...",
    generating: "Generating result...",
  },
} as const;

export type Microcopy = typeof microcopy;
