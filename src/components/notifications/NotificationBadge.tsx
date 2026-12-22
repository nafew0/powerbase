interface NotificationBadgeProps {
  count: number;
  className?: string;
}

/** The count on an icon. The button's own label says it in words. */
export default function NotificationBadge({ count, className = '' }: NotificationBadgeProps) {
  if (count === 0) return null;

  return (
    <span aria-hidden="true" className={`absolute -right-0.5 -top-0.5 inline-flex h-[1.125rem] min-w-[1.125rem] items-center justify-center rounded-full bg-pb-accent px-1 text-[11px] font-semibold leading-none text-pb-on-accent num ${className}`}>
      {count > 9 ? '9+' : count}
    </span>
  );
}
