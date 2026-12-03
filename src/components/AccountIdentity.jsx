import React from 'react';
import { UserAvatar, accountName } from './UserAvatar.jsx';
import { Button } from './UI.jsx';

export function AccountIdentity({ user, signingOut, logout, openAccount }) {
  const name = accountName(user);
  return (
    <div className="header-account" aria-label="החשבון שלי">
      <Button variant="plain" className="account-avatar-button" onClick={openAccount}
        aria-label={`פתיחת החשבון של ${name}`} aria-haspopup="dialog">
        <UserAvatar user={user} />
      </Button>
      <div className="account-details">
        <bdi className="account-display-name" title={name}>{name}</bdi>
        <Button variant="plain" className="account-signout" disabled={signingOut} onClick={logout}>
          {signingOut ? 'יוצאים…' : 'יציאה'}
        </Button>
      </div>
    </div>
  );
}
