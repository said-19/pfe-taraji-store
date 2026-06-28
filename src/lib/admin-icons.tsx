import {
  adminIconButtonDelete,
  adminIconButtonEdit,
  adminIconButtonView,
} from "./admin-ui";

export function IconEye({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

export function IconPencil({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <path
        d="M12 20h9M16.5 3.5a2.121 2.121 0 013 3L7 19l-4 1 1-4L16.5 3.5z"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function IconTrash({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <path d="M3 6h18M8 6V4h8v2M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6M10 11v6M14 11v6" strokeLinecap="round" />
    </svg>
  );
}

export function IconTrophy({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <path
        d="M8 21h8M12 17v4M7 4h10v5a5 5 0 01-10 0V4zM5 4H3v2a4 4 0 004 4M19 4h2v2a4 4 0 01-4 4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function AdminEditButton({
  title = "Modifier",
  onClick,
  disabled,
}: {
  title?: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button type="button" title={title} disabled={disabled} className={adminIconButtonEdit} onClick={onClick}>
      <IconPencil />
    </button>
  );
}

export function AdminDeleteButton({
  title = "Supprimer",
  onClick,
  disabled,
}: {
  title?: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button type="button" title={title} disabled={disabled} className={adminIconButtonDelete} onClick={onClick}>
      <IconTrash />
    </button>
  );
}

export function AdminViewButton({
  title = "Voir",
  href,
  onClick,
}: {
  title?: string;
  href?: string;
  onClick?: () => void;
}) {
  if (href) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" title={title} className={adminIconButtonView}>
        <IconEye />
      </a>
    );
  }
  return (
    <button type="button" title={title} className={adminIconButtonView} onClick={onClick}>
      <IconEye />
    </button>
  );
}
