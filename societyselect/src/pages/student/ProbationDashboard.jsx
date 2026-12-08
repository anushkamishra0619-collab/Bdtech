import { useEffect, useState } from "react";
import { apiRequest } from "../../utils/api.js";
import "./ProbationApi.css";

const formatDate = (value) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Unknown date" : date.toLocaleString();
};

function ProbationDashboard() {
  const [history, setHistory] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isPredicting, setIsPredicting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    apiRequest("/api/student/probation/history")
      .then((response) => {
        if (active) {
          setHistory(Array.isArray(response.data) ? response.data : []);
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

  const generatePrediction = async () => {
    setIsPredicting(true);
    setError("");
    try {
      const response = await apiRequest("/api/student/probation/predict", {
        method: "POST",
      });
      const prediction = {
        ...response.data,
        _id: response.data?.predictionId,
        supportRecommendation: response.data?.support_recommendation,
        supportProbability: response.data?.support_probability,
      };
      if (response.data) {
        setHistory((previous) => [
          prediction,
          ...previous.filter(
            (item) =>
              String(item._id ?? item.predictionId) !==
              String(prediction.predictionId),
          ),
        ]);
      }
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsPredicting(false);
    }
  };

  const latestPrediction = history[0];

  return (
    <main className="probation-api-page">
      <header className="probation-api-header">
        <div>
          <p>STUDENT SUPPORT</p>
          <h1>Probation Dashboard</h1>
          <span>View your latest support assessment and saved prediction history.</span>
        </div>
        <button
          type="button"
          onClick={generatePrediction}
          disabled={isPredicting}
        >
          {isPredicting ? "Generating..." : "Generate assessment"}
        </button>
      </header>

      {error && <p className="probation-api-error" role="alert">{error}</p>}

      <section className="probation-api-current" aria-labelledby="probation-current-title">
        <div>
          <h2 id="probation-current-title">Latest assessment</h2>
          {isLoading ? (
            <p role="status">Loading assessment history...</p>
          ) : latestPrediction ? (
            <>
              <strong>{latestPrediction.supportRecommendation}</strong>
              {latestPrediction.notice && <p>{latestPrediction.notice}</p>}
              <span>
                Support probability: {latestPrediction.supportProbability ?? "—"}%
              </span>
              <time dateTime={latestPrediction.createdAt}>
                {formatDate(latestPrediction.createdAt)}
              </time>
            </>
          ) : (
            <p>No assessment is available yet. Generate one to get started.</p>
          )}
        </div>
      </section>

      <section className="probation-api-history" aria-labelledby="probation-history-title">
        <h2 id="probation-history-title">Assessment history</h2>
        {history.length === 0 ? (
          <p>{isLoading ? "Loading..." : "No saved assessments yet."}</p>
        ) : (
          <ol>
            {history.map((item) => (
              <li key={item._id ?? item.predictionId ?? item.createdAt}>
                <div>
                  <strong>{item.supportRecommendation}</strong>
                  {item.notice && <span>{item.notice}</span>}
                </div>
                <span>{item.supportProbability}% support probability</span>
                <time dateTime={item.createdAt}>{formatDate(item.createdAt)}</time>
              </li>
            ))}
          </ol>
        )}
      </section>
    </main>
  );
}

export default ProbationDashboard;
