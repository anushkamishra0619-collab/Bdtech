import { useState } from "react";
import { RefreshCw, Sparkles } from "lucide-react";
import { apiRequest } from "../../utils/api.js";
import "./AIRecommendationsStudent.css";

const asList = (value) => (Array.isArray(value) ? value : []);

function AIRecommendationStudent() {
  const [society, setSociety] = useState("");
  const [analysis, setAnalysis] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  const runAnalysis = async (event) => {
    event.preventDefault();
    const societyName = society.trim();
    if (!societyName) {
      setError("Enter a society name to run the skill match.");
      return;
    }

    setIsLoading(true);
    setError("");
    setAnalysis(null);
    try {
      const response = await apiRequest("/api/application/skills/match", {
        method: "POST",
        body: { society: societyName },
      });
      setAnalysis(response.result ?? response.data ?? response);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsLoading(false);
    }
  };

  const result = analysis && typeof analysis === "object" ? analysis : {};
  const score =
    result.match_score ?? result.matchScore ?? result.score ?? result.similarity;
  const matchedSkills = asList(result.matched_skills ?? result.matchedSkills);
  const missingSkills = asList(result.missing_skills ?? result.missingSkills);

  return (
    <main className="air-api-page">
      <header className="air-api-header">
        <div>
          <p><Sparkles size={15} /> INTELLIGENT STUDENT INSIGHTS</p>
          <h1>AI Society Recommendations</h1>
          <span>Compare your saved profile skills with a society’s requirements.</span>
        </div>
      </header>

      <form className="air-api-form" onSubmit={runAnalysis}>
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
          {isLoading ? "Analyzing..." : "Refresh insights"}
        </button>
      </form>

      {error && <p className="air-api-error" role="alert">{error}</p>}

      {analysis && (
        <section className="air-api-result" aria-live="polite">
          <h2>Skill match for {society.trim()}</h2>
          {score != null && Number.isFinite(Number(score)) && (
            <p className="air-api-score">{Number(score).toFixed(1)}% match</p>
          )}
          {matchedSkills.length > 0 && (
            <div>
              <h3>Matching skills</h3>
              <ul>{matchedSkills.map((skill) => <li key={String(skill)}>{String(skill)}</li>)}</ul>
            </div>
          )}
          {missingSkills.length > 0 && (
            <div>
              <h3>Skills to develop</h3>
              <ul>{missingSkills.map((skill) => <li key={String(skill)}>{String(skill)}</li>)}</ul>
            </div>
          )}
          <details>
            <summary>Full analysis response</summary>
            <pre>{JSON.stringify(analysis, null, 2)}</pre>
          </details>
        </section>
      )}
    </main>
  );
}

export default AIRecommendationStudent;
