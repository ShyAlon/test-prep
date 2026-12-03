import React, { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';

const buttonClasses = { primary: 'primary', text: 'text-button', utility: 'utility', plain: '' };

export function Button({ variant = 'primary', className = '', type = 'button', ...props }) {
  return (
    <button
      {...props}
      type={type}
      className={[buttonClasses[variant], className].filter(Boolean).join(' ')}
    />
  );
}

export function AppMark({ className = '', theme = null }) {
  if (theme?.manifest.mark === 'ball') return <span aria-hidden="true" className={`theme-ball ${className}`}><i /></span>;
  return (
    <span aria-hidden="true" className={`app-mark ${className}`}>
      <img alt="" src={theme?.assets[theme.manifest.icon] ?? './icons/camp-bat-192.png'} />
    </span>
  );
}

export function Brand({ onClick, theme = null }) {
  const Tag = onClick ? Button : 'span';
  return (
    <Tag className="brand" {...(onClick ? { variant: 'plain', onClick } : {})}>
      <AppMark theme={theme} />
      <span>
        {theme?.manifest.brand ?? 'מחנה היצורים'} <small>{theme?.manifest.tagline ?? 'לומדים ויוצאים להרפתקה'}</small>
      </span>
    </Tag>
  );
}

export function ExternalLink(props) {
  return <a {...props} target="_blank" rel="noreferrer" />;
}

export function Modal({
  title,
  eyebrow,
  subtitle,
  onClose,
  className = '',
  headerClassName = '',
  closeLabel = 'סגירת החלון',
  children,
}) {
  const dialog = useRef(null);
  const titleId = useId();
  const pressedBackdrop = useRef(false);
  function isBackdrop(event) {
    if (event.target !== event.currentTarget) return false;
    const rect = event.currentTarget.getBoundingClientRect();
    return event.clientX < rect.left || event.clientX > rect.right ||
      event.clientY < rect.top || event.clientY > rect.bottom;
  }
  useEffect(() => {
    const element = dialog.current;
    const opener = document.activeElement;
    if (!element.open) element.showModal();
    return () => {
      if (element.open) element.close();
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true });
    };
  }, []);
  const content = (
    <dialog
      ref={dialog} dir="rtl" lang="he" className={`modal ${className}`.trim()}
      onClose={event => { if (!event.currentTarget.open) onClose(); }} aria-labelledby={titleId}
      onKeyDown={event => {
        if (event.key !== 'Tab') return;
        const controls = [...event.currentTarget.querySelectorAll('button, [href], input, select, textarea, [tabindex]')]
          .filter(element => !element.matches(':disabled, [tabindex="-1"]') && element.getClientRects().length);
        const first = controls[0], last = controls.at(-1);
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault(); last?.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault(); first?.focus();
        }
      }}
      onPointerDown={event => { pressedBackdrop.current = isBackdrop(event); }}
      onPointerCancel={() => { pressedBackdrop.current = false; }}
      onClick={event => {
        if (pressedBackdrop.current && isBackdrop(event)) dialog.current.close();
        pressedBackdrop.current = false;
      }}
    >
      <header className={`modal-header ${headerClassName}`.trim()}>
        <div>
          {eyebrow && <p className="eyebrow">{eyebrow}</p>}
          <h2 id={titleId}>{title}</h2>
          {subtitle && <p>{subtitle}</p>}
        </div>
        <Button variant="plain" className="modal-close" autoFocus aria-label={closeLabel}
          title={closeLabel} onClick={() => dialog.current.close()}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
            strokeWidth="2" strokeLinecap="round" aria-hidden="true" focusable="false">
            <path d="m6 6 12 12M18 6 6 18" />
          </svg>
        </Button>
      </header>
      {children}
    </dialog>
  );
  return typeof document === 'undefined' ? content : createPortal(content, document.body);
}
