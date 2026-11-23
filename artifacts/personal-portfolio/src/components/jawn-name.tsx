import { useRef, useState } from 'react';
import { Info } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';

/** Expands JAWN without repeating the project summary in the page copy. */
export function JawnName({ punctuation = '' }: { punctuation?: string }) {
  const [open, setOpen] = useState(false);
  const openAtPointerDown = useRef(false);

  return (
    <span className="jawn-name">
      JAWN{punctuation}
      <TooltipProvider delayDuration={250}>
        <Tooltip open={open} onOpenChange={setOpen}>
          <TooltipTrigger asChild>
            <button
              type="button"
              className="jawn-context-trigger"
              aria-label="About JAWN"
              onPointerDown={() => { openAtPointerDown.current = open; }}
              onClick={(event) => {
                event.preventDefault();
                setOpen((previous) => event.detail === 0 ? !previous : !openAtPointerDown.current);
              }}
            >
              <Info size={17} aria-hidden="true" />
            </button>
          </TooltipTrigger>
          <TooltipContent className="jawn-context-note" side="bottom" align="start" collisionPadding={16}>
            <strong>Joint Access Welfare Net</strong>
            <span>
              One integrated public-service product: IEE is the shared eligibility and casework core; Portal and
              Mobile are its browser and mobile channels.
            </span>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    </span>
  );
}
