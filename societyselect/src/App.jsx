
import { useLocation } from "react-router-dom";
import "./App.css";

import LandingPage from "./LandingPage.jsx";
import Welcome from "./Components/welcome.jsx";
import ForgotPassword from "./Components/ForgotPassword.jsx";
import Interviewpage from "./Components/Interviewpage.jsx";
import ErrorPage from "./Components/ErrorPage.jsx";
import LoadingPage from "./Components/LoadingPage.jsx";
import ProbationPerformance from "./Components/ProbationPerformance.jsx";
import FinalSelection from "./Components/FinalSelection.jsx";

import MentorDashboard from "./mentor/MentorDashboard";
import AssignedStudents from "./mentor/AssignedStudents";
import StudentDetails from "./mentor/StudentDetails";
import ProjectReview from "./mentor/ProjectReview";
import ProjectDetails from "./mentor/ProjectDetails";
import CreateProject from "./mentor/CreateProject";
import MentorAttendance from "./mentor/MentorAttendance";
import ExaminationManagement from "./mentor/ExaminationManagement";
import AIRecommendation from "./mentor/AIRecommendations";
import MentorSocietyManagement from "./mentor/MentorSocietyManagement.jsx";

import StudentDashboard from "./pages/student/StudentDashboard.jsx";
import SocietyApplication from "./pages/student/SocietyApplication.jsx";
import ApplicationTracking from "./pages/student/ApplicationTracking.jsx";
import InterviewDetails from "./pages/student/InterviewDetails.jsx";
import MyTasks from "./pages/student/MyTasks.jsx";
import StudentProfile from "./pages/student/StudentProfile.jsx";
import StudentSettings from "./pages/student/StudentSettings.jsx";
import StudentAttendance from "./pages/student/StudentAttendance.jsx";
import StudentProjects from "./pages/student/StudentProjects";
import AIRecommendationStudent from "./pages/student/AIRecommendationsStudent.jsx";
import ExaminationResults from "./pages/student/ExaminationResults.jsx";
import GitHubAnalytics from "./pages/student/GitHubAnalytics.jsx";
import LeaveRequest from "./pages/student/LeaveRequest.jsx";
import MyPerformance from "./pages/student/MyPerformance.jsx";
import Notifications from "./pages/student/Notifications.jsx";
import OnlineExamination from "./pages/student/OnlineExamination.jsx";
import ProbationDashboard from "./pages/student/ProbationDashboard.jsx";
import StudentLayout from "./layouts/StudentLayout.jsx";

