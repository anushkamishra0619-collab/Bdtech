import { useEffect, useState } from "react";
import {Search,CalendarDays,Clock,Play,Square,CheckCircle2,XCircle,ClipboardCheck,X} from "lucide-react";
import MentorSidebar from "../Components/MentorSidebar";
import LoadingPage from "../Components/LoadingPage.jsx";
import { apiRequest } from "../utils/api.js";
import "./MentorAttendance.css";

function MentorAttendance() {
  const [students, setStudents] = useState([]);
  const [session, setSession] = useState({
    isOpen: false,
    date: "",
    startTime: "",
  });
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All");
  const [history, setHistory] = useState([]);
  const [selectedHistoryRecord, setSelectedHistoryRecord] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadState = async () => {
    try {
      const data = await apiRequest("/api/attendance/mentor");
      setStudents((data.students || []).map((student) => ({
        ...student,
        status: student.status === "PENDING"
          ? "Pending"
          : student.status === "PRESENT"
            ? "Present"
            : "Absent",
      })));
      setSession(data.session || { isOpen: false, date: "", startTime: "" });
      setHistory(data.history || []);
      setError("");
      return data;
    } catch (requestError) {
      setError(requestError.message);
      return null;
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadState();
  }, []);

  const filteredStudents = students.filter((student) => {
    const matchesSearch =
      student.name.toLowerCase().includes(search.toLowerCase()) ||
      student.rollNo.toLowerCase().includes(search.toLowerCase());

    const matchesFilter =
      filter === "All" || student.status === filter;

    return matchesSearch && matchesFilter;
  });

  const startSession = async () => {
    if (session.isOpen) return;
    try {
      await apiRequest("/api/attendance/sessions/start", {
        method: "POST",
        body: { society: "SocietySelect" },
      });
      await loadState();
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const markAttendance = async (id, status) => {
    if (!session.isOpen) return;
    try {
      await apiRequest(
        `/api/attendance/sessions/${encodeURIComponent(session.id)}/students/${encodeURIComponent(id)}`,
        { method: "PATCH", body: { status: status.toUpperCase() } }
      );
      await loadState();
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const closeSession = async () => {
    if (!session.isOpen) return;
    try {
      await apiRequest(
        `/api/attendance/sessions/${encodeURIComponent(session.id)}/close`,
        { method: "POST" }
      );
      await loadState();
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  if (loading) return <LoadingPage />;

  const sessionRecords = Array.isArray(selectedHistoryRecord?.records)
    ? selectedHistoryRecord.records
    : Array.isArray(selectedHistoryRecord?.students)
      ? selectedHistoryRecord.students
      : Array.isArray(selectedHistoryRecord?.entries)
        ? selectedHistoryRecord.entries
        : [];
  const hasAttendanceCounts =
    Number(selectedHistoryRecord?.present || 0) > 0 ||
    Number(selectedHistoryRecord?.absent || 0) > 0;

  const openHistoryRecord = async (record) => {
    setSelectedHistoryRecord(record);
    const data = await loadState();
    const latestRecord = data?.history?.find(
      (item) => String(item.id) === String(record.id)
    );
    if (latestRecord) setSelectedHistoryRecord(latestRecord);
  };

  const presentStudents = sessionRecords.filter(
    (item) => String(item.status || "").toUpperCase() === "PRESENT"
  );
  const absentStudents = sessionRecords.filter(
    (item) => String(item.status || "").toUpperCase() === "ABSENT"
  );

  const getStudentLabel = (item) => {
    const studentObj = item.student && typeof item.student === "object" ? item.student : item;
    const name = studentObj.name || studentObj.fullName || item.studentName || "Unknown Student";
    const rollNo = studentObj.rollNo || studentObj.studentNumber || item.rollNo;
    return rollNo ? `${name} (${rollNo})` : name;
  };

  return (
    <div className="mentor-attendance-layout">
      <MentorSidebar />

      <main className="mentor-attendance-page">
        <div className="attendance-page-header">
          <div>
            <h1>Attendance Management</h1>
          </div>

          <div className="attendance-date-badge">
            <CalendarDays size={18} />
            {new Date().toLocaleDateString("en-IN", {
              weekday: "short",
              day: "2-digit",
              month: "short",
              year: "numeric",
            })}
          </div>
        </div>

        {error ? <p role="alert">{error}</p> : null}

        <div className="attendance-session-card">
          <div className="attendance-session-info">
            <div className="attendance-session-icon">
              <ClipboardCheck size={23} />
            </div>

            <div>
              <h3>Attendance Session</h3>
              <p>
                {session.isOpen
                  ? `Session started on ${session.date} at ${session.startTime}`
                  : "Start a session to record today's student attendance."}
              </p>
            </div>
          </div>

          <div className="attendance-session-actions">
            <span
              className={`attendance-session-status ${
                session.isOpen ? "live" : "inactive"
              }`}
            >
              <span className="attendance-status-dot"></span>
              {session.isOpen ? "Session Active" : "No Active Session"}
            </span>

            {session.isOpen ? (
              <button
                className="attendance-close-btn"
                onClick={closeSession}
              >
                <Square size={15} />
                Close Session
              </button>
            ) : (
              <button
                className="attendance-start-btn"
                onClick={startSession}
              >
                <Play size={16} fill="currentColor" />
                Start Attendance
              </button>
            )}
          </div>
        </div>

        <div className="attendance-table-card">
          <div className="attendance-table-header">
            <div className="attendance-search">
              <Search size={17} />
              <input
                type="text"
                placeholder="Search student or roll no..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>

          <div className="attendance-filter-tabs">
            {["All", "Present", "Absent", "Pending"].map((item) => (
              <button
                key={item}
                className={`attendance-filter-btn ${
                  filter === item ? "active" : ""
                }`}
                onClick={() => setFilter(item)}
              >
                {item}
                <span>
                  {item === "All"
                    ? students.length
                    : students.filter((s) => s.status === item).length}
                </span>
              </button>
            ))}
          </div>

          <div className="attendance-table-scroll">
            <table className="attendance-table">
              <thead>
                <tr>
                  <th>STUDENT</th>
                  <th>ROLL NUMBER</th>
                  <th>STATUS</th>
                  <th>ACTION</th>
                </tr>
              </thead>

              <tbody>
                {filteredStudents.length ? (
                  filteredStudents.map((student) => (
                    <tr key={student.id}>
                      <td>
                        <div className="attendance-student-cell">
                          <div className="attendance-student-avatar">
                            {student.name
                              .split(" ")
                              .map((word) => word[0])
                              .join("")
                              .slice(0, 2)
                              .toUpperCase()}
                          </div>

                          <div>
                            <strong>{student.name}</strong>
                            <small>{student.year}</small>
                          </div>
                        </div>
                      </td>

                      <td>{student.rollNo}</td>

                      <td>
                        <span
                          className={`attendance-status-badge ${student.status.toLowerCase()}`}
                        >
                          {student.status === "Present" ? (
                            <CheckCircle2 size={14} />
                          ) : student.status === "Absent" ? (
                            <XCircle size={14} />
                          ) : (
                            <Clock size={14} />
                          )}
                          {student.status}
                        </span>
                      </td>

                      <td>
                        <div className="attendance-action-buttons">
                          <button
                            className="mark-present-btn"
                            disabled={!session.isOpen}
                            onClick={() =>
                              markAttendance(student.id, "Present")
                            }
                            title="Mark Present"
                          >
                            <CheckCircle2 size={16} />
                          </button>

                          <button
                            className="mark-absent-btn"
                            disabled={!session.isOpen}
                            onClick={() =>
                              markAttendance(student.id, "Absent")
                            }
                            title="Mark Absent"
                          >
                            <XCircle size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="6" className="attendance-empty">
                      No students found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="attendance-history-card">
          <div className="attendance-history-heading">
            <div>
              <h3>Attendance History</h3>
            </div>
          </div>

          {history.length ? (
            <div className="attendance-history-list">
              {history.map((record) => (
                <div className="attendance-history-item" key={record.id}>
                  <div className="attendance-history-date-icon">
                    <CalendarDays size={19} />
                  </div>

                  <div className="attendance-history-details">
                    <button
                      type="button"
                      onClick={() => openHistoryRecord(record)}
                      style={{
                        background: "none",
                        border: "none",
                        padding: 0,
                        font: "inherit",
                        fontWeight: 700,
                        color: "inherit",
                        cursor: "pointer",
                        textDecoration: "underline",
                      }}
                    >
                      {record.date}
                    </button>
                    <span>
                      <Clock size={13} />
                      {record.startTime} – {record.endTime}
                    </span>
                  </div>

                  <div className="attendance-history-counts">
                    <span className="history-present">
                      {record.present} Present
                    </span>
                    <span className="history-absent">
                      {record.absent} Absent
                    </span>
                  </div>

                  <div className="attendance-history-rate">
                    <strong>{record.percentage}%</strong>
                    <span>Attendance</span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="attendance-history-empty">
              <CalendarDays size={25} />
              <p>No attendance history available yet.</p>
              <span>Your closed sessions will appear here.</span>
            </div>
          )}
        </div>

        {selectedHistoryRecord && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Attendance for ${selectedHistoryRecord.date}`}
            onClick={() => setSelectedHistoryRecord(null)}
            style={{
              position: "fixed",
              inset: 0,
              backgroundColor: "rgba(0, 0, 0, 0.5)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              zIndex: 1000,
              padding: "1rem",
            }}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              style={{
                backgroundColor: "#ffffff",
                color: "#111827",
                borderRadius: "12px",
                padding: "1.5rem",
                maxWidth: "480px",
                width: "100%",
                maxHeight: "80vh",
                overflowY: "auto",
                boxShadow: "0 20px 25px -5px rgba(0, 0, 0, 0.2)",
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  marginBottom: "1rem",
                }}
              >
                <h3 style={{ margin: 0 }}>
                  Session Attendance — {selectedHistoryRecord.date}
                </h3>
                <button
                  type="button"
                  aria-label="Close popup"
                  onClick={() => setSelectedHistoryRecord(null)}
                  style={{
                    background: "none",
                    border: "none",
                    cursor: "pointer",
                    color: "inherit",
                    display: "inline-flex",
                    alignItems: "center",
                  }}
                >
                  <X size={20} />
                </button>
              </div>

              <div style={{ marginBottom: "1rem" }}>
                {!sessionRecords.length && hasAttendanceCounts ? (
                  <p role="alert">
                    Student attendance details are missing from the server response. Refresh and try again after the backend update completes.
                  </p>
                ) : null}
                <strong>Present ({presentStudents.length})</strong>
                {presentStudents.length ? (
                  <ul style={{ margin: "0.4rem 0 0", paddingLeft: "1.25rem" }}>
                    {presentStudents.map((item, idx) => (
                      <li key={item.id || item.student?._id || idx}>
                        {getStudentLabel(item)}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p style={{ margin: "0.4rem 0 0" }}>No students marked present.</p>
                )}
              </div>

              <div>
                <strong>Absent ({absentStudents.length})</strong>
                {absentStudents.length ? (
                  <ul style={{ margin: "0.4rem 0 0", paddingLeft: "1.25rem" }}>
                    {absentStudents.map((item, idx) => (
                      <li key={item.id || item.student?._id || idx}>
                        {getStudentLabel(item)}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p style={{ margin: "0.4rem 0 0" }}>No students marked absent.</p>
                )}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export default MentorAttendance;