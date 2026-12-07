import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import LoadingPage from "../../Components/LoadingPage.jsx";
import { apiRequest } from "../../utils/api.js";
import "../../styles/profile.css";

const DOMAIN_OPTIONS = ["Web Development", "App Development", "ML", "Designer"];
const YEAR_OPTIONS = ["1st Year", "2nd Year", "3rd Year", "4th Year"];

const formatEnumLabel = (value, fallback = "Not set") => {
  if (!value) return fallback;
  return String(value)
    .toLowerCase()
    .split("_")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
};

const formatDate = (value, fallback = "Not available") => {
  if (!value) return fallback;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return fallback;
  return parsed.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

const extractGithubUsername = (username, ...urls) => {
  if (username && username.trim()) {
    return username.trim().replace(/^@/, "");
  }
  for (const value of urls) {
    if (!value) continue;
    const match = String(value).match(
      /github\.com\/([A-Za-z0-9-]+)(?:\/|$|\?)/i,
    );
    if (match?.[1]) return match[1];
  }
  return "";
};

const isValidHttpUrl = (value, { allowEmpty = true } = {}) => {
  const trimmed = String(value || "").trim();
  if (!trimmed) return allowEmpty;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
};

const formatTaskSubmissionStatus = (submission) => {
  if (!submission) return "Not Submitted";
  if (submission.status === "GRADED") return "Completed";
  if (submission.status === "REVISION_REQUESTED") return "Revision Requested";
  return "In Progress";
};

const validatePersonalInformation = (draft) => {
  const errors = {};
  if (!draft.fullName || draft.fullName.trim().length < 2) {
    errors.fullName = "Full name must be at least 2 characters.";
  }
  const cleanPhone = String(draft.phone || "").replace(/\s+/g, "");
  if (cleanPhone && !/^[0-9]{10}$/.test(cleanPhone)) {
    errors.phone = "Phone number must be 10 digits (or leave blank).";
  }
  if (String(draft.bio || "").trim().length > 300) {
    errors.bio = "Bio cannot exceed 300 characters.";
  }
  return errors;
};

const validateAcademicInformation = (draft) => {
  const errors = {};
  if (!draft.domain || draft.domain.trim().length < 2) {
    errors.domain = "Domain must be at least 2 characters.";
  }
  if (String(draft.section || "").trim().length > 10) {
    errors.section = "Section cannot exceed 10 characters.";
  }
  if (String(draft.rollNo || "").trim().length > 30) {
    errors.rollNo = "Roll number cannot exceed 30 characters.";
  }
  return errors;
};

const validateProjectSubmission = (draft) => {
  const errors = {};
  if (!draft.taskId) {
    errors.taskId = "Select an assigned task.";
  }
  if (!isValidHttpUrl(draft.repoUrl, { allowEmpty: false })) {
    errors.repoUrl = "Enter a valid HTTP or HTTPS GitHub repository URL.";
  }
  if (!isValidHttpUrl(draft.liveUrl, { allowEmpty: true })) {
    errors.liveUrl = "Enter a valid HTTP or HTTPS live deployment URL.";
  }
  if (String(draft.notes || "").trim().length > 500) {
    errors.notes = "Notes cannot exceed 500 characters.";
  }
  return errors;
};

const computeProfileCompletion = (user, application) => {
  const checks = [
    {
      label: "Full name",
      missingLabel: "Add your full name",
      done: Boolean(user?.fullName?.trim()),
    },
    {
      label: "Phone number",
      missingLabel: "Add a 10-digit phone number",
      done: Boolean(user?.phone?.trim()),
    },
    {
      label: "Bio",
      missingLabel: "Write a short bio",
      done: Boolean(user?.bio?.trim()),
    },
    {
      label: "Academic details",
      missingLabel: "Complete branch, year, and roll number",
      done: Boolean(
        user?.branch?.trim() && user?.year?.trim() && user?.rollNo?.trim(),
      ),
    },
    {
      label: "Society domain",
      missingLabel: "Select your society domain",
      done: Boolean(user?.domain?.trim()),
    },
    {
      label: "Technical skills",
      missingLabel: "Add at least one technical skill",
      done: Array.isArray(user?.skills) && user.skills.length > 0,
    },
    {
      label: "GitHub profile",
      missingLabel: "Link your GitHub username or profile URL",
      done: Boolean(user?.githubUsername?.trim() || user?.githubUrl?.trim()),
    },
    {
      label: "Society application",
      missingLabel: "Submit your society application",
      done: Boolean(application),
    },
  ];

  const completedSections = checks
    .filter((item) => item.done)
    .map((item) => item.label);
  const missingInformation = checks
    .filter((item) => !item.done)
    .map((item) => item.missingLabel);
  const percentage = Math.round((completedSections.length / checks.length) * 100);

  return { percentage, completedSections, missingInformation };
};

const emptySubmissionDraft = {
  taskId: "",
  repoUrl: "",
  liveUrl: "",
  notes: "",
};

const StudentProfile = () => {
  const navigate = useNavigate();
  const personalSectionRef = useRef(null);

  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [profileLoading, setProfileLoading] = useState(true);
  const [profileError, setProfileError] = useState("");
  const [profileNotice, setProfileNotice] = useState("");

  const [user, setUser] = useState(null);
  const [overview, setOverview] = useState(null);
  const [applicationState, setApplicationState] = useState({
    hasApplied: false,
    stage: "NOT_APPLIED",
    application: null,
  });
  const [tasksState, setTasksState] = useState({
    tasks: [],
    totalTasks: 0,
    completedCount: 0,
    avgScore: 0,
  });
  const [exams, setExams] = useState([]);
  const [performanceHistory, setPerformanceHistory] = useState([]);
  const [attendanceStats, setAttendanceStats] = useState(null);

  // Personal info editing
  const [isEditingInformation, setIsEditingInformation] = useState(false);
  const [informationDraft, setInformationDraft] = useState({
    fullName: "",
    phone: "",
    bio: "",
  });
  const [informationErrors, setInformationErrors] = useState({});
  const [savingPersonal, setSavingPersonal] = useState(false);

  // Academic info editing
  const [isEditingAcademic, setIsEditingAcademic] = useState(false);
  const [academicDraft, setAcademicDraft] = useState({
    domain: "",
    branch: "",
    section: "",
    rollNo: "",
    year: "",
  });
  const [academicErrors, setAcademicErrors] = useState({});
  const [savingAcademic, setSavingAcademic] = useState(false);

  // Skills editing
  const [isEditingSkills, setIsEditingSkills] = useState(false);
  const [skillsDraft, setSkillsDraft] = useState([]);
  const [newSkill, setNewSkill] = useState("");
  const [skillError, setSkillError] = useState("");
  const [savingSkills, setSavingSkills] = useState(false);

  // Project submission form
  const [isProjectFormOpen, setIsProjectFormOpen] = useState(false);
  const [projectDraft, setProjectDraft] = useState(emptySubmissionDraft);
  const [projectErrors, setProjectErrors] = useState({});
  const [savingProject, setSavingProject] = useState(false);

  // GitHub editing + live public GitHub data
  const [isEditingGithub, setIsEditingGithub] = useState(false);
  const [githubDraft, setGithubDraft] = useState({
    githubUsername: "",
    githubUrl: "",
  });
  const [githubErrors, setGithubErrors] = useState({});
  const [savingGithub, setSavingGithub] = useState(false);
  const [githubLive, setGithubLive] = useState({
    username: "",
    status: "idle",
    profile: null,
    repos: [],
    events: [],
    error: "",
  });

  const closeMenu = () => setIsMenuOpen(false);

  const syncUserToState = useCallback((nextUser) => {
    setUser(nextUser);
    setInformationDraft({
      fullName: nextUser.fullName || "",
      phone: nextUser.phone || "",
      bio: nextUser.bio || "",
    });
    setAcademicDraft({
      domain: nextUser.domain || "",
      branch: nextUser.branch || "",
      section: nextUser.section || "",
      rollNo: nextUser.rollNo || "",
      year: nextUser.year || "",
    });
    setSkillsDraft(Array.isArray(nextUser.skills) ? [...nextUser.skills] : []);
    setGithubDraft({
      githubUsername: nextUser.githubUsername || "",
      githubUrl: nextUser.githubUrl || "",
    });
    try {
      const saved = JSON.parse(localStorage.getItem("user") || "{}");
      localStorage.setItem("user", JSON.stringify({ ...saved, ...nextUser }));
    } catch {
      // Ignore storage failures
    }
  }, []);

  const fetchAllProfileData = useCallback(async () => {
    const profileRes = await apiRequest("/api/profile/me");
    const [
      overviewRes,
      applicationRes,
      tasksRes,
      examsRes,
      perfHistoryRes,
      attendanceRes,
    ] = await Promise.allSettled([
      apiRequest("/api/student/overview"),
      apiRequest("/api/application/my-status"),
      apiRequest("/api/tasks/my-tasks"),
      apiRequest("/api/student/exams"),
      apiRequest("/api/student/performance/history"),
      apiRequest("/api/attendance/me"),
    ]);

    return {
      user: profileRes.user,
      overview: overviewRes.status === "fulfilled" ? overviewRes.value : null,
      application:
        applicationRes.status === "fulfilled" ? applicationRes.value : null,
      tasks: tasksRes.status === "fulfilled" ? tasksRes.value : null,
      exams: examsRes.status === "fulfilled" ? examsRes.value : null,
      perfHistory:
        perfHistoryRes.status === "fulfilled" ? perfHistoryRes.value : null,
      attendance:
        attendanceRes.status === "fulfilled" ? attendanceRes.value : null,
    };
  }, []);

  const applyFetchedProfile = useCallback(
    (payload) => {
      syncUserToState(payload.user);
      if (payload.overview) {
        setOverview(payload.overview);
      }
      if (payload.application) {
        setApplicationState({
          hasApplied: Boolean(payload.application.hasApplied),
          stage: payload.application.stage || "NOT_APPLIED",
          application: payload.application.application || null,
        });
      }
      if (payload.tasks) {
        setTasksState({
          tasks: payload.tasks.tasks || [],
          totalTasks: payload.tasks.totalTasks || 0,
          completedCount: payload.tasks.completedCount || 0,
          avgScore: payload.tasks.avgScore || 0,
        });
      }
      if (payload.exams) {
        setExams(payload.exams.data || []);
      }
      if (payload.perfHistory) {
        setPerformanceHistory(payload.perfHistory.data || []);
      }
      if (payload.attendance) {
        setAttendanceStats(payload.attendance.stats || null);
      }
    },
    [syncUserToState],
  );

  const loadProfile = useCallback(async () => {
    setProfileLoading(true);
    setProfileError("");
    try {
      const payload = await fetchAllProfileData();
      applyFetchedProfile(payload);
    } catch (error) {
      if (error.status === 401) {
        navigate("/login", { replace: true });
        return;
      }
      setProfileError(error.message || "Unable to load student profile.");
    } finally {
      setProfileLoading(false);
    }
  }, [applyFetchedProfile, fetchAllProfileData, navigate]);

  useEffect(() => {
    let active = true;
    fetchAllProfileData()
      .then((payload) => {
        if (active) applyFetchedProfile(payload);
      })
      .catch((error) => {
        if (!active) return;
        if (error.status === 401) {
          navigate("/login", { replace: true });
          return;
        }
        setProfileError(error.message || "Unable to load student profile.");
      })
      .finally(() => {
        if (active) setProfileLoading(false);
      });
    return () => {
      active = false;
    };
  }, [applyFetchedProfile, fetchAllProfileData, navigate]);

  const resolvedGithubUsername = useMemo(
    () =>
      extractGithubUsername(
        user?.githubUsername,
        user?.githubUrl,
        applicationState.application?.githubUrl,
      ),
    [
      user?.githubUsername,
      user?.githubUrl,
      applicationState.application?.githubUrl,
    ],
  );

  useEffect(() => {
    if (!resolvedGithubUsername) return undefined;

    let active = true;
    const controller = new AbortController();

    Promise.all([
      fetch(
        `https://api.github.com/users/${encodeURIComponent(resolvedGithubUsername)}`,
        { signal: controller.signal },
      ),
      fetch(
        `https://api.github.com/users/${encodeURIComponent(resolvedGithubUsername)}/repos?sort=updated&per_page=6`,
        { signal: controller.signal },
      ),
      fetch(
        `https://api.github.com/users/${encodeURIComponent(resolvedGithubUsername)}/events/public?per_page=6`,
        { signal: controller.signal },
      ),
    ])
      .then(async ([userRes, reposRes, eventsRes]) => {
        if (!active) return;
        if (!userRes.ok) {
          throw new Error(
            userRes.status === 404
              ? `GitHub user "@${resolvedGithubUsername}" was not found.`
              : "GitHub public API rate limit reached or unavailable.",
          );
        }
        const [ghProfile, ghRepos, ghEvents] = await Promise.all([
          userRes.json(),
          reposRes.ok ? reposRes.json() : [],
          eventsRes.ok ? eventsRes.json() : [],
        ]);
        if (!active) return;
        setGithubLive({
          username: resolvedGithubUsername,
          status: "loaded",
          profile: ghProfile,
          repos: Array.isArray(ghRepos) ? ghRepos : [],
          events: Array.isArray(ghEvents) ? ghEvents : [],
          error: "",
        });
      })
      .catch((err) => {
        if (!active || err.name === "AbortError") return;
        setGithubLive({
          username: resolvedGithubUsername,
          status: "error",
          profile: null,
          repos: [],
          events: [],
          error: err.message || "Unable to fetch live GitHub activity.",
        });
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [resolvedGithubUsername]);

  const startEditingInformation = () => {
    setInformationDraft({
      fullName: user?.fullName || "",
      phone: user?.phone || "",
      bio: user?.bio || "",
    });
    setInformationErrors({});
    setIsEditingInformation(true);
  };

  const handleHeroEditClick = () => {
    startEditingInformation();
    personalSectionRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  const handleInformationChange = (event) => {
    const { name, value } = event.target;
    setInformationDraft((current) => ({ ...current, [name]: value }));
    setInformationErrors((current) => {
      if (!current[name] && !current.form) return current;
      const next = { ...current };
      delete next[name];
      delete next.form;
      return next;
    });
  };

  const savePersonalInformation = async (event) => {
    event.preventDefault();
    const errors = validatePersonalInformation(informationDraft);
    if (Object.keys(errors).length > 0) {
      setInformationErrors(errors);
      return;
    }

    setSavingPersonal(true);
    setProfileNotice("");
    try {
      const data = await apiRequest("/api/profile/me", {
        method: "PUT",
        body: {
          fullName: informationDraft.fullName.trim(),
          phone: informationDraft.phone.replace(/\s+/g, ""),
          bio: informationDraft.bio.trim(),
        },
      });
      syncUserToState(data.user);
      setIsEditingInformation(false);
      setInformationErrors({});
      setProfileNotice(data.message || "Personal information updated.");
    } catch (error) {
      setInformationErrors({ form: error.message });
    } finally {
      setSavingPersonal(false);
    }
  };

  const cancelPersonalInformationEdit = () => {
    setInformationDraft({
      fullName: user?.fullName || "",
      phone: user?.phone || "",
      bio: user?.bio || "",
    });
    setInformationErrors({});
    setIsEditingInformation(false);
  };

  const startEditingAcademic = () => {
    setAcademicDraft({
      domain: user?.domain || "",
      branch: user?.branch || "",
      section: user?.section || "",
      rollNo: user?.rollNo || "",
      year: user?.year || "",
    });
    setAcademicErrors({});
    setIsEditingAcademic(true);
  };

  const handleAcademicChange = (event) => {
    const { name, value } = event.target;
    setAcademicDraft((current) => ({ ...current, [name]: value }));
    setAcademicErrors((current) => {
      if (!current[name] && !current.form) return current;
      const next = { ...current };
      delete next[name];
      delete next.form;
      return next;
    });
  };

  const saveAcademicInformation = async (event) => {
    event.preventDefault();
    const errors = validateAcademicInformation(academicDraft);
    if (Object.keys(errors).length > 0) {
      setAcademicErrors(errors);
      return;
    }

    setSavingAcademic(true);
    setProfileNotice("");
    try {
      const data = await apiRequest("/api/profile/me", {
        method: "PUT",
        body: {
          domain: academicDraft.domain.trim(),
          branch: academicDraft.branch.trim(),
          section: academicDraft.section.trim(),
          rollNo: academicDraft.rollNo.trim(),
          year: academicDraft.year.trim(),
        },
      });
      syncUserToState(data.user);
      setIsEditingAcademic(false);
      setAcademicErrors({});
      setProfileNotice(data.message || "Academic information updated.");
      // Reload domain-dependent tasks & overview if domain changed
      if (data.user?.domain !== user?.domain) {
        loadProfile();
      }
    } catch (error) {
      setAcademicErrors({ form: error.message });
    } finally {
      setSavingAcademic(false);
    }
  };

  const cancelAcademicEdit = () => {
    setAcademicDraft({
      domain: user?.domain || "",
      branch: user?.branch || "",
      section: user?.section || "",
      rollNo: user?.rollNo || "",
      year: user?.year || "",
    });
    setAcademicErrors({});
    setIsEditingAcademic(false);
  };

  const startEditingSkills = () => {
    setSkillsDraft(Array.isArray(user?.skills) ? [...user.skills] : []);
    setNewSkill("");
    setSkillError("");
    setIsEditingSkills(true);
  };

  const addSkill = () => {
    const trimmed = newSkill.trim();
    if (!trimmed) return;
    if (
      skillsDraft.some((item) => item.toLowerCase() === trimmed.toLowerCase())
    ) {
      setSkillError("This skill is already in your profile.");
      return;
    }
    setSkillsDraft((current) => [...current, trimmed]);
    setNewSkill("");
    setSkillError("");
  };

  const removeSkill = (skillName) => {
    setSkillsDraft((current) => current.filter((item) => item !== skillName));
  };

  const saveSkills = async (event) => {
    event.preventDefault();
    setSavingSkills(true);
    setSkillError("");
    setProfileNotice("");
    try {
      const data = await apiRequest("/api/profile/me", {
        method: "PUT",
        body: {
          skills: skillsDraft.map((item) => item.trim()).filter(Boolean),
        },
      });
      syncUserToState(data.user);
      setIsEditingSkills(false);
      setNewSkill("");
      setProfileNotice(data.message || "Technical skills updated.");
    } catch (error) {
      setSkillError(error.message);
    } finally {
      setSavingSkills(false);
    }
  };

  const cancelSkillsEdit = () => {
    setSkillsDraft(Array.isArray(user?.skills) ? [...user.skills] : []);
    setNewSkill("");
    setSkillError("");
    setIsEditingSkills(false);
  };

  const openProjectSubmissionForm = (task = null) => {
    if (task) {
      setProjectDraft({
        taskId: task._id,
        repoUrl: task.mySubmission?.repoUrl || "",
        liveUrl: task.mySubmission?.liveUrl || "",
        notes: task.mySubmission?.notes || "",
      });
    } else {
      const defaultTask =
        tasksState.tasks.find((item) => !item.mySubmission) ||
        tasksState.tasks[0];
      setProjectDraft({
        taskId: defaultTask?._id || "",
        repoUrl: defaultTask?.mySubmission?.repoUrl || "",
        liveUrl: defaultTask?.mySubmission?.liveUrl || "",
        notes: defaultTask?.mySubmission?.notes || "",
      });
    }
    setProjectErrors({});
    setIsProjectFormOpen(true);
  };

  const handleProjectFieldChange = (event) => {
    const { name, value } = event.target;
    if (name === "taskId") {
      const selectedTask = tasksState.tasks.find((t) => t._id === value);
      setProjectDraft({
        taskId: value,
        repoUrl: selectedTask?.mySubmission?.repoUrl || "",
        liveUrl: selectedTask?.mySubmission?.liveUrl || "",
        notes: selectedTask?.mySubmission?.notes || "",
      });
    } else {
      setProjectDraft((current) => ({ ...current, [name]: value }));
    }
    setProjectErrors((current) => {
      if (!current[name] && !current.form) return current;
      const next = { ...current };
      delete next[name];
      delete next.form;
      return next;
    });
  };

  const submitProject = async (event) => {
    event.preventDefault();
    const errors = validateProjectSubmission(projectDraft);
    if (Object.keys(errors).length > 0) {
      setProjectErrors(errors);
      return;
    }

    setSavingProject(true);
    setProfileNotice("");
    try {
      const response = await apiRequest(
        `/api/tasks/${projectDraft.taskId}/submit`,
        {
          method: "POST",
          body: {
            repoUrl: projectDraft.repoUrl.trim(),
            liveUrl: projectDraft.liveUrl.trim(),
            notes: projectDraft.notes.trim(),
          },
        },
      );
      const updatedTasks = tasksState.tasks.map((task) =>
        task._id === projectDraft.taskId
          ? { ...task, mySubmission: response.submission }
          : task,
      );
      setTasksState((current) => ({
        ...current,
        tasks: updatedTasks,
        completedCount: updatedTasks.filter((t) => Boolean(t.mySubmission))
          .length,
      }));
      setIsProjectFormOpen(false);
      setProjectDraft(emptySubmissionDraft);
      setProjectErrors({});
      setProfileNotice(response.message || "Project submission saved.");
    } catch (error) {
      setProjectErrors({ form: error.message });
    } finally {
      setSavingProject(false);
    }
  };

  const startEditingGithub = () => {
    setGithubDraft({
      githubUsername: user?.githubUsername || "",
      githubUrl: user?.githubUrl || "",
    });
    setGithubErrors({});
    setIsEditingGithub(true);
  };

  const handleGithubChange = (event) => {
    const { name, value } = event.target;
    setGithubDraft((current) => ({ ...current, [name]: value }));
    setGithubErrors((current) => {
      if (!current[name] && !current.form) return current;
      const next = { ...current };
      delete next[name];
      delete next.form;
      return next;
    });
  };

  const saveGithub = async (event) => {
    event.preventDefault();
    const errors = {};
    if (!isValidHttpUrl(githubDraft.githubUrl, { allowEmpty: true })) {
      errors.githubUrl = "Please enter a valid HTTP or HTTPS GitHub URL.";
    }
    if (Object.keys(errors).length > 0) {
      setGithubErrors(errors);
      return;
    }

    setSavingGithub(true);
    setProfileNotice("");
    try {
      const cleanUsername = githubDraft.githubUsername
        .trim()
        .replace(/^@/, "");
      const cleanUrl = githubDraft.githubUrl.trim();
      const data = await apiRequest("/api/profile/me", {
        method: "PUT",
        body: {
          githubUsername: cleanUsername,
          githubUrl: cleanUrl,
        },
      });
      syncUserToState(data.user);
      setIsEditingGithub(false);
      setGithubErrors({});
      setProfileNotice(data.message || "GitHub profile updated.");
    } catch (error) {
      setGithubErrors({ form: error.message });
    } finally {
      setSavingGithub(false);
    }
  };

  const cancelGithubEdit = () => {
    setGithubDraft({
      githubUsername: user?.githubUsername || "",
      githubUrl: user?.githubUrl || "",
    });
    setGithubErrors({});
    setIsEditingGithub(false);
  };

  if (profileLoading) return <LoadingPage />;

  if (!user && profileError) {
    return (
      <main className="student-profile-page">
        <section className="profile-information" role="alert">
          <div className="profile-information-heading">
            <div>
              <p className="profile-information-eyebrow">Student Profile</p>
              <h2>Unable to load your profile</h2>
            </div>
            <div className="profile-information-actions">
              <button
                className="profile-information-action"
                type="button"
                onClick={loadProfile}
              >
                Retry
              </button>
              <a
                className="profile-information-action is-secondary"
                href="/login"
              >
                Sign In
              </a>
            </div>
          </div>
          <p className="profile-information-error">{profileError}</p>
        </section>
      </main>
    );
  }

  const avatarInitial = (user?.fullName || "S").charAt(0).toUpperCase();
  const application = applicationState.application;
  const applicationStageLabel = formatEnumLabel(
    application?.stage || overview?.kpis?.applicationStage || "NOT_APPLIED",
  );
  const probationStatusLabel = formatEnumLabel(
    user?.probationStatus || overview?.kpis?.probationStatus || "APPLICANT",
  );

  const completion = computeProfileCompletion(user, application);
  const completionHeading =
    completion.percentage === 100
      ? "Profile complete"
      : completion.percentage >= 70
        ? "Almost there"
        : "Complete your profile";

  const domainOptions = DOMAIN_OPTIONS.includes(user?.domain)
    ? DOMAIN_OPTIONS
    : user?.domain
      ? [user.domain, ...DOMAIN_OPTIONS]
      : DOMAIN_OPTIONS;

  const yearOptions = YEAR_OPTIONS.includes(user?.year)
    ? YEAR_OPTIONS
    : user?.year
      ? [user.year, ...YEAR_OPTIONS]
      : YEAR_OPTIONS;

  const submittedProjects = tasksState.tasks.filter((t) =>
    Boolean(t.mySubmission),
  );

  // Derived performance metrics from real backend endpoints
  const latestPrediction = performanceHistory[0] || null;
  const kpis = overview?.kpis || {};
  const taskCompletionPct = kpis.totalTasks
    ? Math.round((kpis.completedTasks / kpis.totalTasks) * 100)
    : tasksState.totalTasks
      ? Math.round((tasksState.completedCount / tasksState.totalTasks) * 100)
      : 0;
  const attendancePct =
    attendanceStats?.percentage ?? kpis.attendancePercentage ?? null;
  const interviewScore =
    application?.interview?.resultPublished &&
    typeof application?.interview?.score === "number"
      ? application.interview.score
      : kpis.interviewScore ?? null;
  const overallPerformanceScore =
    latestPrediction?.predictedPerformanceScore ??
    kpis.averageTaskScore ??
    interviewScore ??
    null;

  const performanceBars = [
    {
      key: "averageTaskScore",
      label: "Average task score",
      value: kpis.averageTaskScore,
    },
    {
      key: "taskCompletion",
      label: "Task completion",
      value: tasksState.totalTasks > 0 || kpis.totalTasks > 0 ? taskCompletionPct : null,
    },
    {
      key: "attendance",
      label: "Attendance",
      value: attendancePct,
    },
    {
      key: "interviewScore",
      label: "Interview score",
      value: interviewScore,
    },
  ];

  const latestGradedFeedback = (overview?.recentSubmissions || []).find(
    (s) => s.mentorFeedback,
  );
  const mentorFeedbackText =
    (application?.interview?.resultPublished && application?.interview?.feedback) ||
    latestGradedFeedback?.mentorFeedback ||
    "No mentor feedback has been published yet.";

  const interviewDetails = application?.interview || null;
  const interviewStatusLabel = !application
    ? "Not Applied"
    : interviewDetails?.resultPublished
      ? formatEnumLabel(interviewDetails.decision || "Result Published")
      : interviewDetails?.interviewConducted
        ? "Conducted"
        : interviewDetails?.scheduledAt
          ? "Scheduled"
          : "Pending";

  const latestExam = exams[0] || null;
  const examStatusLabel = !latestExam
    ? "No exam assigned"
    : `${latestExam.exam?.name || "Assessment"} · ${formatEnumLabel(
        latestExam.participationStatus || latestExam.invitationStatus,
      )}`;

  const githubProfileLink =
    user?.githubUrl ||
    (resolvedGithubUsername
      ? `https://github.com/${resolvedGithubUsername}`
      : "");

  const effectiveGithubLive = !resolvedGithubUsername
    ? { status: "idle", profile: null, repos: [], events: [], error: "" }
    : githubLive.username !== resolvedGithubUsername
      ? { status: "loading", profile: null, repos: [], events: [], error: "" }
      : githubLive;

  return (
    <main className="student-profile-page">
      <header className="profile-navbar">
        <a
          className="profile-brand"
          href="/student/dashboard"
          aria-label="SocietySelect AI home"
        >
          <img src="/logo.jpeg" alt="Socia" />
        </a>

        <nav
          id="profile-navigation"
          className={`profile-nav${isMenuOpen ? " is-open" : ""}`}
          aria-label="Main navigation"
        >
          <a
            className="profile-nav-link"
            href="/student/dashboard"
            onClick={closeMenu}
          >
            Dashboard
          </a>
          <a
            className="profile-nav-link active"
            href="/student/profile"
            aria-current="page"
            onClick={closeMenu}
          >
            Profile
          </a>
          <a
            className="profile-nav-link"
            href="/student/tasks"
            onClick={closeMenu}
          >
            Tasks
          </a>
          <a
            className="profile-nav-link"
            href="/student/notifications"
            onClick={closeMenu}
          >
            Notifications
          </a>
        </nav>

        <a
          className="profile-avatar"
          href="/student/profile"
          aria-label={`Student profile for ${user?.fullName || "Student"}`}
        >
          {avatarInitial}
        </a>

        <button
          className={`profile-menu-toggle${isMenuOpen ? " is-open" : ""}`}
          type="button"
          aria-label={isMenuOpen ? "Close navigation menu" : "Open navigation menu"}
          aria-expanded={isMenuOpen}
          aria-controls="profile-navigation"
          onClick={() => setIsMenuOpen((open) => !open)}
        >
          <span />
          <span />
          <span />
        </button>
      </header>

      {(profileError || profileNotice) && (
        <div
          className={`profile-status-banner${profileError ? " is-error" : " is-success"}`}
          role={profileError ? "alert" : "status"}
        >
          <span>{profileError || profileNotice}</span>
          <button
            type="button"
            className="profile-status-dismiss"
            aria-label="Dismiss message"
            onClick={() => {
              setProfileError("");
              setProfileNotice("");
            }}
          >
            ×
          </button>
        </div>
      )}

      <section className="profile-hero" aria-labelledby="profile-hero-name">
        <div className="profile-hero-heading">
          <div className="profile-hero-identity">
            <span className="profile-hero-avatar" aria-hidden="true">
              {avatarInitial}
            </span>
            <div className="profile-hero-copy">
              <p className="profile-hero-eyebrow">Student Profile</p>
              <h1 id="profile-hero-name">{user?.fullName || "Student"}</h1>
              <div className="profile-hero-badges">
                <span className="profile-hero-badge">{probationStatusLabel}</span>
                <span className="profile-hero-badge profile-hero-status">
                  Application · {applicationStageLabel}
                </span>
              </div>
            </div>
          </div>
          <button
            className="profile-edit-button"
            type="button"
            onClick={handleHeroEditClick}
          >
            Edit Profile
          </button>
        </div>

        <div className="profile-hero-details">
          <div className="profile-detail">
            <span className="profile-detail-label">Student ID</span>
            <span className="profile-detail-value">
              {user?.studentNumber || "Not set"}
            </span>
          </div>
          <div className="profile-detail">
            <span className="profile-detail-label">Roll Number</span>
            <span className="profile-detail-value">
              {user?.rollNo || "Not provided"}
            </span>
          </div>
          <div className="profile-detail">
            <span className="profile-detail-label">Branch</span>
            <span className="profile-detail-value">
              {user?.branch || "Not provided"}
            </span>
          </div>
          <div className="profile-detail">
            <span className="profile-detail-label">Academic Year</span>
            <span className="profile-detail-value">
              {user?.year || "Not provided"}
            </span>
          </div>
          <div className="profile-detail profile-detail-college">
            <span className="profile-detail-label">Domain &amp; Section</span>
            <span className="profile-detail-value">
              {[user?.domain, user?.section ? `Section ${user.section}` : ""]
                .filter(Boolean)
                .join(" · ") || "Not provided"}
            </span>
          </div>
        </div>
      </section>

      <section
        className="profile-completion"
        aria-labelledby="profile-completion-title"
      >
        <div className="profile-completion-summary">
          <p className="profile-completion-eyebrow">Profile completion</p>
          <div className="profile-completion-heading">
            <h2 id="profile-completion-title">{completionHeading}</h2>
            <p className="profile-completion-percentage">
              <span>{completion.percentage}</span>%
              <span className="profile-completion-caption">complete</span>
            </p>
          </div>
          <div
            className="profile-completion-track"
            role="progressbar"
            aria-label="Profile completion"
            aria-valuemin="0"
            aria-valuemax="100"
            aria-valuenow={completion.percentage}
            style={{
              "--profile-completion": `${completion.percentage}%`,
            }}
          >
            <span className="profile-completion-fill" />
          </div>
          <div className="profile-completed-sections">
            <h3>Completed sections</h3>
            {completion.completedSections.length > 0 ? (
              <ul>
                {completion.completedSections.map((section) => (
                  <li key={section}>{section}</li>
                ))}
              </ul>
            ) : (
              <p className="profile-information-value">No sections completed yet.</p>
            )}
          </div>
        </div>

        <div className="profile-completion-next">
          <h3>Still missing</h3>
          {completion.missingInformation.length > 0 ? (
            <ul className="profile-missing-list">
              {completion.missingInformation.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          ) : (
            <p className="profile-information-value">
              All profile sections are filled in.
            </p>
          )}
          <a className="profile-completion-action" href="/student/settings">
            Account &amp; Password Settings <span aria-hidden="true">→</span>
          </a>
        </div>
      </section>

      <section
        id="personal-information"
        ref={personalSectionRef}
        className="profile-information"
        aria-labelledby="profile-information-title"
      >
        <form onSubmit={savePersonalInformation} noValidate>
          <div className="profile-information-heading">
            <div>
              <p className="profile-information-eyebrow">Personal information</p>
              <h2 id="profile-information-title">Your details</h2>
            </div>
            {isEditingInformation ? (
              <div className="profile-information-actions">
                <button
                  className="profile-information-action"
                  type="submit"
                  disabled={savingPersonal}
                >
                  {savingPersonal ? "Saving..." : "Save Changes"}
                </button>
                <button
                  className="profile-information-action is-secondary"
                  type="button"
                  onClick={cancelPersonalInformationEdit}
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                className="profile-information-action"
                type="button"
                onClick={startEditingInformation}
              >
                Edit Information
              </button>
            )}
          </div>

          {informationErrors.form && (
            <p className="profile-information-error" role="alert">
              {informationErrors.form}
            </p>
          )}

          <div className="profile-information-grid">
            <div className="profile-information-field">
              <label
                className="profile-information-label"
                htmlFor="personal-information-fullName"
              >
                Full Name
              </label>
              {isEditingInformation ? (
                <input
                  className={`profile-information-control${
                    informationErrors.fullName ? " is-invalid" : ""
                  }`}
                  id="personal-information-fullName"
                  name="fullName"
                  type="text"
                  value={informationDraft.fullName}
                  onChange={handleInformationChange}
                  required
                />
              ) : (
                <p className="profile-information-value">
                  {user?.fullName || "Not provided"}
                </p>
              )}
              {isEditingInformation && informationErrors.fullName && (
                <p className="profile-information-error" role="alert">
                  {informationErrors.fullName}
                </p>
              )}
            </div>

            <div className="profile-information-field">
              <p className="profile-information-label">College Email</p>
              <p className="profile-information-value">
                {user?.email || "Not provided"}
              </p>
            </div>

            <div className="profile-information-field">
              <p className="profile-information-label">Student Number</p>
              <p className="profile-information-value">
                {user?.studentNumber || "Not provided"}
              </p>
            </div>

            <div className="profile-information-field">
              <label
                className="profile-information-label"
                htmlFor="personal-information-phone"
              >
                Phone Number
              </label>
              {isEditingInformation ? (
                <input
                  className={`profile-information-control${
                    informationErrors.phone ? " is-invalid" : ""
                  }`}
                  id="personal-information-phone"
                  name="phone"
                  type="tel"
                  inputMode="numeric"
                  placeholder="10-digit mobile number"
                  value={informationDraft.phone}
                  onChange={handleInformationChange}
                />
              ) : (
                <p className="profile-information-value">
                  {user?.phone || "Not provided"}
                </p>
              )}
              {isEditingInformation && informationErrors.phone && (
                <p className="profile-information-error" role="alert">
                  {informationErrors.phone}
                </p>
              )}
            </div>

            <div className="profile-information-field is-wide">
              <label
                className="profile-information-label"
                htmlFor="personal-information-bio"
              >
                Bio
              </label>
              {isEditingInformation ? (
                <textarea
                  className={`profile-information-control${
                    informationErrors.bio ? " is-invalid" : ""
                  }`}
                  id="personal-information-bio"
                  name="bio"
                  rows="3"
                  maxLength={300}
                  placeholder="Write a brief introduction (up to 300 characters)"
                  value={informationDraft.bio}
                  onChange={handleInformationChange}
                />
              ) : (
                <p className="profile-information-value">
                  {user?.bio || "No bio added yet."}
                </p>
              )}
              {isEditingInformation && informationErrors.bio && (
                <p className="profile-information-error" role="alert">
                  {informationErrors.bio}
                </p>
              )}
            </div>
          </div>
        </form>
      </section>

      <section
        className="profile-information"
        aria-labelledby="academic-information-title"
      >
        <form onSubmit={saveAcademicInformation} noValidate>
          <div className="profile-information-heading">
            <div>
              <p className="profile-information-eyebrow">Academic information</p>
              <h2 id="academic-information-title">Your academic identity</h2>
            </div>
            {isEditingAcademic ? (
              <div className="profile-information-actions">
                <button
                  className="profile-information-action"
                  type="submit"
                  disabled={savingAcademic}
                >
                  {savingAcademic ? "Saving..." : "Save Changes"}
                </button>
                <button
                  className="profile-information-action is-secondary"
                  type="button"
                  onClick={cancelAcademicEdit}
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                className="profile-information-action"
                type="button"
                onClick={startEditingAcademic}
              >
                Edit Information
              </button>
            )}
          </div>

          {academicErrors.form && (
            <p className="profile-information-error" role="alert">
              {academicErrors.form}
            </p>
          )}

          <div className="profile-information-grid">
            <div className="profile-information-field">
              <label
                className="profile-information-label"
                htmlFor="academic-domain"
              >
                Domain
              </label>
              {isEditingAcademic ? (
                <select
                  className={`profile-information-control${
                    academicErrors.domain ? " is-invalid" : ""
                  }`}
                  id="academic-domain"
                  name="domain"
                  value={academicDraft.domain}
                  onChange={handleAcademicChange}
                >
                  <option value="">Select domain</option>
                  {domainOptions.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              ) : (
                <p className="profile-information-value">
                  {user?.domain || "Not set"}
                </p>
              )}
              {isEditingAcademic && academicErrors.domain && (
                <p className="profile-information-error" role="alert">
                  {academicErrors.domain}
                </p>
              )}
            </div>

            <div className="profile-information-field">
              <label
                className="profile-information-label"
                htmlFor="academic-branch"
              >
                Branch
              </label>
              {isEditingAcademic ? (
                <input
                  className="profile-information-control"
                  id="academic-branch"
                  name="branch"
                  type="text"
                  value={academicDraft.branch}
                  onChange={handleAcademicChange}
                  placeholder="e.g. CSE"
                />
              ) : (
                <p className="profile-information-value">
                  {user?.branch || "Not provided"}
                </p>
              )}
            </div>

            <div className="profile-information-field">
              <label
                className="profile-information-label"
                htmlFor="academic-section"
              >
                Section
              </label>
              {isEditingAcademic ? (
                <input
                  className={`profile-information-control${
                    academicErrors.section ? " is-invalid" : ""
                  }`}
                  id="academic-section"
                  name="section"
                  type="text"
                  maxLength={10}
                  value={academicDraft.section}
                  onChange={handleAcademicChange}
                  placeholder="e.g. A"
                />
              ) : (
                <p className="profile-information-value">
                  {user?.section || "Not provided"}
                </p>
              )}
              {isEditingAcademic && academicErrors.section && (
                <p className="profile-information-error" role="alert">
                  {academicErrors.section}
                </p>
              )}
            </div>

            <div className="profile-information-field">
              <label
                className="profile-information-label"
                htmlFor="academic-rollNo"
              >
                University Roll Number
              </label>
              {isEditingAcademic ? (
                <input
                  className={`profile-information-control${
                    academicErrors.rollNo ? " is-invalid" : ""
                  }`}
                  id="academic-rollNo"
                  name="rollNo"
                  type="text"
                  maxLength={30}
                  value={academicDraft.rollNo}
                  onChange={handleAcademicChange}
                  placeholder="Enter university roll number"
                />
              ) : (
                <p className="profile-information-value">
                  {user?.rollNo || "Not provided"}
                </p>
              )}
              {isEditingAcademic && academicErrors.rollNo && (
                <p className="profile-information-error" role="alert">
                  {academicErrors.rollNo}
                </p>
              )}
            </div>

            <div className="profile-information-field">
              <label
                className="profile-information-label"
                htmlFor="academic-year"
              >
                Academic Year
              </label>
              {isEditingAcademic ? (
                <select
                  className="profile-information-control"
                  id="academic-year"
                  name="year"
                  value={academicDraft.year}
                  onChange={handleAcademicChange}
                >
                  <option value="">Select year</option>
                  {yearOptions.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              ) : (
                <p className="profile-information-value">
                  {user?.year || "Not provided"}
                </p>
              )}
            </div>

            <div className="profile-information-field">
              <p className="profile-information-label">Probation Status</p>
              <p className="profile-information-value">{probationStatusLabel}</p>
            </div>
          </div>
        </form>
      </section>

      <section
        className="profile-information profile-skills-section"
        aria-labelledby="technical-skills-title"
      >
        <form onSubmit={saveSkills} noValidate>
          <div className="profile-information-heading">
            <div>
              <p className="profile-information-eyebrow">
                Technical skills &amp; domain
              </p>
              <h2 id="technical-skills-title">What you build with</h2>
            </div>
            {isEditingSkills ? (
              <div className="profile-information-actions">
                <button
                  className="profile-information-action"
                  type="submit"
                  disabled={savingSkills}
                >
                  {savingSkills ? "Saving..." : "Save Skills"}
                </button>
                <button
                  className="profile-information-action is-secondary"
                  type="button"
                  onClick={cancelSkillsEdit}
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                className="profile-information-action"
                type="button"
                onClick={startEditingSkills}
              >
                Edit Skills
              </button>
            )}
          </div>

          <div className="profile-skill-categories">
            <section
              className="profile-skill-category"
              aria-labelledby="skill-category-primary"
            >
              <h3 id="skill-category-primary">Technical Skills</h3>
              <div className="profile-skill-tags">
                {(isEditingSkills ? skillsDraft : user?.skills || []).length >
                0 ? (
                  (isEditingSkills ? skillsDraft : user?.skills || []).map(
                    (skill) => (
                      <span className="profile-skill-tag" key={skill}>
                        <span>{skill}</span>
                        {isEditingSkills && (
                          <button
                            className="profile-skill-remove"
                            type="button"
                            aria-label={`Remove ${skill}`}
                            onClick={() => removeSkill(skill)}
                          >
                            ×
                          </button>
                        )}
                      </span>
                    ),
                  )
                ) : (
                  <p className="profile-information-value">
                    No skills added yet.
                  </p>
                )}
              </div>
              {isEditingSkills && (
                <div className="profile-skill-add">
                  <input
                    className="profile-information-control"
                    type="text"
                    aria-label="Add a technical skill"
                    placeholder="Add a skill (e.g. React, Node.js, Python)"
                    value={newSkill}
                    onChange={(event) => {
                      setNewSkill(event.target.value);
                      setSkillError("");
                    }}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") {
                        event.preventDefault();
                        addSkill();
                      }
                    }}
                  />
                  <button
                    className="profile-skill-add-button"
                    type="button"
                    disabled={!newSkill.trim()}
                    onClick={addSkill}
                  >
                    Add
                  </button>
                </div>
              )}
              {skillError && (
                <p className="profile-information-error" role="alert">
                  {skillError}
                </p>
              )}
            </section>

            <section
              className="profile-skill-category"
              aria-labelledby="skill-category-domain"
            >
              <h3 id="skill-category-domain">Primary Domain</h3>
              <div className="profile-skill-tags">
                <span className="profile-skill-tag">
                  <span>{user?.domain || "Not assigned"}</span>
                </span>
              </div>
              <p className="profile-record-meta">
                Tasks and mentor assignments are scoped to your primary domain.
              </p>
            </section>
          </div>
        </form>
      </section>

      <section
        className="profile-information profile-projects-section"
        aria-labelledby="projects-title"
      >
        <div className="profile-information-heading">
          <div>
            <p className="profile-information-eyebrow">
              Projects &amp; task submissions
            </p>
            <h2 id="projects-title">Assigned domain work</h2>
          </div>
          {tasksState.tasks.length > 0 && (
            <button
              className="profile-information-action"
              type="button"
              onClick={() => openProjectSubmissionForm()}
            >
              Submit / Update Project
            </button>
          )}
        </div>

        {isProjectFormOpen && (
          <form
            className="profile-project-form"
            onSubmit={submitProject}
            noValidate
          >
            <h3>Submit Project for Assigned Task</h3>
            {projectErrors.form && (
              <p className="profile-information-error" role="alert">
                {projectErrors.form}
              </p>
            )}
            <div className="profile-project-form-grid">
              <div className="profile-information-field">
                <label
                  className="profile-information-label"
                  htmlFor="project-task-id"
                >
                  Assigned Task
                </label>
                <select
                  className={`profile-information-control${
                    projectErrors.taskId ? " is-invalid" : ""
                  }`}
                  id="project-task-id"
                  name="taskId"
                  value={projectDraft.taskId}
                  onChange={handleProjectFieldChange}
                  required
                >
                  <option value="">Select a task</option>
                  {tasksState.tasks.map((task) => (
                    <option key={task._id} value={task._id}>
                      {task.title}
                    </option>
                  ))}
                </select>
                {projectErrors.taskId && (
                  <p className="profile-information-error" role="alert">
                    {projectErrors.taskId}
                  </p>
                )}
              </div>

              <div className="profile-information-field">
                <label
                  className="profile-information-label"
                  htmlFor="project-repo-url"
                >
                  GitHub Repository Link
                </label>
                <input
                  className={`profile-information-control${
                    projectErrors.repoUrl ? " is-invalid" : ""
                  }`}
                  id="project-repo-url"
                  name="repoUrl"
                  type="url"
                  placeholder="https://github.com/username/repo"
                  value={projectDraft.repoUrl}
                  onChange={handleProjectFieldChange}
                  required
                />
                {projectErrors.repoUrl && (
                  <p className="profile-information-error" role="alert">
                    {projectErrors.repoUrl}
                  </p>
                )}
              </div>

              <div className="profile-information-field">
                <label
                  className="profile-information-label"
                  htmlFor="project-live-url"
                >
                  Live Deployment Link
                </label>
                <input
                  className={`profile-information-control${
                    projectErrors.liveUrl ? " is-invalid" : ""
                  }`}
                  id="project-live-url"
                  name="liveUrl"
                  type="url"
                  placeholder="https://..."
                  value={projectDraft.liveUrl}
                  onChange={handleProjectFieldChange}
                />
                {projectErrors.liveUrl && (
                  <p className="profile-information-error" role="alert">
                    {projectErrors.liveUrl}
                  </p>
                )}
              </div>

              <div className="profile-information-field is-wide">
                <label
                  className="profile-information-label"
                  htmlFor="project-notes"
                >
                  Submission Notes
                </label>
                <textarea
                  className={`profile-information-control${
                    projectErrors.notes ? " is-invalid" : ""
                  }`}
                  id="project-notes"
                  name="notes"
                  rows="3"
                  maxLength={500}
                  value={projectDraft.notes}
                  onChange={handleProjectFieldChange}
                  placeholder="Briefly describe your implementation"
                />
                {projectErrors.notes && (
                  <p className="profile-information-error" role="alert">
                    {projectErrors.notes}
                  </p>
                )}
              </div>
            </div>
            <div className="profile-information-actions profile-project-form-actions">
              <button
                className="profile-information-action"
                type="submit"
                disabled={savingProject}
              >
                {savingProject ? "Submitting..." : "Save Submission"}
              </button>
              <button
                className="profile-information-action is-secondary"
                type="button"
                onClick={() => {
                  setIsProjectFormOpen(false);
                  setProjectErrors({});
                }}
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        <div className="profile-project-grid">
          {tasksState.tasks.map((task) => {
            const sub = task.mySubmission;
            const statusText = formatTaskSubmissionStatus(sub);
            const statusSlug = statusText.toLowerCase().replace(/\s+/g, "-");
            return (
              <article className="profile-project-card" key={task._id}>
                <div className="profile-project-thumbnail" aria-hidden="true">
                  <span className="profile-project-thumbnail-mark">
                    {task.title.slice(0, 1).toUpperCase()}
                  </span>
                  <span className="profile-project-thumbnail-line" />
                  <span className="profile-project-thumbnail-line" />
                </div>
                <div className="profile-project-content">
                  <div className="profile-project-title-row">
                    <h3>{task.title}</h3>
                    <span className={`profile-project-status status-${statusSlug}`}>
                      {statusText}
                    </span>
                  </div>
                  <p className="profile-project-description">
                    {task.description}
                  </p>
                  <p className="profile-project-role">
                    Domain · {task.domain} · Due {formatDate(task.deadline)}
                  </p>
                  {sub?.notes && (
                    <p className="profile-record-meta">Notes: {sub.notes}</p>
                  )}
                  {sub?.mentorFeedback && (
                    <p className="profile-record-meta">
                      Mentor feedback: {sub.mentorFeedback}
                    </p>
                  )}
                  {sub && sub.marksObtained !== null && sub.marksObtained !== undefined && (
                    <div className="profile-project-technologies">
                      <span className="profile-project-technology">
                        Score: {sub.marksObtained} / {task.maxMarks}
                      </span>
                    </div>
                  )}
                  <div className="profile-project-footer">
                    <div className="profile-project-links">
                      {sub?.repoUrl && (
                        <a
                          href={sub.repoUrl}
                          target="_blank"
                          rel="noreferrer"
                        >
                          GitHub
                        </a>
                      )}
                      {sub?.liveUrl && (
                        <a
                          href={sub.liveUrl}
                          target="_blank"
                          rel="noreferrer"
                        >
                          Live Demo
                        </a>
                      )}
                    </div>
                    <div className="profile-project-actions">
                      <button
                        className="profile-project-manage"
                        type="button"
                        onClick={() => openProjectSubmissionForm(task)}
                      >
                        {sub ? "Update Submission" : "Submit Work"}
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
          {tasksState.tasks.length === 0 && !isProjectFormOpen && (
            <p className="profile-project-empty">
              No tasks or projects have been assigned for your domain yet.
            </p>
          )}
        </div>
      </section>

      <section
        className="profile-information profile-extra-section"
        aria-labelledby="society-information-title"
      >
        <div className="profile-information-heading">
          <div>
            <p className="profile-information-eyebrow">Campus involvement</p>
            <h2 id="society-information-title">College Society &amp; Application</h2>
          </div>
          <a
            className="profile-information-action"
            href={
              applicationState.hasApplied
                ? "/student/application-tracking"
                : "/student/application"
            }
          >
            {applicationState.hasApplied ? "Track Application" : "Apply Now"}
          </a>
        </div>

        {applicationState.hasApplied && application ? (
          <div className="profile-society-list">
            <article className="profile-society-card">
              <div className="profile-society-heading">
                <h3>{application.societyName}</h3>
                <span className="profile-status-badge status-in-progress">
                  {probationStatusLabel}
                </span>
              </div>
              <div className="profile-society-details">
                <div className="profile-society-detail">
                  <span className="profile-information-label">Domain</span>
                  <strong>{application.domain}</strong>
                </div>
                <div className="profile-society-detail">
                  <span className="profile-information-label">
                    Application Stage
                  </span>
                  <strong>{applicationStageLabel}</strong>
                </div>
                <div className="profile-society-detail">
                  <span className="profile-information-label">Exam Status</span>
                  <strong>{examStatusLabel}</strong>
                </div>
                <div className="profile-society-detail">
                  <span className="profile-information-label">
                    Interview Status
                  </span>
                  <strong>{interviewStatusLabel}</strong>
                </div>
                <div className="profile-society-detail">
                  <span className="profile-information-label">
                    Probation Status
                  </span>
                  <strong>{probationStatusLabel}</strong>
                </div>
                <div className="profile-society-detail">
                  <span className="profile-information-label">Submitted On</span>
                  <strong>{formatDate(application.createdAt)}</strong>
                </div>
              </div>
            </article>

            <article className="profile-society-card">
              <div className="profile-society-heading">
                <h3>Application Details</h3>
                <span className="profile-status-badge status-verified">
                  {applicationStageLabel}
                </span>
              </div>
              <div className="profile-society-details">
                <div className="profile-society-detail">
                  <span className="profile-information-label">Why Join</span>
                  <strong>{application.whyJoin || "Not provided"}</strong>
                </div>
                <div className="profile-society-detail">
                  <span className="profile-information-label">Experience</span>
                  <strong>{application.experience || "None listed"}</strong>
                </div>
                <div className="profile-society-detail">
                  <span className="profile-information-label">
                    Portfolio URL
                  </span>
                  {application.portfolioUrl ? (
                    <a
                      href={application.portfolioUrl}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {application.portfolioUrl}
                    </a>
                  ) : (
                    <strong>Not provided</strong>
                  )}
                </div>
                <div className="profile-society-detail">
                  <span className="profile-information-label">Resume URL</span>
                  {application.resumeUrl ? (
                    <a
                      href={application.resumeUrl}
                      target="_blank"
                      rel="noreferrer"
                    >
                      View Resume
                    </a>
                  ) : (
                    <strong>Not provided</strong>
                  )}
                </div>
              </div>
            </article>
          </div>
        ) : (
          <p className="profile-extra-empty">
            You have not submitted a society application yet. Apply to start
            your recruitment journey.
          </p>
        )}
      </section>

      <section
        className="profile-information profile-extra-section"
        aria-labelledby="performance-title"
      >
        <div className="profile-information-heading">
          <div>
            <p className="profile-information-eyebrow">Growth &amp; feedback</p>
            <h2 id="performance-title">Performance &amp; Evaluation</h2>
          </div>
          <a
            className="profile-information-action"
            href="/student/ai-recommendations"
          >
            View AI Insights
          </a>
        </div>

        <div className="profile-performance-score">
          <div className="profile-performance-overall">
            <span>
              {latestPrediction
                ? "AI Predicted Score"
                : "Overall Task / Interview Score"}
            </span>
            <strong>
              {overallPerformanceScore !== null ? (
                <>
                  {Math.round(overallPerformanceScore)}
                  <small>/100</small>
                </>
              ) : (
                "—"
              )}
            </strong>
          </div>

          <div className="profile-performance-metrics">
            {performanceBars.map(({ key, label, value }) => {
              const displayValue = value === null || value === undefined ? "—" : `${value}%`;
              const barWidth =
                value === null || value === undefined
                  ? 0
                  : Math.max(0, Math.min(100, Number(value)));
              return (
                <div className="profile-performance-metric" key={key}>
                  <div className="profile-performance-label">
                    <span>{label}</span>
                    <strong>{displayValue}</strong>
                  </div>
                  <div
                    className="profile-performance-track"
                    role="progressbar"
                    aria-label={label}
                    aria-valuemin="0"
                    aria-valuemax="100"
                    aria-valuenow={barWidth}
                  >
                    <span style={{ width: `${barWidth}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="profile-feedback">
          <h3>Mentor feedback</h3>
          <p>{mentorFeedbackText}</p>
        </div>

        <div className="profile-evaluation-history">
          <h3>Evaluation &amp; prediction history</h3>
          {performanceHistory.length > 0 ||
          (overview?.recentSubmissions || []).length > 0 ? (
            <div className="profile-evaluation-list">
              {performanceHistory.map((item) => (
                <div className="profile-evaluation-item" key={item._id}>
                  <span>{formatDate(item.createdAt)}</span>
                  <strong>{Math.round(item.predictedPerformanceScore)}%</strong>
                  <small>{item.model || "ML Prediction"}</small>
                </div>
              ))}
              {(overview?.recentSubmissions || [])
                .filter(
                  (sub) =>
                    sub.marksObtained !== null && sub.marksObtained !== undefined,
                )
                .map((sub) => (
                  <div className="profile-evaluation-item" key={sub.taskId}>
                    <span>{sub.taskTitle}</span>
                    <strong>
                      {sub.marksObtained}/{sub.maxMarks}
                    </strong>
                    <small>{formatDate(sub.submittedAt)}</small>
                  </div>
                ))}
            </div>
          ) : (
            <p className="profile-information-value">
              No evaluation records or performance predictions recorded yet.
            </p>
          )}
        </div>
      </section>

      <section
        className="profile-information profile-extra-section"
        aria-labelledby="github-activity-title"
      >
        <div className="profile-information-heading">
          <div>
            <p className="profile-information-eyebrow">Open source &amp; code</p>
            <h2 id="github-activity-title">GitHub &amp; Development Activity</h2>
          </div>
          {!isEditingGithub ? (
            <button
              className="profile-information-action"
              type="button"
              onClick={startEditingGithub}
            >
              Edit GitHub
            </button>
          ) : (
            <div className="profile-information-actions">
              <button
                className="profile-information-action"
                type="submit"
                form="github-form"
                disabled={savingGithub}
              >
                {savingGithub ? "Saving..." : "Save Changes"}
              </button>
              <button
                className="profile-information-action is-secondary"
                type="button"
                onClick={cancelGithubEdit}
              >
                Cancel
              </button>
            </div>
          )}
        </div>

        <form id="github-form" onSubmit={saveGithub} noValidate>
          {githubErrors.form && (
            <p className="profile-information-error" role="alert">
              {githubErrors.form}
            </p>
          )}
          {isEditingGithub ? (
            <div className="profile-github-edit-grid">
              <label className="profile-information-field">
                <span className="profile-information-label">GitHub username</span>
                <input
                  className="profile-information-control"
                  name="githubUsername"
                  placeholder="e.g. octocat"
                  value={githubDraft.githubUsername}
                  onChange={handleGithubChange}
                />
              </label>
              <label className="profile-information-field">
                <span className="profile-information-label">Profile URL</span>
                <input
                  className={`profile-information-control${
                    githubErrors.githubUrl ? " is-invalid" : ""
                  }`}
                  name="githubUrl"
                  type="url"
                  placeholder="https://github.com/username"
                  value={githubDraft.githubUrl}
                  onChange={handleGithubChange}
                />
                {githubErrors.githubUrl && (
                  <span className="profile-information-error" role="alert">
                    {githubErrors.githubUrl}
                  </span>
                )}
              </label>
            </div>
          ) : resolvedGithubUsername || githubProfileLink ? (
            <div className="profile-github-overview">
              <a
                className="profile-github-identity"
                href={githubProfileLink}
                target="_blank"
                rel="noreferrer"
              >
                <span className="profile-github-mark" aria-hidden="true">
                  GH
                </span>
                <span>
                  @{resolvedGithubUsername || "GitHub"}
                </span>
                <span aria-hidden="true">↗</span>
              </a>
              {effectiveGithubLive.profile && (
                <div className="profile-github-stats">
                  <div>
                    <strong>{effectiveGithubLive.profile.public_repos ?? 0}</strong>
                    <span>Public repositories</span>
                  </div>
                  <div>
                    <strong>{effectiveGithubLive.profile.followers ?? 0}</strong>
                    <span>Followers</span>
                  </div>
                  <div>
                    <strong>{effectiveGithubLive.profile.following ?? 0}</strong>
                    <span>Following</span>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <p className="profile-extra-empty">
              No GitHub account linked yet. Click &ldquo;Edit GitHub&rdquo; to
              connect your GitHub username or profile URL.
            </p>
          )}
        </form>

        {effectiveGithubLive.status === "loading" && (
          <p className="profile-record-meta">Loading live GitHub activity...</p>
        )}

        {effectiveGithubLive.status === "error" && (
          <p className="profile-record-meta">{effectiveGithubLive.error}</p>
        )}

        {effectiveGithubLive.status === "loaded" && (
          <div className="profile-github-lists">
            <div>
              <h3>Recent repositories</h3>
              {effectiveGithubLive.repos.length > 0 ? (
                effectiveGithubLive.repos.map((repo) => (
                  <div className="profile-github-list-item" key={repo.id}>
                    <strong>
                      <a href={repo.html_url} target="_blank" rel="noreferrer">
                        {repo.name}
                      </a>
                    </strong>
                    <span>
                      {repo.language || "Repository"} · Updated{" "}
                      {formatDate(repo.updated_at)}
                    </span>
                  </div>
                ))
              ) : (
                <p className="profile-information-value">
                  No public repositories found.
                </p>
              )}
            </div>
            <div>
              <h3>Recent public activity</h3>
              {effectiveGithubLive.events.length > 0 ? (
                effectiveGithubLive.events.map((eventItem) => (
                  <div className="profile-github-list-item" key={eventItem.id}>
                    <strong>{eventItem.repo?.name || "GitHub Event"}</strong>
                    <span>
                      {eventItem.type?.replace(/Event$/, "")} ·{" "}
                      {formatDate(eventItem.created_at)}
                    </span>
                  </div>
                ))
              ) : (
                <p className="profile-information-value">
                  No recent public GitHub events.
                </p>
              )}
            </div>
          </div>
        )}
      </section>

      <section
        className="profile-summary-card"
        aria-labelledby="profile-summary-title"
      >
        <div className="profile-summary-main">
          <p className="profile-information-eyebrow">
            Your SocietySelect profile
          </p>
          <h2 id="profile-summary-title">{user?.fullName || "Student"}</h2>
          <p>
            {[user?.domain, user?.branch, user?.year]
              .filter(Boolean)
              .join(" · ") || "Student member"}
          </p>
          <div className="profile-summary-highlights">
            {user?.studentNumber && <span>ID {user.studentNumber}</span>}
            <span>{probationStatusLabel}</span>
            <span>
              {submittedProjects.length} project submission
              {submittedProjects.length === 1 ? "" : "s"}
            </span>
            <span>
              {(user?.skills || []).length} skill
              {(user?.skills || []).length === 1 ? "" : "s"} listed
            </span>
          </div>
        </div>
        <div className="profile-summary-completion">
          <span>Profile completion</span>
          <strong>{completion.percentage}%</strong>
          <div
            className="profile-completion-track"
            role="progressbar"
            aria-label="Profile completion summary"
            aria-valuemin="0"
            aria-valuemax="100"
            aria-valuenow={completion.percentage}
            style={{ "--profile-completion": `${completion.percentage}%` }}
          >
            <span className="profile-completion-fill" />
          </div>
          <small>Last updated {formatDate(user?.updatedAt, "Today")}</small>
        </div>
      </section>
    </main>
  );
};

export default StudentProfile;
