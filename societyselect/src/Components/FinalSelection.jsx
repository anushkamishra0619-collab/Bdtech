
import { useEffect, useMemo, useState } from "react";
import MentorSidebar from "./MentorSidebar";
import { navigateTo } from "../utils/navigation";
import LoadingPage from "./LoadingPage.jsx";
import { apiRequest } from "../utils/api.js";
import "./FinalSelection.css";

const statusLabels = {
  APPLICANT: "Pending",
  ON_PROBATION: "On Probation",
  SELECTED: "Selected",
  REJECTED: "Rejected",
};

const decisionStatuses = {
  Selected: "SELECTED",
  "On Probation": "ON_PROBATION",
  Rejected: "REJECTED",
};

const statusClass = (status) =>
  status === "On Probation"
    ? "waitlisted"
    : status.toLowerCase().replace(/\s+/g, "-");

const formatScore = (score) =>
  Number.isFinite(score) ? score.toFixed(1) : "—";

const formatLabel = (value) => String(value || "").replace(/_/g, " ");

const toCandidate = (candidate, student) => {
  const interview = candidate.interview || {};
  const evaluationScores = interview.scores || {};
  const skills = Array.isArray(student?.skills) ? student.skills : [];
  const overallScore =
    interview.score !== null && interview.score !== undefined
      ? interview.score / 10
      : candidate.taskAverageScore !== null &&
          candidate.taskAverageScore !== undefined
        ? candidate.taskAverageScore / 10
        : null;
  const submittedTasks = student?.taskSummary?.submitted;
  const totalTasks = student?.taskSummary?.total;
  const highlights = [
    interview.decision
      ? `Interview decision: ${formatLabel(interview.decision)}`
      : `Interview status: ${formatLabel(candidate.interviewStatus || "NOT_SCHEDULED")}`,
    Number.isFinite(candidate.taskAverageScore)
      ? `Average task score: ${candidate.taskAverageScore}/100`
      : "No graded task scores available",
    Number.isFinite(submittedTasks) && Number.isFinite(totalTasks)
      ? `${submittedTasks} of ${totalTasks} tasks submitted`
      : "",
    skills.length ? `Skills: ${skills.join(", ")}` : "",
  ].filter(Boolean);
  const branch = [candidate.branch, candidate.year && `${candidate.year} Year`]
    .filter(Boolean)
    .join(", ");

  return {
    id: String(candidate.studentId),
    name: candidate.fullName || "Student",
    role: candidate.domain || "Candidate",
    branch: branch || "Branch not provided",
    skills: skills.length ? skills.join(" · ") : "No skills listed",
    score: overallScore,
    status: statusLabels[candidate.probationStatus] || "Pending",
    initials: (candidate.fullName || "S")
      .split(/\s+/)
      .map((part) => part[0])
      .join("")
      .slice(0, 2)
      .toUpperCase(),
    scores: {
      technical: evaluationScores.technical ?? null,
      communication: evaluationScores.communication ?? null,
      problemSolving: evaluationScores.problemSolving ?? null,
      behavior: evaluationScores.confidence ?? null,
    },
    highlights,
    recommendation:
      interview.feedback ||
      (interview.decision
        ? `Interview decision recorded as ${formatLabel(interview.decision)}.`
        : "No mentor recommendation has been recorded yet."),
    activity: interview.evaluatedAt
      ? `Interview evaluation saved on ${new Date(
          interview.evaluatedAt
        ).toLocaleDateString()}.`
      : "No interview evaluation has been saved yet.",
  };
};

