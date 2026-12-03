import { ProgressStatus } from "../enums";

// The plain words shown for each badge's progress status, on every screen
export const STATUS_LABEL: Record<ProgressStatus, string> = {
    [ProgressStatus.NotStarted]: "Not started",
    [ProgressStatus.InProgress]: "In progress",
    [ProgressStatus.Complete]: "Complete",
};

// The colour class of each badge's status tag (grey, amber, green), shared by every screen
export const STATUS_CLASS: Record<ProgressStatus, string> = {
    [ProgressStatus.NotStarted]: "tag",
    [ProgressStatus.InProgress]: "tag tag-progress",
    [ProgressStatus.Complete]: "tag tag-done",
};
