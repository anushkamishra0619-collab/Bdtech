import { useCallback, useEffect, useState } from "react";
import { apiRequest } from "../../utils/api.js";
import "./MyPerformance.css";

const formatDate = (value) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Unknown date" : date.toLocaleString();
};

const formatScore = (value) =>
  Number.isFinite(Number(value)) ? `${Number(value).toFixed(1)}%` : "Unavailable";

function MyPerformance() {
  const [history, setHistory] = useState([]);
  const [latestPrediction, setLatestPrediction] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isPredicting, setIsPredicting] = useState(false);
  const [error, setError] = useState("");

  const loadHistory = useCallback(async () => {
    const response = await apiRequest("/api/student/performance/history");
    const records = Array.isArray(response.data) ? response.data : [];
    setHistory(records);
    setLatestPrediction((current) => current ?? records[0] ?? null);
  }, []);

  useEffect(() => {
    let active = true;
    apiRequest("/api/student/performance/history")
      .then((response) => {
        if (!active) return;
        const records = Array.isArray(response.data) ? response.data : [];
        setHistory(records);
        setLatestPrediction(records[0] ?? null);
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

  const generatePrediction = async () => {
    setIsPredicting(true);
    setError("");
    try {
      const response = await apiRequest("/api/student/performance/predict", {
        method: "POST",
      });
      setLatestPrediction(response.data);
      await loadHistory();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsPredicting(false);
    }
  };

  const score =
    latestPrediction?.predicted_performance_score ??
    latestPrediction?.predictedPerformanceScore;

  return (
    <main className="student-performance-page">
      <header className="student-performance-header">
        <div>
          <p className="student-performance-eyebrow">STUDENT INSIGHTS</p>
          <h1>My Performance</h1>
          <p>Review your saved performance predictions and generate an updated estimate.</p>
        </div>
        <button
          type="button"
          onClick={generatePrediction}
          disabled={isPredicting}
        >
          {isPredicting ? "Generating..." : "Generate prediction"}
        </button>
      </header>

      {error && <p className="student-performance-error" role="alert">{error}</p>}

      <section className="student-performance-current" aria-labelledby="performance-current-title">
        <h2 id="performance-current-title">Latest prediction</h2>
        {isLoading ? (
          <p role="status">Loading performance history...</p>
        ) : score == null ? (
          <p>No prediction is available yet. Generate one to get started.</p>
        ) : (
          <div className="student-performance-score">
            <strong>{Number(score).toFixed(1)}%</strong>
            <span>
              {formatDate(
                latestPrediction.createdAt,
              )}
            </span>
          </div>
        )}
      </section>

      <section className="student-performance-history" aria-labelledby="performance-history-title">
        <h2 id="performance-history-title">Prediction history</h2>
        {history.length === 0 ? (
          <p>{isLoading ? "Loading..." : "No saved predictions yet."}</p>
        ) : (
          <ol>
            {history.map((item) => (
              <li key={item._id ?? item.predictionId ?? item.createdAt}>
                <strong>{formatScore(
                  item.predictedPerformanceScore ??
                    item.predicted_performance_score,
                )}</strong>
                <span>{formatDate(item.createdAt)}</span>
                <span>{item.model ?? "Performance model"}</span>
              </li>
            ))}
          </ol>
        )}
      </section>
    </main>
  );
}

export default MyPerformance;
