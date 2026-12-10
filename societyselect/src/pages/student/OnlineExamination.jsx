import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  ArrowRight,
  Bell,
  BookOpen,
  BrainCircuit,
  CalendarClock,
  CalendarDays,
  CalendarX2,
  Check,
  ChevronRight,
  CircleCheck,
  Clock3,
  CodeXml,
  Database,
  ExternalLink,
  FileCheck,
  FileText,
  Hourglass,
  Info,
  LockKeyhole,
  Monitor,
  SlidersHorizontal,
  Sparkles,
  Trophy,
  UserRound,
  X,
} from "lucide-react";
import {
  BlurText,
  CountUp,
  Reveal,
  SpotlightCard,
} from "../../Components/ui/DashboardEffects.jsx";
import {
  deadlineStates,
  examinationCategories,
  examinationDataState,
  examinationLifecycle,
  examinationSemester,
  examinationSubjectCategories,
  externalAssessmentNotice,
  resultTones,
} from "../../data/ExaminationData";
import LoadingPage from "../../Components/LoadingPage.jsx";
import { apiRequest } from "../../utils/api.js";
import "../../styles/OnlineExamination.css";

const overviewIcons = {
  clipboard: FileCheck,
  clock: Clock3,
  monitor: Monitor,
  check: CircleCheck,
};

const lifecycleIcons = {
  user: UserRound,
  clock: Hourglass,
  monitor: Monitor,
  file: FileCheck,
  trophy: Trophy,
};

const categoryVisuals = {
  [examinationSubjectCategories.dsa.id]: {
    label: examinationSubjectCategories.dsa.label,
    tone: examinationSubjectCategories.dsa.tone,
    Icon: CodeXml,
  },
  [examinationSubjectCategories.domain.id]: {
    label: examinationSubjectCategories.domain.label,
    tone: examinationSubjectCategories.domain.tone,
    Icon: Database,
  },
  [examinationSubjectCategories.aptitude.id]: {
    label: examinationSubjectCategories.aptitude.label,
    tone: examinationSubjectCategories.aptitude.tone,
    Icon: BrainCircuit,
  },
};

const notificationIcons = {
  assignment: UserRound,
  deadline: CalendarClock,
  reminder: Bell,
  available: Monitor,
  result: FileCheck,
};

const getCategoryVisual = (category) =>
  categoryVisuals[category] ?? {
    label: "Examination",
    tone: "neutral",
    Icon: BookOpen,
  };

/* ------------------------------------------------------------------ */
/* Backend -> UI mapping helpers                                       */
/* ------------------------------------------------------------------ */

const DAY_MS = 24 * 60 * 60 * 1000;

const formatDate = (date) =>
  date
    ? date.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      })
    : "Not set";

