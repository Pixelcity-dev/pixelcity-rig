import { useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { Icon } from '@astryxdesign/core/Icon';
import { CheckIcon, ClipboardDocumentIcon } from '@heroicons/react/24/outline';
import { copyText } from '../lib/clipboard';

type CopyButtonProps = {
  text: string;
  label?: string;
};

export function CopyButton({ text, label = 'Copy' }: CopyButtonProps) {
  const [state, setState] = useState<'idle' | 'ok' | 'fail'>('idle');

  const handleCopy = async () => {
    const copied = await copyText(text);
    setState(copied ? 'ok' : 'fail');
    window.setTimeout(() => setState('idle'), 1500);
  };

  return (
    <Button
      type="button"
      label={state === 'ok' ? 'Copied' : state === 'fail' ? 'Failed' : label}
      size="sm"
      variant="ghost"
      icon={<Icon icon={state === 'ok' ? CheckIcon : ClipboardDocumentIcon} size="sm" />}
      onClick={() => void handleCopy()}
    />
  );
}
