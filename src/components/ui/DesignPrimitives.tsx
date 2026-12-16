import React, { useEffect, useState } from 'react';
import {
  AnimatePresence,
  motion,
  useMotionValue,
  animate,
  useReducedMotion,
} from 'framer-motion';
import { Camera, X } from 'lucide-react';

export function formatInr(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export const BrandLogo: React.FC<{
  subtitle?: string;
  compact?: boolean;
  tone?: 'indigo' | 'gold';
}> = ({ subtitle, compact = false, tone = 'indigo' }) => {
  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <span
        className={`w-9 h-9 rounded-2xl flex items-center justify-center shadow-editorial-sm shrink-0 ${
          tone === 'gold'
            ? 'bg-brand-gold text-white'
            : 'bg-indigo-gradient text-white'
        }`}
      >
        <Camera className="w-4 h-4 stroke-[1.75]" />
      </span>
      <span className="flex flex-col text-left leading-none">
        <span className="font-display text-xl font-semibold tracking-tight text-light-on-surface">
          FaceFolio
        </span>
        {!compact && subtitle && (
          <span className="text-[11px] font-medium tracking-[0.06em] uppercase text-light-on-surface-variant mt-0.5">
            {subtitle}
          </span>
        )}
      </span>
    </span>
  );
};

interface SafeImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  fallbackLabel?: string;
  aspectClass?: string;
}

export const SafeImage: React.FC<SafeImageProps> = ({
  src,
  alt,
  className = '',
  fallbackLabel,
  ...rest
}) => {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const prefersReduced = useReducedMotion();

  if (failed || !src) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-brand-indigo-tint via-light-surface-container-low to-blush-rose text-light-on-surface-variant p-4 text-center ${className}`}
      >
        <span className="w-10 h-10 rounded-2xl bg-white/80 border border-light-outline-variant flex items-center justify-center mb-2 text-brand-indigo">
          <Camera className="w-5 h-5 stroke-[1.75]" />
        </span>
        <span className="text-xs font-medium text-light-on-surface/80 line-clamp-2">
          {fallbackLabel || alt}
        </span>
      </div>
    );
  }

  return (
    <div className="relative w-full h-full overflow-hidden bg-light-surface-container">
      {!loaded && <div className="absolute inset-0 skeleton-shimmer" aria-hidden="true" />}
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        onLoad={() => setLoaded(true)}
        onError={() => setFailed(true)}
        style={{
          filter: !loaded && !prefersReduced ? 'blur(8px)' : 'blur(0px)',
          opacity: loaded ? 1 : 0.45,
          transform: !loaded && !prefersReduced ? 'scale(1.03)' : 'scale(1)',
          transition: prefersReduced
            ? 'none'
            : 'filter 280ms ease-out, opacity 260ms ease-out, transform 280ms ease-out',
        }}
        className={className}
        {...rest}
      />
    </div>
  );
};

export const PageTransition: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className = '' }) => {
  const prefersReduced = useReducedMotion();

  if (prefersReduced) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
};

export const MotionCard: React.FC<{
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
}> = ({ children, className = '', onClick }) => {
  const prefersReduced = useReducedMotion();

  return (
    <motion.div
      whileHover={prefersReduced ? undefined : { y: -2 }}
      transition={{ duration: 0.18, ease: 'easeOut' }}
      onClick={onClick}
      className={`bg-white rounded-[20px] border border-light-outline-variant shadow-editorial-sm transition-shadow hover:shadow-editorial-md ${className}`}
    >
      {children}
    </motion.div>
  );
};

export const AnimatedCounter: React.FC<{
  value: number;
  prefix?: string;
  suffix?: string;
  formatIndian?: boolean;
}> = ({ value, prefix = '', suffix = '', formatIndian = true }) => {
  const prefersReduced = useReducedMotion();
  const motionVal = useMotionValue(prefersReduced ? value : 0);
  const [display, setDisplay] = useState(prefersReduced ? value : 0);

  useEffect(() => {
    if (prefersReduced) {
      setDisplay(value);
      return;
    }
    const controls = animate(motionVal, value, {
      duration: 0.28,
      ease: 'easeOut',
      onUpdate: (latest) => setDisplay(Math.round(latest)),
    });
    return () => controls.stop();
  }, [value, motionVal, prefersReduced]);

  const formatted = formatIndian
    ? new Intl.NumberFormat('en-IN').format(display)
    : String(display);

  return (
    <span className="tabular-nums">
      {prefix}
      {formatted}
      {suffix}
    </span>
  );
};

export const StatusBadge: React.FC<{
  status: 'live' | 'scanning' | 'delivered' | 'draft' | 'paid' | 'sent' | 'overdue' | 'active' | 'pending_kyc' | 'flagged' | string;
}> = ({ status }) => {
  const styles: Record<string, string> = {
    live: 'bg-success/10 text-success border-success/20',
    delivered: 'bg-brand-indigo-tint text-brand-indigo border-brand-indigo/20',
    scanning: 'bg-warning/10 text-warning border-warning/25',
    draft: 'bg-light-surface-container text-light-on-surface-variant border-light-outline-variant',
    paid: 'bg-success/10 text-success border-success/20',
    active: 'bg-success/10 text-success border-success/20',
    sent: 'bg-brand-indigo-tint text-brand-indigo border-brand-indigo/20',
    pending_kyc: 'bg-warning/10 text-warning border-warning/25',
    investigating: 'bg-warning/10 text-warning border-warning/25',
    overdue: 'bg-blush-rose text-light-error border-light-error/25',
    flagged: 'bg-blush-rose text-light-error border-light-error/25',
    suspended: 'bg-blush-rose text-light-error border-light-error/25',
    removed: 'bg-light-surface-container text-light-on-surface-variant border-light-outline-variant',
  };

  const labels: Record<string, string> = {
    live: 'Live',
    delivered: 'Delivered',
    scanning: 'Scanning Faces',
    draft: 'Draft',
    paid: 'Paid',
    active: 'Active',
    sent: 'Sent',
    pending_kyc: 'Pending KYC',
    investigating: 'Investigating',
    overdue: 'Overdue',
    flagged: 'Flagged',
    suspended: 'Suspended',
    removed: 'Removed',
  };

  const cls =
    styles[status] ||
    'bg-light-surface-container text-light-on-surface-variant border-light-outline-variant';

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-xs font-medium capitalize ${cls}`}
    >
      <span className="w-1.5 h-1.5 rounded-full bg-current opacity-80" />
      {labels[status] || status}
    </span>
  );
};

