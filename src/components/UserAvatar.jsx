import React, { useState } from 'react';

export const accountName = user => user.displayName || user.email || 'מאמן';

export function UserAvatar({ user, className = '' }) {
  const [failedPhoto,setFailedPhoto]=useState(null);
  if(user.photoURL && failedPhoto!==user.photoURL) return <img className={`account-avatar ${className}`.trim()}
    src={user.photoURL} alt="" referrerPolicy="no-referrer" onError={()=>setFailedPhoto(user.photoURL)} />;
  return <span className={`account-avatar account-initial ${className}`.trim()} aria-hidden="true">{Array.from(accountName(user).trim())[0]}</span>;
}
