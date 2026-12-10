import { z } from "zod";

const isGoogleMeetUrl = (value) => {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname === "meet.google.com";
  } catch {
    return false;
  }
};

export const scheduleInterviewSchema = z.object({
  scheduledAt: z
    .string()
    .refine((val) => !Number.isNaN(Date.parse(val)), "Invalid interview date/time"),
  duration: z.coerce
    .number()
    .int()
    .min(5, "Interview duration must be at least 5 minutes")
    .max(240, "Interview duration cannot exceed 240 minutes")
    .optional()
    .default(30),
  mode: z
    .string()
    .trim()
    .transform((val) => val.toUpperCase())
    .pipe(z.enum(["ONLINE", "OFFLINE"])),
  panelistName: z
    .string()
    .trim()
    .min(2, "Interviewer / Panelist name is required")
    .max(100, "Interviewer name is too long"),
  meetLinkOrVenue: z
    .string()
    .trim()
    .max(500, "Meeting link or venue is too long")
    .optional()
    .default(""),
  instructions: z
    .string()
    .trim()
    .max(1000, "Instructions cannot exceed 1000 characters")
    .optional()
    .default(""),
}).superRefine((interview, context) => {
  if (interview.mode !== "ONLINE") return;

  if (!isGoogleMeetUrl(interview.meetLinkOrVenue)) {
    context.addIssue({
      code: "custom",
      path: ["meetLinkOrVenue"],
      message: "Enter a valid Google Meet URL for online interviews",
    });
  }
});

export const updateInterviewWorkflowSchema = z.object({
  notificationsSent: z.boolean().optional(),
  participantsJoined: z.boolean().optional(),
  interviewConducted: z.boolean().optional(),
  interviewNotes: z
    .string()
    .trim()
    .max(3000, "Interview notes cannot exceed 3000 characters")
    .optional(),
  meetLinkOrVenue: z
    .string()
    .trim()
    .max(500, "Meeting link is too long")
    .refine(isGoogleMeetUrl, "Enter a valid Google Meet URL")
    .optional(),
});

export const evaluateCandidateSchema = z.object({
  scores: z.object({
    communication: z.number().min(0).max(10),
    technical: z.number().min(0).max(10),
    confidence: z.number().min(0).max(10),
    problemSolving: z.number().min(0).max(10),
  }),
  feedback: z
    .string()
    .trim()
    .max(2000, "Feedback cannot exceed 2000 characters")
    .optional()
    .default(""),
  interviewNotes: z
    .string()
    .trim()
    .max(3000, "Interview notes cannot exceed 3000 characters")
    .optional(),
  decision: z
    .string()
    .trim()
    .transform((val) => {
      const normalized = val.toUpperCase().replace(/\s+/g, "_");
      if (normalized === "SHORTLIST") return "SHORTLISTED";
      if (normalized === "HOLD") return "ON_HOLD";
      if (normalized === "REJECT") return "REJECTED";
      if (normalized === "FURTHER_EVALUATION_REQUIRED") return "FURTHER_EVALUATION";
      return normalized;
    })
    .pipe(
      z.enum(["SHORTLISTED", "REJECTED", "ON_HOLD", "FURTHER_EVALUATION"])
    ),
});