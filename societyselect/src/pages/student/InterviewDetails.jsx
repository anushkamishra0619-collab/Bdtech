import { useEffect, useState } from "react";
import {
  Bell,
  CalendarCheck,
  CalendarDays,
  Check,
  ChevronDown,
  CircleCheck,
  Clock3,
  ContactRound,
  FileText,
  Info,
  Link2,
  MessageSquare,
  Mic,
  Monitor,
  Search,
  UserRound,
  Video,
  Wifi,
  X,
} from "lucide-react";
import {
  getFeedbackLabel,
  getStatusTone,
  importantReminders,
  interviewInstructions,
  interviewPage,
  interviewSummary,
  interviewTopbar,
  interviewer,
  isInterviewJoinable,
  isValidMeetingUrl,
  overviewCards,
  selectionJourney,
  upcomingInterview,
} from "../../data/InterviewDetailsData";
import LoadingPage from "../../Components/LoadingPage.jsx";
import { apiRequest } from "../../utils/api.js";
import "../../styles/InterviewDetails.css";

const overviewIcons = {
  calendar: CalendarCheck,
  clock: Clock3,
  check: CircleCheck,
  message: MessageSquare,
};

const statusIcons = {
  Scheduled: CalendarCheck,
  Completed: CircleCheck,
  Rescheduled: Clock3,
  Cancelled: X,
  "Awaiting Feedback": MessageSquare,
};

const instructionIcons = {
  clock: Clock3,
  contact: ContactRound,
  wifi: Wifi,
  mic: Mic,
  file: FileText,
  calendar: CalendarCheck,
};

const reminderIcons = {
  link: Link2,
  clock: Clock3,
  message: MessageSquare,
};

