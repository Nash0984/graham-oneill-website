import { ArrowUpRight } from 'lucide-react';

/**
 * A link's text followed by an outward arrow. The last word and the arrow stay
 * on one line, so the arrow never wraps onto a line by itself.
 */
export function LinkLabelWithArrow({ label, size = 15 }: { label: string; size?: number }) {
  const words = label.split(' ');
  const lastWord = words.pop();
  return (
    <>
      {words.length > 0 && `${words.join(' ')} `}
      <span className="nowrap">
        {lastWord}
        <ArrowUpRight size={size} aria-hidden="true" className="ext" />
      </span>
    </>
  );
}