function getRoute(pathname, locationHash) {
  const path = pathname.replace(/\/+$/, "").toLowerCase() || "/";
  const hash = (locationHash || "")
    .replace(/^#\/?/, "")
    .replace(/\/+$/, "")
    .toLowerCase();

  if (path === "/login" || hash === "login") return "login";
  if (path === "/forgot" || hash === "forgot") return "forgot";

  if (
    path === "/register" ||
    path === "/signup" ||
    hash === "register" ||
    hash === "signup"
  ) return "register";

  if (
    /^\/mentor\/students\/[^/]+$/.test(path) ||
    /^mentor\/students\/[^/]+$/.test(hash)
  ) return "studentdetails";

  if (path === "/mentor/students" || hash === "mentor/students")
    return "assignedstudents";

  if (path === "/mentor" || hash === "mentor") return "mentor";

  if (
    path === "/student" ||
    path === "/student/dashboard" ||
    hash === "student" ||
    hash === "student/dashboard"
  ) return "student";

  if (path === "/student/apply" || path === "/student/application" ||
      hash === "student/application") return "studentApplication";

  if (path === "/student/application-tracking" ||
      hash === "student/application-tracking") return "applicationTracking";

  if (path === "/student/interview" || hash === "student/interview")
    return "studentInterview";

  if (path === "/student/tasks" || hash === "student/tasks")
    return "studentTasks";

  if (path === "/student/profile" || hash === "student/profile")
    return "studentProfile";

  if (path === "/student/settings" || hash === "student/settings")
    return "studentSettings";

  if (
    ["/student/attendance", "/student/attendance-calendar"].includes(path) ||
    ["student/attendance", "student/attendance-calendar"].includes(hash)
  )
    return "studentAttendance";

  if (path === "/student/projects" || hash === "student/projects")
    return "studentProjects";

  if (path === "/student/ai-recommendations" ||
      hash === "student/ai-recommendations")
    return "aiRecommendationsStudent";

  if (path === "/student/online-examination" || path === "/student/examination")
    return "onlineExamination";

  if (path === "/student/examination-results")
    return "examinationResults";

  if (path === "/student/probation")
    return "probationDashboard";

  if (path === "/student/github-analytics")
    return "githubAnalytics";

  if (path === "/student/performance")
    return "studentPerformance";

  if (path === "/student/notifications")
    return "studentNotifications";

  if (path === "/student/leave-request")
    return "leaveRequest";

  if (path === "/student/project-submission")
    return "studentProjects";

  if (
    ["/createproject", "/create-project", "/mentor/projects/create"].includes(path) ||
    ["createproject", "create-project", "mentor/projects/create"].includes(hash)
  ) return "createproject";

  if (path === "/mentor/projects" || hash === "mentor/projects")
    return "projectReview";

  if (path.startsWith("/mentor/project-review/"))
    return "projectDetails";

  if (path === "/mentor/attendance" || hash === "mentor/attendance")
    return "mentorAttendance";

  if (path === "/mentor/societies")
    return "mentorSocieties";

  if (
    ["/mentor/interviews", "/interviewpage"].includes(path) ||
    ["mentor/interviews", "interviewpage"].includes(hash)
  ) return "interviewpage";

  if (
    ["/mentor/probation-performance", "/probation-performance",
      "/probationperformance"].includes(path) ||
    ["mentor/probation-performance", "probation-performance",
      "probationperformance"].includes(hash)
  ) return "probationPerformance";

  if (
    ["/mentor/final-selection", "/final-selection",
      "/finalselection"].includes(path) ||
    ["mentor/final-selection", "final-selection",
      "finalselection"].includes(hash)
  ) return "finalSelection";

  if (path === "/loading" || path === "/loading-page" ||
      hash === "loading" || hash === "loading-page")
    return "loading";

  if (path === "/mentor/examination-management" ||
      hash === "mentor/examination-management")
    return "examinationManagement";

  if (path === "/mentor/ai-recommendations" ||
      hash === "mentor/ai-recommendations")
    return "aiRecommendations";

  if (path === "/error" || path === "/500" ||
      hash === "error" || hash === "500")
    return "serverError";

  if (path === "/") return "home";

  return "error";
}

function AppContent() {
  const location = useLocation();
  const route = getRoute(location.pathname, location.hash);

  switch (route) {
    case "login": return <Welcome />;
    case "register": return <Welcome initialMode="signup" />;
    case "forgot": return <ForgotPassword />;
    case "interviewpage": return <Interviewpage />;
    case "assignedstudents": return <AssignedStudents />;
    case "studentdetails": return <StudentDetails />;
    case "mentor": return <MentorDashboard />;
    case "student": return <StudentLayout><StudentDashboard /></StudentLayout>;
    case "studentApplication": return <StudentLayout><SocietyApplication /></StudentLayout>;
    case "applicationTracking": return <StudentLayout><ApplicationTracking /></StudentLayout>;
    case "studentInterview": return <StudentLayout><InterviewDetails /></StudentLayout>;
    case "studentTasks": return <StudentLayout><MyTasks /></StudentLayout>;
    case "studentProfile": return <StudentLayout><StudentProfile /></StudentLayout>;
    case "studentSettings": return <StudentLayout><StudentSettings /></StudentLayout>;
    case "studentAttendance": return <StudentLayout><StudentAttendance /></StudentLayout>;
    case "studentProjects": return <StudentLayout><StudentProjects /></StudentLayout>;
    case "aiRecommendationsStudent": return <StudentLayout><AIRecommendationStudent /></StudentLayout>;
    case "onlineExamination": return <StudentLayout><OnlineExamination /></StudentLayout>;
    case "examinationResults": return <StudentLayout><ExaminationResults /></StudentLayout>;
    case "probationDashboard": return <StudentLayout><ProbationDashboard /></StudentLayout>;
    case "githubAnalytics": return <StudentLayout><GitHubAnalytics /></StudentLayout>;
    case "studentPerformance": return <StudentLayout><MyPerformance /></StudentLayout>;
    case "studentNotifications": return <StudentLayout><Notifications /></StudentLayout>;
    case "leaveRequest": return <StudentLayout><LeaveRequest /></StudentLayout>;
    case "projectReview": return <ProjectReview />;
    case "projectDetails": return <ProjectDetails />;
    case "createproject": return <CreateProject />;
    case "mentorAttendance": return <MentorAttendance />;
    case "mentorSocieties": return <MentorSocietyManagement />;
    case "probationPerformance": return <ProbationPerformance />;
    case "finalSelection": return <FinalSelection />;
    case "loading": return <LoadingPage />;
    case "examinationManagement": return <ExaminationManagement />;
    case "aiRecommendations": return <AIRecommendation />;

    case "serverError":
      return (
        <ErrorPage
          code="500"
          title="Something went wrong"
          message="An unexpected error occurred. Please retry or go back."
        />
      );

    case "home": return <LandingPage />;
    default: return <ErrorPage />;
  }
}

export default function App() {
  return <AppContent />;
}
