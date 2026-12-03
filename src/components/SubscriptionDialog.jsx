import { betaOfferLabel } from '../subscription-offer.js';
import React, { useState, useRef } from 'react';
import { Modal, Button } from './UI.jsx';

export function SubscriptionDialog({ required = false, subscription, activate, close, continueTest }) {
  const [step,setStep]=useState(subscription?'active':required?'required':'plan');
  const [busy,setBusy]=useState(false),[error,setError]=useState('');
  const pending=useRef(false);
  async function confirm() {
    if(pending.current)return;
    pending.current=true;
    setBusy(true);setError('');
    try { await activate();setStep('success'); }
    catch {setError('לא הצלחנו להפעיל את המנוי. לא בוצע חיוב. אפשר לנסות שוב.');}
    finally {pending.current=false;setBusy(false);}
  }
  const titles={required:'ממשיכים להתאמן עם מנוי',plan:'מצטרפים למחנה האימונים',checkout:'הפעלת מנוי בטא',success:'המנוי שלכם פעיל!',active:'המנוי שלכם'};
  return <Modal title={titles[step]} eyebrow="מנוי למחנה היצורים" onClose={close} className="subscription-dialog">
    <div className="subscription-content">
      <ol className="subscription-steps" aria-label="שלבי ההרשמה"><li aria-current={['required','plan'].includes(step)?'step':undefined}>בחירת מנוי</li><li aria-current={step==='checkout'?'step':undefined}>אישור והפעלה</li><li aria-current={['success','active'].includes(step)?'step':undefined}>מתחילים להתאמן</li></ol>
      {step==='required' ? <>
        <p>המבחן הראשון פתוח לכולם. כדי להתחיל מבחן נוסף, צריך להפעיל מנוי. אפשר עדיין להמשיך מבחן פתוח ולעבור על התוצאות שלכם.</p>
        <p className="subscription-beta">{betaOfferLabel}</p>
        <p>במהלך הבטא ההצטרפות בחינם, אבל יש לאשר את הפעלת המנוי.</p>
        <Button onClick={()=>setStep('plan')}>להתחלת ההרשמה למנוי ←</Button>
      </> : step==='plan' ? <>
        <div className="subscription-plan"><span className="subscription-beta">{betaOfferLabel}</span><h3>מנוי לכל האימונים</h3><p>תרגול ללא הגבלת מבחנים בשלב א׳ ובשלב ב׳.</p><ul><li>אימונים מתחדשים ומבחנים קבועים</li><li>רמזים, דרכי פתרון ובקשת הסברים</li><li>איסוף חברים, קרבות וחזרה על תשובות</li></ul></div>
        <Button onClick={()=>setStep('checkout')}>בחירת מנוי הבטא ←</Button>
      </> : step==='checkout' ? <>
        <div className="subscription-total"><span>לתשלום כעת</span><strong>₪0</strong><span className="subscription-beta">{betaOfferLabel}</span></div>
        <p>לא צריך להזין פרטי תשלום. אין חיוב אוטומטי כשהבטא מסתיימת; כל מעבר למסלול בתשלום ידרוש אישור חדש.</p>
        {error && <p className="error" role="alert">{error}</p>}
        <Button disabled={busy} onClick={confirm}>{busy?'מפעילים את המנוי…':'הפעלת המנוי בחינם'}</Button>
        {busy && <p role="status">רגע, שומרים את המנוי בחשבון שלכם…</p>}
      </> : <>
        <div className="subscription-success" aria-hidden="true">✓</div><p className="subscription-beta">{betaOfferLabel}</p>
        <p>מנוי הבטא פעיל. אפשר להמשיך להתאמן בשני השלבים ללא הגבלת מבחנים.</p>
        <p>אין חיוב אוטומטי או אמצעי תשלום שמור.</p>
        <Button onClick={continueTest ?? close}>{continueTest?'ממשיכים למבחן ←':'חזרה למחנה'}</Button>
      </>}
    </div>
  </Modal>;
}
