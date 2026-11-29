import React from 'react';
import { ModalDialog } from './ModalDialog';

export interface InspectedRule {
  title: string;
  subtitle?: string;
  body: string;
  extra?: string;
}

interface RuleInspectorModalProps {
  rule: InspectedRule | null;
  onClose: () => void;
}

export const RuleInspectorModal: React.FC<RuleInspectorModalProps> = ({ rule, onClose }) => {
  return (
    <ModalDialog
      open={Boolean(rule)}
      onClose={onClose}
      title={rule?.title ?? 'Rule Details'}
      footer={
        <button type="button" className="btn btn-primary" onClick={onClose}>
          Close
        </button>
      }
    >
      {rule && (
        <div className="stack">
          {rule.subtitle && <span className="badge badge-accent">{rule.subtitle}</span>}
          <p style={{ margin: 0 }}>{rule.body}</p>
          {rule.extra && (
            <div className="card-elevated small muted">{rule.extra}</div>
          )}
        </div>
      )}
    </ModalDialog>
  );
};