const parseValidDate = (value) => {
  if (!value) return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

const DEFAULT_INTERVIEW_DURATION_MINUTES = 30;
const JOIN_EARLY_MS = 10 * 60 * 1000;

const getInterviewDurationMs = (interview) => {
  const durationMinutes = Number(interview?.duration);
  return (
    (Number.isFinite(durationMinutes) && durationMinutes > 0
      ? durationMinutes
      : DEFAULT_INTERVIEW_DURATION_MINUTES) *
    60 *
    1000
  );
};

const deriveDisplayStatus = (interview, stage, scheduledDate, now) => {
  if (interview?.resultPublished) {
    return "Completed";
  }
  if (scheduledDate && now <= scheduledDate.getTime() + getInterviewDurationMs(interview)) {
    return "Scheduled";
  }
  if (["PROBATION", "SELECTED", "REJECTED"].includes(stage)) {
    return "Completed";
  }
  if (scheduledDate) {
    return "Awaiting Feedback";
  }
  if (
    interview?.interviewConducted ||
    (interview?.score !== null && interview?.score !== undefined)
  ) {
    return "Awaiting Feedback";
  }
  return "Not Scheduled";
};

const buildOverviewCards = (interview, stage, status, scheduledDate, now) => {
  const hasInterview =
    Boolean(scheduledDate) ||
    Boolean(interview?.interviewConducted) ||
    Boolean(interview?.resultPublished) ||
    stage === "INTERVIEW_SCHEDULED" ||
    ["PROBATION", "SELECTED", "REJECTED"].includes(stage);
  const counts = {
    total: hasInterview ? 1 : 0,
    upcoming:
      scheduledDate && status === "Scheduled" && scheduledDate.getTime() > now
        ? 1
        : 0,
    completed:
      status !== "Scheduled" &&
      (interview?.interviewConducted ||
        interview?.resultPublished ||
        ["PROBATION", "SELECTED", "REJECTED"].includes(stage))
        ? 1
        : 0,
    awaiting: status === "Awaiting Feedback" ? 1 : 0,
  };

  return overviewCards.map((card) => ({
    ...card,
    value: String(counts[card.id] ?? 0).padStart(2, "0"),
  }));
};

const buildSelectionJourney = (stage) => {
  const currentStageByApplicationStage = {
    APPLIED: 2,
    ASSESSMENT: 2,
    INTERVIEW_SCHEDULED: 5,
    PROBATION: 6,
    SELECTED: 6,
    REJECTED: 6,
  };
  const currentStage = currentStageByApplicationStage[stage] ?? 0;
  const terminalStage = ["SELECTED", "REJECTED"].includes(stage);
  const stageLabel = {
    APPLIED: "Assessment pending",
    ASSESSMENT: "Assessment in progress",
    INTERVIEW_SCHEDULED: "Interview scheduled",
    PROBATION: "Final selection",
    SELECTED: "Selected",
    REJECTED: "Selection complete",
  }[stage] || "Application not submitted";

  return {
    ...selectionJourney,
    currentStage,
    subtitle:
      currentStage > 0
        ? `Stage ${currentStage} of ${selectionJourney.totalStages} · ${stageLabel}`
        : stageLabel,
    stages: selectionJourney.stages.map((item, index) => {
      const step = index + 1;
      const state = terminalStage
        ? "complete"
        : step < currentStage
          ? "complete"
          : step === currentStage
            ? "current"
            : "upcoming";
      const status =
        terminalStage && step === selectionJourney.totalStages
          ? stage === "SELECTED"
            ? "Selected"
            : "Not selected"
          : state === "complete"
            ? "Completed"
            : state === "current"
              ? "Current stage"
              : "Upcoming";

      return { ...item, state, status };
    }),
  };
};

const StatusBadge = ({ status }) => {
  const Icon = statusIcons[status] ?? Info;
  return (
    <span className={`iv-badge iv-badge--${getStatusTone(status)}`}>
      <Icon size={11} strokeWidth={2} aria-hidden="true" />
      {status}
    </span>
  );
};

const Topbar = ({ data }) => {
  const [query, setQuery] = useState("");
  const { student } = data;

  return (
    <header className="iv-navbar">
      <label className="iv-search">
        <Search size={16} strokeWidth={1.8} aria-hidden="true" />
        <input
          type="search"
          value={query}
          placeholder={data.searchPlaceholder}
          aria-label={data.searchPlaceholder}
          onChange={(event) => setQuery(event.target.value)}
        />
      </label>

      <div className="iv-navbar-actions">
        <a
          className="iv-notification-button"
          href={data.notificationPath}
          aria-label={data.notificationLabel}
        >
          <Bell size={18} strokeWidth={1.7} aria-hidden="true" />
          <span className="iv-notification-dot" aria-hidden="true" />
        </a>

        <span className="iv-navbar-divider" aria-hidden="true" />

        <a
          className="iv-profile"
          href={data.profilePath}
          aria-label={`Profile for ${student.name}`}
        >
          <span className="iv-profile-avatar" aria-hidden="true">
            {student.initials}
          </span>
          <span className="iv-profile-copy">
            <strong>{student.name}</strong>
            <span>{student.course}</span>
            <span>{student.session}</span>
          </span>
          <ChevronDown size={14} strokeWidth={1.8} aria-hidden="true" />
        </a>
      </div>
    </header>
  );
};

const OverviewCard = ({ card }) => {
  const Icon = overviewIcons[card.icon] ?? CalendarCheck;
  return (
    <article className={`iv-metric iv-metric--${card.tone}`}>
      <span className="iv-metric-icon">
        <Icon size={17} strokeWidth={1.8} aria-hidden="true" />
      </span>
      <span className="iv-metric-label">{card.label}</span>
      <strong className="iv-metric-value">{card.value}</strong>
    </article>
  );
};

const DetailItem = ({ icon: Icon, label, value }) => (
  <div className="iv-detail-item">
    <dt>
      <Icon size={13} strokeWidth={1.8} aria-hidden="true" />
      {label}
    </dt>
    <dd>{value}</dd>
  </div>
);

const UpcomingInterviewCard = ({ interview, canJoin }) => {
  const { date, meeting } = interview;
  const meetingText =
    meeting.url || meeting.placeholder;

  return (
    <section className="iv-card iv-upcoming-card" aria-labelledby="iv-upcoming-title">
      <header className="iv-upcoming-top">
        <p className="iv-card-eyebrow">{interview.eyebrow}</p>
        <StatusBadge status={interview.status} />
      </header>

      <div className="iv-upcoming-identity">
        <div
          className="iv-date-block"
          aria-label={`${date.weekday}, ${date.month} ${date.day}, ${date.year}`}
        >
          <span className="iv-date-month">{date.month}</span>
          <strong className="iv-date-day">{date.day}</strong>
          <span className="iv-date-context">
            {date.weekday}
            <br />
            {date.year}
          </span>
        </div>
        <div className="iv-upcoming-copy">
          <h2 id="iv-upcoming-title">{interview.title}</h2>
          <p>{interview.society}</p>
        </div>
      </div>

      <dl className="iv-detail-grid">
        <DetailItem icon={Clock3} label="Time" value={interview.time} />
        <DetailItem icon={Clock3} label="Duration" value={interview.duration} />
        <DetailItem icon={Monitor} label="Mode" value={interview.mode} />
      </dl>

      <div className="iv-meeting">
        <span className="iv-meeting-icon">
          <Link2 size={17} strokeWidth={1.8} aria-hidden="true" />
        </span>
        <div className="iv-meeting-copy">
          <span>{meeting.label}</span>
          {interview.mode !== "Offline" && isValidMeetingUrl(meeting.url) ? (
            <a
              className="iv-meeting-url"
              href={meeting.url}
              target="_blank"
              rel="noopener noreferrer"
            >
              {meeting.url}
            </a>
          ) : (
            <strong className={meeting.url ? "" : "is-placeholder"}>{meetingText}</strong>
          )}
        </div>
        <a
          className="iv-join-button"
          aria-disabled={!canJoin}
          tabIndex={canJoin ? 0 : -1}
          href={canJoin ? meeting.url : undefined}
          target="_blank"
          rel="noopener noreferrer"
          title={canJoin ? "Join interview" : meeting.placeholder}
        >
          <Video size={14} strokeWidth={2} aria-hidden="true" />
          Join Interview
        </a>
      </div>
    </section>
  );
};

const SelectionTimeline = ({ journey }) => (
  <section className="iv-card iv-timeline-card" aria-labelledby="iv-journey-title">
    <div className="iv-panel-head">
      <div>
        <h2 id="iv-journey-title">{journey.title}</h2>
        <p>{journey.subtitle}</p>
      </div>
      <span className="iv-stage-count">
        {journey.currentStage} / {journey.totalStages}
      </span>
    </div>

    <ol className="iv-timeline">
      {journey.stages.map((stage) => (
        <li className={`iv-stage is-${stage.state}`} key={stage.id}>
          <span className="iv-stage-marker">
            {stage.state === "complete" ? (
              <Check size={13} strokeWidth={2.4} aria-hidden="true" />
            ) : stage.state === "current" ? (
              <span className="iv-stage-core" aria-hidden="true" />
            ) : null}
          </span>
          <span className="iv-stage-title">{stage.title}</span>
          <span className="iv-stage-status">{stage.status}</span>
        </li>
      ))}
    </ol>
  </section>
);

const InterviewerCard = ({ data }) => (
  <section className="iv-card iv-panel" aria-labelledby="iv-interviewer-title">
    <div className="iv-panel-head">
      <h2 id="iv-interviewer-title">Interviewer</h2>
      <span className="iv-panel-icon">
        <UserRound size={15} strokeWidth={1.8} aria-hidden="true" />
      </span>
    </div>

    <div className="iv-interviewer-profile">
      <span className="iv-interviewer-avatar" aria-hidden="true">
        {data.initials}
      </span>
      <div>
        <strong>{data.name}</strong>
        <span>{data.designation}</span>
      </div>
    </div>

    <dl className="iv-info-rows">
      {data.rows.map((row) => (
        <div className="iv-info-row" key={row.id}>
          <dt>{row.label}</dt>
          <dd>{row.value}</dd>
        </div>
      ))}
    </dl>
  </section>
);

const InterviewSummaryCard = ({ summary }) => (
  <section className="iv-card iv-panel" aria-labelledby="iv-summary-title">
    <div className="iv-panel-head">
      <h2 id="iv-summary-title">{summary.title}</h2>
      <span className="iv-panel-icon">
        <Info size={15} strokeWidth={1.8} aria-hidden="true" />
      </span>
    </div>

    <dl className="iv-info-rows">
      {summary.rows.map((row) => (
        <div className="iv-info-row" key={row.id}>
          <dt>{row.label}</dt>
          <dd>
            {row.type === "status" ? (
              <StatusBadge status={getFeedbackLabel(row.value)} />
            ) : (
              <span className="iv-info-value">{row.value}</span>
            )}
          </dd>
        </div>
      ))}
    </dl>
  </section>
);

const RemindersCard = ({ reminders }) => (
  <section className="iv-card iv-panel" aria-labelledby="iv-reminders-title">
    <div className="iv-panel-head">
      <h2 id="iv-reminders-title">Important Reminders</h2>
      <span className="iv-panel-icon">
        <Bell size={15} strokeWidth={1.8} aria-hidden="true" />
      </span>
    </div>

    <ul className="iv-reminder-list">
      {reminders.map((reminder) => {
        const Icon = reminderIcons[reminder.icon] ?? Info;
        return (
          <li className="iv-reminder" key={reminder.id}>
            <span className="iv-reminder-icon">
              <Icon size={14} strokeWidth={1.8} aria-hidden="true" />
            </span>
            <p>{reminder.text}</p>
          </li>
        );
      })}
    </ul>
  </section>
);

const InstructionsCard = ({ instructions }) => (
  <section className="iv-card iv-panel iv-instructions" aria-labelledby="iv-instructions-title">
    <div className="iv-panel-head">
      <h2 id="iv-instructions-title">Interview Instructions</h2>
      <span className="iv-panel-icon">
        <FileText size={15} strokeWidth={1.8} aria-hidden="true" />
      </span>
    </div>

    <ul className="iv-instruction-grid">
      {instructions.map((instruction) => {
        const Icon = instructionIcons[instruction.icon] ?? Info;
        return (
          <li className="iv-instruction" key={instruction.id}>
            <span className="iv-instruction-icon">
              <Icon size={15} strokeWidth={1.8} aria-hidden="true" />
            </span>
            <p>{instruction.text}</p>
          </li>
        );
      })}
    </ul>
  </section>
);

const InterviewDetails = () => {
  const [semester, setSemester] = useState(interviewPage.semester.value);
  const [interviewData, setInterviewData] = useState(null);
  const [studentProfile, setStudentProfile] = useState(null);
  const [interviewError, setInterviewError] = useState("");
  const [now, setNow] = useState(0);

  useEffect(() => {
    let active = true;
    const clockTimer = window.setInterval(() => {
      if (active) setNow(Date.now());
    }, 60 * 1000);

    Promise.all([
      apiRequest("/api/application/interview"),
      apiRequest("/api/profile/me"),
    ])
      .then(([data, profileResponse]) => {
        if (active) {
          setInterviewData(data);
          setStudentProfile(profileResponse.user || null);
          setNow(Date.now());
        }
      })
      .catch((error) => {
        if (active) {
          setInterviewError(error.message);
          setNow(Date.now());
        }
      });
    return () => {
      active = false;
      window.clearInterval(clockTimer);
    };
  }, []);

  if (!interviewData && !interviewError) return <LoadingPage />;

  const interview = interviewData?.interview || null;
  const scheduledDate = parseValidDate(interview?.scheduledAt);
  const stage = interviewData?.stage;
  const isOffline = Boolean(scheduledDate) && interview?.mode === "OFFLINE";
  const societyLabel =
    [interviewData?.societyName, interviewData?.domain].filter(Boolean).join(" · ") || "Society";
  const displayStatus = deriveDisplayStatus(interview, stage, scheduledDate, now);
  const hasInterview = Boolean(
    scheduledDate ||
      interview?.interviewConducted ||
      interview?.resultPublished ||
      stage === "INTERVIEW_SCHEDULED" ||
      ["PROBATION", "SELECTED", "REJECTED"].includes(stage)
  );
  const profileName = studentProfile?.fullName?.trim() || "Student";
  const profileInitials = profileName
    .split(/\s+/)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  const liveTopbar = {
    ...interviewTopbar,
    student: {
      name: profileName,
      initials: profileInitials,
      course:
        [studentProfile?.branch, studentProfile?.year]
          .filter(Boolean)
          .join(" · ") || "Student profile",
      session: studentProfile?.studentNumber
        ? `ID ${studentProfile.studentNumber}`
        : "Academic details not provided",
    },
  };

  const liveUpcomingInterview = scheduledDate
    ? {
        ...upcomingInterview,
        id: "application-interview",
        title: interview?.roundName || "Interview",
        society: societyLabel,
        status: displayStatus,
        round: interview?.roundName || "Interview",
        date: {
          month: scheduledDate.toLocaleString("en-US", { month: "short" }).toUpperCase(),
          day: String(scheduledDate.getDate()).padStart(2, "0"),
          weekday: scheduledDate.toLocaleString("en-US", { weekday: "long" }),
          year: String(scheduledDate.getFullYear()),
          iso: scheduledDate.toISOString().slice(0, 10),
        },
        time: scheduledDate.toLocaleTimeString("en-IN", {
          hour: "2-digit",
          minute: "2-digit",
        }),
        mode: isOffline ? "Offline" : "Online",
        duration: `${Number(interview?.duration) || DEFAULT_INTERVIEW_DURATION_MINUTES} minutes`,
        meeting: {
          label: isOffline ? "Venue" : "Meeting Link",
          placeholder: interview?.meetLinkOrVenue
            ? "Interview details are not available."
            : "No meeting details have been shared yet.",
          url: interview.meetLinkOrVenue || "",
          isActive:
            !isOffline && isValidMeetingUrl(interview.meetLinkOrVenue || ""),
        },
        availability: {
          isOpen:
            now > 0 &&
            now >= scheduledDate.getTime() - JOIN_EARLY_MS &&
            now <= scheduledDate.getTime() + getInterviewDurationMs(interview),
        },
      }
    : {
        ...upcomingInterview,
        title: "Interview",
        society: societyLabel,
        status: displayStatus,
        duration: "Not specified",
        date: {
          month: "---",
          day: "--",
          weekday: "Not scheduled",
          year: "----",
          iso: "",
        },
        time: "Not scheduled",
        mode: "Not scheduled",
        meeting: {
          label: "Meeting Link",
          placeholder: "No interview slot has been scheduled.",
          url: "",
          isActive: false,
        },
      };

  const panelistName = interview?.panelistName?.trim();
  const liveInterviewerName = panelistName || "Not assigned";
  const liveInterviewer = {
    ...interviewer,
    name: liveInterviewerName,
    initials: panelistName
      ? panelistName
          .split(/\s+/)
          .filter(Boolean)
          .map((part) => part[0])
          .join("")
          .slice(0, 2)
          .toUpperCase()
      : "—",
    designation: "Interview panel",
    rows: interviewer.rows.map((row) => {
      if (row.id === "society") return { ...row, value: societyLabel };
      if (row.id === "department") {
        return {
          ...row,
          value: interviewData?.domain || studentProfile?.branch || "Not provided",
        };
      }
      return { ...row, value: "Interview panel" };
    }),
  };

  const liveInstructions = interview?.instructions
    ? [
        {
          id: "backend-instruction",
          icon: "file",
          text: interview.instructions,
        },
        ...interviewInstructions,
      ]
    : interviewInstructions;

  const canJoin = !isOffline && isInterviewJoinable(liveUpcomingInterview);
  const overviewData = buildOverviewCards(
    interview,
    stage,
    displayStatus,
    scheduledDate,
    now
  );
  const journeyData = buildSelectionJourney(stage);
  const lastUpdatedDate = [
    parseValidDate(interview?.publishedAt),
    parseValidDate(interview?.evaluatedAt),
    scheduledDate,
  ].find(Boolean);
  const feedbackStatus =
    interview?.resultPublished && interview?.feedback?.trim()
      ? "Available"
      : interview?.resultPublished
        ? "No feedback provided"
    : displayStatus === "Awaiting Feedback"
      ? "Awaiting Feedback"
      : "Not available";
  const liveSummary = {
    ...interviewSummary,
    rows: interviewSummary.rows.map((row) => {
      if (row.id === "interview-status") {
        return { ...row, value: displayStatus };
      }
      if (row.id === "feedback-status") {
        return { ...row, value: feedbackStatus };
      }
      if (row.id === "round") {
        return { ...row, value: hasInterview ? liveUpcomingInterview.round : "Not scheduled" };
      }
      return {
        ...row,
        value: lastUpdatedDate
          ? lastUpdatedDate.toLocaleDateString("en-IN")
          : "Not updated",
      };
    }),
  };

  return (
    <main className="interview-details-page">
      {interviewError ? (
        <p className="iv-api-error" role="alert">
          {interviewError}
        </p>
      ) : null}
      <Topbar data={liveTopbar} />

      <div className="iv-shell">
        <header className="iv-page-header">
          <div className="iv-heading-copy">
            <h1>{interviewPage.title}</h1>
            <p>{interviewPage.subtitle}</p>
          </div>

          <div className="iv-header-badges">
            <label className="iv-semester-select">
              <span className="iv-visually-hidden">Select semester</span>
              <select
                value={semester}
                onChange={(event) => setSemester(event.target.value)}
              >
                {interviewPage.semesterOptions.map((option) => (
                  <option value={option} key={option}>
                    {option}
                  </option>
                ))}
              </select>
              <ChevronDown size={14} strokeWidth={1.8} aria-hidden="true" />
            </label>

            <span className="iv-session-badge">
              <CalendarDays size={14} strokeWidth={1.8} aria-hidden="true" />
              {interviewPage.semester.session}
            </span>
          </div>
        </header>

        <section className="iv-overview" aria-label="Interview overview">
          {overviewData.map((card) => (
            <OverviewCard card={card} key={card.id} />
          ))}
        </section>

        <div className="iv-content-grid">
          <div className="iv-main-column">
            <UpcomingInterviewCard
              interview={liveUpcomingInterview}
              canJoin={canJoin}
            />
            <SelectionTimeline journey={journeyData} />
            <InstructionsCard instructions={liveInstructions} />
          </div>

          <aside className="iv-side-column" aria-label="Interview information">
            <InterviewerCard data={liveInterviewer} />
            <InterviewSummaryCard summary={liveSummary} />
            <RemindersCard reminders={importantReminders} />
          </aside>
        </div>
      </div>
    </main>
  );
};

export default InterviewDetails;