import React, { useEffect, useRef, useState } from 'react';
import { requestExplanation } from '../explanations.js';
import { Button } from './UI.jsx';
import { QuestionText } from './QuestionContent.jsx';

export function AIExplanation({ question }) {
  const [state, setState] = useState({});
  const [takingLonger, setTakingLonger] = useState(false);
  const generation = useRef(0);
  const pending = useRef(false);
  useEffect(() => {
    generation.current += 1;
    pending.current = false;
    setState({});
    return () => { generation.current += 1; };
  }, [question]);

  useEffect(() => {
    setTakingLonger(false);
    if (!state.loading) return;
    const timer = setTimeout(() => setTakingLonger(true), 12000);
    return () => clearTimeout(timer);
  }, [state.loading]);

  async function explain() {
    if (pending.current) return;
    pending.current = true;
    const current = generation.current;
    setState({ loading: true });
    try {
      const answer = await requestExplanation(question);
      if (generation.current === current) setState({ answer });
    } catch (error) {
      if (generation.current === current) setState({ error: error.code === 'resource-exhausted'
        ? 'הגענו למגבלת ההסברים. אפשר לנסות שוב מאוחר יותר.'
        : 'לא הצלחנו להכין הסבר כרגע. אפשר לנסות שוב בעוד רגע.' });
    } finally {
      if (generation.current === current) pending.current = false;
    }
  }
  return <div className="ai-explanation">
    {!state.answer && <Button variant="text" onClick={explain} disabled={state.loading}>
      {state.loading ? 'מכינים הסבר…' : state.error ? 'ניסיון נוסף לקבלת הסבר' : 'בקשת הסבר נוסף ✨'}
    </Button>}
    <div role="status" aria-live="polite" aria-atomic="true">
      {state.loading && <div className="trainer-note ai-explanation-loading">
        <span className="explanation-spinner" aria-hidden="true" />
        <div>
          <strong>{takingLonger ? 'עדיין מכינים את ההסבר…' : 'רגע, מכינים הסבר שיעזור להבין ✨'}</strong>
          <p>{takingLonger ? 'זה לוקח קצת יותר זמן. אפשר להמשיך באימון בינתיים.' : 'זה יכול לקחת כמה רגעים. אפשר להמשיך באימון בינתיים.'}</p>
        </div>
      </div>}
    </div>
    <div aria-live="polite" aria-busy={Boolean(state.loading)}>
      {state.error && <p role="alert">{state.error}</p>}
      {state.answer && <div className="trainer-note"><div>
        <strong>הסבר בעזרת בינה מלאכותית</strong>
        <p className="trainer-steps"><QuestionText text={state.answer} /></p>
        <small>ההסבר נוצר בעזרת בינה מלאכותית ועלול לכלול טעויות.</small>
      </div></div>}
    </div>
  </div>;
}
