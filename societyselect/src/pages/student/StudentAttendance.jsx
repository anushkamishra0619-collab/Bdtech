import { useEffect, useState } from "react";
import {
  CalendarDays,
  CheckCircle2,
  XCircle,
  Clock,
  Filter,
  ClipboardCheck,
} from "lucide-react";
import LoadingPage from "../../Components/LoadingPage.jsx";
import { apiRequest } from "../../utils/api.js";
import "./StudentAttendanceLive.css";
import "../StudentAttendance.css";

const ACTIVE_POLL_MS = 15000;

function StudentAttendance() {
  const [selectedMonth, setSelectedMonth] = useState("All");
  const [selectedStatus, setSelectedStatus] = useState("All");
  const [attendanceData, setAttendanceData] = useState(null);
  const [activeSession, setActiveSession] = useState(null);
  const [isMarking, setIsMarking] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    // GET /api/attendance/me -> { stats, records } (closed sessions only)
    apiRequest("/api/attendance/me")
      .then((data) => {
        if (active) setAttendanceData(data);
      })
      .catch((requestError) => {
        if (active) {
          setError(requestError.message);
          // stop the full-page loader so the error is visible
          setAttendanceData({ stats: {}, records: [] });
        }
      });

    // GET /api/attendance/active -> { hasActiveSession, session, attendance }
    const loadActive = (isInitial) =>
      apiRequest("/api/attendance/active")
        .then((data) => {
          if (!active) return;
          setActiveSession(
            data.hasActiveSession
              ? { session: data.session, attendance: data.attendance }
              : null,
          );
        })
        .catch((requestError) => {
          if (!active) return;
          // 403 = student is not part of the open session
          if (requestError.status === 403) {
            setActiveSession(null);
            return;
          }
          if (isInitial) setError(requestError.message);
        });

    loadActive(true);
    // the mentor can open/close a session at any time, so keep it fresh
    const timer = window.setInterval(() => loadActive(false), ACTIVE_POLL_MS);

    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, []);

  if (!attendanceData && !error) return <LoadingPage />;

  const markAttendance = async () => {
    if (!activeSession?.session?.id) return;
    setIsMarking(true);
    setError("");

    const applyPresent = (markedAt) =>
      setActiveSession((current) =>
        current
          ? {
              ...current,
              attendance: {
                ...current.attendance,
                status: "PRESENT",
                markedAt: markedAt ?? new Date().toISOString(),
              },
            }
          : current,
      );

    try {
      // POST /api/attendance/sessions/:sessionId/mark-present
      const response = await apiRequest(
        `/api/attendance/sessions/${encodeURIComponent(activeSession.session.id)}/mark-present`,
        { method: "POST" },
      );
      applyPresent(response.markedAt);
    } catch (requestError) {
      // 409 = already marked, so the UI should simply show "marked"
      if (requestError.status === 409) {
        applyPresent();
      } else {
        setError(requestError.message);
      }
    } finally {
      setIsMarking(false);
    }
  };

  const attendanceRecords = attendanceData?.records || [];
  const monthOptions = [
    ...new Set(
      attendanceRecords
        .map((record) => /^\d{4}-\d{2}/.exec(record.date ?? "")?.[0])
        .filter(Boolean),
    ),
  ]
    .sort((first, second) => second.localeCompare(first))
    .map((value) => ({
      value,
      label: new Date(`${value}-01T00:00:00`).toLocaleDateString("en-IN", {
        month: "long",
        year: "numeric",
      }),
    }));

  const present = attendanceData?.stats?.present ?? 0;
  const absent = attendanceData?.stats?.absent ?? 0;
  const total = attendanceData?.stats?.total ?? 0;
  const percentage = attendanceData?.stats?.percentage ?? 0;

  const filteredRecords = attendanceRecords.filter((item) => {
    const matchesStatus =
      selectedStatus === "All" || item.status === selectedStatus;

    const matchesMonth =
      selectedMonth === "All" || (item.date ?? "").startsWith(selectedMonth);

    return matchesStatus && matchesMonth;
  });

  const getStatusClass = (status) => {
    if (status === "Present") return "student-status-present";
    if (status === "Absent") return "student-status-absent";
    return "student-status-late";
  };

  return (
    <div className="student-attendance">
      <div className="student-attendance-header">
        <div>
          <h1>My Attendance</h1>
        </div>

        <div className="student-attendance-date">
          <CalendarDays size={18} />
          {new Date().toLocaleDateString("en-IN", {
            month: "long",
            year: "numeric",
          })}
        </div>
      </div>

      {error ? <p role="alert">{error}</p> : null}

      {activeSession && (
        <section
          className="student-active-attendance"
          aria-label="Active attendance session"
        >
          <div>
            <h2>{activeSession.session.society}</h2>
            <p>
              Attendance is open for {activeSession.session.date} at{" "}
              {activeSession.session.startTime}.
            </p>
          </div>
          {activeSession.attendance?.status === "PRESENT" ? (
            <strong>Attendance marked</strong>
          ) : (
            <button type="button" onClick={markAttendance} disabled={isMarking}>
              {isMarking ? "Marking..." : "Mark me present"}
            </button>
          )}
        </section>
      )}

      <div className="student-attendance-stats">
        <div className="student-attendance-card">
          <div className="student-attendance-icon blue">
            <ClipboardCheck size={22} />
          </div>
          <p>Total Sessions</p>
          <h2>{total}</h2>
          <span>Recorded sessions</span>
        </div>

        <div className="student-attendance-card">
          <div className="student-attendance-icon green">
            <CheckCircle2 size={22} />
          </div>
          <p>Present</p>
          <h2>{present}</h2>
          <span>Sessions attended</span>
        </div>

        <div className="student-attendance-card">
          <div className="student-attendance-icon red">
            <XCircle size={22} />
          </div>
          <p>Absent</p>
          <h2>{absent}</h2>
          <span>Sessions missed</span>
        </div>
      </div>

      <div className="student-attendance-overview">
        <div className="student-attendance-overview-left">
          <div>
            <h3>Overall Attendance</h3>
          </div>
        </div>

        <div className="student-attendance-progress">
          <div className="student-attendance-progress-info">
            <h2>{percentage}%</h2>
          </div>

          <div className="student-progress-track">
            <div
              className="student-progress-fill"
              style={{ width: `${percentage}%` }}
            ></div>
          </div>

          <span className="student-attendance-note">
            {total === 0
              ? "No sessions recorded yet."
              : percentage >= 75
                ? "Great! You are maintaining good attendance."
                : "Your attendance is below the recommended 75%."}
          </span>
        </div>
      </div>

      <div className="student-attendance-history">
        <div className="student-attendance-history-header">
          <div>
            <h2>Attendance History</h2>
          </div>
        </div>

        <div className="student-attendance-filters">
          <div className="student-attendance-filter">
            <CalendarDays size={17} />
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
            >
              <option value="All">All Months</option>
              {monthOptions.map((month) => (
                <option value={month.value} key={month.value}>
                  {month.label}
                </option>
              ))}
            </select>
          </div>

          <div className="student-attendance-filter">
            <Filter size={17} />
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
            >
              <option value="All">All Status</option>
              <option value="Present">Present</option>
              <option value="Absent">Absent</option>
            </select>
          </div>
        </div>

        <div className="student-attendance-table-wrapper">
          <table className="student-attendance-table">
            <thead>
              <tr>
                <th>Society</th>
                <th>Date</th>
                <th>Day</th>
                <th>Session Time</th>
                <th>Status</th>
              </tr>
            </thead>

            <tbody>
              {filteredRecords.length > 0 ? (
                filteredRecords.map((record) => (
                  <tr key={record.id}>
                    <td>
                      <strong>{record.society}</strong>
                    </td>
                    <td>
                      {new Date(record.date + "T00:00:00").toLocaleDateString(
                        "en-IN",
                        {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                        },
                      )}
                    </td>
                    <td>{record.day}</td>
                    <td>{record.time}</td>
                    <td>
                      <span
                        className={`student-attendance-status ${getStatusClass(record.status)}`}
                      >
                        {record.status === "Present" ? (
                          <CheckCircle2 size={14} />
                        ) : record.status === "Absent" ? (
                          <XCircle size={14} />
                        ) : (
                          <Clock size={14} />
                        )}
                        {record.status}
                      </span>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="5" className="student-attendance-empty">
                    No attendance records found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="student-attendance-footer">
          Showing {filteredRecords.length} of {total} records
        </div>
      </div>
    </div>
  );
}

export default StudentAttendance;