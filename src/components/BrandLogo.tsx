import logoMark from '../assets/sigap-pju-mark.svg';
import inverseLogoMark from '../assets/sigap-pju-mark-inverse.svg';

interface BrandLogoProps {
  inverse?: boolean;
  compact?: boolean;
  className?: string;
}

export function BrandLogo({ inverse = false, compact = false, className = '' }: BrandLogoProps) {
  const mark = inverse ? inverseLogoMark : logoMark;

  if (compact) {
    return (
      <img
        src={mark}
        alt="SIGAP-PJU Sungailiat"
        className={`h-9 w-9 shrink-0 ${className}`}
      />
    );
  }

  return (
    <span className={`inline-flex min-w-0 items-center gap-2 ${className}`}>
      <img src={mark} alt="" aria-hidden="true" className="h-10 w-10 shrink-0" />
      <span className={`flex min-w-0 flex-col font-display leading-tight ${inverse ? 'text-white' : 'text-[#134E4A]'}`}>
        <span className="text-sm font-extrabold tracking-tight sm:text-base">SIGAP-PJU</span>
        <span className={`text-[10px] font-semibold tracking-[0.12em] sm:text-[11px] ${inverse ? 'text-slate-300' : 'text-slate-500'}`}>
          SUNGAILIAT
        </span>
      </span>
    </span>
  );
}
