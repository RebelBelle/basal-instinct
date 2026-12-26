import { useState } from 'react';
import Button from '../../components/Button.jsx';
import Dialog from '../../components/Dialog.jsx';

export const name = 'Dialog';
export const description =
  'A focused modal prompt for a single yes-or-no decision, used to confirm destructive or irreversible actions before they run.';
export const usage = `import Dialog from './components/Dialog.jsx';

<Dialog
  open={open}
  title="Disconnect Pump?"
  onCancel={close}
  onConfirm={disconnect}>
  <p>This forgets your Nightscout details.</p>
</Dialog>`;

export default function DialogDemo() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)}>
        Open Dialog
      </Button>
      <Dialog
        open={open}
        title="Disconnect Pump?"
        onCancel={() => setOpen(false)}
        onConfirm={async () => {
          await new Promise((resolve) => window.setTimeout(resolve, 600));
          setOpen(false);
        }}>
        <p>
          This forgets your Nightscout details. You’ll need to add your pump
          again.
        </p>
      </Dialog>
    </>
  );
}
