import { CheckOutlined, CloseOutlined } from '@ant-design/icons';

// Horizontal workflow rail - an alternative to AntD <Steps> when a process has many
// stages: full labels without truncation and a coloured progress track (the .rail*
// rules in styles.css, which read the theme's primary and error colours).

export type Stage = { key: string; label: string };

type StageRailProps = {
  stages: Stage[];
  /** Index of the active stage, 0-based. */
  current?: number;
  /** Render the current stage in the error / declined state. */
  error?: boolean;
  /** Accessible name for the list, e.g. "Application progress". */
  label?: string;
};

export default function StageRail({ stages, current = 0, error = false, label = 'Progress' }: StageRailProps) {
  return (
    <ol className="rail" aria-label={label}>
      {stages.map((stage, i) => {
        const isDone = i < current;
        const isCurrent = i === current;
        const dotClass = isCurrent ? (error ? 'error' : 'current') : isDone ? 'done' : '';
        return (
          <li
            key={stage.key}
            className={`rail-step${i <= current ? ' on' : ''}`}
            aria-current={isCurrent ? 'step' : undefined}
          >
            <span className={`rail-dot ${dotClass}`}>
              {isDone ? <CheckOutlined /> : isCurrent && error ? <CloseOutlined /> : i + 1}
            </span>
            <span className={`rail-label${isCurrent ? ' active' : ''}`}>{stage.label}</span>
          </li>
        );
      })}
    </ol>
  );
}
