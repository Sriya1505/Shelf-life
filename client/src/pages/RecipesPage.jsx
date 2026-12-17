import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { recipeApi, errorMessage } from '../api/client';
import { EmptyState, ErrorState, Loading } from '../components/StateMessage';

export default function RecipesPage() {
  const [recipes, setRecipes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadRecipes = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await recipeApi.suggestions({ limit: 12 });
      setRecipes(data);
    } catch (err) {
      setError(errorMessage(err, 'Could not load recipe suggestions'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRecipes();
  }, [loadRecipes]);

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Cook with what you have</h1>
          <p>Ranked by pantry ingredient match, weighted toward items expiring within 3 days.</p>
        </div>
        <Link to="/radar" className="btn btn-sm">
          View expiry radar
        </Link>
      </div>

      {loading ? (
        <Loading label="Matching recipes to your pantry" />
      ) : error ? (
        <ErrorState message={error} onRetry={loadRecipes} />
      ) : recipes.length === 0 ? (
        <EmptyState title="No recipe matches yet">
          <p className="muted">
            Add some active items to your shelves (or release items claimed by others) to get tailored cooking ideas.
          </p>
          <Link to="/" className="btn btn-primary">
            Go to shelves
          </Link>
        </EmptyState>
      ) : (
        <ul className="recipe-list">
          {recipes.map((r) => {
            const pct = Math.round((r.matchRatio || 0) * 100);
            const urgentSet = new Set(r.urgentIngredients || []);
            const matchedSet = new Set(r.matchedIngredients || []);

            return (
              <li key={r._id} className="recipe">
                <div>
                  <h2>{r.title}</h2>
                  <p className="recipe-meta">
                    {r.prepTime} min
                    {r.tags?.length ? ` · ${r.tags.join(', ')}` : ''}
                    {r.urgentCount > 0 && ` · uses ${r.urgentCount} expiring soon`}
                  </p>
                </div>

                <div className="recipe-score">
                  <div className="numeral">{pct}%</div>
                  <div className="small muted">
                    {r.matchCount}/{r.totalCount} in pantry
                  </div>
                </div>

                <div className="match-bar" aria-hidden="true">
                  <span style={{ width: `${pct}%` }} />
                </div>

                <ul className="ingredients" aria-label={`Ingredients for ${r.title}`}>
                  {r.ingredients.map((ing) => {
                    const isUrgent = urgentSet.has(ing);
                    const isHave = matchedSet.has(ing);
                    const cls = isUrgent ? 'ing-urgent' : isHave ? 'ing-have' : 'ing-missing';
                    return (
                      <li key={ing} className={cls}>
                        {ing}
                        {isUrgent ? ' (use soon)' : isHave ? '' : ' (missing)'}
                      </li>
                    );
                  })}
                </ul>

                {r.usesItems?.length > 0 && (
                  <p className="small muted" style={{ gridColumn: '1 / -1', margin: 0 }}>
                    Uses from your pantry: {r.usesItems.map((it) => it.name).join(', ')}
                  </p>
                )}

                <details>
                  <summary>Steps ({r.steps.length})</summary>
                  <ol>
                    {r.steps.map((step, idx) => (
                      <li key={idx}>{step}</li>
                    ))}
                  </ol>
                </details>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
