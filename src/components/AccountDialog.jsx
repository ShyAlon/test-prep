import { betaOfferLabel } from '../subscription-offer.js';
import React from 'react';
import { Modal, Button } from './UI.jsx';
import { UserAvatar, accountName } from './UserAvatar.jsx';
import { UpdateButton } from './UpdateButton.jsx';

export function AccountDialog({ user, membership, close, subscribe, beforeUpdate, isAdmin=false, openAdmin }) {
  const subscription=membership.value?.subscription;
  const status=membership.loading?'בודקים את מצב החשבון…':membership.error?'מצב המנוי אינו זמין כרגע':subscription?'מנוי בטא פעיל':membership.value?.trialAttemptId?'מבחן הניסיון נוצל':'מבחן ניסיון זמין';
  const google=user.providerData?.some(provider=>provider.providerId==='google.com');
  return <Modal title="חשבון ועדכונים" eyebrow="החשבון שלי" onClose={close} className="account-dialog">
    <div className="account-dialog-content">
      <section className="account-profile" aria-label="פרטי המשתמש">
        <UserAvatar user={user} className="account-profile-avatar" />
        <div><h3><bdi>{accountName(user)}</bdi></h3>{user.email && <p><bdi>{user.email}</bdi></p>}<p className="account-provider">{google?'מחובר באמצעות Google':'מחובר לחשבון'}</p></div>
      </section>
      <section className="account-status" aria-label="מצב החשבון">
        <h3>מצב החשבון</h3><p className="account-status-label" role="status">{status}</p>
        {subscription ? <p className="subscription-beta">{betaOfferLabel}</p> : <p>מבחן ניסיון אחד לשלב א׳ או ב׳. כדי להתחיל מבחנים נוספים, מפעילים מנוי בטא בחינם.</p>}
        {membership.error ? <Button variant="text" onClick={membership.reload}>בדיקה מחדש</Button> : <Button variant="text" disabled={membership.loading} onClick={subscribe}>{subscription?'פרטי המנוי':'להרשמה למנוי הבטא'}</Button>}
      </section>
      {isAdmin && <Button variant="text" onClick={openAdmin}>פתיחת ניהול המערכת</Button>}
      <section className="account-updates" aria-label="עדכוני האפליקציה">
        <h3>עדכוני האפליקציה</h3>
        <UpdateButton beforeUpdate={beforeUpdate} showCurrent />
      </section>
    </div>
  </Modal>;
}
