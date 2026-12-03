import { betaOfferLabel } from '../subscription-offer.js';
import { fixedTestsForPhase } from '../practice-catalog.js';
import { trainingPhases, stageBDomains, validTrainingPhase } from '../training-phases.js';
import React, { useState } from 'react';
import { creatureModes, creatureCard, localTheme } from '../creatures.js';
import { attemptTitle, countCorrect, formatDate } from '../practice-summary.js';
import { Creature } from './Creature.jsx';
import { AppMark, Button } from './UI.jsx';

export function Home({
  game,
  start,
  membership,
  starting=false,
  startError,
  retryStart,
  subscribe,
  onPhaseChange = () => {},
  onDomainChange = () => {},
  resume,
  showResults,
  legacyAvailable,
  importLegacy,
  mode = 'srd',
}) {
  const phase = validTrainingPhase(game.trainingPhase);
  const domain = game.stageBDomain ?? 'all';
  const fixedTests = fixedTestsForPhase(phase);
  const noun = mode === localTheme?.mode ? localTheme.manifest.singular ?? 'יצור' : 'יצור';
  const theme = mode === localTheme?.mode ? localTheme : null;
  const testImage = completed => {
    const path = theme?.manifest.testImages?.[completed ? 'completed' : 'incomplete'];
    return path ? theme.assets[path] : creatureCard(creatureModes[mode][completed ? 'companion' : 'avatar']).image;
  };
  const [practiceLimit, setPracticeLimit] = useState(20);
  return (
    <>
      {legacyAvailable && (
        <section className="legacy-import panel">
          <div>
            <strong>ממשיכים מהאימונים הקודמים</strong>
            <p>נמצאה התקדמות מהגרסה הישנה בדפדפן הזה. אפשר להעביר אותה לחשבון הנוכחי.</p>
          </div>
          <Button variant="text" onClick={importLegacy}>
            העברת ההתקדמות לחשבון הזה
          </Button>
        </section>
      )}
      <section className="hero panel">
        <div className="hero-text">
          <p className="eyebrow">
            <span /> מועדון המאמנים · {creatureModes[mode].name}
          </p>
          <h1>
            מחנה האימונים
            <br />
            <em>{mode === localTheme?.mode ? localTheme.manifest.hero ?? 'של היצורים' : 'של היצורים'}</em>
          </h1>
          <p>בוחרים את אורך האימון, עונים על שאלות ופוגשים {noun} חדש בכל סיבוב!</p>
          <p className="backpack-rules">תשובה נכונה מצרפת חבר; תשובה שגויה מוציאה חבר אקראי מהתיק של העולם הנוכחי, אם יש בו חברים.</p>
          {game.active && (
            <Button variant="primary" onClick={resume}>
              ממשיכים את {attemptTitle(game.active)} <span aria-hidden="true">←</span>
            </Button>
          )}
        </div>
        <div className="hero-art" aria-hidden="true">
          <div className="sun" />
          <AppMark className="hero-mark" theme={mode === localTheme?.mode ? localTheme : null} />
          <Creature id={creatureModes[mode].avatar} className="hero-creature" />
          <Creature id={creatureModes[mode].companion} className="hero-companion" />
          <span className="spark spark-one">✦</span>
          <span className="spark spark-two">✦</span>
        </div>
      </section>
      <section className="section">
        <p className="eyebrow">מפת האימונים</p>
        <h2>בוחרים את האתגר הבא</h2>
        {membership && <section className="membership-banner panel" aria-label="מנוי ואימון ראשון">
          <div>
            <strong>{membership.loading ? 'בודקים את המנוי…' : membership.error ? 'לא הצלחנו לבדוק את המנוי' : membership.value?.subscription ? 'מנוי בטא פעיל ✓' : membership.value?.trialAttemptId ? 'כדי להתחיל מבחן נוסף, מפעילים מנוי' : 'המבחן הראשון עלינו'}</strong>
            <p>{membership.value?.subscription ? `כל האימונים פתוחים · ${betaOfferLabel}` : 'מבחן ראשון אחד בחינם לשני השלבים. מנוי הבטא בחינם לאחר אישור ההפעלה.'}</p>
          </div>
          {membership.error ? <Button variant="text" onClick={membership.reload}>בדיקה מחדש</Button> : <Button variant="text" disabled={membership.loading || starting} onClick={subscribe}>{membership.value?.subscription ? 'פרטי המנוי' : 'לפרטי מנוי הבטא'}</Button>}
        </section>}
        {starting && <p className="membership-start-status" role="status">פותחים את המבחן ושומרים אותו בחשבון…</p>}
        {startError && <div className="error panel" role="alert"><p>{startError}</p><Button variant="text" disabled={starting} onClick={retryStart}>ניסיון נוסף לפתיחת המבחן</Button></div>}
        <div className="phase-picker panel">
          <label className="practice-field">לאיזה שלב מתאמנים?
            <select value={phase} onChange={event => onPhaseChange(event.target.value)}>
              {Object.entries(trainingPhases).map(([id, info]) => <option key={id} value={id}>{info.name}</option>)}
            </select>
          </label>
          {phase === 'b' && <label className="practice-field">תחום האימון
            <select value={domain} onChange={event => onDomainChange(event.target.value)}>
              {Object.entries(stageBDomains).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
            </select>
          </label>}
          <p className="phase-description">{trainingPhases[phase].description}</p>
        </div>
        <div className="mixed panel">
          <div className="tile-icon" aria-hidden="true">
            ✨
          </div>
          <div>
            <h3>אימון מתחדש</h3>
            <p>{phase === 'b' ? 'שאלות חדשות בחשיבה מילולית, כמותית וצורנית, לפי התחום שבחרתם. ארבע תשובות לכל שאלה ודרך פתרון לחזרה.' : 'מספרים משתנים, תשובות מחושבות וקטעי קריאה חדשים. השאלות נשמרות להמשך ולחזרה.'}</p>
          </div>
          <label className="practice-field">
            מספר שאלות
            <select
              id="practice-count"
              defaultValue="20"
              onChange={(event) => setPracticeLimit(Number(event.target.value))}
            >
              {[5, 10, 20, 30, 50, 100].map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          </label>
          <Button variant="primary" disabled={starting || membership?.loading || membership?.error} onClick={() => start(practiceLimit)}>
            לאימון <span aria-hidden="true">←</span>
          </Button>
        </div>
        <div className="test-grid">
          {fixedTests.map(test => {
            const completed = game.history.some(attempt => attempt.testId === test.id && attempt.finishedAt);
            return <Button key={test.id} disabled={starting || membership?.loading || membership?.error} variant="plain" className={`test-card panel${completed ? ' is-completed' : ''}`} onClick={() => start(test.count, test.id)}>
              <img className="test-card-art" alt="" aria-hidden="true" src={testImage(completed)} />
              <strong>{test.title}</strong>
              <small>{test.count} שאלות · סדר קבוע{phase === 'b' ? ' · כל התחומים' : ''}</small>
              <span>{completed ? '✓ הושלם' : game.active?.testId === test.id ? 'בתהליך' : 'טרם הושלם'}</span>
            </Button>;
          })}
        </div>
      </section>
      <section className="section history">
        <p className="eyebrow">יומן המאמן</p>
        <h2>האימונים שלי</h2>
        {game.history.length === 0 ? (
          <p className="panel empty">כאן יופיעו התוצאות אחרי האימון הראשון.</p>
        ) : (
          <div className="panel history-list">
            {game.history.map((attempt) => (
              <Button variant="plain" key={attempt.id} onClick={() => showResults(attempt.id)}>
                <div>
                  <strong>{attemptTitle(attempt)}</strong>
                  <small>{formatDate(attempt.finishedAt)}</small>
                </div>
                <b dir="ltr">
                  {countCorrect(attempt)} / {attempt.rounds.length}
                </b>
                <span aria-hidden="true">←</span>
              </Button>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