const toDate = (value) => {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

const remainingLabel = (end) => {
  const diff = end.getTime() - Date.now();
  if (diff <= 0) return "Closed";
  const days = Math.ceil(diff / DAY_MS);
  return days === 1 ? "1 day left" : `${days} days left`;
};

/**
 * item   = one entry of GET /api/student/exams  -> data[]
 * result = GET /api/student/exams/:id/result    -> data  (or null on 404)
 */
const buildExam = (item, result) => {
  const exam = item.exam || {};
  const start = toDate(exam.startDate);
  const end = toDate(exam.endDate);
  const now = Date.now();

  let windowState = "upcoming";
  if (start && end) {
    if (now > end.getTime()) windowState = "expired";
    else if (now >= start.getTime()) windowState = "open";
  }
  const isAvailable = windowState === "open";

  const totalMarks = result?.totalMarks ?? exam.totalMarks ?? 0;
  const isSubmitted = result?.submissionStatus === "SUBMITTED";
  const isPublished =
    isSubmitted &&
    (result?.resultStatus === "PASSED" || result?.resultStatus === "FAILED");
  const hasAppeared = item.participationStatus === "APPEARED" || isSubmitted;

  let resultState = "pending";
  let resultStatus = "Pending";
  if (isPublished) {
    resultState = "published";
    resultStatus = result.resultStatus === "PASSED" ? "Passed" : "Failed";
  } else if (result && !isSubmitted) {
    resultStatus = "Not submitted";
  } else if (hasAppeared) {
    resultState = "not-imported";
  }

  const score = isPublished ? result.marksObtained : undefined;
  const percentage =
    isPublished && totalMarks > 0
      ? Math.round((result.marksObtained / totalMarks) * 100)
      : undefined;

  let statusLabel = "Upcoming";
  let statusTone = "blue";
  if (isPublished) {
    statusLabel = "Completed";
    statusTone = "green";
  } else if (windowState === "open") {
    statusLabel = "Available";
    statusTone = "green";
  } else if (windowState === "expired") {
    statusLabel = "Closed";
    statusTone = "neutral";
  }

  const deadlineLabel =
    windowState === "open"
      ? `Ends ${formatDate(end)}`
      : windowState === "expired"
        ? `Ended ${formatDate(end)}`
        : `Starts ${formatDate(start)}`;

  const mentorName =
    exam.createdBy && typeof exam.createdBy === "object"
      ? exam.createdBy.fullName
      : null;

  const category = exam.category || "domain";

  return {
    id: exam._id || item.assignmentId,
    name: exam.name || "Examination",
    subject: exam.subject || "General",
    mentor: mentorName || "Assigned Mentor",
    mentorRole: "Mentor",
    category,
    categories: ["all", category],
    description: exam.description || "Assigned online assessment hosted on Unstop.",
    startDate: formatDate(start),
    endDate: formatDate(end),
    window:
      start && end
        ? `${formatDate(start)} - ${formatDate(end)}`
        : "Schedule not set",
    startMs: start?.getTime() ?? 0,
    endMs: end?.getTime() ?? 0,
    assignedAt: toDate(item.assignedAt),
    duration: exam.duration ? `${exam.duration} minutes` : "Duration not set",
    totalMarks,
    passingMarks: exam.passingMarks ?? 0,
    assessmentUrl: exam.unstopLink || "",
    isAvailable,
    attemptStatus: isSubmitted
      ? "Submitted"
      : hasAppeared
        ? "Appeared"
        : "Not attempted",
    statusLabel,
    statusTone,
    deadlineState: windowState,
    deadlineLabel,
    resultState,
    resultStatus,
    result: isPublished ? resultStatus : undefined,
    score,
    percentage,
    resultPublishedOn: result?.importedAt
      ? formatDate(toDate(result.importedAt))
      : undefined,
    submissionDate: result?.submittedAt
      ? formatDate(toDate(result.submittedAt))
      : undefined,
  };
};

// open/upcoming first (soonest deadline first), closed ones last
const sortByDeadline = (first, second) => {
  const firstClosed = first.deadlineState === "expired";
  const secondClosed = second.deadlineState === "expired";
  if (firstClosed !== secondClosed) return firstClosed ? 1 : -1;
  return firstClosed ? second.endMs - first.endMs : first.endMs - second.endMs;
};

const buildStatistics = (exams) => {
  const total = exams.length;
  const upcoming = exams.filter((e) => e.deadlineState === "upcoming").length;
  const available = exams.filter((e) => e.isAvailable).length;
  const completed = exams.filter((e) => e.resultState === "published").length;
  const progress = (value) => (total ? Math.round((value / total) * 100) : 0);

  return [
    {
      id: "assigned",
      label: "Assigned",
      value: total,
      note: "Mentor-assigned exams",
      icon: "clipboard",
      tone: "blue",
      progress: total ? 100 : 0,
    },
    {
      id: "upcoming",
      label: "Upcoming",
      value: upcoming,
      note: "Not started yet",
      icon: "clock",
      tone: "amber",
      progress: progress(upcoming),
    },
    {
      id: "available",
      label: "Available now",
      value: available,
      note: "Open on Unstop",
      icon: "monitor",
      tone: "purple",
      progress: progress(available),
    },
    {
      id: "completed",
      label: "Results published",
      value: completed,
      note: "Imported by mentor",
      icon: "check",
      tone: "green",
      progress: progress(completed),
    },
  ];
};

const buildDeadlines = (exams) =>
  exams
    .filter((exam) => exam.deadlineState !== "expired" && exam.endMs)
    .sort((first, second) => first.endMs - second.endMs)
    .slice(0, 5)
    .map((exam) => {
      const end = new Date(exam.endMs);
      const daysLeft = Math.ceil((exam.endMs - Date.now()) / DAY_MS);
      return {
        id: exam.id,
        name: exam.name,
        detail: `${exam.subject} · ${exam.duration}`,
        tone: daysLeft <= 3 ? "amber" : "blue",
        month: end.toLocaleDateString("en-IN", { month: "short" }),
        day: end.toLocaleDateString("en-IN", { day: "2-digit" }),
        remaining: remainingLabel(end),
      };
    });

const buildNotifications = (exams) => {
  const items = [];
  exams.forEach((exam) => {
    if (exam.resultState === "published") {
      items.push({
        id: `result-${exam.id}`,
        tone: "result",
        title: "Result published",
        description: `${exam.name}: ${exam.resultStatus} (${exam.score}/${exam.totalMarks}).`,
        date: exam.resultPublishedOn ?? "",
        sortKey: exam.endMs,
      });
    }
    if (exam.isAvailable) {
      items.push({
        id: `available-${exam.id}`,
        tone: "available",
        title: "Examination is open",
        description: `${exam.name} is live on Unstop until ${exam.endDate}.`,
        date: exam.startDate,
        sortKey: exam.startMs,
      });
    }
    if (exam.deadlineState !== "expired" && exam.endMs) {
      const daysLeft = Math.ceil((exam.endMs - Date.now()) / DAY_MS);
      if (daysLeft <= 3) {
        items.push({
          id: `deadline-${exam.id}`,
          tone: "deadline",
          title: "Deadline approaching",
          description: `${exam.name} closes on ${exam.endDate}.`,
          date: exam.endDate,
          sortKey: exam.endMs,
        });
      }
    }
    if (exam.assignedAt) {
      items.push({
        id: `assigned-${exam.id}`,
        tone: "assignment",
        title: "New examination assigned",
        description: `${exam.name} was assigned by ${exam.mentor}.`,
        date: formatDate(exam.assignedAt),
        sortKey: exam.assignedAt.getTime(),
      });
    }
  });
  return items.sort((first, second) => second.sortKey - first.sortKey).slice(0, 8);
};

/* ------------------------------------------------------------------ */
/* Presentational components                                           */
/* ------------------------------------------------------------------ */

const StatusBadge = ({ tone = "neutral", children, icon: Icon, dot = true }) => (
  <span className={`ex-badge ex-badge--${tone}`}>
    {Icon ? (
      <Icon size={12} strokeWidth={2} aria-hidden="true" />
    ) : dot ? (
      <span className="ex-badge-dot" aria-hidden="true" />
    ) : null}
    {children}
  </span>
);

const MetaField = ({ label, value, icon: Icon }) => (
  <div className="ex-field">
    <dt className="ex-field-label">
      {Icon ? <Icon size={12} strokeWidth={1.9} aria-hidden="true" /> : null}
      {label}
    </dt>
    <dd className="ex-field-value">{value}</dd>
  </div>
);

const Tooltip = ({ label, children }) => (
  <span
    className="ex-tooltip"
    role="img"
    tabIndex={0}
    aria-label={label}
    data-tooltip={label}
  >
    {children}
  </span>
);

const CategoryChip = ({ category }) => {
  const { label, tone, Icon } = getCategoryVisual(category);
  return (
    <span className={`ex-category-chip ex-category-chip--${tone}`}>
      <Icon size={12} strokeWidth={1.9} aria-hidden="true" />
      {label}
    </span>
  );
};

const DeadlineIndicator = ({ exam, compact = false }) => {
  const state = deadlineStates[exam.deadlineState] ?? {
    label: "Scheduled",
    tone: "upcoming",
  };
  const Icon = exam.deadlineState === "expired" ? CalendarX2 : CalendarClock;

  return (
    <span
      className={`ex-deadline-indicator ex-deadline-indicator--${state.tone}${
        compact ? " is-compact" : ""
      }`}
    >
      <Icon size={12} strokeWidth={1.9} aria-hidden="true" />
      <span>{state.label}</span>
      <strong>{exam.deadlineLabel ?? exam.statusDetail}</strong>
    </span>
  );
};

const Modal = ({ eyebrow, title, subtitle, onClose, variant, children }) => {
  const [isClosing, setIsClosing] = useState(false);
  const requestClose = useCallback(() => setIsClosing(true), []);

  useEffect(() => {
    const previouslyFocused = document.activeElement;
    const previousOverflow = document.body.style.overflow;

    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = previousOverflow;
      if (previouslyFocused instanceof HTMLElement) previouslyFocused.focus();
    };
  }, []);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === "Escape") requestClose();
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [requestClose]);

  useEffect(() => {
    if (!isClosing) return undefined;
    const delay = window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ? 0
      : 180;
    const timer = window.setTimeout(onClose, delay);
    return () => window.clearTimeout(timer);
  }, [isClosing, onClose]);

  return (
    <div
      className={`ex-modal-backdrop${isClosing ? " is-closing" : ""}`}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) requestClose();
      }}
    >
      <section
        className={`ex-modal ex-modal--${variant}${isClosing ? " is-closing" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="ex-modal-title"
      >
        <header className="ex-modal-header">
          <div className="ex-modal-heading">
            <p className="ex-eyebrow">{eyebrow}</p>
            <h2 id="ex-modal-title">{title}</h2>
            {subtitle ? <p className="ex-modal-subtitle">{subtitle}</p> : null}
          </div>
          <button
            type="button"
            className="ex-icon-button"
            onClick={requestClose}
            autoFocus
            aria-label="Close dialog"
          >
            <X size={18} strokeWidth={1.8} aria-hidden="true" />
          </button>
        </header>
        {typeof children === "function" ? children(requestClose) : children}
      </section>
    </div>
  );
};

const DetailsModal = ({ exam, onClose }) => (
  <Modal
    eyebrow="Examination details"
    title={exam.name}
    subtitle={`${exam.subject} · Assigned by ${exam.mentor} (${exam.mentorRole})`}
    onClose={onClose}
    variant="details"
  >
    {(requestClose) => (
      <>
        <div className="ex-modal-body">
          <div className="ex-modal-badges">
            <StatusBadge tone={exam.statusTone}>{exam.statusLabel}</StatusBadge>
            <StatusBadge tone="neutral" icon={Monitor}>
              Hosted on Unstop
            </StatusBadge>
            <CategoryChip category={exam.category} />
          </div>

          <p className="ex-modal-description">{exam.description}</p>

          <dl className="ex-modal-grid">
            <MetaField label="Subject" value={exam.subject} icon={BookOpen} />
            <MetaField
              label="Assigned mentor"
              value={`${exam.mentor} (${exam.mentorRole})`}
              icon={UserRound}
            />
            <MetaField label="Start date" value={exam.startDate} icon={CalendarDays} />
            <MetaField label="End date" value={exam.endDate} icon={CalendarClock} />
            <MetaField label="Duration" value={exam.duration} icon={Clock3} />
            <MetaField label="Total marks" value={exam.totalMarks} icon={FileText} />
            <MetaField label="Passing marks" value={exam.passingMarks} icon={Check} />
            <MetaField
              label="Current status"
              value={exam.attemptStatus}
              icon={Info}
            />
          </dl>

          <div className="ex-modal-link-row">
            <span className="ex-field-label">Assessment link</span>
            <a
              className="ex-text-link"
              href={exam.assessmentUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              Open Unstop assessment
              <ExternalLink size={12} strokeWidth={1.9} aria-hidden="true" />
            </a>
          </div>

          <div className="ex-info-panel">
            <Info size={18} strokeWidth={1.8} aria-hidden="true" />
            <div>
              <h3>External Assessment</h3>
              <p>{externalAssessmentNotice}</p>
            </div>
          </div>
        </div>

        <footer className="ex-modal-footer">
          <button
            type="button"
            className="ex-btn ex-btn--secondary"
            onClick={requestClose}
          >
            Close
          </button>
          {exam.isAvailable && exam.assessmentUrl ? (
            <a
              className="ex-btn ex-btn--primary"
              href={exam.assessmentUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              Start Exam on Unstop
              <ExternalLink size={14} strokeWidth={2} aria-hidden="true" />
            </a>
          ) : (
            <button
              type="button"
              className="ex-btn ex-btn--primary"
              disabled
              title={
                exam.deadlineState === "expired"
                  ? "This examination has closed"
                  : "This examination is not available yet"
              }
            >
              Start Exam on Unstop
              <ExternalLink size={14} strokeWidth={2} aria-hidden="true" />
            </button>
          )}
        </footer>
      </>
    )}
  </Modal>
);

const ResultModal = ({ exam, onClose }) => {
  const toneKey =
    exam.resultState === "published"
      ? (exam.result || "passed").toLowerCase()
      : exam.resultState;
  const tone = resultTones[toneKey] ?? resultTones.pending;
  const hasScore =
    exam.resultState === "published" && Number.isFinite(exam.score);
  const percentage = hasScore
    ? Math.max(
        0,
        Math.min(
          100,
          exam.percentage ?? Math.round((exam.score / exam.totalMarks) * 100),
        ),
      )
    : 0;
  const circumference = 2 * Math.PI * 52;

  const message = hasScore
    ? toneKey === "passed"
      ? `You passed this assessment. Your mentor imported the result on ${exam.resultPublishedOn}.`
      : `You did not clear this assessment. Your mentor imported the result on ${exam.resultPublishedOn}.`
    : exam.resultState === "not-imported"
      ? "Your attempt is recorded on Unstop. Marks are hidden until your mentor imports the result."
      : "Your examination result is pending. Marks will appear here once your mentor imports the result.";

  return (
    <Modal
      eyebrow="Examination result"
      title="Result details"
      subtitle={exam.name}
      onClose={onClose}
      variant="result"
    >
      {(requestClose) => (
        <>
          <div className="ex-modal-body">
            <div className={`ex-score-visual ex-score-visual--${toneKey}`}>
              <svg viewBox="0 0 130 130" aria-hidden="true">
                <circle className="ex-score-track" cx="65" cy="65" r="52" />
                <circle
                  className="ex-score-progress"
                  cx="65"
                  cy="65"
                  r="52"
                  stroke={tone.color}
                  strokeDasharray={circumference}
                  strokeDashoffset={
                    hasScore
                      ? circumference * (1 - percentage / 100)
                      : circumference
                  }
                />
              </svg>
              <div className="ex-score-center">
                {hasScore ? (
                  <>
                    <strong>{exam.score}</strong>
                    <span>/ {exam.totalMarks}</span>
                  </>
                ) : (
                  <LockKeyhole size={28} strokeWidth={1.6} aria-hidden="true" />
                )}
              </div>
            </div>

            <div className="ex-result-status">
              <StatusBadge tone={toneKey} icon={hasScore ? CircleCheck : Hourglass}>
                {tone.label}
              </StatusBadge>
              {hasScore ? (
                <strong className="ex-result-percent">{percentage}%</strong>
              ) : null}
            </div>

            <p className="ex-result-message">{message}</p>

            <dl className="ex-modal-grid">
              <MetaField
                label="Score obtained"
                value={hasScore ? `${exam.score} / ${exam.totalMarks}` : "Not available"}
                icon={FileText}
              />
              <MetaField label="Total marks" value={exam.totalMarks} icon={FileText} />
              <MetaField
                label="Percentage"
                value={hasScore ? `${percentage}%` : "Not available"}
                icon={CircleCheck}
              />
              <MetaField label="Passing marks" value={exam.passingMarks} icon={Check} />
              <MetaField label="Result status" value={tone.label} icon={Trophy} />
              <MetaField
                label="Submission status"
                value={
                  exam.submissionDate
                    ? `Submitted on Unstop · ${exam.submissionDate}`
                    : "Not submitted"
                }
                icon={Monitor}
              />
            </dl>

            {!hasScore ? (
              <div className="ex-info-panel ex-info-panel--compact">
                <LockKeyhole size={16} strokeWidth={1.8} aria-hidden="true" />
                <div>
                  <h3>Marks are protected</h3>
                  <p>
                    No score is displayed until the mentor imports the result into
                    the portal.
                  </p>
                </div>
              </div>
            ) : null}
          </div>

          <footer className="ex-modal-footer">
            <button
              type="button"
              className="ex-btn ex-btn--secondary"
              onClick={requestClose}
            >
              Close
            </button>
          </footer>
        </>
      )}
    </Modal>
  );
};

const FeaturedExamination = ({ exam, onViewDetails }) => (
  <SpotlightCard
    as="article"
    className="ex-featured ex-spotlight"
    aria-labelledby="ex-featured-title"
  >
    <div className="ex-featured-ribbon" aria-hidden="true" />
    <div className="ex-featured-top">
      <div className="ex-featured-badges">
        <StatusBadge tone={exam.statusTone}>{exam.statusLabel}</StatusBadge>
        <StatusBadge tone="neutral" icon={Monitor} dot={false}>
          Hosted on Unstop
        </StatusBadge>
        <DeadlineIndicator exam={exam} compact />
      </div>
      <span className="ex-featured-index">Featured examination</span>
    </div>

    <div className="ex-featured-body">
      <div className="ex-featured-heading">
        <div className="ex-featured-title-group">
          <p className="ex-eyebrow">Main assigned examination</p>
          <h2 id="ex-featured-title">{exam.name}</h2>
          <p className="ex-featured-subline">
            <BookOpen size={14} strokeWidth={1.8} aria-hidden="true" />
            {exam.subject}
            <span className="ex-dot-separator" aria-hidden="true">·</span>
            <UserRound size={14} strokeWidth={1.8} aria-hidden="true" />
            {exam.mentor} ({exam.mentorRole})
          </p>
          <div className="ex-featured-labels">
            <CategoryChip category={exam.category} />
          </div>
        </div>
        <Tooltip label={externalAssessmentNotice}>
          <span className="ex-unstop-chip">
            <Monitor size={14} strokeWidth={1.8} aria-hidden="true" />
            Unstop assessment
          </span>
        </Tooltip>
      </div>

      <dl className="ex-field-grid">
        <MetaField label="Start date" value={exam.startDate} icon={CalendarDays} />
        <MetaField label="Deadline" value={exam.endDate} icon={CalendarClock} />
        <MetaField label="Duration" value={exam.duration} icon={Clock3} />
        <MetaField label="Total marks" value={exam.totalMarks} icon={FileText} />
        <MetaField label="Passing marks" value={exam.passingMarks} icon={Check} />
      </dl>

      <div className="ex-featured-status-row">
        <div className="ex-status-cell">
          <span className="ex-mini-label">Attempt status</span>
          <StatusBadge tone="amber">{exam.attemptStatus}</StatusBadge>
        </div>
        <div className="ex-status-cell">
          <span className="ex-mini-label">Result status</span>
          <StatusBadge tone="amber">{exam.resultStatus}</StatusBadge>
        </div>
      </div>

      <div className="ex-featured-footer">
        <div className="ex-footer-copy">
          <Info size={15} strokeWidth={1.8} aria-hidden="true" />
          <p>
            <strong>Opens on Unstop in a new tab.</strong> Your attempt and result
            are tracked here.
          </p>
        </div>
        <div className="ex-actions">
          <button
            type="button"
            className="ex-btn ex-btn--secondary"
            onClick={() => onViewDetails(exam)}
          >
            View Details
          </button>
          {exam.isAvailable && exam.assessmentUrl ? (
            <a
              className="ex-btn ex-btn--primary"
              href={exam.assessmentUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              Start Examination
              <ExternalLink size={14} strokeWidth={2} aria-hidden="true" />
            </a>
          ) : (
            <button
              type="button"
              className="ex-btn ex-btn--primary"
              disabled
              title={
                exam.deadlineState === "expired"
                  ? "This examination has closed"
                  : "This examination is not available yet"
              }
            >
              Start Examination
              <ExternalLink size={14} strokeWidth={2} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </div>
  </SpotlightCard>
);

const AssignmentCard = ({ exam, onViewDetails, onViewResult }) => {
  const hasScore =
    exam.resultState === "published" && Number.isFinite(exam.score);
  const { tone: categoryTone } = getCategoryVisual(exam.category);

  return (
    <SpotlightCard
      as="article"
      className={`ex-assignment ex-assignment--${exam.statusTone} ex-assignment--category-${categoryTone} ex-spotlight`}
    >
      <div className="ex-assignment-head">
        <StatusBadge tone={exam.statusTone}>{exam.statusLabel}</StatusBadge>
        <CategoryChip category={exam.category} />
        <DeadlineIndicator exam={exam} compact />
      </div>

      <h3 className="ex-assignment-title">{exam.name}</h3>
      <p className="ex-assignment-subline">
        <span>{exam.subject}</span>
        <span className="ex-dot-separator" aria-hidden="true">·</span>
        <span>
          {exam.mentor} ({exam.mentorRole})
        </span>
      </p>

      <div className="ex-assignment-meta">
        <span>
          <CalendarDays size={13} strokeWidth={1.8} aria-hidden="true" />
          {exam.window}
        </span>
        <span>
          <Clock3 size={13} strokeWidth={1.8} aria-hidden="true" />
          {exam.duration}
        </span>
        <span>
          <FileText size={13} strokeWidth={1.8} aria-hidden="true" />
          {exam.totalMarks} marks
        </span>
        <span>
          <Check size={13} strokeWidth={1.8} aria-hidden="true" />
          Pass: {exam.passingMarks}
        </span>
      </div>

      <div className="ex-assignment-state">
        {hasScore ? (
          <>
            <div className="ex-state-cell">
              <span className="ex-mini-label">Score</span>
              <strong className="ex-score-value">
                <CountUp value={exam.score} /> <small>/ {exam.totalMarks}</small>
              </strong>
            </div>
            <div className="ex-state-cell">
              <span className="ex-mini-label">Percentage</span>
              <strong className="ex-score-value">
                <CountUp value={`${exam.percentage}%`} />
              </strong>
            </div>
            <StatusBadge tone={(exam.result || "passed").toLowerCase()}>
              {exam.resultStatus}
            </StatusBadge>
          </>
        ) : (
          <>
            <div className="ex-state-cell">
              <span className="ex-mini-label">Attempt</span>
              <strong>{exam.attemptStatus}</strong>
            </div>
            <div className="ex-state-cell">
              <span className="ex-mini-label">Result</span>
              <strong
                className={exam.resultState === "not-imported" ? "ex-muted-value" : ""}
              >
                {exam.resultStatus}
              </strong>
            </div>
            {exam.resultState === "not-imported" ? (
              <p className="ex-assignment-note">
                Marks appear after your mentor imports the result.
              </p>
            ) : null}
          </>
        )}
      </div>

      <div className="ex-assignment-actions">
        <button
          type="button"
          className="ex-btn ex-btn--secondary"
          onClick={() => onViewDetails(exam)}
        >
          View Details
        </button>
        {exam.resultState !== "pending" ? (
          <button
            type="button"
            className="ex-btn ex-btn--link"
            onClick={() => onViewResult(exam)}
          >
            View Result
            <ChevronRight size={14} strokeWidth={2} aria-hidden="true" />
          </button>
        ) : null}
      </div>
    </SpotlightCard>
  );
};

const ExaminationSkeleton = () => (
  <div className="ex-skeleton" aria-busy="true" aria-label="Loading examinations">
    <div className="ex-skeleton-metrics">
      {Array.from({ length: 4 }, (_, index) => (
        <div className="ex-skeleton-block ex-skeleton-metric" key={`metric-${index}`}>
          <span className="ex-skeleton-line is-short" />
          <span className="ex-skeleton-line is-value" />
          <span className="ex-skeleton-line is-note" />
        </div>
      ))}
    </div>
    <div className="ex-skeleton-block ex-skeleton-panel">
      <span className="ex-skeleton-line is-heading" />
      <span className="ex-skeleton-line is-wide" />
      <div className="ex-skeleton-steps">
        {Array.from({ length: 5 }, (_, index) => (
          <span className="ex-skeleton-dot" key={`step-${index}`} />
        ))}
      </div>
    </div>
    <div className="ex-skeleton-grid">
      {Array.from({ length: 3 }, (_, index) => (
        <div className="ex-skeleton-block ex-skeleton-card" key={`card-${index}`}>
          <span className="ex-skeleton-line is-short" />
          <span className="ex-skeleton-line is-heading" />
          <span className="ex-skeleton-line is-wide" />
          <span className="ex-skeleton-line is-wide" />
        </div>
      ))}
    </div>
  </div>
);

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

const OnlineExamination = () => {
  const [activeCategory, setActiveCategory] = useState("all");
  const [detailsExam, setDetailsExam] = useState(null);
  const [resultExam, setResultExam] = useState(null);
  const [liveExams, setLiveExams] = useState([]);
  const [examLoading, setExamLoading] = useState(true);
  const [examError, setExamError] = useState("");
  const [readNotifications, setReadNotifications] = useState([]);

  useEffect(() => {
    let active = true;
    let requestPending = false;

    const load = async () => {
      if (requestPending) return;
      requestPending = true;

      try {
        // GET /api/student/exams -> { data: [{ assignmentId, participationStatus, exam }] }
        const listResponse = await apiRequest("/api/student/exams");
        const assignments = listResponse.data || [];

        // GET /api/student/exams/:id/result -> 404 until the mentor imports results
        const mapped = await Promise.all(
          assignments.map(async (item) => {
            const examId = item.exam?._id;
            let result = null;
            if (examId) {
              try {
                const resultResponse = await apiRequest(
                  `/api/student/exams/${encodeURIComponent(examId)}/result`,
                );
                result = resultResponse.data || null;
              } catch {
                result = null; // not published yet (404) or unavailable
              }
            }
            return buildExam(item, result);
          }),
        );

        if (active) {
          setLiveExams(mapped.sort(sortByDeadline));
          setExamError("");
        }
      } catch (error) {
        if (active) setExamError(error.message);
      } finally {
        requestPending = false;
        if (active) setExamLoading(false);
      }
    };

    const refreshWhenVisible = () => {
      if (!document.hidden) load();
    };

    load();
    window.addEventListener("focus", refreshWhenVisible);
    document.addEventListener("visibilitychange", refreshWhenVisible);

    return () => {
      active = false;
      window.removeEventListener("focus", refreshWhenVisible);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
    };
  }, []);

  const closeDetails = useCallback(() => setDetailsExam(null), []);
  const closeResult = useCallback(() => setResultExam(null), []);

  const statistics = useMemo(() => buildStatistics(liveExams), [liveExams]);
  const deadlines = useMemo(() => buildDeadlines(liveExams), [liveExams]);
  const notifications = useMemo(() => buildNotifications(liveExams), [liveExams]);

  const categoryTabs = useMemo(
    () =>
      examinationCategories.map((category) => ({
        ...category,
        count:
          category.id === "all"
            ? liveExams.length
            : liveExams.filter((exam) => exam.categories.includes(category.id))
                .length,
      })),
    [liveExams],
  );

  const visibleExams = useMemo(() => {
    if (activeCategory === "all") return liveExams;
    return liveExams.filter((exam) => exam.categories.includes(activeCategory));
  }, [activeCategory, liveExams]);

  // Featured = the exam that is open right now, otherwise the next upcoming one
  const featuredExam = useMemo(
    () =>
      visibleExams.find((exam) => exam.isAvailable) ??
      visibleExams.find((exam) => exam.deadlineState === "upcoming") ??
      null,
    [visibleExams],
  );

  const otherAssignments = visibleExams.filter(
    (exam) => exam.id !== featuredExam?.id,
  );

  const unreadCount = notifications.filter(
    (notification) => !readNotifications.includes(notification.id),
  ).length;

  if (examLoading) return <LoadingPage />;

  return (
    <main className="examination-page">
      {examError ? <p role="alert">{examError}</p> : null}
      <div className="ex-shell">
        <Reveal as="header" index={0} className="ex-page-header">
          <nav className="ex-breadcrumb" aria-label="Breadcrumb">
            <span>Student Portal</span>
            <span aria-hidden="true">/</span>
            <span aria-current="page">Online Examination</span>
          </nav>

          <div className="ex-page-heading">
            <div className="ex-heading-copy">
              <BlurText className="ex-heading-title">My Examinations</BlurText>
              <p>
                Track your assigned assessments, deadlines and examination results.
              </p>
            </div>
            <div className="ex-semester-badge">
              <span className="ex-semester-badge-icon" aria-hidden="true">
                <Sparkles size={17} strokeWidth={1.7} />
              </span>
              <span className="ex-semester-copy">
                <span className="ex-semester-label">{examinationSemester.label}</span>
                <span className="ex-semester-value">
                  {examinationSemester.value}
                  <span aria-hidden="true">·</span>
                  {examinationSemester.term}
                </span>
              </span>
            </div>
          </div>
        </Reveal>

        {examinationDataState.isLoading ? (
          <ExaminationSkeleton />
        ) : (
          <>
            <Reveal
              as="section"
              index={1}
              className="ex-metrics"
              aria-label="Examination overview"
            >
              {statistics.map((metric, index) => {
                const Icon = overviewIcons[metric.icon];
                return (
                  <Reveal as="div" index={index} key={metric.id}>
                    <SpotlightCard
                      as="article"
                      className={`ex-metric ex-metric--${metric.tone} ex-spotlight`}
                    >
                      <div className="ex-metric-top">
                        <span className="ex-mini-label">{metric.label}</span>
                        <Icon size={16} strokeWidth={1.7} aria-hidden="true" />
                      </div>
                      <strong className="ex-metric-value">
                        <CountUp value={metric.value} />
                      </strong>
                      <span className="ex-metric-note">{metric.note}</span>
                      <span
                        className="ex-metric-progress"
                        style={{ "--ex-progress": `${metric.progress}%` }}
                        aria-hidden="true"
                      >
                        <span />
                      </span>
                    </SpotlightCard>
                  </Reveal>
                );
              })}
            </Reveal>

            <Reveal
              as="section"
              index={2}
              className="ex-timeline"
              aria-labelledby="ex-timeline-title"
            >
              <div className="ex-timeline-head">
                <div>
                  <p className="ex-eyebrow">Examination lifecycle</p>
                  <h2 id="ex-timeline-title">How an examination progresses</h2>
                </div>
                <div className="ex-timeline-note">
                  <p className="ex-timeline-copy">
                    Exams are taken on Unstop. This portal tracks your progress and
                    shows results once your mentor imports them.
                  </p>
                  <Tooltip label={externalAssessmentNotice}>
                    <Info size={15} strokeWidth={1.8} aria-hidden="true" />
                  </Tooltip>
                </div>
              </div>

              <ol className="ex-steps">
                {examinationLifecycle.stages.map((stage, index) => {
                  const Icon = lifecycleIcons[stage.icon];
                  const isComplete = index < examinationLifecycle.currentStageIndex;
                  const isCurrent = index === examinationLifecycle.currentStageIndex;
                  return (
                    <li
                      className={`ex-step${isComplete ? " is-complete" : ""}${isCurrent ? " is-current" : ""}`}
                      key={stage.id}
                    >
                      <span className="ex-step-marker">
                        <Icon size={17} strokeWidth={1.8} aria-hidden="true" />
                      </span>
                      {index < examinationLifecycle.stages.length - 1 ? (
                        <span className="ex-step-track" aria-hidden="true">
                          <span className="ex-step-progress" />
                        </span>
                      ) : null}
                      <h3>
                        {stage.title}
                        {stage.currentLabel ? (
                          <span className="ex-current-chip">{stage.currentLabel}</span>
                        ) : null}
                      </h3>
                      <p>{stage.description}</p>
                    </li>
                  );
                })}
              </ol>
            </Reveal>

            <div className="ex-content-grid">
              <div className="ex-main-column">
                <Reveal as="div" index={3} className="ex-list-toolbar">
                  <div className="ex-tabs" role="tablist" aria-label="Examination categories">
                    {categoryTabs.map((category) => (
                      <button
                        className={`ex-tab${activeCategory === category.id ? " is-active" : ""}`}
                        type="button"
                        role="tab"
                        aria-selected={activeCategory === category.id}
                        key={category.id}
                        onClick={() => setActiveCategory(category.id)}
                      >
                        {category.label}
                        <span className="ex-tab-count">{category.count}</span>
                      </button>
                    ))}
                  </div>
                  <div className="ex-sort-note">
                    <SlidersHorizontal size={13} strokeWidth={1.8} aria-hidden="true" />
                    Total <strong>{liveExams.length}</strong>
                    <span aria-hidden="true">·</span>
                    Sorted by deadline
                  </div>
                </Reveal>

                <div
                  className="ex-tab-panel"
                  key={activeCategory}
                  role="tabpanel"
                  aria-label={`${activeCategory} examinations`}
                >
                  {featuredExam ? (
                    <Reveal as="div" index={0}>
                      <FeaturedExamination
                        exam={featuredExam}
                        onViewDetails={setDetailsExam}
                      />
                    </Reveal>
                  ) : null}

                  {otherAssignments.length > 0 ? (
                    <Reveal
                      as="section"
                      index={1}
                      className="ex-other-section"
                      aria-labelledby="ex-other-title"
                    >
                      <div className="ex-section-head">
                        <div>
                          <p className="ex-eyebrow">Other assignments</p>
                          <h2 id="ex-other-title">
                            {activeCategory === "all"
                              ? "Other examinations"
                              : `${categoryTabs.find((category) => category.id === activeCategory)?.label}`}
                          </h2>
                        </div>
                        <span className="ex-section-count">
                          {otherAssignments.length} examination
                          {otherAssignments.length === 1 ? "" : "s"}
                        </span>
                      </div>
                      <div className="ex-assignment-list">
                        {otherAssignments.map((exam, index) => (
                          <Reveal as="div" index={index} key={exam.id}>
                            <AssignmentCard
                              exam={exam}
                              onViewDetails={setDetailsExam}
                              onViewResult={setResultExam}
                            />
                          </Reveal>
                        ))}
                      </div>
                    </Reveal>
                  ) : null}

                  {visibleExams.length === 0 ? (
                    <Reveal as="div" index={0} className="ex-empty">
                      <span className="ex-empty-icon" aria-hidden="true">
                        <Bell size={22} strokeWidth={1.6} />
                      </span>
                      <p>No examinations in this category yet.</p>
                      <span className="ex-empty-note">
                        Mentor-assigned assessments will appear here.
                      </span>
                    </Reveal>
                  ) : null}
                </div>
              </div>

              <aside className="ex-side-column" aria-label="Examination updates">
                <Reveal
                  as="section"
                  index={4}
                  className="ex-panel"
                  aria-labelledby="ex-notifications-title"
                >
                  <div className="ex-panel-head">
                    <div>
                      <h2 id="ex-notifications-title">Activity &amp; Notifications</h2>
                      <span className="ex-panel-subtitle">
                        {unreadCount > 0 ? `${unreadCount} unread` : "All caught up"}
                      </span>
                    </div>
                    <span className="ex-panel-head-icon" aria-hidden="true">
                      <Activity size={17} strokeWidth={1.7} />
                    </span>
                    <button
                      type="button"
                      className="ex-mark-read"
                      onClick={() =>
                        setReadNotifications(
                          notifications.map((notification) => notification.id),
                        )
                      }
                      disabled={unreadCount === 0}
                    >
                      Mark all read
                    </button>
                  </div>

                  {notifications.length > 0 ? (
                    <ul className="ex-notification-list">
                      {notifications.map((notification, index) => {
                        const isRead = readNotifications.includes(notification.id);
                        const Icon = notificationIcons[notification.tone] ?? Bell;
                        return (
                          <Reveal
                            as="li"
                            index={index}
                            className={`ex-notification${isRead ? " is-read" : ""}`}
                            key={notification.id}
                          >
                            <span
                              className={`ex-notification-dot ex-notification-dot--${notification.tone}`}
                              aria-hidden="true"
                            />
                            <span className="ex-notification-icon" aria-hidden="true">
                              <Icon size={14} strokeWidth={1.8} />
                            </span>
                            <div className="ex-notification-body">
                              <h3>{notification.title}</h3>
                              <p>{notification.description}</p>
                              <span className="ex-notification-date">
                                {notification.date}
                              </span>
                            </div>
                          </Reveal>
                        );
                      })}
                    </ul>
                  ) : (
                    <p className="ex-empty-note">No activity yet.</p>
                  )}
                </Reveal>

                <Reveal
                  as="section"
                  index={5}
                  className="ex-panel"
                  aria-labelledby="ex-deadlines-title"
                >
                  <div className="ex-panel-head">
                    <div>
                      <h2 id="ex-deadlines-title">Upcoming deadlines</h2>
                      <span className="ex-panel-subtitle">Keep track of what is next</span>
                    </div>
                    <span className="ex-panel-head-icon" aria-hidden="true">
                      <CalendarClock size={17} strokeWidth={1.7} />
                    </span>
                  </div>

                  {deadlines.length > 0 ? (
                    <ul className="ex-deadline-list">
                      {deadlines.map((deadline, index) => (
                        <Reveal
                          as="li"
                          index={index}
                          className="ex-deadline"
                          key={deadline.id}
                        >
                          <div className={`ex-date-tile ex-date-tile--${deadline.tone}`}>
                            <span>{deadline.month}</span>
                            <strong>{deadline.day}</strong>
                          </div>
                          <div className="ex-deadline-body">
                            <h3>{deadline.name}</h3>
                            <p>{deadline.detail}</p>
                            <span className={`ex-remaining ex-remaining--${deadline.tone}`}>
                              {deadline.remaining}
                              <ArrowRight size={12} strokeWidth={2} aria-hidden="true" />
                            </span>
                          </div>
                        </Reveal>
                      ))}
                    </ul>
                  ) : (
                    <p className="ex-empty-note">No upcoming deadlines.</p>
                  )}
                </Reveal>
              </aside>
            </div>
          </>
        )}
      </div>

      {detailsExam ? (
        <DetailsModal exam={detailsExam} onClose={closeDetails} />
      ) : null}
      {resultExam ? (
        <ResultModal exam={resultExam} onClose={closeResult} />
      ) : null}
    </main>
  );
};

export default OnlineExamination;