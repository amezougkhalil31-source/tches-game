import { adsService } from './adsService';

interface ExternalAdPlacementProps {
  placement: 'home' | 'gameover';
  className?: string;
}

/**
 * Official Ad Placement container.
 * Remains cleanly hidden when unconfigured (zero dummy placeholders, zero player-editable snippets).
 */
export default function AdSensePlacement({ placement, className = '' }: ExternalAdPlacementProps) {
  const configured = adsService.isConfigured();

  return (
    <div
      className={`adsense-placement-wrapper ${className}`}
      data-ad-placement={placement}
      data-ad-status={configured ? 'official-ad-ready' : 'awaiting-official-config'}
      style={{ display: 'none' }}
      aria-hidden="true"
    />
  );
}
