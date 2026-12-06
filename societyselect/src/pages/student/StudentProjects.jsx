import { useEffect, useState } from "react";
import {FolderKanban,Plus,GitBranch,ExternalLink,Clock,CheckCircle2,AlertCircle,X,Code2,} from "lucide-react";
import LoadingPage from "../../Components/LoadingPage.jsx";
import { apiRequest } from "../../utils/api.js";
import "./StudentProjects.css";

const statusForSubmission = (submission) => {
  if (submission?.status === "GRADED") return "Approved";
  if (submission?.status === "REVISION_REQUESTED") return "Revision Required";
  if (submission) return "Pending";
  return "Not Submitted";
};

function StudentProjects() {
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState({
    taskId: "",
    repoUrl: "",
    liveLink: "",
    notes: "",
  });
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    apiRequest("/api/tasks/my-tasks")
      .then((data) => {
        if (active) setTasks(data.tasks || []);
      })
      .catch((requestError) => {
        if (active) setError(requestError.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const projects = tasks.map((task) => ({
    id: task._id,
    title: task.title,
    description: task.description,
    techStack: [],
    github: task.mySubmission?.repoUrl || "",
    liveLink: task.mySubmission?.liveUrl || "",
    date: task.mySubmission?.submittedAt
      ? new Date(task.mySubmission.submittedAt).toLocaleDateString("en-IN", {
          day: "2-digit",
          month: "short",
          year: "numeric",
        })
      : new Date(task.deadline).toLocaleDateString("en-IN", {
          day: "2-digit",
          month: "short",
          year: "numeric",
        }),
    status: statusForSubmission(task.mySubmission),
    feedback: task.mySubmission?.mentorFeedback || "",
  }));

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const response = await apiRequest(`/api/tasks/${formData.taskId}/submit`, {
        method: "POST",
        body: {
          repoUrl: formData.repoUrl,
          liveUrl: formData.liveLink,
          notes: formData.notes,
        },
      });
      setTasks((current) =>
        current.map((task) =>
          task._id === formData.taskId
            ? { ...task, mySubmission: response.submission }
            : task
        )
      );
      setFormData({ taskId: "", repoUrl: "", liveLink: "", notes: "" });
      setShowForm(false);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSubmitting(false);
    }
  };

  const getStatusClass = (status) => {
    if (status === "Approved") return "sp-status-approved";
    if (status === "Revision Required") return "sp-status-revision";
    return "sp-status-pending";
  };

  const pendingCount = projects.filter(
    (project) => project.status === "Pending"
  ).length;

  const approvedCount = projects.filter(
    (project) => project.status === "Approved"
  ).length;

  const revisionCount = projects.filter(
    (project) => project.status === "Revision Required"
  ).length;

  if (loading) return <LoadingPage />;

  return (
    <div className="student-projects-page">
      <div className="sp-page-header">
        <div>
          <h1>My Projects</h1>
        </div>
        <button
          type="button"
          className="sp-primary-btn"
          onClick={() => setShowForm(!showForm)}
        >
          <Plus size={18} />
          Submit Project
        </button>
      </div>

      {error ? <p role="alert">{error}</p> : null}

      <div className="sp-stats-grid">
        <div className="sp-stat-card">
          <div className="sp-stat-icon sp-purple">
            <FolderKanban size={21} />
          </div>
          <div>
            <span>Total Projects</span>
            <h2>{projects.length}</h2>
          </div>
        </div>

        <div className="sp-stat-card">
          <div className="sp-stat-icon sp-purple">
            <Clock size={21} />
          </div>
          <div>
            <span>Pending Review</span>
            <h2>{pendingCount}</h2>
          </div>
        </div>

        <div className="sp-stat-card">
          <div className="sp-stat-icon sp-purple">
            <CheckCircle2 size={21} />
          </div>
          <div>
            <span>Approved</span>
            <h2>{approvedCount}</h2>
          </div>
        </div>

        <div className="sp-stat-card">
          <div className="sp-stat-icon sp-">
            <AlertCircle size={21} />
          </div>
          <div>
            <span>Revision Required</span>
            <h2>{revisionCount}</h2>
          </div>
        </div>
      </div>

      {showForm ? (
        <div className="sp-overlay-backdrop">
          <div className="sp-elegant-form-card">
            <button
              type="button"
              className="sp-elegant-close-btn"
              onClick={() => setShowForm(false)}
              aria-label="Close form"
            >
              <X size={24} />
            </button>

            <div className="sp-elegant-header">
              <h2 className="sp-elegant-title">
                Submit Your Project Here !
                <br />
              </h2>
            </div>
            <form onSubmit={handleSubmit} className="sp-elegant-form">
              <div className="sp-elegant-group">
                <select
                  name="taskId"
                  value={formData.taskId}
                  onChange={handleChange}
                  required
                >
                  <option value="">Select an assigned task *</option>
                  {tasks.map((task) => (
                    <option key={task._id} value={task._id}>
                      {task.title}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sp-elegant-row">
                <div className="sp-elegant-group">
                  <input
                    type="url"
                    name="repoUrl"
                    placeholder="GitHub Repository *"
                    value={formData.repoUrl}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div className="sp-elegant-group">
                  <input
                    type="url"
                    name="liveLink"
                    placeholder="Live Project Link"
                    value={formData.liveLink}
                    onChange={handleChange}
                  />
                </div>
              </div>

              <div className="sp-elegant-group">
                <textarea
                  name="notes"
                  placeholder="Submission notes"
                  value={formData.notes}
                  onChange={handleChange}
                  rows="3"
                  maxLength={500}
                />
              </div>

              <button type="submit" className="sp-elegant-submit-btn" disabled={submitting || tasks.length === 0}>
                {submitting ? "SUBMITTING..." : "CONTINUE"}
              </button>
            </form>
          </div>
        </div>
      ) : null}

      {/* Project List */}
      <div className="sp-projects-section">
        <div className="sp-projects-section-header">
          <div>
            <h2>My Projects</h2>
            <p>Track your submissions and mentor feedback.</p>
          </div>
        </div>

        <div className="sp-projects-grid">
          {projects.map((project) => (
            <div className="sp-project-card" key={project.id}>
              <div className="sp-project-card-top">
                <div className="sp-project-icon">
                  <Code2 size={22} />
                </div>

                <span
                  className={`sp-project-status ${getStatusClass(
                    project.status
                  )}`}
                >
                  {project.status}
                </span>
              </div>

              <h3>{project.title}</h3>

              <p className="sp-project-description">{project.description}</p>

              <div className="sp-tech-stack">
                {project.techStack.map((tech, index) => (
                  <span key={index}>{tech}</span>
                ))}
              </div>

              <div className="sp-project-links">
                {project.github ? (
                  <a href={project.github} target="_blank" rel="noreferrer">
                    <GitBranch size={15} />
                    GitHub
                  </a>
                ) : null}

                {project.liveLink ? (
                  <a href={project.liveLink} target="_blank" rel="noreferrer">
                    <ExternalLink size={15} />
                    Live Demo
                  </a>
                ) : null}
              </div>

              <div className="sp-project-date">Submitted on {project.date}</div>

              {project.feedback ? (
                <div
                  className={`sp-feedback ${
                    project.status === "Revision Required"
                      ? "sp-feedback-revision"
                      : ""
                  }`}
                >
                  <strong>Mentor Feedback</strong>
                  <p>{project.feedback}</p>
                </div>
              ) : (
                <div className="sp-no-feedback">
                  <Clock size={15} />
                  Awaiting mentor review
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default StudentProjects;