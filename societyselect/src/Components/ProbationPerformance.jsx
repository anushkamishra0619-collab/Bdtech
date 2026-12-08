import { useEffect, useState } from "react";
import { apiRequest } from "../utils/api.js";
import MentorSidebar from "./MentorSidebar";
import "./MentorProbationLive.css";

function ProbationPerformance() {
  const [predictions, setPredictions] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    apiRequest("/api/mentor/probation/predictions")
      .then((response) => {
        if (active) {
          setPredictions(Array.isArray(response.data) ? response.data : []);
        }
      })
      .catch((requestError) => {
        if (active) setError(requestError.message);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const supportRequired = predictions.filter(
    (prediction) =>
      prediction.supportRecommendation === "Additional Support Recommended",
  ).length;

  return (
    <div className="mentor-probation-page">
      <MentorSidebar />
      <main className="mentor-probation-content">
        <header>
          <p>MENTOR INSIGHTS</p>
          <h1>Probation Support Predictions</h1>
          <span>Review the latest support assessments for students in your domain.</span>
        </header>

        {error && <p className="mentor-probation-error" role="alert">{error}</p>}

        <section className="mentor-probation-summary" aria-label="Prediction summary">
          <div>
            <span>Saved assessments</span>
            <strong>{isLoading ? "—" : predictions.length}</strong>
          </div>
          <div>
            <span>Additional support recommended</span>
            <strong>{isLoading ? "—" : supportRequired}</strong>
          </div>
        </section>

        <section className="mentor-probation-list" aria-labelledby="mentor-probation-list-title">
          <h2 id="mentor-probation-list-title">Student assessments</h2>
          {isLoading ? (
            <p role="status">Loading predictions...</p>
          ) : predictions.length === 0 ? (
            <p>No probation predictions are available for your domain.</p>
          ) : (
            <ol>
              {predictions.map((prediction) => {
                const student = prediction.studentId ?? {};
                return (
                  <li key={prediction._id ?? prediction.predictionId}>
                    <div>
                      <strong>{student.fullName ?? "Student"}</strong>
                      <span>
                        {[student.studentNumber, student.domain]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                    </div>
                    <strong>{prediction.supportRecommendation}</strong>
                    <span>
                      {prediction.supportProbability}% support probability
                    </span>
                    <time dateTime={prediction.createdAt}>
                      {new Date(prediction.createdAt).toLocaleString()}
                    </time>
                    {prediction.notice && <p>{prediction.notice}</p>}
                  </li>
                );
              })}
            </ol>
          )}
        </section>
      </main>
    </div>
  );
}

export default ProbationPerformance;