export const MobileBottomSheet: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}> = ({ open, onClose, title, children }) => {
  const prefersReduced = useReducedMotion();

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
          <motion.button
            type="button"
            aria-label="Close sheet backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            className="fixed inset-0 bg-light-on-surface/25 backdrop-blur-[2px] cursor-pointer"
          />
          <motion.div
            initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 40 }}
            animate={prefersReduced ? { opacity: 1 } : { opacity: 1, y: 0 }}
            exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 40 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            drag={prefersReduced ? false : 'y'}
            dragConstraints={{ top: 0, bottom: 160 }}
            dragElastic={0.15}
            onDragEnd={(_, info) => {
              if (info.offset.y > 80) onClose();
            }}
            role="dialog"
            aria-modal="true"
            aria-label={title}
            className="relative z-10 w-full sm:max-w-lg bg-white rounded-t-[24px] sm:rounded-[24px] border border-light-outline-variant shadow-editorial-lg p-6 max-h-[86vh] overflow-y-auto"
          >
            <div className="w-10 h-1 rounded-full bg-light-outline-variant mx-auto mb-4 sm:hidden" />
            <div className="flex items-center justify-between gap-4 mb-4">
              <h2 className="font-display text-xl font-semibold text-light-on-surface">
                {title}
              </h2>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close sheet"
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-light-surface-container-low text-light-on-surface-variant hover:text-light-on-surface text-xs font-medium cursor-pointer"
              >
                <X className="w-4 h-4 stroke-[1.75]" />
                Close
              </button>
            </div>
            {children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

export const SkeletonCard: React.FC = () => (
  <div className="bg-white rounded-[20px] border border-light-outline-variant p-5 space-y-3 shadow-editorial-sm">
    <div className="h-40 rounded-2xl skeleton-shimmer" />
    <div className="h-4 w-2/3 rounded-lg skeleton-shimmer" />
    <div className="h-3 w-1/2 rounded-lg skeleton-shimmer" />
  </div>
);
