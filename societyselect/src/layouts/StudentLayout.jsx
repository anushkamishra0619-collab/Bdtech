import { Outlet } from "react-router-dom";
import StudentSidebar from "../Components/studentsidebar.jsx";
import "./StudentLayout.css";

const StudentLayout = ({ children }) => (
  <div className="student-layout">
    <StudentSidebar />
    <div className="student-layout-content">
      {children || <Outlet />}
    </div>
  </div>
);

export default StudentLayout;