function FinalSelection() {
  const [candidates, setCandidates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [retryCount, setRetryCount] = useState(0);
  const [activeTab, setActiveTab] = useState("Top Candidates");
  const [selectedId, setSelectedId] = useState("");
  const [search, setSearch] = useState("");
  const [decision, setDecision] = useState("Selected");
  const [filterOpen, setFilterOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [actionError, setActionError] = useState("");
  const [savingDecision, setSavingDecision] = useState(false);
  const [page, setPage] = useState(1);

  useEffect(() => {
    let active = true;

    const loadCandidates = async () => {
      setLoading(true);
      setLoadError("");
      try {
        const [interviewResponse, studentResponse] = await Promise.all([
          apiRequest("/api/interviews"),
          apiRequest("/api/mentor/students"),
        ]);
        if (!Array.isArray(interviewResponse.candidates)) {
          throw new Error("The server returned an invalid candidate list.");
        }

        const students = Array.isArray(studentResponse.students)
          ? studentResponse.students
          : [];
        const studentsById = new Map(
          students.map((student) => [String(student._id), student])
        );
        const loadedCandidates = interviewResponse.candidates
          .filter((candidate) =>
            studentsById.has(String(candidate.studentId))
          )
          .map((candidate) =>
            toCandidate(candidate, studentsById.get(String(candidate.studentId)))
          );

        if (active) {
          setCandidates(loadedCandidates);
          setSelectedId(loadedCandidates[0]?.id || "");
        }
      } catch (requestError) {
        if (active) setLoadError(requestError.message);
      } finally {
        if (active) setLoading(false);
      }
    };

    loadCandidates();
    return () => {
      active = false;
    };
  }, [retryCount]);

  const selectedCandidate = candidates.find(
    (candidate) => candidate.id === selectedId
  );

  const filteredCandidates = useMemo(() => {
    let result = [...candidates];

    if (activeTab === "Selected") {
      result = result.filter((c) => c.status === "Selected");
    } else if (activeTab === "On Probation") {
      result = result.filter((c) => c.status === "On Probation");
    } else if (activeTab === "Pending Review") {
      result = result.filter((c) => c.status === "Pending");
    } else if (activeTab === "Rejected") {
      result = result.filter((c) => c.status === "Rejected");
    }

    if (search.trim()) {
      const term = search.toLowerCase();
      result = result.filter(
        (c) =>
          c.name.toLowerCase().includes(term) ||
          c.role.toLowerCase().includes(term) ||
          c.skills.toLowerCase().includes(term)
      );
    }

    if (activeTab === "Top Candidates") {
      result.sort((a, b) => (b.score ?? -1) - (a.score ?? -1));
    }

    return result;
  }, [candidates, activeTab, search]);

  const totalApplicants = candidates.length;
  const probationCount = candidates.filter(
    (c) => c.status === "On Probation"
  ).length;
  const selectedCount = candidates.filter(
    (c) => c.status === "Selected"
  ).length;
  const pendingCount = candidates.filter(
    (c) => c.status === "Pending"
  ).length;

  const handleConfirmDecision = async () => {
    if (!selectedCandidate || savingDecision) return;

    setSavingDecision(true);
    setMessage("");
    setActionError("");
    try {
      const response = await apiRequest(
        `/api/mentor/students/${encodeURIComponent(selectedCandidate.id)}/status`,
        {
          method: "PATCH",
          body: { probationStatus: decisionStatuses[decision] },
        }
      );
      if (!response.student) {
        throw new Error("The server did not confirm the candidate status update.");
      }
      setCandidates((previous) =>
        previous.map((candidate) =>
          candidate.id === selectedCandidate.id
            ? { ...candidate, status: statusLabels[response.student.probationStatus] }
            : candidate
        )
      );
      setMessage(`${selectedCandidate.name} has been marked as ${decision}.`);
    } catch (requestError) {
      setActionError(requestError.message);
    } finally {
      setSavingDecision(false);
    }
  };

  const chooseCandidate = (candidate) => {
    setSelectedId(candidate.id);
    setDecision(
      candidate.status === "Pending" ? "Selected" : candidate.status
    );
    setMessage("");
    setActionError("");
  };

  const visibleCandidates = filteredCandidates.slice(
    (page - 1) * 5,
    page * 5
  );

  if (loading) return <LoadingPage />;

  return (
    <div className="fs-layout">
      <MentorSidebar />

      {/* Main content */}
      <main className="fs-main">
        <div className="fs-content">
          {/* Page heading */}
          <section className="fs-heading">
            <div className="fs-heading-icon">★</div>
            <div>
              <h1>Final Selection</h1>
              <p>
                Review evaluations and make the final decision for society
                recruitment.
              </p>
            </div>

            <button
              className="fs-recruitment-button"
              onClick={() => navigateTo("/mentor/probation-performance")}
            >
              Recruitment 2026 <span>⌄</span>
            </button>
          </section>

          {/* Statistics */}
          <section className="fs-stats">
            <div className="fs-stat-card purple">
              <div className="fs-stat-icon">♟</div>
              <div>
                <span>Total Applicants</span>
                <strong>{totalApplicants}</strong>
                <small>↑ +12%</small>
              </div>
            </div>

            <div className="fs-stat-card green">
              <div className="fs-stat-icon">✓</div>
              <div>
                <span>On Probation</span>
                <strong>{probationCount}</strong>
                <small>On probation</small>
              </div>
            </div>

            <div className="fs-stat-card orange">
              <div className="fs-stat-icon">🏆</div>
              <div>
                <span>Selected</span>
                <strong>{selectedCount}</strong>
                <small>✓</small>
              </div>
            </div>

            <div className="fs-stat-card blue">
              <div className="fs-stat-icon">◷</div>
              <div>
                <span>Pending Review</span>
                <strong>{pendingCount}</strong>
                <small>Awaiting decision</small>
              </div>
            </div>
          </section>

          {/* Main two-column section */}
          <section className="fs-workspace">
            {/* Candidate list */}
            <div className="fs-candidate-panel">
              <div className="fs-tabs">
                {[
                  "Top Candidates",
                  "All Candidates",
                  "Selected",
                  "On Probation",
                  "Pending Review",
                  "Rejected",
                ].map((tab) => (
                  <button
                    key={tab}
                    className={activeTab === tab ? "active" : ""}
                    onClick={() => {
                      setActiveTab(tab);
                      setPage(1);
                    }}
                  >
                    {tab === "Top Candidates" && "🏆 "}
                    {tab === "Selected" && "✓ "}
                    {tab === "On Probation" && "⌛ "}
                    {tab}
                  </button>
                ))}
              </div>

              <div className="fs-search-row">
                <div className="fs-candidate-search">
                  <span>⌕</span>
                  <input
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setPage(1);
                    }}
                    placeholder="Search by name, skills or role..."
                  />
                </div>

                <div className="fs-filter-wrap">
                  <button
                    className="fs-filter-button"
                    onClick={() => setFilterOpen(!filterOpen)}
                  >
                    ☷ Filter <span>⌄</span>
                  </button>

                  {filterOpen && (
                    <div className="fs-filter-menu">
                      {["All Candidates", "Selected", "On Probation", "Pending Review", "Rejected"].map(
                        (tab) => (
                          <button
                            key={tab}
                            onClick={() => {
                              setActiveTab(tab);
                              setFilterOpen(false);
                              setPage(1);
                            }}
                          >
                            {tab}
                          </button>
                        )
                      )}
                    </div>
                  )}
                </div>
              </div>

              <div className="fs-candidate-list">
                {loadError && (
                  <div className="fs-feedback-message" role="alert">
                    {loadError}
                    <button
                      type="button"
                      onClick={() => setRetryCount((count) => count + 1)}
                    >
                      Retry
                    </button>
                  </div>
                )}
                {visibleCandidates.map((candidate, index) => (
                  <button
                    key={candidate.id}
                    className={`fs-candidate-card ${
                      selectedId === candidate.id ? "chosen" : ""
                    }`}
                    onClick={() => chooseCandidate(candidate)}
                  >
                    <div className={`fs-avatar avatar-${index % 5}`}>
                      {candidate.initials}
                    </div>

                    <div className="fs-candidate-info">
                      <strong>
                        {candidate.name} <span className="fs-verified">✓</span>
                      </strong>
                      <span>{candidate.role} • {candidate.branch}</span>
                      <small>{candidate.skills}</small>
                    </div>

                    <div className="fs-candidate-score">
                      <strong>{formatScore(candidate.score)} / 10</strong>
                      <small>Overall Score</small>
                    </div>

                    <span className={`fs-status ${statusClass(candidate.status)}`}>
                      {candidate.status === "Selected" && "✓ "}
                      {candidate.status === "On Probation" && "⌛ "}
                      {candidate.status === "Pending" && "◷ "}
                      {candidate.status}
                    </span>
                  </button>
                ))}

                {visibleCandidates.length === 0 && (
                  <div className="fs-empty">
                    {loadError
                      ? "Candidates could not be loaded."
                      : "No candidates found. Try another search."}
                  </div>
                )}
              </div>

              <div className="fs-pagination">
                <span>
                  Showing {filteredCandidates.length === 0 ? 0 : (page - 1) * 5 + 1}–
                  {Math.min(page * 5, filteredCandidates.length)} of{" "}
                  {filteredCandidates.length} candidates
                </span>
                <div>
                  <button
                    disabled={page === 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    ‹
                  </button>
                  <button className="current">{page}</button>
                  <button
                    disabled={page * 5 >= filteredCandidates.length}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    ›
                  </button>
                </div>
              </div>
            </div>

            {/* Candidate details */}
            {selectedCandidate ? (
              <div className="fs-details-panel">
                <div className="fs-detail-header">
                  <div className="fs-large-avatar">
                    {selectedCandidate.initials}
                  </div>

                  <div className="fs-detail-person">
                    <h2>{selectedCandidate.name}</h2>
                    <span className={`fs-status ${statusClass(selectedCandidate.status)}`}>
                      {selectedCandidate.status}
                    </span>
                    <p>
                      {selectedCandidate.role} • {selectedCandidate.branch}
                    </p>
                  </div>

                  <div className="fs-overall-score">
                    <span>⭐ Overall Score</span>
                    <strong>{formatScore(selectedCandidate.score)} / 10</strong>
                  </div>
                </div>

                <div className="fs-detail-body">
                  <div className="fs-detail-tabs">
                    <button className="active">▥ Evaluation Details</button>
                    <button onClick={() => setMessage("Project and skills details can be connected here.")}>
                      <>‹› Project & Skills</>
                    </button>
                    <button onClick={() => setMessage("Interview feedback can be connected here.")}>
                      ▣ Interview Feedback
                    </button>
                    <button onClick={() => setMessage("Activity history can be connected here.")}>
                      ◷ Activity Log
                    </button>
                  </div>

                  <div className="fs-evaluation-grid">
                    <div className="fs-score-section">
                      <h3>Score Breakdown</h3>

                      <div className="fs-score-content">
                        <div
                          className="fs-score-ring"
                          style={{
                            "--score": `${(selectedCandidate.score || 0) * 10}%`,
                          }}
                        >
                          <div>
                            <strong>{formatScore(selectedCandidate.score)}</strong>
                            <span>/ 10</span>
                          </div>
                        </div>

                        <div className="fs-score-legend">
                          {[
                            ["Technical Skills", selectedCandidate.scores.technical, "purple"],
                            ["Communication", selectedCandidate.scores.communication, "blue"],
                            ["Problem Solving", selectedCandidate.scores.problemSolving, "orange"],
                            ["Confidence", selectedCandidate.scores.behavior, "green"],
                          ].map(([label, score, color]) => (
                            <div key={label}>
                              <span className={`fs-dot ${color}`} />
                              <span>{label}</span>
                              <strong>{formatScore(score)}</strong>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="fs-highlights">
                      <h3>Key Highlights</h3>
                      {selectedCandidate.highlights.map((item) => (
                        <p key={item}>
                          <span>✓</span> {item}
                        </p>
                      ))}
                    </div>
                  </div>

                  <div className="fs-decision-grid">
                    <div className="fs-recommendation">
                      <h3>✧ Mentor Recommendation</h3>
                      <p>{selectedCandidate.recommendation}</p>
                    </div>

                    <div className="fs-final-decision">
                      <h3>⚒ Final Decision</h3>
                      <select
                        value={decision}
                        onChange={(e) => setDecision(e.target.value)}
                      >
                        <option value="Selected">✓ Select for Society</option>
                        <option value="On Probation">⌛ Move to Probation</option>
                        <option value="Rejected">✕ Reject Candidate</option>
                      </select>

                      <button
                        onClick={handleConfirmDecision}
                        disabled={savingDecision}
                      >
                        {savingDecision ? "Saving..." : "✓ Confirm Decision"}
                      </button>
                    </div>
                  </div>

                  {message && (
                    <div className="fs-feedback-message" role="status">
                      {message}
                    </div>
                  )}
                  {actionError && (
                    <div className="fs-feedback-message" role="alert">
                      {actionError}
                    </div>
                  )}

                  <div className="fs-recent-activity">
                    <div className="fs-activity-heading">
                      <h3>◷ Recent Activity</h3>
                      <button onClick={() => setMessage("Full activity history is not connected yet.")}>
                        View Full History →
                      </button>
                    </div>

                    <div className="fs-activity-item">
                      <span className="fs-activity-dot" />
                      <small>Interview activity</small>
                      <p>{selectedCandidate.activity}</p>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="fs-details-panel fs-no-selection">
                Select a candidate to view their evaluation.
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}

export default FinalSelection;
