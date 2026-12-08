import { useState } from "react";
import { RefreshCw, Sparkles } from "lucide-react";
import MentorSidebar from "../Components/MentorSidebar";
import { apiRequest } from "../utils/api.js";
import "./AIRecommendations.css";
import "./AIRecommendationsLive.css";

const readScore = (recommendation) =>
  recommendation.score ??
  recommendation.match_score ??
  recommendation.matchScore ??
  recommendation.similarity;

function AIRecommendations() {
  const [society, setSociety] = useState("");
  const [result, setResult] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  const loadRecommendations = async (event) => {
    event.preventDefault();
    const societyName = society.trim();
    if (!societyName) {
      setError("Enter a society name to generate recommendations.");
      return;
    }

    setIsLoading(true);
    setError("");
    setResult(null);
    try {
      const response = await apiRequest("/api/mentor/recommendations", {
        method: "POST",
        body: { society: societyName, top_k: 10 },
      });
      setResult(response.data ?? null);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsLoading(false);
    }
  };

  const recommendations = Array.isArray(result?.recommendations)
    ? result.recommendations
    : [];

  return (
    <div className="ai-recommendation-page">
      <MentorSidebar />
      <main className="ai-main-content ai-live-main">
        <header className="ai-live-header">
          <div>
            <p><Sparkles size={15} /> INTELLIGENT STUDENT INSIGHTS</p>
            <h1>AI Candidate Recommendations</h1>
            <span>Rank eligible students in your assigned domain using their saved skills.</span>
          </div>
        </header>

        <form className="ai-live-form" onSubmit={loadRecommendations}>
          <label>
            <span>Society name</span>
            <input
              value={society}
              onChange={(event) => setSociety(event.target.value)}
              placeholder="For example, Big Data Centre of Excellence"
              maxLength={120}
            />
          </label>
          <button type="submit" disabled={isLoading}>
            <RefreshCw size={17} />
            {isLoading ? "Generating..." : "Refresh recommendations"}
          </button>
        </form>

        {error && <p className="ai-live-error" role="alert">{error}</p>}

        {result && (
          <section className="ai-live-results" aria-live="polite">
            <div className="ai-live-results-heading">
              <div>
                <h2>{result.society || society}</h2>
                <p>
                  {result.recommendedCount ?? recommendations.length} recommended
                  from {result.totalCandidates ?? 0} eligible students
                </p>
              </div>
              <p>{result.decisionNote}</p>
            </div>

            {recommendations.length === 0 ? (
              <p>{result.message || "No candidates were recommended."}</p>
            ) : (
              <ol>
                {recommendations.map((recommendation, index) => {
                  const item =
                    recommendation && typeof recommendation === "object"
                      ? recommendation
                      : {};
                  const student =
                    item.student && typeof item.student === "object"
                      ? item.student
                      : {};
                  const score = readScore(item);
                  return (
                    <li key={student.id ?? item.student_id ?? index}>
                      <div className="ai-live-candidate-rank">{index + 1}</div>
                      <div className="ai-live-candidate-copy">
                        <h3>{student.fullName ?? "Student"}</h3>
                        <p>
                          {[student.studentNumber, student.branch, student.domain]
                            .filter(Boolean)
                            .join(" · ") || "Profile details unavailable"}
                        </p>
                      </div>
                      {score != null && Number.isFinite(Number(score)) && (
                        <strong>{Number(score).toFixed(1)}% match</strong>
                      )}
                      <details>
                        <summary>Recommendation details</summary>
                        <pre>{JSON.stringify(item, null, 2)}</pre>
                      </details>
                    </li>
                  );
                })}
              </ol>
            )}
          </section>
        )}
      </main>
    </div>
  );
}

export default AIRecommendations;
